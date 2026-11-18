# Styling and UI

- Tailwind is imported in `app/app.css` with `@import "tailwindcss";`. Theme customization goes in that file's `@theme` block; there is no `tailwind.config.js`.
- Radix: import primitives as namespaces from the single `radix-ui` package (`import { Dialog, Tooltip } from "radix-ui"`), not from individual `@radix-ui/react-*` packages. Style them with Tailwind classes, using `data-[state=open]:` etc. variants for Radix state attributes. Radix Themes is not installed.
