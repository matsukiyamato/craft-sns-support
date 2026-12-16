export const colors = {
  primary: '#233C59',
  primaryDark: '#18324E',
  primaryLight: '#E1E9F2',
  background: '#F7F6F2',
  surface: '#FFFFFF',
  surfaceLow: '#FDFCF8',
  text: '#262626',
  textMuted: '#666666',
  border: '#DDDCD6',
  accent: '#B89B65',
  success: '#2E5E3F',
  successBackground: '#E4F0E5',
  warning: '#8A6100',
  warningBackground: '#FFF4D6',
  error: '#BA1A1A',
  errorBackground: '#FFEDEA',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 10,
  lg: 12,
} as const;

export const layout = {
  maxWidth: 600,
  buttonHeight: 52,
  inputHeight: 48,
} as const;
