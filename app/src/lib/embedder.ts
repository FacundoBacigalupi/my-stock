// Búsqueda por foto: MobileNet V3 Small en el dispositivo y similitud coseno.
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { loadTensorflowModel, type TensorflowModel } from 'react-native-fast-tflite';
import jpeg from 'jpeg-js';
import { getDb } from './db';
import { photoUri } from './photos';
import * as repo from './repo';

const MIN_SCORE = 0.65;
let modelPromise: Promise<TensorflowModel> | null = null;

// En el APK el require() es un nombre de recurso, no una URL: hay que copiarlo a un archivo.
async function loadModel() {
  const asset = await Asset.fromModule(require('../../assets/models/mobilenet_v3_small.tflite')).downloadAsync();
  return loadTensorflowModel({ url: asset.localUri! }, []);
}

function getModel() {
  modelPromise ??= loadModel().catch((e) => {
    modelPromise = null;
    throw e;
  });
  return modelPromise;
}

export async function embed(uri: string): Promise<number[]> {
  const model = await getModel();
  const input = model.inputs[0];
  const [, h, w] = input.shape;

  // Recorte cuadrado central y reducción al tamaño del modelo.
  const full = await ImageManipulator.manipulate(uri, { maxWidth: 900, maxHeight: 900 }).renderAsync();
  const size = Math.min(full.width, full.height);
  const ctx = ImageManipulator.manipulate(full);
  ctx.crop({ originX: Math.floor((full.width - size) / 2), originY: Math.floor((full.height - size) / 2), width: size, height: size });
  ctx.resize({ width: w, height: h });
  const saved = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 1 });
  const { data } = jpeg.decode(await new File(saved.uri).bytes(), { useTArray: true, formatAsRGBA: true });

  const float = input.dataType === 'float32';
  const values = float ? new Float32Array(w * h * 3) : new Uint8Array(w * h * 3);
  for (let i = 0, j = 0; i < w * h * 4; i += 4)
    for (let c = 0; c < 3; c++) values[j++] = float ? data[i + c] / 127.5 - 1 : data[i + c];

  const [out] = await model.run([values.buffer as ArrayBuffer]);
  const vector = Array.from(model.outputs[0].dataType === 'float32' ? new Float32Array(out) : new Uint8Array(out));
  const norm = Math.hypot(...vector) || 1;
  return vector.map((v) => v / norm);
}

/** Intenta calcular el vector de una foto guardada; si falla se calculará al buscar. */
export async function embeddingJson(name: string): Promise<string | null> {
  try {
    return JSON.stringify(await embed(photoUri(name)));
  } catch (e) {
    console.warn('embedding', e);
    return null;
  }
}

/** Producto más parecido a la foto, o null. */
export async function findByPhoto(uri: string): Promise<string | null> {
  const target = await embed(uri);
  const db = await getDb();
  let best = { id: null as string | null, score: MIN_SCORE };
  for (const image of await repo.listAllImages(db)) {
    let json = image.embedding_json;
    if (!json) {
      json = await embeddingJson(image.path);
      if (json) await repo.setEmbedding(db, image.id, json);
    }
    if (!json) continue;
    const v: number[] = JSON.parse(json);
    if (v.length !== target.length) continue;
    const score = v.reduce((sum, x, i) => sum + x * target[i], 0);
    if (score >= best.score) best = { id: image.product_id, score };
  }
  return best.id;
}
