/**
 * Design tokens — mirrors the CSS variables in apps/web/app/globals.css.
 * All colour values come from the build brief §7. No ad-hoc hex values
 * anywhere else in the mobile app.
 */
export const tokens = {
  ink: "#100F0C",
  ink2: "#524F49",
  meta: "#706D66",
  faint: "#ADABA5",
  line: "#ECEBE9",
  fill: "#F6F5F4",
  card: "#FAFAF9",
  green: "#4E7D68",
  amber: "#A5762A",
  red: "#B23B3B",
  blue: "#2B5FA8",
} as const;

export type Token = keyof typeof tokens;
