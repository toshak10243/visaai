# Existing AbroadOS design system

Phase 2 preserves the current Instrument Sans font, navy primary/sidebar, gold accent, white surfaces and existing semantic colours from `frontend/src/app/globals.css`. The owner explicitly asked to keep existing fonts and colours; the reference does not authorize a rebrand or a white sidebar.

Reuse `workspace.css`: workspace-panel, ws-field, ws-form-grid, ws-button, workspace-alert, progress and empty states. New profile sections share these classes; no component library or chart dependency was added. Profile completion uses genuine persisted records. No decorative graphs, fake counts or eligibility scores.

Labels are linked to inputs; save status is a polite live region. Account dropdown uses native details/summary and links, Escape focus return and outside-pointer dismissal. Compact sidebar preference stores only an expanded/compact string. Mobile uses existing workspace navigation and flexible grids. Full keyboard, contrast and six-viewport visual acceptance remain pending; semantic markup and compilation are not accessibility certification.
