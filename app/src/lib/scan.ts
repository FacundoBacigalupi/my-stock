import { router } from 'expo-router';

// Without `handler`, the scanner opens or creates the product. With it, it only returns the code.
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
