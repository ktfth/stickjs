# Stick.js

Declarative behavior for HTML elements. Zero dependencies, ~110 lines of vanilla JS.

Drop in one `<script>` tag and annotate your HTML — no JavaScript glue required for the most common UI interactions.

## Install

```html
<script src="stick.js"></script>
```

## Syntax

```
data-stick="event:handler:param"
data-stick-target="#selector"    ← optional: apply effect to another element
data-stick-2="event:handler:param"  ← optional: stack multiple behaviors
```

## Quick examples

```html
<!-- Toggle a menu open/closed -->
<button data-stick="click:toggle-class:open" data-stick-target="#menu">Menu</button>
<nav id="menu">...</nav>

<!-- Copy text to clipboard -->
<button data-stick="click:copy:https://example.com">Copy link</button>

<!-- Show a hidden section -->
<button data-stick="click:show" data-stick-target="#details">Show more</button>
<div id="details" hidden>...</div>

<!-- Smooth scroll to a section -->
<button data-stick="click:scroll-to" data-stick-target="#pricing">See pricing</button>

<!-- Stack behaviors: log + add-class + copy -->
<button
  data-stick="click:log:submitted"
  data-stick-2="click:add-class:loading"
  data-stick-3="click:copy:form submitted">Submit</button>
```

## Built-in handlers

| Handler        | What it does                                         |
|----------------|------------------------------------------------------|
| `show`         | Remove `hidden` from target                          |
| `hide`         | Add `hidden` to target                               |
| `toggle`       | Toggle `hidden` on target                            |
| `add-class`    | `target.classList.add(param)`                        |
| `remove-class` | `target.classList.remove(param)`                     |
| `toggle-class` | `target.classList.toggle(param)`                     |
| `set-text`     | `target.textContent = param`                         |
| `set-value`    | `target.value = param`                               |
| `focus`        | `target.focus()`                                     |
| `scroll-to`    | Smooth scroll to target                              |
| `copy`         | Copy `param` (or element text) to clipboard          |
| `log`          | `console.log(param)`                                 |
| `alert`        | `window.alert(param)`                                |
| `submit`       | Submit closest `<form>`                              |
| `reset`        | Reset closest `<form>`                               |
| `prevent`      | `event.preventDefault()`                            |

## Register custom handlers

```js
Stick.add('name', (el, param, event, target) => {
  // el     — element with data-stick (the trigger)
  // param  — string after the second colon
  // event  — original DOM Event
  // target — resolved target (data-stick-target or el itself)
});
```

## Scoped init

```js
// Re-scan after dynamic content is injected
Stick.init(document.querySelector('#dynamic-section'));
```

## API

| Method | Description |
|--------|-------------|
| `Stick.add(name, fn)` | Register a handler. Chainable. |
| `Stick.init(root?)` | Scan and bind `[data-stick]` elements. Defaults to `document`. Chainable. |
| `Stick.parse(value)` | Parse a data-stick string → `{ event, handler, param }` or `null`. |

## LLM-friendly

The format is designed to be generated from natural language:

| Intent | data-stick |
|--------|------------|
| "on click, hide the sidebar" | `data-stick="click:hide" data-stick-target="#sidebar"` |
| "on input, add class 'dirty'" | `data-stick="input:add-class:dirty"` |
| "on click, copy this URL" | `data-stick="click:copy:https://example.com"` |
| "on click, scroll to footer" | `data-stick="click:scroll-to" data-stick-target="footer"` |

Add a custom handler in one sentence: `Stick.add('name', (el, param) => { ... })`.

No build step. No framework. No configuration.

## License

GPL-3.0 © 2011–2026 Kaique Silva
