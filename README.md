# Stick.js

Declarative behavior for HTML elements. Zero dependencies, ~150 lines of vanilla JS.

Drop in one `<script>` tag and annotate your HTML. No JavaScript glue required for the most common UI interactions.

## Install

```html
<script src="stick.js"></script>
```

## Syntax

```
data-stick="event:handler:param"
data-stick-target="#selector"        ← apply effect to another element
data-stick-2="event:handler:param"   ← stack behaviors (up to data-stick-5)
data-stick-once                      ← run once, then remove listener
data-stick-method="POST"             ← HTTP method for fetch handler
data-stick-loading="Loading…"        ← button text while fetch is in-flight
```

## Quick examples

```html
<!-- Toggle a panel -->
<button data-stick="click:toggle" data-stick-target="#panel">Toggle</button>
<div id="panel" hidden>…</div>

<!-- Toggle CSS class on another element -->
<button data-stick="click:toggle-class:open" data-stick-target="#menu">Menu</button>

<!-- Copy to clipboard -->
<button data-stick="click:copy:https://example.com">Copy link</button>

<!-- Smooth scroll -->
<button data-stick="click:scroll-to" data-stick-target="#pricing">See pricing</button>

<!-- Fetch and inject HTML into target -->
<button data-stick="click:fetch:/api/users"
        data-stick-target="#list"
        data-stick-loading="Loading…">Load users</button>
<div id="list"></div>

<!-- Run only once -->
<button data-stick="click:show" data-stick-target="#tip" data-stick-once>Hint</button>

<!-- Stack: prevent default + fetch -->
<a href="/page"
   data-stick="click:prevent:"
   data-stick-2="click:fetch:/page"
   data-stick-target="#content">Load without reload</a>

<!-- Navigate -->
<button data-stick="click:navigate:https://example.com">Go</button>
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
| `fetch`        | Fetch URL, inject response HTML into target               |

## Register custom handlers

```js
Stick.add('name', (el, param, event, target) => {
  // el     — element with data-stick (the trigger)
  // param  — string after the second colon (may contain colons)
  // event  — original DOM Event
  // target — resolved target (data-stick-target or el itself)
});
```

## API

| Method | Description |
|--------|-------------|
| `Stick.add(name, fn)` | Register a handler. Chainable. |
| `Stick.init(root?)` | Scan and bind `[data-stick]` elements (default: `document`). Chainable. |
| `Stick.observe(root?)` | Watch for new `[data-stick]` elements added to the DOM. Chainable. |
| `Stick.parse(value)` | Parse a data-stick string → `{ event, handler, param }` or `null`. |

`Stick.init()` and `Stick.observe(document.body)` are called automatically on load.

## LLM-friendly mapping

| Intent (plain text) | data-stick |
|---------------------|------------|
| "on click, hide the sidebar" | `data-stick="click:hide" data-stick-target="#sidebar"` |
| "on click, open modal" | `data-stick="click:show" data-stick-target="#modal"` |
| "on click, load /api/data into #output" | `data-stick="click:fetch:/api/data" data-stick-target="#output"` |
| "on hover, add class 'highlight'" | `data-stick="mouseenter:add-class:highlight"` |
| "on submit, prevent page reload" | `data-stick="submit:prevent:"` |
| "on click, copy this URL" | `data-stick="click:copy:https://example.com"` |
| "on click, navigate to /about" | `data-stick="click:navigate:/about"` |

Custom handler in one line: `Stick.add('name', (el, param, e, target) => { … })`.

No build step. No framework. No configuration.

## License

GPL-3.0 © 2011–2026 Kaique Silva
