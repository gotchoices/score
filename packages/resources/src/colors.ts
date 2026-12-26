export interface Colors {
  background: string;
  surface: string;
  /** The person's own column and rows. */
  mine: string;
  text: string;
  textMuted: string;
  border: string;
  accent: string;
  onAccent: string;
  /** Missing in the latest round. Always shown with a symbol as well. */
  mild: string;
  /** Missing in an earlier round. Always shown with a symbol as well. */
  strong: string;
  onStrong: string;
  success: string;
  danger: string;
  scrim: string;
}

/** Burnt orange, #C2410C, is Score's color. Text on every pair here has a contrast of at least 4.5 to 1. */
export const colors: { light: Colors; dark: Colors } = {
  light: {
    background: '#fdf9f6', surface: '#ffffff', mine: '#fdeee4', text: '#241a15', textMuted: '#6b5b52', border: '#e6d9cf',
    accent: '#c2410c', onAccent: '#ffffff', mild: '#fbe7b2', strong: '#7a1f3d', onStrong: '#ffffff',
    success: '#1f6f43', danger: '#a61b1b', scrim: 'rgba(0,0,0,0.45)',
  },
  dark: {
    background: '#15100d', surface: '#211a16', mine: '#3a2417', text: '#f6ece5', textMuted: '#bda99c', border: '#40332b',
    accent: '#fb8a4c', onAccent: '#2b1005', mild: '#54430f', strong: '#f3a5bf', onStrong: '#3b0a1c',
    success: '#6fd39b', danger: '#ff9b93', scrim: 'rgba(0,0,0,0.65)',
  },
};
