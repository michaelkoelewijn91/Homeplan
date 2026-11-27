# Styling and UI

- Tailwind is imported in `app/app.css` with `@import "tailwindcss";`. Theme customization goes in that file's `@theme` block; there is no `tailwind.config.js`.
- Colours are semantic tokens (`ink`, `brand`, `accent`, `surface`, `line`, `muted`, … plus derived shades like `ink-hover`, `panel`, `line-strong`) that each tenant can override; never use raw hex in class names (ESLint enforces it). See [tenants](tenants.md).
- Radix: import primitives as namespaces from the single `radix-ui` package (`import { Dialog, Tooltip } from "radix-ui"`), not from individual `@radix-ui/react-*` packages. Style them with Tailwind classes, using `data-[state=open]:` etc. variants for Radix state attributes. Radix Themes is not installed. Both apps (Homeplan and Ecoscope) have `radix-ui`; when adding a shadcn component, pick the **Radix** variant (not Base UI or React Aria).
