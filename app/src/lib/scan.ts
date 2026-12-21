import { router } from 'expo-router';

// Sin `handler`, el escáner abre o crea el producto. Con él, solo devuelve el código.
let handler: ((code: string) => void) | null = null;

export function openScanner(onCode?: (code: string) => void) {
  handler = onCode ?? null;
  router.push('/scan');
}
export const takeHandler = () => {
  const h = handler;
  handler = null;
  return h;
};
export const hasHandler = () => handler !== null;
