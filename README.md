# DiffForge Studio

A zero-dependency, multi-page static web application for multi-language code comparison, pattern-based language detection, static error/logic auditing, coder-level evaluation, and safe auto-fix patching.

Built with separated HTML, CSS, and JavaScript modules — no frameworks, no build step, and configured for direct hosting on **Vercel**.

## Live Demo

- **Vercel URL**: Add your deployed project URL here after the first build.
- **Repository**: `https://github.com/Aryan-sangwan-29/PDC8_DiffForge-Studio`

## Features

- **Workspace Sign In (`index.html`)**: Entry gate with session persistence (`localStorage`) and a global Light/Dark theme toggle.
- **Code Studio (`studio.html`)**: Single-snippet analysis workspace that runs strictly on button click (`Run Audit`) to output:
  - Pattern-based language detection with confidence percentage (strips string/template literals before matching HTML rules).
  - **Score Analyser (`0–100`)**: Formula breakdown combining identifier naming, function usage/patterns, and error/warning penalties to classify code as `Beginner`, `Intermediate`, or `Pro`.
  - **Good Points & Limitations**: Separate structured cards showing detected strengths and honest static-analysis caveats.
  - **Auto-Fix Patch Preview**: `Preview Fixes` generates a line-by-line before/after diff for trailing whitespace, loose equality (`==` → `===`), and Python mutable defaults (`[]`/`{}` → `None`); `Apply Fixes` writes changes only when explicitly clicked.
  - **Errors, Logic & Style Diagnostics**: Flags syntax errors (including `new Function()` checks for JavaScript and `JSON.parse()` for JSON), `TypeError` risks, indentation/tab mixes, division by zero, off-by-one loops, mutable defaults, unreachable code, and bracket mismatches.
- **Diff Comparator (`compare.html`)**: Dedicated LCS-based line-by-line diff comparator with trailing-space trimming (button-click driven).
- **Pattern & Logic Inspector (`inspector.html`)**: Focused single-snippet diagnostic scanner (button-click driven).
- **Audit History (`history.html`)**: Saved audit records in `localStorage` with text search, language/level filters (`Pro`, `Intermediate`, `Beginner`, `Errors Only`), JSON export, and deduplicated JSON import.

## Project Structure

```text
DiffForge_Studio/
├── vercel.json
├── README.md
├── index.html          # Workspace Sign In
├── studio.html         # Single-snippet Studio, Score Analyser, Patch Preview
├── compare.html        # Multi-language Diff Comparator
├── inspector.html      # Pattern & Logic Diagnostics
├── history.html        # Saved Audits, Search/Filter, JSON Import/Export
├── css/
│   └── theme.css       # CSS variable Light/Dark editorial theme
└── js/
    ├── theme.js        # Theme persistence & session guard
    ├── detector.js     # Regex + string-stripped language detector
    ├── analyzer.js     # Static syntax, type, indentation & logic checks
    ├── levelEvaluator.js # Naming/function scoring & breakdown generator
    ├── patcher.js      # Non-destructive auto-fix patch builder
    ├── diffEngine.js   # LCS line-by-line diff engine
    └── pages.js        # Page controllers & history import/filter logic


## Tech Stack

- **Frontend:** HTML5, CSS3 (CSS Custom Properties / Variables for Light & Dark theme), Vanilla JavaScript (ES6+)
- **Storage & State:** Browser `localStorage` (session auth, theme preference, audit history records)
- **Built-in Browser APIs:** `FileReader` (JSON import), `Blob` & `URL.createObjectURL` (JSON export), `JSON.parse()` (JSON validation), `new Function()` (JavaScript syntax checking)
- **Dependencies:** Zero external libraries, zero frameworks, zero build step
- **Hosting & Deployment:** Vercel (static hosting via `vercel.json` rewrites & cache headers)
- **Version Control:** Git & GitHub

## Modules Used

Each module lives as a separate, self-contained file under `js/` and exposes a clean global namespace:

- **`js/theme.js`**: Light/Dark theme persistence (`localStorage`), session guard (`requireAuth()`), and logout handling.
- **`js/detector.js` (`window.DiffDetector`)**: Regex- and weight-based language detection across Python, JavaScript, TypeScript, C/C++, Java, SQL, HTML, and JSON (strips string/template literals before matching HTML rules).
- **`js/analyzer.js` (`window.CodeAnalyzer`)**: Static syntax, `TypeError` risk, indentation/tab mix, bracket balance, division-by-zero, and logic bug checks.
- **`js/levelEvaluator.js` (`window.CoderLevelEvaluator`)**: Scores identifier naming, function usage/patterns, and error penalties (`0–100`) to assign `Beginner` / `Intermediate` / `Pro` along with Good Points, Limitations, and formula breakdown.
- **`js/patcher.js` (`window.CodePatcher`)**: Builds non-destructive before/after auto-fix patch previews (trailing whitespace trim, `==` → `===`, Python mutable default `[]`/`{}` → `None`).
- **`js/diffEngine.js` (`window.DiffEngine`)**: Dynamic programming (LCS) line-by-line diff engine with optional trailing-space trimming and blank-line skipping.
- **`js/pages.js` (`window.DiffPages`)**: Button-click-driven controllers for `studio.html`, `compare.html`, `inspector.html`, and `history.html` (rendering, history search/filter, deduplicated JSON import/export).