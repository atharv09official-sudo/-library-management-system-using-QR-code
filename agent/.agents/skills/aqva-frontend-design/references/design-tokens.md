# Design Tokens: Colors, Typography & Spacing

Exact visual tokens extracted from `frontend/src/index.css`, `frontend/index.html`, and component stylesheets.

## 1. Color System

### Tailwind v4 `@theme` Palettes

| Palette | Scale | Hex Values | Primary Usage |
| :--- | :--- | :--- | :--- |
| **Dusk Blue** (`dusk`) | `50` → `800` | `50: #d4ddea`, `100: #a8bcd5`, `200: #7d9ac0`, `300: #5279ab`, `400: #3d5a80`, `500: #314866`, `600: #25364c`, `700: #192433`, `800: #0c1219` | Primary ink (`700`), secondary muted text (`300`/`200`), borders (`100` at 20–40% opacity), gradients (`400`/`300`) |
| **Powder Blue** (`powder`) | `50` → `800` | `50: #eaf2f7`, `100: #d5e6f0`, `200: #c0d9e8`, `300: #accde0`, `400: #98c1d9`, `500: #61a0c5`, `600: #3b7ca1`, `700: #28526b`, `800: #142936` | Page background (`50`), subtle fills (`100`/`50` at 50%), ambient orbs (`400`), scrollbar track (`50`) |
| **Light Cyan** (`cyan`) | `50` → `800` | `50: #f9fefe`, `100: #f2fdfe`, `200: #ecfcfd`, `300: #e5fcfc`, `400: #e0fbfc`, `500: #88f0f3`, `600: #32e5eb`, `700: #11a7ad`, `800: #095456` | Ambient light glow (`400`), highlight cyan gradients, shimmer accents |

### Brand, Accent & Surface Tokens

| Role | Hex / Value | Usage |
| :--- | :--- | :--- |
| **Primary Brand Accent** | `#3772ff` (hover: `#2860e8` / `#2563eb`) | Primary CTA buttons, active nav pills, focus rings, brand highlight (`Aqva` **Fusion**), custom cursor dot |
| **Page Canvas** | `#eaf2f7` | Root `body`, `PublicLayout`, `AdminLayout`, `UserDashboard`, `Login`, `PageFallback` |
| **Canvas Radial Backdrop** | `radial-gradient(ellipse at 50% 20%, #f4f8fb 0%, #eaf2f7 50%, #d8e6f0 100%)` | `AntigravityBackground` base gradient |
| **Primary Ink** | `#192433` | Headings, high-contrast body text, dark action buttons |
| **Secondary / Muted Ink** | `#5279ab` / `#7d9ac0` | Subheadings, form labels, metadata captions, table headers |
| **Input Surface** | `#f7fafc` (login) / `rgba(234, 242, 247, 0.5)` (forms) | Inputs with `border-[#a8bcd5]/30..40`, placeholder `#9db4d0` / `#a8bcd5` |
| **Footer Dark Surface** | `#070b14` (border `#1e293b/80`, pill `#111827`) | High-contrast dark revealing footer |
| **Dark Glass Card** | `rgba(15, 23, 42, 0.85)` | `.glass-card-dark` text `#f8fafc`, border `rgba(255, 255, 255, 0.1)` |
| **Secondary Neutral Button** | `bg-[#e2e8f0]` hover `bg-[#cbd5e1]` text `#0f172a` | Secondary action controls & thermostat steppers |

### Semantic & Domain State Colors

| Domain / State | Colors | Usage |
| :--- | :--- | :--- |
| **Cooling / Cryo** | `#38bdf8` (sky-400), `#0284c7` (sky-600), `bg-sky-50` / `bg-sky-100`, `border-sky-200..300`, `text-sky-700..800` | Cold mode badges, cooling glow, `animate-thermal-cool` |
| **Heating / Warm** | `#f59e0b` (amber-500), `#ef4444` (red-500), `#b45309` (amber-700), `bg-amber-50` / `bg-amber-100`, `border-amber-200..300` | Warm mode badges, heating glow, `animate-thermal-heat` |
| **Healthy / Verified** | Emerald (`emerald-500` dot, `bg-emerald-50..100`, `text-emerald-600..800`, `border-emerald-200`) | Online indicators, UV-C purity, verified badges |
| **Danger / Sign Out** | Red (`red-500`, `bg-red-50`, `hover:bg-red-100`, `text-red-500..700`, `border-red-200`) | Logout buttons, error alerts, reject actions |
| **Stat Card Accents** | Indigo (`indigo-50/500/600`), Sky (`sky-50/500`), Emerald (`emerald-50/500`), Rose (`rose-50/500`) | Dashboard KPI cards with soft tinted gradient overlays |

---

## 2. Typography System

### Font Families & Sources

| Token / Class | Font Stack | Source | Intended Use |
| :--- | :--- | :--- | :--- |
| `--font-orange` / `.font-orange` | `'Orange Avenue', 'Playfair Display', Georgia, serif` | Local `/fonts/orange-avenue.otf` + Google Fonts fallback | Hero titles, section `h2`, modal `h3`, brand wordmark; enables `font-feature-settings: "liga" 1, "dlig" 1` |
| `--font-orange-outline` / `.font-orange-outline` | `'Orange Avenue Outline', 'Orange Avenue', Georgia, serif` | Local `/fonts/orange-avenue-outline.otf` | Outlined display accents (`liga` + `dlig`) |
| `body` (default sans) | `'ShackleDigits', 'Outfit', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` | Google Fonts (`Outfit: 300..800`) + local `ShackleDigits` | All UI prose, labels, buttons, navigation |
| `--font-shackle` / `.font-shackle` / `.font-number` | `'Shackle', sans-serif` | Local `/fonts/Shackle-Regular.ttf` | Explicit numeric displays, dials, `AnimatedCounter`, KPI values (`font-feature-settings: "tnum" 1`) |
| `--font-mono` | `'ShackleDigits', 'JetBrains Mono', monospace` | Google Fonts (`JetBrains Mono: 400..600`) | Hardware IDs, timestamps, firmware specs, log IDs (`#000001`), badges |

### Automatic Numeric Glyph Replacement (`ShackleDigits`)

`index.css` registers a second `@font-face` named `'ShackleDigits'` pointing to `Shackle-Regular.ttf` restricted to numeric & metric glyphs via `unicode-range`:

```css
unicode-range: U+0030-0039, U+002E, U+002C, U+0025, U+00B0, U+00B1, U+002B, U+002D;
/* Covers: 0-9, ., ,, %, °, ±, +, - */
```

Because `'ShackleDigits'` is placed **first** in both `body` and `--font-mono`, every number, percentage, temperature (`45.0°C`), and tolerance (`±0.5°C`) renders in `Shackle` automatically without changing surrounding letterforms. `.tabular-nums` also sets `font-variant-numeric: tabular-nums; font-family: 'ShackleDigits', inherit;`.

### Type Scale & Tracking Conventions

| Element | Classes | Notes |
| :--- | :--- | :--- |
| **Hero `h1`** | `font-orange text-3xl sm:text-5xl lg:text-5xl xl:text-6xl font-normal tracking-tight leading-[1.1]` | Normal weight (`400`) on `Orange Avenue` to preserve serif stroke contrast |
| **Section `h2`** | `font-orange text-3xl sm:text-5xl md:text-6xl font-normal tracking-tight` | Often pairs plain ink with `.text-shimmer-blue italic` |
| **Page / Dashboard `h1`** | `text-2xl sm:text-3xl font-extrabold tracking-tight text-[#192433]` | Uses `Outfit` extrabold in admin views |
| **Eyebrow / Section Overline** | `text-xs font-bold text-[#3772ff] uppercase tracking-[0.25em]` | Centered above landing section headings |
| **Micro Label / Table Header** | `text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#5279ab]` or `#7d9ac0` | Form labels, card subtitles, `thead` columns |
| **Body Copy** | `text-xs sm:text-sm lg:text-[15px] text-[#5279ab] leading-relaxed` | Generous line height, muted Dusk Blue ink |

---

## 3. Text Gradient & Glow Utilities

- `.text-shimmer-blue`: `linear-gradient(135deg, #1d4ed8 0%, #3772ff 25%, #0284c7 50%, #38bdf8 75%, #1d4ed8 100%)` with `background-size: 240% auto` and `6s` animation.
- `.text-shimmer-warm`: `#b45309` → `#f59e0b` → `#ef4444` → `#fb923c` → `#b45309`.
- `.text-shimmer-cyan`: `#0f766e` → `#14b8a6` → `#06b6d4` → `#38bdf8` → `#0f766e`.
- `.animate-thermal-heat`: Amber/red `text-shadow` pulse (`rgba(245, 158, 11, 0.25..0.5)` and `rgba(239, 68, 68, 0.15..0.35)`).
- `.animate-thermal-cool`: Sky/blue `text-shadow` pulse (`rgba(56, 189, 248, 0.25..0.5)` and `rgba(2, 132, 199, 0.15..0.35)`).
