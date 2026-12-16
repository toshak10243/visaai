# Component guidelines

## Permanent product identity - 17 December 2026

The public product is **DigiAbroad**, official domain **https://digiabroad.com/**. Follow the approved raster brand kit and `docs/design/DESIGN_SYSTEM.md` (relative links may vary by document). Preserve Plus Jakarta Sans, navy #1B3A6B, action blue #2563EB and the existing enterprise light UI. Historical AbroadOS names and internal database/auth/encryption/env/storage/OAuth identifiers remain compatible, not blindly renamed. All deferred research and production gates remain open; paid external AI remains disabled. Phase 7 waits for its owner master prompt.


Use [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) as the presentation source of truth. These rules apply to existing and future student, admin, consultant and public screens; they grant no authority to add future module behaviour.

## Shared components

Import from `@/components/ui`:

```tsx
<Button type="submit" loading={saving}>Save changes</Button>
<Button variant="secondary" onClick={onCancel}>Cancel</Button>
<Button variant="destructive" onClick={requestDelete}>Delete document</Button>
<Card><CardHeading title="Funding sources" description="Keep each asset separate." /></Card>
<StatusBadge tone="warning">Manual review required</StatusBadge>
<Alert tone="info">Declared funds are not necessarily acceptable evidence.</Alert>
<EmptyState title="No saved programmes" action={<Link href="/universities">Explore programmes</Link>}>
  Save verified options to compare them here.
</EmptyState>
```

Button defaults to `type="button"`; submit is explicit. Variants: primary, secondary, outline, ghost, destructive, text; `size="icon"` requires an accessible label. Preserve text while loading, use `aria-busy`, disable repeat submission where appropriate, and keep visible focus. Native anchors/Next Link remain anchors for navigation, styled with established action classes rather than nesting links in buttons. The existing Heroicons outline set and navigation SVGs share approximately 1.75 stroke and 18–20px size; no extra icon dependency.

Card is a semantic section: provide a heading where meaningful. Do not create nested panels merely to style each value. CardHeading aligns heading/description and an optional real action. StatusBadge tone communicates only the labelled workflow status; do not turn a confirmed extraction or declared funding amount into an approval badge. Alert errors announce through `role="alert"`; normal guidance should not repeatedly interrupt screen readers.

Existing `ws-button`, `workspace-panel`, `ws-tag`, form, discovery and document classes use shared compatibility styles. Migrate to primitives when changing a component; do not rewrite business logic just to change a CSS class. New modules must not introduce competing reset/theme files.

## Forms, feedback and actions

Labels go above inputs except checkbox/radio rows. Associate `htmlFor`/`id` or valid implicit labels; never use only placeholders. Use error text linked with `aria-describedby` and `aria-invalid`. Keep required/optional meaning clear. Preserve current validation, legal consent (unchecked and mandatory where required), autosave/version conflicts and security conditions. Password visibility controls need explicit dynamic labels and keyboard access.

Standard control height 40px, mobile minimum 44px. Textareas contain long text/structured corrections; never compress full summaries into single-line inputs. Group related fields, maintain a single-column mobile layout and keep save/previous/next actions reachable. Loading/failure/empty/permission states must retain useful information and recovery routes. A failed data request is not zero successful records.

## Navigation and dialogs

Keep role-aware groups/current-route indicators and future routes already present in the workspace. Navigation does not grant authorization. Sidebar collapse persists only presentation preferences. Use the shared native dialog patterns for mobile navigation and `ResponsiveFilters` for programme filters. Native dialogs contain keyboard focus and support Escape; restore focus to their trigger on close. Use a visible close/done action and a labelled heading, contain overflow and respect the safe area. Account menus retain profile/settings/security/logout, keyboard dismissal and outside-click handling. Notifications show actual unread counts only.

## Tables, evidence and financial information

Use headings/captions and column labels; align comparable numbers with tabular numerals and right alignment where appropriate. Keep original currencies/periods and source/unknown/manual distinctions. Place wide tables inside a bounded overflow region with `tabIndex={0}` and a meaningful accessible name; do not allow the whole page to scroll horizontally. Preserve complete values through wrapping, details or accessible full-value views.

OCR desktop review retains its original-document pane while scrolling structured results; narrow layouts stack and avoid broken sticky previews. Source evidence, alternative candidates, corrections, confirmation and history remain distinct. An upload/clean scan/extraction is not authenticity certification. No automatic confirmation/profile reconciliation is authorized by redesign.

Financial summaries must separately label estimated cost, published requirement, declared funds, document-supported funds and amounts requiring review. Preserve unsupported-country/FX warnings. Do not change arithmetic, use colour as acceptance or imply official visa approval.

## Charts and verification

Use existing chart primitives, inherited typography, readable labels and numerical alternatives. Empty datasets need setup/empty states; no invented percentages or trend arrows. Chart legends must not overlap content.

Verify source/build/lint, then actual routes and interactions at all eight documented widths. Use synthetic local accounts and private ignored screenshots. Check console/hydration/server errors, heading/action visibility, dialogs, keyboard/focus return, forms and scoped axe. Record automated incomplete checks explicitly; manual approval and assistive-technology/physical-device testing remain separate. Do not rerun paid generation, expose owner documents or close old production gates as part of visual work.
