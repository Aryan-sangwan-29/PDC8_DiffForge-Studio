# DiffForge Studio

Multi-page, zero-dependency static code comparison, pattern detection, and risk audit workspace.

## Pages
- `index.html`: Workspace Sign In (entry gate)
- `studio.html`: Full Studio (pattern detection, line diff, error/indentation/logic audit, saved history)
- `compare.html`: Dedicated multi-language diff comparator
- `inspector.html`: Pattern & logic diagnostics
- `history.html`: Saved audit history with JSON export/import & clear

## Conventions
- Separate HTML, CSS, and JS files across pages and modules.
- No hyphens in HTML `class` or `id` attributes.
- Light/Dark theme toggle persisted in `localStorage`.
