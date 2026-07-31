/**
 * Colour literals for third parties that cannot read our CSS custom properties.
 *
 * Clerk parses `appearance.variables` colours to derive its own shades, so it
 * rejects `var(--token)` strings. These values MUST mirror the `--primary`,
 * `--background`, `--foreground`, `--muted-foreground`, `--card`, `--border`
 * and `--danger` triplets in app/globals.css; `npm run check` verifies it.
 *
 * Everything that can read CSS variables should use the Tailwind token classes
 * instead of importing from here.
 */

export type ThemeName = "light" | "dark";

type Palette = {
  background: string;
  card: string;
  foreground: string;
  mutedForeground: string;
  border: string;
  primary: string;
  danger: string;
};

export const palette: Record<ThemeName, Palette> = {
  light: {
    background: "hsl(240, 20%, 99%)",
    card: "hsl(0, 0%, 100%)",
    foreground: "hsl(220, 23%, 5%)",
    mutedForeground: "hsl(220, 9%, 46%)",
    border: "hsl(220, 16%, 92%)",
    primary: "hsl(223, 86%, 58%)",
    danger: "hsl(0, 72%, 51%)"
  },
  dark: {
    background: "hsl(222, 14%, 5%)",
    card: "hsl(225, 9%, 8%)",
    foreground: "hsl(210, 17%, 97%)",
    mutedForeground: "hsl(218, 9%, 64%)",
    border: "hsl(225, 8%, 16%)",
    primary: "hsl(222, 96%, 68%)",
    danger: "hsl(0, 74%, 62%)"
  }
};
