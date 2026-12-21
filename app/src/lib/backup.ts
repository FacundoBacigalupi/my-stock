import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { randomUUID } from 'expo-crypto';
import { changed, getDb } from './db';
import { photoFile, removePhotos } from './photos';
import * as repo from './repo';

export async function exportBackup() {
  const data: repo.Backup = await repo.exportData(await getDb());
  data.photos = {};
  for (const image of data.product_images ?? []) {
    const file = photoFile(String(image.path));
    if (file.exists) data.photos[String(image.path)] = await file.base64();
  }
  const out = new File(Paths.cache, `my_stock_backup_${new Date().toISOString().slice(0, 10)}.json`);
  await out.write(JSON.stringify(data));
  await Sharing.shareAsync(out.uri, { mimeType: 'application/json' });
}

/** Devuelve el contenido del respaldo elegido, o null si se canceló. */
export async function pickBackup(): Promise<repo.Backup | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (res.canceled) return null;
  return repo.parseBackup(await new File(res.assets[0].uri).text());
}

export async function restoreBackup(data: repo.Backup, mode: repo.ImportMode) {
  const db = await getDb();
  const before = (await repo.listAllImages(db)).map((i) => i.path);
  const written: string[] = [];
  try {
    for (const [name, base64] of Object.entries(data.photos ?? {})) {
      // Solo nombres simples: nada de rutas que salgan de la carpeta de fotos.
      if (!/^[\w-]+\.\w+$/.test(name)) continue;
      const file = photoFile(name);
      if (file.exists) continue;
      await file.write(base64, { encoding: 'base64' });
      written.push(name);
    }
    await repo.importData(db, randomUUID, data, mode, (name) => /^[\w-]+\.\w+$/.test(name) && photoFile(name).exists);
  } catch (e) {
    removePhotos(written);
    throw e;
  }
  const after = new Set((await repo.listAllImages(db)).map((i) => i.path));
  removePhotos([...before, ...written].filter((p) => !after.has(p)));
  changed();
}
