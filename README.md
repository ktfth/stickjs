# Stick.js

Declarative behavior for HTML elements. Zero dependencies, ~180 lines of vanilla JS.

Drop in one `<script>` and annotate your HTML — no JavaScript glue required for the most common UI interactions.

## Install



**Script tag:**
```html
<script src="stick.js"></script>
```

**npm:**
```bash
npm install stickjs
```

## Syntax

```
data-stick="event:handler:param"
data-stick-target="#selector"        apply handler to another element
data-stick-2="event:handler:param"   stack behaviors (up to data-stick-5)
data-stick-once                      remove listener after first run
data-stick-debounce="300"            debounce handler by N milliseconds
data-stick-confirm="Are you sure?"   confirmation dialog before handler runs
data-stick-method="POST"             HTTP method for fetch handler
data-stick-swap="beforeend"          fetch insertion mode (default: innerHTML)
data-stick-loading="Loading…"        button label while fetch is in-flight
```

**Synthetic events:**

| Event       | Trigger                                         |
|-------------|-------------------------------------------------|
| `intersect` | Element enters the viewport (IntersectionObserver) |

## Param interpolation

Use `{{token}}` inside any param to inject live element properties at event time:

| Token | Value |
|-------|-------|
| `{{value}}` | `el.value` — input, select, textarea |
| `{{text}}` | `el.textContent` |
| `{{id}}` | `el.id` |
| `{{name}}` | `el.name` |
| `{{checked}}` | `"true"` or `"false"` |
| `{{data-foo}}` | `el.dataset.foo` |

```html
<!-- Search as you type -->
<input data-stick="input:fetch:/api/search?q={{value}}"
       data-stick-target="#results"
       data-stick-debounce="300">

<!-- Dispatch event with dynamic ID -->
<li data-stick="click:dispatch:item-selected" data-id="42">Item</li>
<!-- elsewhere: el.addEventListener('item-selected', e => console.log(e.detail.source.dataset.id)) -->

<!-- Store input value to localStorage -->
<input data-stick="change:store:my-setting:{{value}}">
```

## Quick examples

```html
<!-- Toggle panel -->
<button data-stick="click:toggle" data-stick-target="#panel">Toggle</button>
<div id="panel" hidden>…</div>

<!-- Toggle class on another element -->
<button data-stick="click:toggle-class:open" data-stick-target="#menu">Menu</button>

<!-- Copy to clipboard -->
<button data-stick="click:copy:https://example.com">Copy link</button>

<!-- Smooth scroll -->
<button data-stick="click:scroll-to" data-stick-target="#pricing">See pricing</button>

<!-- Fetch and inject HTML -->
<button data-stick="click:fetch:/api/users"
        data-stick-target="#list"
        data-stick-loading="Loading…">Load users</button>

<!-- Fetch + append (not replace) -->
<button data-stick="click:fetch:/api/more"
        data-stick-target="#list"
        data-stick-swap="beforeend">Load more</button>

<!-- Debounce a search input -->
<input data-stick="input:fetch:/api/search?q="
       data-stick-target="#results"
       data-stick-debounce="300">

<!-- Confirm before destructive action -->
<button data-stick="click:fetch:/api/delete/42"
        data-stick-method="DELETE"
        data-stick-target="#item-42"
        data-stick-confirm="Delete this item?">Delete</button>

<!-- Lazy-load when element enters viewport -->
<div data-stick="intersect:fetch:/api/widget"
     data-stick-once>Loading…</div>

<!-- Run only once -->
<button data-stick="click:show" data-stick-target="#tip" data-stick-once>Hint</button>

<!-- Stack: prevent default + add-class + fetch -->
<a href="/page"
   data-stick="click:prevent:"
   data-stick-2="click:add-class:loading"
   data-stick-3="click:fetch:/page"
   data-stick-target="#content">Load</a>

<!-- Set an attribute -->
<button data-stick="click:set-attr:aria-expanded:true" data-stick-target="#section">Expand</button>

<!-- Navigate -->
<button data-stick="click:navigate:/dashboard">Go to dashboard</button>
```

## Built-in handlers

| Handler        | What it does                                              |
|----------------|-----------------------------------------------------------|
| `show`         | Remove `hidden` from target                               |
| `hide`         | Add `hidden` to target                                    |
| `toggle`       | Toggle `hidden` on target                                 |
| `add-class`    | `target.classList.add(param)`                             |
| `remove-class` | `target.classList.remove(param)`                          |
| `toggle-class` | `target.classList.toggle(param)`                          |
| `set-text`     | `target.textContent = param`                              |
| `set-html`     | `target.innerHTML = param`                                |
| `set-value`    | `target.value = param`                                    |
| `clear`        | Clear target text content                                 |
| `set-attr`     | Set attribute: param = `"name:value"`                     |
| `remove-attr`  | Remove attribute from target                              |
| `focus`        | `target.focus()`                                          |
| `scroll-to`    | Smooth scroll to target                                   |
| `copy`         | Copy `param` (or element text) to clipboard               |
| `navigate`     | `window.location.href = param`                            |
| `submit`       | Submit target form (or closest form)                      |
| `reset`        | Reset target form (or closest form)                       |
| `prevent`      | `event.preventDefault()`                                 |
| `stop`         | `event.stopPropagation()`                                 |
| `log`          | `console.log(param)`                                      |
| `alert`        | `window.alert(param)`                                     |
| `dispatch`     | Dispatch a CustomEvent(param) on target, bubbling         |
| `store`        | `localStorage.setItem(key, value)` — param: `"key:value"` |
| `restore`      | `localStorage.getItem(param)` → set target value/text     |
| `fetch`        | Fetch URL, inject response into target (swap, method, form data) |

## UMD / ESM

Works in all environments without a build step:

```html
<!-- Script tag -->
<script src="stick.js"></script>
```

```js
// CommonJS
const Stick = require('stickjs');

// ESM (bundler / Deno)
import Stick from 'stickjs';
```

## TypeScript

Full types included (`stick.d.ts`):

```ts
import Stick, { StickHandler } from 'stickjs';

const myHandler: StickHandler = (el, param, event, target) => { … };
Stick.add('my-handler', myHandler);
```

## Register custom handlers

```js
Stick.add('name', (el, param, event, target) => {
  // el     — element with data-stick (the trigger)
  // param  — string after the second colon (may contain colons)
  // event  — original DOM Event (or synthetic {type} for intersect)
  // target — resolved target (data-stick-target or el itself)
});
```

## API

| Method | Description |
|--------|-------------|
| `Stick.add(name, fn)` | Register a handler. Chainable. |
| `Stick.init(root?)` | Scan and bind `[data-stick]` (default: `document`). Chainable. |
| `Stick.observe(root?)` | Watch DOM for new `[data-stick]` elements. Chainable. |
| `Stick.parse(value)` | Parse a data-stick string → `{ event, handler, param }` or `null`. |

`Stick.init()` and `Stick.observe(document.body)` are called automatically on load.

## LLM-friendly mapping

| Intent (plain text) | HTML |
|---------------------|------|
| "on click, hide the sidebar" | `data-stick="click:hide" data-stick-target="#sidebar"` |
| "on click, load /api/data into #output" | `data-stick="click:fetch:/api/data" data-stick-target="#output"` |
| "on input, search after 300ms" | `data-stick="input:fetch:/api/search?q=" data-stick-debounce="300"` |
| "on click, ask confirmation then delete" | `data-stick="click:fetch:/api/del/1" data-stick-method="DELETE" data-stick-confirm="Sure?"` |
| "when visible, load widget" | `data-stick="intersect:fetch:/widget" data-stick-once` |
| "on click, append more items" | `data-stick="click:fetch:/api/more" data-stick-swap="beforeend"` |
| "on click, copy this URL" | `data-stick="click:copy:https://example.com"` |

Custom handler: `Stick.add('name', (el, param, e, target) => { … })`

No build step. No configuration. No dependencies.

## License

GPL-3.0 © 2011–2026 Kaique Silva
