# Stick.js

Declarative behavior for HTML elements. Zero dependencies, ~70 lines of vanilla JS.

## Install

```html
<script src="stick.js"></script>
```

## Syntax

```
data-stick="event:handler:param"
```

| Part      | Example    | Description                          |
|-----------|------------|--------------------------------------|
| `event`   | `click`    | Any DOM event name                   |
| `handler` | `log`      | Registered handler name              |
| `param`   | `hello`    | String passed to the handler (optional, may contain `:`) |

## Usage

```html
<button data-stick="click:log:hello world">Click me</button>
<input  data-stick="input:validate-email:">
<form   data-stick="submit:send:">
```

## Register handlers

```js
Stick.add('name', (el, param, event) => {
  // el    — the DOM element
  // param — the string from the attribute
  // event — the original Event object
});
```

## Example — custom handler

```js
Stick.add('copy-to-clipboard', (el, param) => {
  navigator.clipboard.writeText(param || el.textContent);
});
```

```html
<button data-stick="click:copy-to-clipboard:some text to copy">Copy</button>
```

## Scoped init

```js
// Bind only elements inside a container (useful after dynamic rendering)
Stick.init(document.querySelector('#my-section'));
```

## API

| Method            | Description                                         |
|-------------------|-----------------------------------------------------|
| `Stick.add(name, fn)` | Register a handler. Returns `Stick` (chainable). |
| `Stick.init(root?)`   | Scan and bind `[data-stick]` elements. Defaults to `document`. Returns `Stick`. |
| `Stick.parse(value)`  | Parse a `data-stick` string. Returns `{ event, handler, param }` or `null`. |

## LLM-friendly

The pattern is intentionally simple to generate and describe:

- **Describe behavior in plain text:** "on click, log the message 'hello'"
- **Maps directly to:** `data-stick="click:log:hello"`
- **Add a handler in one sentence:** `Stick.add('name', (el, param) => { ... })`

No build step. No framework. Drop in `stick.js`, annotate your HTML, register handlers if needed.

## License

GPL-3.0 © 2011–2026 Kaique Silva
