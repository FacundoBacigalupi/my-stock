import { useColorScheme } from 'react-native';

const light = {
  bg: '#F5F6FA', card: '#FFFFFF', text: '#171A24', muted: '#667085', border: '#E4E7EF',
  primary: '#1F5FD0', onPrimary: '#FFFFFF', primarySoft: '#E5EDFC',
  good: '#127A4B', warn: '#A25B00', danger: '#B3261E', chart: '#2a78d6',
};
const dark: typeof light = {
  bg: '#0F1117', card: '#1a1a19', text: '#ECEEF4', muted: '#98A0B3', border: '#2B2F3A',
  primary: '#7EA8FF', onPrimary: '#0B1530', primarySoft: '#1D2A47',
  good: '#4CCB8D', warn: '#F0B35A', danger: '#F2867F', chart: '#3987e5',
};

export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);
