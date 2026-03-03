# Stick UI — Design Document

**Date:** 2026-03-02
**Status:** Approved
**Goal:** Transform Stick.js into a production-ready framework with a copy-paste component ecosystem — the "shadcn/ui for people who don't want React".

---

## 1. Core Improvements (stick.js)

### 1.1 Accessibility (a11y)
- `show`/`hide`/`toggle` auto-manage `aria-expanded` on trigger
- `show-modal`/`close-modal` manage `aria-hidden` + focus trap
- New handler: `set-aria` for arbitrary ARIA attributes
- Tabs helpers with `role="tablist"`, `aria-selected`, `aria-controls`

### 1.2 Transitions
- `data-stick-transition="fade"` — applies enter/exit CSS classes before toggling `hidden`
- Enables smooth animations on show/hide/toggle without custom JS

### 1.3 API Additions
- `Stick.fire(el, 'handler', param)` — invoke handler programmatically
- `Stick.on(event, callback)` — lifecycle hooks (bind, unbind, handler-error)
- `Stick.init()` returns list of bound elements

### 1.4 Robustness
- Error boundary: handler failure doesn't break sibling handlers
- CSP-friendly: no eval or unsafe inline styles
- `data-stick-group="name"` — close others in same group when one opens

### 1.5 Performance
- Lazy binding for hidden/off-viewport elements
- Review MutationObserver batching

---

## 2. Design System — stick-ui.css

### 2.1 Tokens
CSS custom properties with `--stk-` prefix:
- Colors: bg, fg, muted, border, ring, primary, destructive
- Radius: sm (4px), md (8px), lg (12px)
- Spacing: 4px scale (space-1 through space-4+)
- Typography: system-ui stack, mono stack, text-sm/base
- Transitions: duration (150ms), easing (cubic-bezier)

### 2.2 Dark Mode
- Auto via `prefers-color-scheme: dark`
- Override with `data-theme="dark"` or `data-theme="light"`

### 2.3 Classes
- Prefixed: `.stk-dialog`, `.stk-tabs`, `.stk-toast`, etc.
- No bare tag styles — never pollutes user CSS
- Minimal reset scoped to components only

### 2.4 Constraints
- Opt-in: without stick-ui.css, data-stick works identically
- Customizable: override `--stk-primary` to re-theme everything
- Target: < 5KB gzipped for all 15 components

---

## 3. Component Catalog (15 components)

### Tier 1 — HTML + CSS only (no plugin needed)

| # | Component            | Existing handlers used                    |
|---|----------------------|-------------------------------------------|
| 1 | Accordion            | toggle, toggle-class, group               |
| 2 | Tabs                 | show, hide, add-class, remove-class       |
| 3 | Toggle/Switch        | toggle-class, set-aria                    |
| 4 | Notification Banner  | hide, remove                              |
| 5 | Copy Button          | copy, set-text + wait                     |
| 6 | Loading Skeleton     | CSS only, hide when content loads          |

### Tier 2 — Lightweight plugin required

| # | Component    | Plugin            |
|---|-------------|-------------------|
| 7 | Dialog/Modal | focus trap, a11y  |
| 8 | Toast        | position, auto-dismiss, stack |
| 9 | Dropdown     | positioning, click-outside, group |
| 10| Tooltip      | positioning, delay, hover/focus |
| 11| Toggle Group | radio behavior among siblings |

### Tier 3 — Richer plugin logic

| # | Component          | Plugin                           |
|---|--------------------|----------------------------------|
| 12| Command Palette    | fuzzy search, keyboard nav       |
| 13| Data Table         | sort (exists) + filter, paginate |
| 14| Stepper/Wizard     | step state, validation           |
| 15| Search Autocomplete| fetch + dropdown + keyboard      |

### Component Rules
- Each snippet works in isolation
- No hardcoded IDs — use relative selectors (next, parent, closest:)
- Max 15-20 lines of HTML per snippet
- a11y by default: roles, aria-attrs, focus management included

---

## 4. Documentation Site

### Structure
```
docs/
  index.html          — landing + getting started
  components.html     — catalog with all 15 components
  themes.html         — token customization playground
  style.css           — uses stick-ui.css + site styles
```

### Per-component layout
- Live preview (the real component running)
- Tabbed code view: HTML / CSS / Plugin
- Copy button on code blocks
- Variants section
- Props/attributes reference
- Dependency list

### Key differentiator
The preview IS the component. The code you copy is the code running on the page. No simulation, no build step.

Built entirely with Stick.js + stick-ui.css (dogfooding).

---

## 5. Execution Phases

1. **Core hardening** — a11y, transitions, groups, error boundary, Stick.fire()
2. **Design system** — stick-ui.css with tokens, dark mode, .stk-* classes
3. **Tier 1 components** — Accordion, Tabs, Toggle, Notification, Copy Button, Skeleton
4. **Tier 2 plugins + components** — Toast, Dropdown, Tooltip, Dialog, Toggle Group
5. **Tier 3 plugins + components** — Command Palette, Data Table, Stepper, Autocomplete
6. **Docs site** — landing, catalog, themes playground
7. **CLI (future)** — `npx stickjs add dialog` (only if demand validated)

---

## 6. Architecture

```
stick.js              — core library (unchanged scope)
stick-ui/
  stick-ui.css        — design tokens + optional styles
  plugins/            — extra handlers (tooltip, command-palette, etc.)
  components/         — documented HTML snippets
docs/                 — static site built with Stick.js
```

## 7. Philosophy

- HTML is the source of truth
- Zero build, zero bundler, zero npm required
- Opt-in everything: behavior works without CSS, CSS works without plugins
- Copy-paste distribution: Ctrl+C → Ctrl+V → it works
- Accessibility is not optional, it's built into every snippet
