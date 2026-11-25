import type { BaseTenant, Theme } from "./schema";

/** The house style of the platform itself; a municipality overrides colours and fonts on top of it. */
export const defaultTheme: Theme = {
  colors: {
    ink: "#15201a",
    brand: "#1e5b44",
    brandContrast: "#ffffff",
    accent: "#d8f07a",
    accentContrast: "#15201a",
    surface: "#f4f3ef",
    line: "#e1dfd8",
    muted: "#5b655f",
    danger: "#c81e1e",
    notice: "#fbf7e8",
    noticeLine: "#efe4bc",
    noticeInk: "#4a4322",
  },
  fonts: {
    sans: '"Inter", ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"',
    display: '"Inter Tight", "Inter", ui-sans-serif, system-ui, sans-serif',
    stylesheet:
      "https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&family=Inter+Tight:wght@500;600;700&display=swap",
  },
};

/** `:root` custom properties for the tenant theme; they override the defaults in the app's CSS. */
export function themeCss(tenant: BaseTenant): string {
  const c = tenant.theme.colors;
  const vars: Record<string, string> = {
    "--color-ink": c.ink,
    "--color-brand": c.brand,
    "--color-brand-contrast": c.brandContrast,
    "--color-accent": c.accent,
    "--color-accent-contrast": c.accentContrast,
    "--color-surface": c.surface,
    "--color-line": c.line,
    "--color-muted": c.muted,
    "--color-danger": c.danger,
    "--color-notice": c.notice,
    "--color-notice-line": c.noticeLine,
    "--color-notice-ink": c.noticeInk,
    "--font-sans": tenant.theme.fonts.sans,
    "--font-display": tenant.theme.fonts.display,
  };
  // Values are schema-validated (hex colours, font lists); strip "<" anyway so nothing can close the <style> tag.
  const body = Object.entries(vars)
    .map(([k, v]) => `${k}:${v.replace(/[<>{}]/g, "")}`)
    .join(";");
  return `:root{${body}}`;
}
