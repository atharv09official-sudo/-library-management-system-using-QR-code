# Layout Patterns & Responsive Architecture

Blueprint for AqvaFusion's four primary route shells, grid systems, and mobile/desktop adaptation rules.

## 1. Global Viewport & Overflow Rules

- Root wrappers (`html`, `body`, `#root`) enforce `overflow-x: hidden; width: 100%;` and `min-height: 100dvh`.
- Safe-area helpers for notched mobile devices:
  - `.pb-safe`: `padding-bottom: max(0.75rem, env(safe-area-inset-bottom))`
  - `.pt-safe`: `padding-top: max(0.75rem, env(safe-area-inset-top))`
- Route-level lazy loading via `React.lazy` + `<Suspense fallback={<PageFallback />}>` rendering a centered `#eaf2f7` screen with a `w-8 h-8 rounded-full border-2 border-[#3772ff]/20 border-t-[#3772ff] animate-spin` spinner.

---

## 2. Shell A: Public Marketing Layout (`PublicLayout` + `Landing`)

Used for public landing pages (`/`).

- **Wrapper**: `min-h-screen bg-[#eaf2f7] text-[#192433] font-sans selection:bg-[#3772ff]/20 flex flex-col overflow-x-hidden`
- **Fixed Top Navbar**:
  - `fixed top-0 left-0 w-full z-50 border-b border-[#a8bcd5]/30 bg-white/80 backdrop-blur-xl px-4 sm:px-6 py-3`
  - Inner container `max-w-7xl mx-auto flex items-center justify-between`
  - **Left**: `w-9 h-9 rounded-xl` logo tile + `font-orange text-2xl` wordmark (`Aqva` + `<span className="text-[#3772ff]">Fusion</span>`)
  - **Center (`hidden md:flex`)**: Section anchor links with bottom animated underline (`after:h-0.5 after:bg-[#3772ff]`)
  - **Right (`hidden md:flex`)**: Secondary neutral pill, dark gradient quick-action button, white outline button
  - **Mobile (`md:hidden`)**: Compact quick triggers + hamburger toggle opening an inline slide-down drawer (`animate-in fade-in slide-in-from-top-2 duration-200`) with 2-column CTA grid
- **Top Scroll Progress Bar**: `fixed top-0 left-0 w-full h-[2.5px] z-[60]` driven by `requestAnimationFrame` `scaleX()` with gradient `from-[#38bdf8] via-[#3772ff] to-[#818cf8]`.
- **Hero Section**:
  - `pt-20 sm:pt-24 lg:pt-28 pb-12 sm:pb-16 px-4 sm:px-6 max-w-7xl mx-auto`
  - 12-column asymmetric split: `grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center`
  - Left (`lg:col-span-7`): Status pill badge → `h1` (`font-orange`) + `TypographicRotator` → sub-headline (`max-w-xl`) → CTA row (`flex-col sm:flex-row`)
  - Right (`lg:col-span-5`): Ambient glow behind a `max-w-[280px] sm:max-w-[320px] rounded-3xl glass-card p-3` card framing an `aspect-[3/4]` visual with floating dark telemetry chips (`bg-black/60..70 backdrop-blur-md..xl`)
- **Stats Strip**: `max-w-6xl mx-auto px-4 mb-16` → `glass-card rounded-2xl p-6 sm:p-8 grid grid-cols-2 lg:grid-cols-4 gap-6`
- **Workflow / Pipeline Grid**: `max-w-7xl mx-auto px-4 py-14` → `grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4` with staggered `RevealOnScroll` (`delay={idx * 90}`)
- **Feature Showcase Split**: `grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8` using `rounded-3xl p-5 sm:p-8 glass-card` with `aspect-[4/3]` media headers and 2-column spec footers
- **Revealing Dark Footer**:
  - `bg-[#070b14] pt-14 sm:pt-16 pb-10 sm:pb-12 border-t border-[#1e293b]/80 text-white`
  - Features a 2px sliding cyan laser beam along the top edge (`animate-beam-slide`), centered ambient blue blur orb (`animate-footer-glow`), `md:grid-cols-12` (5-col brand + 7-col 2-column link lists), and bottom bar with monospace hardware pill.

---

## 3. Shell B: Authentication Layout (`Login`)

Used for `/login` and onboarding gates.

- **Canvas**: `relative flex min-h-screen items-center justify-center overflow-x-hidden bg-[#eaf2f7] px-4 py-8` over `<AntigravityBackground />`
- **Column Width**: `w-full max-w-[360px] sm:max-w-[420px] flex-col`
- **Structure**:
  1. Compact return link (`text-xs font-bold uppercase tracking-wider text-[#5279ab]`)
  2. Optional dark gradient quick-access hero banner (`rounded-3xl bg-gradient-to-r from-[#192433] via-[#243b55] to-[#192433] p-4 border-[#3772ff]/40`)
  3. Frosted main card (`rounded-3xl border border-white/80 bg-white/90 p-5 sm:p-8 shadow-2xl shadow-[#3d5a80]/10 backdrop-blur-2xl`)
  4. Segmented 2-tab switcher (`grid-cols-2 gap-1 rounded-2xl border border-[#d5e6f0] bg-[#eaf2f7] p-1 shadow-inner`; active tab `bg-white text-[#3772ff] shadow-sm font-extrabold`)
  5. Inputs with leading icon (`h-12 bg-[#f7fafc] border border-[#a8bcd5]/40 rounded-xl pl-11 pr-4 text-base sm:text-sm`) — `text-base` on mobile prevents iOS Safari auto-zoom on focus.

---

## 4. Shell C: Admin / Fleet Portal (`AdminLayout` + Subpages)

Used for `/admin/*` multi-route management consoles.

- **Flex Frame**: `min-h-screen bg-[#eaf2f7] text-[#314866] font-sans flex`
- **Desktop Sidebar (`hidden md:flex`)**:
  - Fixed width `w-64 border-r border-[#a8bcd5]/20 bg-white/80 backdrop-blur-xl flex-col shrink-0`
  - **Header (`h-16 md:h-20`)**: Logo + brand wordmark + role tag
  - **Nav (`flex-1 py-6 px-4 space-y-1.5`)**: Overline label (`text-[10px] font-bold text-[#5279ab] uppercase tracking-widest`) + `rounded-xl px-3 py-2.5` links (active: `bg-[#3772ff]/10 text-[#3772ff] font-bold shadow-xs`)
  - **Sidebar Footer (`bg-slate-50/70 p-4 border-t border-[#a8bcd5]/20`)**: Profile pill card, quick action button, red sign-out button
- **Mobile Sidebar Drawer (`md:hidden`)**:
  - Backdrop `fixed inset-0 z-40 bg-[#192433]/40 backdrop-blur-sm`
  - Drawer `fixed top-0 left-0 h-full w-72 z-50 bg-white shadow-2xl transition-transform duration-300`
- **Main Column (`flex-1 flex flex-col min-w-0`)**:
  - **Mobile Top Header (`md:hidden h-14`)**: Hamburger button + centered brand + avatar trigger
  - **Desktop Sticky Header (`hidden md:flex h-16 sticky top-0 z-30`)**: `bg-white/70 backdrop-blur-xl border-b border-[#a8bcd5]/20 px-6` with live pulsing emerald status dot + route title on left, interactive user pill + logout button on right
  - **Content Area**: `p-3 sm:p-4 lg:p-6 max-w-7xl mx-auto`
- **Dashboard KPI Grid**: `grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4`, each card `min-h-[142px] rounded-2xl bg-white/80 backdrop-blur-xl p-4 sm:p-5` with soft tinted gradient overlay and hover lift (`hover:-translate-y-1`).
- **Responsive Data Ledger (`Transactions` pattern)**:
  - Mobile (`block sm:hidden`): Stacked `.glass-card rounded-2xl p-4 space-y-2.5` cards
  - Desktop (`hidden sm:block`): `border border-[#a8bcd5]/20 rounded-2xl overflow-hidden bg-white/70 backdrop-blur-md` table with `#eaf2f7/60` header row

---

## 5. Shell D: End-User Console (`UserDashboard`)

Used for single-focus user telemetry & device control (`/dashboard`).

- **Sticky Header**: `border-b border-[#a8bcd5]/25 px-4 sm:px-6 py-3 bg-white/80 backdrop-blur-xl sticky top-0 z-40 shadow-sm`
- **Ambient Backdrop**: Two fixed non-interactive blur orbs (`#98c1d9/15` top-right `450px`, `#e0fbfc/20` bottom-left `400px`)
- **Container**: `max-w-6xl mx-auto p-3 sm:p-5 lg:p-6 space-y-4 sm:space-y-6`
- **Vertical Stack**:
  1. **Hero Profile Card** (`.glass-card rounded-2xl p-4 sm:p-6`): Avatar (`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl`) + greeting/identity + live status badge + 4-column quick metric sub-grid (`grid-cols-2 sm:grid-cols-4 gap-2.5`)
  2. **Primary Interactive Control Widget**: Full-width interactive dial/thermostat card (`grid-cols-1 lg:grid-cols-12`)
  3. **Bottom Split (`grid-cols-1 lg:grid-cols-12 gap-4`)**: Left 5 cols for subsystem status list (`space-y-2.5`), Right 7 cols for `grid-cols-1 sm:grid-cols-2` Chart.js doughnut cards (`cutout: '76%'`).
