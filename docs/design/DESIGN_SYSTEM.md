# DigiAbroad design system — Phase 6.5

## Official branding decision - 17 December 2026

Public product: **DigiAbroad**. Official domain: **https://digiabroad.com/**. Use approved raster assets in `frontend/public/branding/digiabroad`, preserving aspect ratios, navy/blue and Plus Jakarta Sans. Artwork is raster, not original vector. White backing preserves the dark logo on navy surfaces. Internal database/auth/storage/env identifiers and historical evidence remain compatible. Legal approval, deferred gates and disabled paid generation remain unchanged. No Phase 7 authorization.


16 December 2026. Owner-authorized global UI redesign from `696b228`. This supersedes older Instrument Sans/navy-gold presentation preferences, without changing functionality or previous acceptance/production gates. Owner visual approval is still required. Phase 7 remains on hold.

## Verified reference and typography

The reference was inspected through read-only GitHub API/raw source access after the web viewer could not open its page. Rapid Desk revision **`3829b37ee05614a5602519badb68e523b9283046`**:

- [Admin dashboard](https://github.com/toshak10243/Rapid-Desk/blob/3829b37ee05614a5602519badb68e523b9283046/rapid_desk_frontend/src/pages/admin/Dashboard.jsx) imports **Plus Jakarta Sans**, requesting weights 400/500/600/700/800/900 from Google Fonts. Its dashboard uses compact headings, 14px navigation, 10–12px metadata, inline card/grid styles and Recharts.
- [Root CSS](https://github.com/toshak10243/Rapid-Desk/blob/3829b37ee05614a5602519badb68e523b9283046/rapid_desk_frontend/src/index.css) defines a system-font fallback; the dashboard's font import is the relevant screenshot reference. These are different configurations, not an inferred universal font choice.
- [Admin sidebar](https://github.com/toshak10243/Rapid-Desk/blob/3829b37ee05614a5602519badb68e523b9283046/rapid_desk_frontend/src/components/AdminSidebar.jsx) uses white surfaces, a 280px rail, 14px/600 navigation, 20px icons and gold active states. AbroadOS adopts readable grouping/density with its own blue active state and a narrower rail.
- Package metadata is Create React App with React, inline styles/CSS and chart/icon packages; no Tailwind configuration or shared Button/Card/Table design package was identified in the inspected reference inventory. Reference styles were reviewed rather than importing its dependencies, logos, metrics or business logic. The source's fixed percentage-change examples and overlapping chart labels are not adopted.

AbroadOS selected font: **Plus Jakarta Sans**, self-hosted variable normal font, CSS range 200–800, with `system-ui, -apple-system, sans-serif` fallback. The reference requests 900, but this app does not claim a separate 900-weight face. Font file and [SIL Open Font License](../../frontend/public/fonts/plus-jakarta-sans/OFL.txt) are included from the [Google Fonts source](https://github.com/google/fonts/tree/main/ofl/plusjakartasans). No Google font request occurs at runtime. Old Instrument Sans assets remain for compatibility/history but are no longer the application font or preload. Toasts, logo text, inputs and chart text inherit the selected family.

| Use | Size / weight | Guidance |
| --- | --- | --- |
| Operational page title | 28px desktop, 24px mobile / 750 | One clear page heading; no marketing-sized workspace titles |
| Section heading | 18px / 700 | Meaningful sections, not a card for every sentence |
| Card heading | 15–17px / 600–700 | Keep related action aligned |
| Body / controls | 14px / 400–600 | Line height 1.5–1.7 |
| Labels / secondary actions | 13px / 500–600 | Real labels; placeholders are supplementary |
| Supporting text / table headers | 12px / 400–650 | Readable contrast; never hide important financial information |
| Navigation groups | 11px / 700 | Uppercase only for short group labels |
| Dashboard values | 25–28px / 750 | Tabular numerals; actual records only |

## Tokens and colours

The single Tailwind 4 `@theme` source is `frontend/src/app/globals.css`. Shared components and compatibility styles live in `frontend/src/app/design-system.css`; existing module CSS retains domain layout hooks, not an alternative theme. Do not add module-specific palettes or fonts.

| Token / use | Value |
| --- | --- |
| Primary navy / action surface | `#1B3A6B` — preserves the actual existing AbroadOS brand |
| Primary hover / pressed | `#152D54` / `#10213E` |
| Action blue / hover | `#2563EB` / `#1D4ED8` |
| Workspace / surface / muted surface | `#F5F7FB` / `#FFFFFF` / `#F1F5F9` |
| Main / secondary / muted text | `#0F172A` / `#475569` / `#52627A` |
| Text on brand | `#DBEAFE` or white |
| Border / stronger border | `#E2E8F0` / `#CBD5E1` |
| Success / background | `#047857` / `#F0FDF4` |
| Warning / background | `#92400E` / `#FFFBEB` |
| Error / background | `#B91C1C` / `#FEF2F2` |
| Information / background | `#2563EB` / `#EFF6FF` |
| Focus ring | 2px action blue with visible offset |

Muted text was darkened after measured contrast failure on cool-grey backgrounds. Warning/error foregrounds are darker than the proposed illustrative palette for readable small text. Legacy `accent` utilities alias action blue; gold is retained only in the small existing logo artwork, not primary actions/navigation. Semantic status requires words; green never certifies immigration approval, fund admissibility or document authenticity.

## Layout, components and spacing

- Spacing primitives: 4/8/12/16/20/24/32px, with compact control-specific padding. Standard desktop control minimum 40px; mobile 44px. Avoid oversized pills; control radius 8px, panels 10–12px, badges 5px.
- White 248px sidebar with bounded internal scrolling and anchored account area. Blue active indicator plus explicit `aria-current`; compact desktop width 76px. Every route keeps its role-based visibility and authorization.
- 72px desktop / 64px mobile header, page context, circular avatar/account dropdown and real unread notification indicator. Long account addresses are fully available in the dropdown, with bounded header display.
- Main content owns scrolling inside the fixed viewport shell. Typical padding 28px desktop / 16px mobile, content maximum 1600px. Avoid nested full-page scroll owners and sticky elements outside their container.
- Mobile navigation uses a native modal drawer (keyboard focus contained, Escape/close return focus), plus persistent quick links. Programme primary filters use the same modal pattern on mobile and remain inline on desktop.
- Reusable Button/Card/CardHeading/StatusBadge/Alert/EmptyState primitives live under `components/ui`. Legacy `ws-*`, dashboard, profile, discovery, vault and review classes are styled through the same tokens/adapters to preserve existing event handlers and API contracts.
- Tables use 12px headings, 13px body, tabular numerical values, clear row boundaries and labelled focusable internal scroll regions where wide. Never conceal complete values with no accessible alternative.
- Loading skeletons, existing live save messages, errors and privacy/uncertainty notices remain functional. Buttons expose loading/disabled state without replacing their accessible purpose or adding layout-shifting content.

## Responsive and accessibility standards

Required browser widths: **360, 390, 430, 768, 1024, 1280, 1440, 1920px**. Source breakpoints remain aligned to existing modules; shared shell changes at 760/1024px and dashboard columns at 1200px. Do not assume tablet is desktop with narrower text. Mobile forms stack, tables scroll internally, drawers stay within the viewport and bottom navigation must not cover final actions.

Provide visible focus, associated labels, proper button names, semantic headings, native dialog focus handling, Escape dismissal, status announcements and reduced-motion support. Keep password visibility toggles keyboard-accessible and named. WCAG AA colour contrast is a verification requirement; automated zero findings do not replace manual/assistive-technology acceptance. No colour-only status.

## Charts and data integrity

Preserve existing lightweight SVG/CSS charts; AbroadOS has no installed chart framework to replace unnecessarily. Use the selected font, restrained semantic colours, external readable labels and numerical summaries. Do not copy reference overlapping pie labels or invent statistics, changes, ranks or activity. Empty profiles use a clear setup state instead of decorative empty progress/review charts. Planning counts come from existing user-owned APIs; failed requests remain unavailable, not fabricated zeroes. Original currency, document status and incomplete-rule warnings remain visible.

## Prohibited patterns and future work

No dark theme, glassmorphism, glowing borders, random gradients/pastels, oversized pill actions, unnecessary animation, decorative operational illustrations, fake metrics or new one-off font/colour systems. Future Phases 7–15 must use this design system. Preserve all security/business rules, explicit OCR confirmation, historical data, conservative catalogue/visa outcomes and paid-AI restrictions. Owner visual review precedes the separately planned complete Phase 1–6 functional/integration acceptance cycle.

## Complete brand integration follow-up

Mobile navigation carries the compact mark, loading uses the shared lockup, and planned-service pages inherit the branded role shell. All auth routes (including OTP/reset) inherit the shared branded auth layout. Root metadata includes the approved lockup as Open Graph artwork. See [provider/domain checklist](DIGIABROAD_DOMAIN_CHECKLIST.md); provider branding and DNS changes need separate operator authorization.
