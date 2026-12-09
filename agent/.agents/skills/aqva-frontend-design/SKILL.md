---
name: aqva-frontend-design
description: >-
  Reproduces the AqvaFusion atmospheric light-mode glassmorphic frontend design
  system—including Dusk/Powder/Cyan color palettes, Orange Avenue + Outfit +
  Shackle + JetBrains Mono typography, responsive layout shells, and motion
  primitives—for new web projects. Use when building, scaffolding, or restyling
  a React + Tailwind CSS v4 frontend that should inherit this visual language.
---

# AqvaFusion Frontend Design System

Apply the AqvaFusion visual architecture—frosted light-slate atmospheric surfaces (`#eaf2f7`), deep navy ink (`#192433`), electric cobalt accents (`#3772ff`), luxury ligature display serif (`Orange Avenue`), geometric sans (`Outfit`), tabular numeric glyph replacement (`Shackle` / `ShackleDigits`), and glassmorphic surfaces—to new frontend projects.

## When to Use

- Bootstrapping a new React + Vite + Tailwind CSS v4 project with the AqvaFusion aesthetic.
- Designing landing pages, auth flows, user telemetry consoles, or multi-route admin dashboards using consistent tokens, typography, and responsive layouts.
- Porting glassmorphism, thermal/status color semantics, or kinetic micro-interactions to another codebase.

## Reference & Resource Map

Read only the detailed files needed for your current task:

- **Colors, Fonts, & Tailwind v4 `@theme` Tokens**: [design-tokens.md](./references/design-tokens.md)
- **Page Shells, Grids, & Responsive Patterns**: [layout-patterns.md](./references/layout-patterns.md)
- **Glassmorphism, Motion, & UI Components**: [components-and-motion.md](./references/components-and-motion.md)
- **Starter Stylesheet (Drop-in `index.css`)**: [design-system.css](./resources/design-system.css)
- **Starter Document `<head>` Snippet**: [index-head.html](./resources/index-head.html)

## Core Design Principles

1. **Atmospheric Light Canvas**: Base pages on Powder Blue `#eaf2f7` with Dusk Blue `#192433` primary ink and `#5279ab` / `#7d9ac0` secondary ink. Reserve deep dark surfaces (`#070b14` / `rgba(15, 23, 42, 0.85)`) for high-contrast anchors like revealing footers and dark cards.
2. **Tri-Font Typographic Hierarchy**:
   - **Display Headings**: `Orange Avenue` (with `Playfair Display` fallback and `liga`/`dlig` OpenType ligatures).
   - **Body & UI Copy**: `Outfit` (weights 300–800) paired with automatic numeric glyph replacement via `ShackleDigits` (`unicode-range` for `0-9`, `.`, `,`, `%`, `°`, `±`, `+`, `-`).
   - **Telemetry & Metrics**: `Shackle` (`.font-shackle` / `.font-number` with `tnum`) for KPIs and counters; `JetBrains Mono` for IDs, firmware tags, and status pills.
3. **Frosted Glass Elevation**: Build depth through translucent white panels (`.glass-panel`, `.glass-card`) with `backdrop-filter: blur(16px–20px)`, crisp `rgba(255, 255, 255, 0.75–0.8)` borders, and soft Dusk Blue shadows rather than heavy solid borders.
4. **Mobile-First Dual Presentation**: Use responsive `grid-cols-1` → `md:grid-cols-2` → `lg:grid-cols-12` grids, swap dense data tables (`hidden sm:block`) for stacked cards (`block sm:hidden`) on small screens, and include `env(safe-area-inset-*)` padding helpers.

## Quick Setup Workflow (For a New Project)

### Step 1: Install Stack & Fonts
1. Use React + Vite + Tailwind CSS v4 (`@tailwindcss/vite` or `@tailwindcss/postcss`) with `lucide-react`, `clsx`, and `tailwind-merge`.
2. Copy [index-head.html](./resources/index-head.html) tags into the target `index.html` to load `Outfit` and `JetBrains Mono` from Google Fonts and set `theme-color` to `#eaf2f7` and `viewport-fit=cover`.
3. Place font binaries (`orange-avenue.otf`, `orange-avenue-outline.otf`, `Shackle-Regular.ttf`) under `public/fonts/` if licensed for the new project, or keep the `Playfair Display` / `Outfit` / `JetBrains Mono` Google Fonts fallbacks defined in `design-system.css`.

### Step 2: Apply Design Tokens & Base Styles
1. Copy [design-system.css](./resources/design-system.css) into `src/index.css` (or merge its `@theme`, `@font-face`, glass utilities, and keyframe animations).
2. Add the `cn()` helper (`clsx` + `tailwind-merge`) in `src/lib/utils.js`.

### Step 3: Scaffold Application Layouts
Choose the shell matching each route from [layout-patterns.md](./references/layout-patterns.md):
- **Public / Marketing**: `PublicLayout` + fixed frosted `<nav>` + `AntigravityBackground` + revealing `#070b14` footer.
- **Authentication**: Centered `max-w-[360px] sm:max-w-[420px]` glass card over `AntigravityBackground` with segmented pill tabs.
- **Admin / Fleet Portal**: `AdminLayout` with persistent `w-64` desktop sidebar (`hidden md:flex`), slide-over mobile drawer (`w-72`), sticky `h-16` glass top bar, and `max-w-7xl` content container.
- **User Console**: Single-column sticky header + `max-w-6xl` dashboard with profile overview, interactive widget, and telemetry/chart grid.

### Step 4: Verify Visual & Responsive Fidelity
- Confirm `overflow-x: hidden` on both `html`, `body`, and `#root` so ambient blurred orbs never trigger horizontal scroll.
- Test custom cursor gating (`@media (hover: hover) and (pointer: fine)`) so touch devices keep native pointer behavior.
- Check mobile (`< 640px`) and tablet (`768px`) views to ensure tables switch to cards, inputs use `text-base sm:text-sm` (preventing iOS zoom), and interactive buttons include `.tap-feedback`.
