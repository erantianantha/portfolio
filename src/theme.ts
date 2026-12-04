import { useEffect, useState } from "react";

/** Site themes. "default" is the blue/yellow design; "gameboy" is the 4-green DMG look. */
export type Theme = "default" | "gameboy";

/** The original Game Boy (DMG-01) screen palette, darkest to lightest. */
export const GB = {
  c0: "#0f380f",
  c1: "#306230",
  c2: "#8bac0f",
  c3: "#9bbc0f",
} as const;

export const getTheme = (): Theme =>
  document.documentElement.dataset.theme === "gameboy" ? "gameboy" : "default";

/** Current theme; updates when the nav toggle dispatches a "themechange" event. */
export function useTheme(): Theme {
  const [theme, setTheme] = useState<Theme>(getTheme);
  useEffect(() => {
    const onChange = () => setTheme(getTheme());
    window.addEventListener("themechange", onChange);
    return () => window.removeEventListener("themechange", onChange);
  }, []);
  return theme;
}
