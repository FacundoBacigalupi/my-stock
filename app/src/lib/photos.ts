import { Alert, Linking } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { randomUUID } from 'expo-crypto';
import type { T } from './i18n';

// En la base se guarda solo el nombre del archivo.
export function photoDir() {
  const dir = new Directory(Paths.document, 'photos');
  dir.create({ idempotent: true, intermediates: true });
  return dir;
}
export const photoFile = (name: string) => new File(photoDir(), name);
export const photoUri = (name: string) => photoFile(name).uri;

/** Reduce la foto (lado largo ≤ 900) y la guarda de forma permanente. Devuelve el nombre. */
export async function savePhoto(uri: string): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri, { maxWidth: 900, maxHeight: 900 });
  const out = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });
  const name = `${randomUUID()}.jpg`;
  await new File(out.uri).copy(photoFile(name));
  return name;
}

export function removePhotos(names: string[]) {
  for (const name of names) {
    const file = photoFile(name);
    if (file.exists) file.delete();
  }
}

export async function pickPhoto(source: 'camera' | 'library', t: T): Promise<string | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t('cameraPermissionNeeded'), undefined, [
        { text: t('cancel'), style: 'cancel' },
        { text: t('openSettings'), onPress: () => void Linking.openSettings() },
      ]);
      return null;
    }
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
  const res =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  return res.canceled ? null : res.assets[0].uri;
}
