export const money = (n: number) => `$${n.toFixed(2)}`;
const two = (n: number) => String(n).padStart(2, '0');
export const date = (ms: number) => {
  const d = new Date(ms);
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
};
export const dateTime = (ms: number) => {
  const d = new Date(ms);
  return `${date(ms)} ${two(d.getHours())}:${two(d.getMinutes())}`;
};
export const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
export const endOfDay = (ms: number) => new Date(ms).setHours(23, 59, 59, 999);
export const toNumber = (s: string) => Number(s.trim().replace(',', '.'));
