# Rojgar Setu Design System (`DESIGN.md`)

Extracted directly from the Google Stitch HTML exports in `design-preference/` (read-only reference).

---

## 1. Screen-to-File Mapping

| # | Screen Name | Reference File | Route (Target) | Core Components & Layout |
| --- | --- | --- | --- | --- |
| 1 | **Landing & Role Selection** | `design-preference/1._landing_role_selection/code.html` | `/` | Sticky top navbar, live worker status badge, hero display typography, 2-column Role Selection cards (`I Need a Worker` / `I Am Looking for Work`), 5-card `Browse Nearby Trades` strip, 3-column Trust Highlights band, footer |
| 2 | **Auth & Onboarding** | `design-preference/2._auth_onboarding/code.html` | `/auth` | 12-col split layout: left 5-col Deep Slate radar grid value-prop panel, right 7-col auth card with `Log In` / `Create Account` tabs, `Hire Workers` / `Find Work` role pills, form inputs, trade selection chips, expected `₹/day` rate input |
| 3 | **Employer Discovery & Live Radar** | `design-preference/3._employer_discovery_radar/code.html` | `/discover` | Sticky top bar (GPS location pill, search bar, user avatar), filter toolbar (trade chips, 3–10 km radius slider, `Split` / `List` / `Map` toggle), 40/60 split workspace (5-col `WorkerCard` list + 7-col interactive radar map with legend pill & floating preview card) |
| 4 | **Worker Dashboard** | `design-preference/4._worker_dashboard/code.html` | `/worker/dashboard` | Top bar (`Worker Portal` badge, location, avatar), prominent availability banner (`border-l-4 border-l-emerald-green`, large toggle switch, inline `Daily Rate: ₹700/day` edit button), 3 metric cards, 7-col Incoming Hire Requests + 5-col Active Jobs |
| 5 | **Booking & Razorpay Checkout Modal** | `design-preference/5._booking_razorpay_checkout/code.html` | Modal overlay on `/discover` | Fixed dark slate backdrop (`bg-deep-slate/50`), centered `max-w-[480px]` dialog, worker summary header, 1–3 day duration selector cards, start date/time inputs, GPS work address & task description, inset `₹0` commission wage breakdown, full-width primary pay CTA |

---

## 2. Color Palette

> **Single Source of Truth:** Cobalt Blue (`#2563EB`) is the primary brand, radar, and CTA accent across all five Stitch exports.

### Brand & Semantic Palette

| Token | Hex | Usage |
| --- | --- | --- |
| `cobalt-blue` / `light-primary` | `#2563EB` | Primary buttons, active trade/duration selection, links, radar circle & pins, focus rings |
| `cobalt-blue-hover` | `#1D4ED8` | Hover state for primary Cobalt Blue buttons |
| `cobalt-blue-tint` / `light-primary-container` | `#EEF0FF` | Selected duration card fill, trade badge tint, icon container fill |
| `cobalt-blue-border` | `#B4C5FF` | Subtle border on Cobalt Blue tint containers |
| `light-on-primary` | `#FFFFFF` | Text/icons on primary Cobalt Blue backgrounds |
| `light-on-primary-container` | `#00174B` | High-contrast text on primary container |
| `deep-slate` / `light-secondary` | `#0F172A` | Primary headings, secondary CTA buttons (`I Am Looking for Work`, `Navigate`), auth dark panel, inactive map pins |
| `deep-slate-muted` | `#334155` | Hover state for Deep Slate buttons, dark panel dividers |
| `light-secondary-container` | `#F1F5F9` | Subtle badges (`Worker Portal`, trade chips), segmented control track |
| `light-on-secondary` | `#FFFFFF` | Text/icons on Deep Slate backgrounds |
| `light-on-secondary-container` | `#0F172A` | Text on secondary container |
| `emerald-green` | `#16A34A` | Online GPS pulse indicator, availability switch active track, verified icons |
| `light-tertiary` | `#15803D` | Accessible green text/buttons (`Accept Job`, `Verified` badge text, `₹0` commission highlight) |
| `emerald-green-tint` / `light-tertiary-container` | `#ECFDF5` | Verified badge & online banner pill background |
| `emerald-green-border` | `#A7F3D0` | Border for emerald tint badges |
| `light-on-tertiary` | `#FFFFFF` | Text on tertiary green buttons |
| `light-on-tertiary-container` | `#002109` | High-contrast text on tertiary container |

### Neutral Surfaces, Borders & Status

| Token | Hex | Usage |
| --- | --- | --- |
| `canvas-bg` / `light-surface` | `#F8FAFC` | Page canvas background, inset breakdown boxes, form input containers |
| `card-bg` / `light-surface-container-low` | `#FFFFFF` | Cards, sticky header, modal surface, form inputs |
| `light-surface-container` | `#F1F5F9` | Hover fill for tertiary buttons, segmented control track, map land fill |
| `card-border` / `light-surface-container-high` / `light-outline-variant` | `#E2E8F0` | 1px structural card/header/input borders |
| `light-outline` | `#CBD5E1` | Hover borders, muted text on dark panels |
| `light-on-surface` | `#0F172A` | Default surface ink |
| `neutral-text` / `light-on-surface-variant` | `#475569` | Body copy, secondary descriptions, nav links |
| `neutral-subtle` | `#64748B` | Captions, placeholders, `/day` unit suffixes, map road labels |
| `warning-amber` | `#D97706` | Star ratings, pending request notification icon |
| `warning-tint` | `#FEF3C7` | Warning badge fill |
| `light-error` | `#BA1A1A` | Validation / destructive errors |
| `light-on-error` | `#FFFFFF` | Text on error backgrounds |
| `light-error-container` | `#FFDAD6` | Error banner background |
| `light-on-error-container` | `#410002` | Text on error banner |

---

## 3. Typography

### Font Families
- **Display / Headline / Title:** `"Plus Jakarta Sans", sans-serif` (`font-display`, `font-headline`, `font-title`)
- **Body / Label:** `"Instrument Sans", sans-serif` (`font-body`, `font-label`)
- **Monospace:** `"Red Hat Mono", monospace` (`font-mono`)
- **Icons:** `Material Symbols Outlined` (Google Fonts `wght,FILL@100..700,0..1`, `1em` inline-block alignment)
- **Numeric Alignment:** Use `tabular-nums` on all ₹ currency amounts, distances (`1.2 km`), ratings (`4.8`), phone numbers, and counts.

### Type Scale

| Token | Size | Line Height | Letter Spacing | Weight |
| --- | --- | --- | --- | --- |
| `display-lg` | `48px` | `56px` | `-1px` | `800` |
| `display-lg-mobile` | `32px` | `38px` | `-0.5px` | `800` |
| `headline-lg` | `32px` | `40px` | `-0.5px` | `700` |
| `headline-md` | `24px` | `32px` | `-0.25px` | `700` |
| `headline-sm` | `20px` | `28px` | `-0.2px` | `700` |
| `title-lg` | `18px` | `26px` | `0px` | `600` |
| `title-md` | `16px` | `24px` | `0px` | `600` |
| `body-lg` | `16px` | `24px` | `0px` | `400` |
| `body-md` | `14px` | `20px` | `0px` | `400` |
| `body-sm` | `12px` | `16px` | `0.1px` | `400` |
| `label-lg` | `14px` | `20px` | `0.1px` | `600` |
| `label-md` | `12px` | `16px` | `0.25px` | `600` |
| `label-sm` | `11px` | `14px` | `0.3px` | `600` |
| `mono-md` | `13px` | `18px` | `0px` | `500` |

---

## 4. Layout, Radii, Spacing & Elevation

### Border Radii
- `sm`: `4px` (tabs, nested segmented items)
- `DEFAULT`: `8px` (buttons, inputs, brand icon box, inline description boxes)
- `md`: `12px` (cards, role cards, breakdown boxes, icon containers)
- `lg`: `16px` (auth form card, map container, checkout modal)
- `xl`: `24px`
- `full`: `9999px` (chips, pills, avatars, online toggle switch, close icon button)

### Spacing Tokens
- `gutter-xs`: `4px`
- `gutter-sm`: `8px`
- `gutter-md`: `16px`
- `gutter-lg`: `24px`
- `gutter-xl`: `32px`
- `section`: `48px`
- `page-margin`: `24px`

### Elevation & Shadows
Rojgar Setu uses a **border-first flat surface hierarchy** (`bg-card-bg border border-card-border`), reserving shadows strictly for floating map overlays and modals:
- Standard cards / headers: `border border-card-border` (no drop shadow; `border-2 border-cobalt-blue` when active/selected)
- Availability toggle knob: `shadow`
- Map legend pill: `shadow-sm`
- Map worker price pins: `shadow-md`
- Floating map worker preview card: `shadow-lg`
- Checkout modal dialog: `shadow-2xl` over `bg-deep-slate/50`

### Motion Tokens
- `state-change`: `100ms ease-out` (button hovers, chip toggles, toggle switches)
- `surface-enter`: `200ms cubic-bezier(0.2, 0, 0, 1)`
- `surface-exit`: `150ms cubic-bezier(0.3, 0, 1, 1)`

---

## 5. Component Variants

1. **Primary Button (`button-primary` / `button-nav-primary`):** `rounded bg-light-primary text-light-on-primary hover:bg-cobalt-blue-hover font-label text-label-lg focus-visible:ring-2 focus-visible:ring-cobalt-blue transition-colors duration-state-change`
2. **Secondary Button (`button-secondary`):** `rounded bg-deep-slate text-light-on-secondary hover:bg-deep-slate-muted font-label text-label-lg focus-visible:ring-2 focus-visible:ring-deep-slate`
3. **Tertiary / Outline Button (`button-tertiary`):** `rounded bg-card-bg border border-card-border text-deep-slate hover:bg-light-surface-container font-label text-label-lg`
4. **Accept / Success Button:** `rounded bg-light-tertiary text-light-on-tertiary hover:bg-emerald-green font-label text-label-lg`
5. **Icon Close Button (`button-icon`):** `w-8 h-8 rounded-full bg-canvas-bg border border-card-border text-neutral-text hover:text-deep-slate`
6. **Filter / Trade Chip (`chip-action` / `chip-filter-active`):**
   - Inactive: `px-3.5 py-1.5 rounded-full bg-card-bg border border-card-border text-neutral-text hover:border-deep-slate font-label text-label-md`
   - Active: `px-3.5 py-1.5 rounded-full bg-light-primary text-light-on-primary border border-light-primary font-label text-label-md`
7. **Status Badges (`badge-success`):** `px-2 py-0.5 rounded-full bg-emerald-green-tint border border-emerald-green-border text-light-tertiary font-label text-label-sm`
8. **Input Fields (`input-field-text`, `input-field-icon`, `input-field-rate`):** `rounded border border-card-border bg-card-bg px-3 py-2.5 text-body-md text-deep-slate placeholder:text-neutral-subtle focus:border-cobalt-blue focus:ring-1 focus:ring-cobalt-blue`
9. **Action / Metric Cards (`card-action`, `card-elevated`):** `bg-card-bg border border-card-border rounded-md p-gutter-md` (or `p-gutter-lg`), transitioning to `border-2 border-cobalt-blue` when highlighted.
