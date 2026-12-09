# Components, Surfaces & Motion Primitives

Reusable UI surfaces, component anatomy, and animation specs from `frontend/src/index.css` and `frontend/src/components/`.

## 1. Glassmorphism & Elevation Classes

| Class | Background & Blur | Border & Shadow | Hover / Transition |
| :--- | :--- | :--- | :--- |
| `.glass-panel` | `rgba(255, 255, 255, 0.72)` + `blur(20px)` | `1px solid rgba(255, 255, 255, 0.8)` + `0 10px 30px -5px rgba(61, 90, 128, 0.07), 0 0 0 1px rgba(168, 188, 213, 0.2)` | Static elevated container |
| `.glass-card` | `rgba(255, 255, 255, 0.65)` + `blur(16px)` | `1px solid rgba(255, 255, 255, 0.75)` + `0 4px 20px -2px rgba(61, 90, 128, 0.05), 0 0 0 1px rgba(168, 188, 213, 0.15)` | `0.35s cubic-bezier(0.16, 1, 0.3, 1)`: raises `-3px`, `rgba(255,255,255,0.85)`, electric blue ring hint |
| `.glass-card-dark` | `rgba(15, 23, 42, 0.85)` + `blur(20px)` | `1px solid rgba(255, 255, 255, 0.1)`, text `#f8fafc` | High-contrast dark panels |
| `.glow-blue` | — | `0 0 25px -3px rgba(55, 114, 255, 0.35)` | Primary action emphasis |
| `.glow-cyan` | — | `0 0 25px -3px rgba(50, 229, 235, 0.4)` | Cyan telemetry emphasis |
| `.glow-amber` | — | `0 0 25px -3px rgba(245, 158, 11, 0.35)` | Heating/warning emphasis |

---

## 2. Button Variants (`components/ui/button.jsx`)

Base classes: `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium tracking-normal select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3772ff] disabled:pointer-events-none disabled:opacity-50 tap-feedback`

- **`default`**: `bg-[#3772ff] text-white hover:bg-[#2860e8] shadow-sm hover:shadow active:scale-[0.98]`
- **`secondary`**: `bg-[#e2e8f0] text-[#0f172a] hover:bg-[#cbd5e1] shadow-xs border border-black/5`
- **`dark`**: `bg-[#192433] text-white hover:bg-[#314866] shadow-sm hover:shadow`
- **`outline`**: `border border-[#a8bcd5]/40 bg-white/80 text-[#192433] hover:bg-white hover:border-[#3772ff] hover:text-[#3772ff] shadow-xs`
- **`ghost`**: `text-[#192433] hover:bg-slate-100 hover:text-[#3772ff]`
- **`destructive`**: `bg-red-500 text-white hover:bg-red-600 shadow-sm`
- **`link`**: `text-[#3772ff] underline-offset-4 hover:underline`
- **Sizes**: `default` (`h-9 px-4 py-2 text-sm`), `sm` (`h-8 px-3 text-xs`), `lg` (`h-11 px-6 text-sm sm:text-base`), `icon` (`h-9 w-9 p-0`).

---

## 3. Motion, Micro-Interactions & Keyframes

### Interaction Utilities
- **`.tap-feedback`**: `transition: transform 0.15s ease, filter 0.15s ease;` with `:active { transform: scale(0.96); }`. On mobile (`@media (max-width: 768px)`), set `button, a { touch-action: manipulation; }`.
- **`.kinetic-underline`**: Animated `2px` underline gradient (`#3772ff` → `#0284c7`) scaling from right-origin to left-origin on hover over `0.35s cubic-bezier(0.16, 1, 0.3, 1)`.
- **`.animate-badge-glow`**: 3.5s border/shadow pulse on `rgba(55, 114, 255, 0.25..0.55)`.

### Ambient & Scroll Animations
- **`RevealOnScroll`**: `IntersectionObserver` (`threshold: 0.08`, `rootMargin: '0px 0px 70px 0px'`) transitioning `opacity-0 translate-y-8 scale-[0.98]` → `opacity-100 translate-y-0 scale-100` over `duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]`.
- **`AnimatedCounter`**: `requestAnimationFrame` counter with quartic ease-out (`1 - Math.pow(1 - progress, 4)`), default `1100ms`, wrapped in `font-shackle tracking-tight`.
- **`TypographicRotator`**: Cycles phrases every `3200ms` with `350ms` blur-fade vertical swap (`opacity-0 -translate-y-2 blur-sm scale-95` → `opacity-100 translate-y-0 blur-0 scale-100`) and gradient clip text.
- **CSS Keyframes**:
  - `.animate-float`: `floatSlow` `6s ease-in-out infinite` (`-8px` Y + `1deg` rotation)
  - `.animate-pulse-glow`: `pulseGlow` `3s ease-in-out infinite`
  - `.animate-spin-slow`: `spinSlow` `20s linear infinite` (used on Snowflake icons)
  - `.animate-ripple`: `rippleWave` `4s ease-in-out infinite`
  - `.animate-beam-slide`: `beamSlide` `4.5s cubic-bezier(0.4, 0, 0.2, 1) infinite` (footer top border)
  - `.animate-footer-glow`: `footerAmbientGlow` `7s ease-in-out infinite`

---

## 4. Signature Interactive Components

### `AntigravityBackground`
- Fixed `-z-1` layer with radial gradient `#f4f8fb` → `#eaf2f7` → `#d8e6f0`.
- Three oversized soft CSS radial-gradient orbs (`55vw`, `50vw`, `45vw`, `md:blur-[100px..120px]`) in Powder Blue `#98c1d9`, Light Cyan `#e0fbfc`, and Electric Blue `#3772ff`.
- Optional React Three Fiber `<Canvas>` (guarded by WebGL feature detection, `dpr={isMobile ? 1 : [1, 1.5]}`, `powerPreference: 'low-power'`) rendering floating wireframe/metallic octahedrons (`#98c1d9`, `#accde0`, `#c0d9e8`, `#7d9ac0`, `#5279ab`, `#3772ff`) and subtle `<Sparkles>` (`6` shapes / `35` sparkles on mobile; `16` shapes / `160` sparkles on desktop).

### `CustomCursor`
- Only mounts when `window.matchMedia('(hover: hover) and (pointer: fine)').matches` is true, toggling `body.has-custom-cursor` (which sets `cursor: none !important` on `a`, `button`, `[role="button"]`).
- Renders an `8px` solid `#3772ff` dot (`z-[9999]`) + a `36px` trailing ring (`z-[9998]`, `border-[#3772ff]/40 bg-[#3772ff]/5`) interpolated at `0.18` lerp per `requestAnimationFrame`. On interactive hover, the dot scales to `0` and the ring scales to `1.4`.

### Modals & Overlay Dialogs
- **Backdrop**: `fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#192433]/45 backdrop-blur-sm` (or `bg-black/45..50 backdrop-blur-md`) with `animate-in fade-in duration-200`.
- **Panel**: `w-full max-w-sm..xl max-h-[90vh..92vh] overflow-y-auto rounded-3xl shadow-2xl border border-white/80 animate-in zoom-in-95 duration-200`.
- Click-outside backdrop closes modal; inner panel calls `e.stopPropagation()`.

### Scrollbar Styling
- WebKit scrollbar width/height `6px`, track `#eaf2f7`, thumb `#a8bcd5` (`border-radius: 9999px`), hover `#7d9ac0`.
