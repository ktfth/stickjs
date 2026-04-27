# Changelog

All notable changes to Stick.js will be documented here.

## v3.0.5

- Improved documentation with a11y and minor version bump.

## v3.0.4 — fetch-json, then chains, cross-element interpolation, dark mode

### New features (stick.js)

- **`fetch-json` handler** — GET URL, parse JSON, map fields to DOM elements via `data-stick-map="#sel:Field, …"`
- **`data-stick-then`** — post-fetch action chain: `"handler:target:param, …"` executes sequentially after fetch/fetch-json succeeds
- **Cross-element interpolation `{{#sel.prop}}`** — resolve values from any element on the page (e.g. `{{#filtro.value}}`)
- **`data-stick-accept="json"` + `data-stick-template`** — parse fetch response as JSON array, clone `<template>` per item with `{{field}}` interpolation
- **`data-stick-state-loading/done/error`** — lifecycle state actions during fetch: `"add-class:loading:#container, disable:#btn"` etc.

### New features (stick-ui.css)

- **Dark mode** — `--sui-*` custom properties with `prefers-color-scheme` and `data-theme="dark"` support; `--stk-*` backward-compatible aliases
- **Generic `.btn` / `.btn-primary` / `.btn-danger`** classes — non-prefixed aliases for quick prototyping
- **Badge** (`.badge`, `.stk-badge`) — info/success/warning/danger variants
- **Alert** (`.alert`, `.stk-alert`) — success/danger/warning/info with left-border accent
- **Form group** (`.form-group`, `.stk-form-group`) — label + input layout with dark mode support
- **Section header** (`.section-header`, `.stk-section-header`) — title + action bar with border
- **Generic `dialog`** base styles — centering, backdrop, animation
- **Generic form hover/focus** — dark-safe `input:hover`, `select:hover`, `textarea:hover`

### Bug fixes (stick-ui.css)

- Table row hover no longer darkens text in dark mode
- Button hover states preserve text color
- `.stk-btn-primary:hover` / `.stk-btn-destructive:hover` explicitly set color
- Focus ring `box-shadow` uses `var(--sui-ring-shadow)` instead of hardcoded rgba

### CLI & Infrastructure

- **CLI** — `npx stickjs add <component>` copies component files to `./stick-ui/` (shadcn/ui-style)
- **`npx stickjs list`** — list all 15 available components
- **`npx stickjs add --all`** — add all components at once
- **`--force` flag** — overwrite existing files
- **CDN** — all files available via jsdelivr and unpkg after npm publish
- **Release script** — `npm run release` minifies, publishes to npm, and deploys docs to Vercel
- Vercel deployment for documentation site (`docs/vercel.json`)
- `bin/registry.json` component manifest
- `bin/stickjs.js` zero-dependency CLI (Node built-ins only)

## v3.0.0 — core hardening + a11y + transitions

### New features

- **Error boundary** — handler failures are caught and logged; one failing handler no longer breaks siblings on the same element
- **`Stick.fire(el, handler, param?)`** — invoke any handler programmatically without events (chainable)
- **`Stick.on(event, fn)`** — lifecycle hooks for `bind` and `unbind` events (chainable)
- **`data-stick-group="name"`** — mutual exclusivity: `show`/`toggle`/`show-modal` hides others in the same group
- **`data-stick-transition="name"`** — CSS enter/leave transitions: adds `name-enter-active` / `name-leave-active` classes with automatic cleanup
- **`set-aria` handler** — set ARIA attributes declaratively, auto-prefixes `aria-`
- **`toggle-aria` handler** — flip ARIA boolean attributes (`true` ↔ `false`)

### Improvements

- `show`/`hide`/`toggle` auto-manage `aria-expanded` on trigger element
- All handler invocations wrapped in try/catch (error boundary)

## [2.9.0] — 2026-02-19

### Added (iter 20)

- `clone-template` now resolves `{{tokens}}` from the trigger element inside cloned text nodes and attributes — dynamic list generation fully declarative
- `sort` handler — sort `target.children` alphabetically by textContent (default) or any `data-*`/attribute key (numeric-aware)
- `count` handler — set `target.textContent` to count of elements matching CSS selector param, or `target.children.length` when param is empty
- `data-stick-swap` now accepts `"prepend"` (alias for `afterbegin`) and `"append"` (alias for `beforeend`) for more natural naming
- 6 new browser tests

## [2.8.0] — 2026-02-19

### Added (iter 19)

- `data-stick-delegate="selector"` — event delegation: attach one listener to a container, fire for matching descendants. `el` in the handler is the matched child. Relative targets (`parent`, `next`, `closest:`) resolve from the matched child.
- `{{url:key}}` interpolation — reads `URLSearchParams` from the current page URL at event time
- `scroll-top` handler — `window.scrollTo({ top: 0, behavior: 'smooth' })` — back-to-top in one attribute
- 9 new browser tests

## [2.7.0] — 2026-02-19

### Added (iter 18)

- `parse()` shorthand — `"event:handler"` (no trailing colon) now valid; trailing colon remains optional
- `watch` synthetic event — fires immediately on bind, then on every attribute mutation of `el` (MutationObserver)
- `select` handler — `target.select()` — focus and select all text in an input/textarea
- `history-push` handler — `window.history.pushState({}, '', param)` — update URL without page reload
- 8 new browser tests covering all new features

## [2.6.0] — 2026-02-20

### Added (iter 17)

- `{{chars}}` interpolation — `el.value.length` (character counter for inputs/textareas)
- `Stick.debug(true?)` — enable verbose console logging (bind + fire events); chainable
- Comprehensive demo rewrite (`index.html`) — 16 sections covering every major feature:
  tabs with siblings, native dialog, checkboxes, counters, clone-template,
  animate, store+ready, dispatch, plugin system, multi-target, intersect, observe()
- 4 new browser tests for `{{chars}}` and `Stick.debug()`

## [2.5.0] — 2026-02-20

### Added (iter 16)

- `Stick.use(plugin)` — plugin system: fn(stick) | { install } | { name: fn, … }
- `Stick.unbind(el)` — remove all listeners from el, clear data-stick-bound (enables clean SPA unmount)
- `{{index}}` interpolation — element's position among parent's children (0-based)
- `{{length}}` interpolation — `el.children.length`
- `{{attr}}` interpolation — any attribute via `el.getAttribute(attr)` (always worked, now documented)
- Updated `stick.d.ts` — full TypeScript coverage: `StickPlugin`, `StickSyntheticEvent`, `use`, `unbind`
- Internal: `listenerMap` WeakMap tracks attached listeners for `unbind` cleanup
- 12 new browser tests

## [2.4.0] — 2026-02-20

### Added (iter 15)

- Multi-target support: `"siblings"` and `"all:sel"` target keywords — handler called once per matched element
- `ready` synthetic event — fires immediately on `bind()`, before any user interaction
- `animate` handler — adds CSS class, auto-removes after `animationend`
- Internal: `resolveTarget` → `resolveTargets` (returns array); enables true multi-target dispatch
- 8 new browser tests (siblings, all:, ready, animate)

## [2.3.0] — 2026-02-20

### Added (iter 14)

- `toggle-attr` handler — toggle attribute presence (great for `open`, `disabled`, `aria-expanded`)
- `clone-template` handler — clone `<template>` content into target; auto-binds new elements
- `data-stick-prevent` modifier — always call `event.preventDefault()` (saves a stacked slot on forms)
- `data-stick-stop` modifier — always call `event.stopPropagation()`
- `"self"` target keyword — explicit self-reference in `data-stick-target`
- `Stick.remove(name)` API — unregister a handler, chainable
- 10 new browser tests

## [2.2.0] — 2026-02-20

### Added (iter 13)

- `data-stick-key="Enter"` modifier — filter keyboard events by key name (comma-separated)
- `open` handler — `window.open(param, '_blank', 'noopener')`
- `back` / `forward` handlers — history navigation
- `show-modal` / `close-modal` handlers — native `<dialog>` support
- 10 new browser tests

## [2.1.0] — 2026-02-20

### Added (iter 12)

- `check`, `uncheck`, `toggle-check` handlers — checkbox control
- `increment`, `decrement` handlers — counter mutation on text/input targets (optional step param)
- `set-data` handler — `target.dataset[key] = value` (param: `"key:value"`)
- `data-stick-passive` modifier — `addEventListener` with `passive: true` (performance for scroll/touch)
- `data-stick-capture` modifier — `addEventListener` with `capture: true`
- 13 new browser tests covering all new handlers and modifiers

## [2.0.0] — 2026-02-20

Complete rewrite. Zero dependencies. Vanilla JS.

### Added

- `data-stick="event:handler:param"` core syntax
- `data-stick-target` — apply handler to another element
- Relative targets: `"next"`, `"prev"`, `"parent"`, `"closest:sel"`
- `data-stick-2/3/4/5` — stack multiple behaviors on one element
- `data-stick-target-2/3/4/5` — per-slot targets for stacked behaviors
- `data-stick-once` — remove listener after first fire
- `data-stick-debounce="ms"` — debounce handler
- `data-stick-throttle="ms"` — throttle handler
- `data-stick-confirm="msg"` — window.confirm gate
- `data-stick-bound` attribute — prevents double-binding; remove to rebind
- `{{value}}`, `{{text}}`, `{{id}}`, `{{checked}}`, `{{data-*}}` param interpolation
- `intersect` synthetic event (IntersectionObserver)
- `Stick.observe()` — MutationObserver auto-bind
- `Stick.version`, `Stick.handlers`, `Stick.parse()`, `Stick.bind()`
- UMD wrapper — works as `<script>`, `require()`, or `import`
- TypeScript types (`stick.d.ts`)
- `llms.txt` — machine-readable API reference for LLMs

### Built-in handlers (40)

`show`, `hide`, `toggle`, `add-class`, `remove-class`, `toggle-class`,
`set-text`, `set-html`, `set-value`, `clear`, `set-attr`, `remove-attr`,
`set-style`, `focus`, `scroll-to`, `copy`, `navigate`, `reload`, `print`,
`submit`, `reset`, `prevent`, `stop`, `dispatch`, `emit`, `remove`,
`disable`, `enable`, `store`, `restore`, `fetch`, `log`, `alert`, `wait`

### fetch handler options

- `data-stick-method` — HTTP method (default: GET)
- `data-stick-swap` — insertion mode (innerHTML, outerHTML, beforeend, …)
- `data-stick-loading` — button label while in-flight
- `data-stick-headers` — JSON string of fetch headers
- `data-stick-json` — JSON body template with interpolation (auto-sets Content-Type)
- `data-stick-error` — element to display fetch errors

### Removed

- jQuery dependency
- Old `$.handler:param` syntax
- `build/` directory (Ant/Java build tools)
- All HTML5 Boilerplate scaffolding

## [1.x] — 2011

Original experimental release. jQuery-based.
Syntax: `data-stick="$.handler:param"`. Handlers: alert, confirm, log, validate.
