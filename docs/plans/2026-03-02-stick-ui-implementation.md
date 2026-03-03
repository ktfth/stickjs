# Stick UI — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make Stick.js production-ready and build a copy-paste component ecosystem (15 components + design system).

**Architecture:** Core-first approach. Harden stick.js with a11y, transitions, groups, error boundaries, and `Stick.fire()`. Then build `stick-ui.css` design tokens. Then layer components in 3 tiers of complexity, each with HTML snippets + optional CSS + optional plugins.

**Tech Stack:** Vanilla JS (stick.js), CSS custom properties (stick-ui.css), browser test suite (test/stick.test.html). No build tools required.

---

## Phase 1: Core Hardening

### Task 1: Error boundary — handler failures don't break siblings

**Files:**
- Modify: `stick.js:309-326` (the `fn` listener wrapper)
- Modify: `stick.js:276-280` (ready event execution)
- Test: `test/stick.test.html`

**Step 1: Write the failing test**

Add to `test/stick.test.html` before the `// ── render` section:

```js
suite('Error boundary', () => {
  test('failing handler does not block sibling handler on same element', () => {
    let called = false;
    Stick.add('_err-throw', () => { throw new Error('boom'); });
    Stick.add('_err-after', () => { called = true; });
    const btn = el('<button data-stick="click:_err-throw:" data-stick-2="click:_err-after:"></button>');
    btn.removeAttribute('data-stick-bound');
    Stick.bind(btn);
    btn.dispatchEvent(new Event('click'));
    assert(called, '_err-after should still fire after _err-throw throws');
  });

  test('failing handler logs error to console', () => {
    const origErr = console.error;
    let errorLogged = false;
    console.error = (...args) => { if (String(args).includes('boom2')) errorLogged = true; };
    Stick.add('_err-throw2', () => { throw new Error('boom2'); });
    const btn = el('<button data-stick="click:_err-throw2:"></button>');
    btn.removeAttribute('data-stick-bound');
    Stick.bind(btn);
    btn.dispatchEvent(new Event('click'));
    console.error = origErr;
    assert(errorLogged, 'error should be logged to console.error');
  });
});
```

**Step 2: Open `test/stick.test.html` in browser to verify tests fail**

Expected: FAIL — currently handlers share event listeners per-slot, so a throw in slot 1 prevents slot 2 from firing.

**Step 3: Implement error boundary**

In `stick.js`, wrap handler invocations in try/catch. Modify the `fn` closure (line ~325):

```js
// Inside the fn = (e) => { ... } closure, replace:
//   liveTargets.forEach(t => handlers[handler](activeEl, resolved, e, t));
// with:
liveTargets.forEach(t => {
  try {
    handlers[handler](activeEl, resolved, e, t);
  } catch (err) {
    console.error(`[Stick] handler "${handler}" threw:`, err);
  }
});
```

Apply the same try/catch to ready event (line ~279):

```js
// Replace:
//   targets.forEach(t => handlers[handler](el, resolved, { type: 'ready' }, t));
// with:
targets.forEach(t => {
  try {
    handlers[handler](el, resolved, { type: 'ready' }, t);
  } catch (err) {
    console.error(`[Stick] handler "${handler}" threw:`, err);
  }
});
```

Same for watch (line ~288) and intersect (line ~301).

**Step 4: Run tests in browser to verify they pass**

Expected: PASS — all existing tests + 2 new error boundary tests.

**Step 5: Commit**

```bash
git add stick.js test/stick.test.html
git commit -m "feat(core): add error boundary — handler failures don't break siblings"
```

---

### Task 2: `Stick.fire()` — invoke handler programmatically

**Files:**
- Modify: `stick.js:169` (Stick object — add `fire` method)
- Modify: `stick.d.ts` (add type for `fire`)
- Test: `test/stick.test.html`

**Step 1: Write the failing test**

```js
suite('Stick.fire()', () => {
  test('invokes a handler on target element', () => {
    const t = el('<div>original</div>');
    Stick.fire(t, 'set-text', 'fired!');
    eq(t.textContent, 'fired!');
  });

  test('returns Stick for chaining', () => {
    const t = el('<div></div>');
    const result = Stick.fire(t, 'set-text', 'x');
    assert(result === Stick, 'fire() should return Stick');
  });

  test('warns on unknown handler', () => {
    const origWarn = console.warn;
    let warned = false;
    console.warn = (...args) => { if (String(args).includes('nonexistent')) warned = true; };
    Stick.fire(el('<div></div>'), 'nonexistent', '');
    console.warn = origWarn;
    assert(warned, 'should warn about unknown handler');
  });
});
```

**Step 2: Verify tests fail**

Expected: FAIL — `Stick.fire is not a function`.

**Step 3: Implement `Stick.fire()`**

Add to the Stick object in `stick.js` after the `parse` method (~line 226):

```js
fire(el, handler, param = '', event = { type: 'fire' }) {
  if (typeof handlers[handler] !== 'function') {
    console.warn(`[Stick] fire: unknown handler "${handler}"`);
    return this;
  }
  try {
    handlers[handler](el, param, event, el);
  } catch (err) {
    console.error(`[Stick] handler "${handler}" threw:`, err);
  }
  return this;
},
```

Update `stick.d.ts` — add to `StickInstance`:

```ts
/** Invoke a handler programmatically on an element. Chainable. */
fire(el: Element, handler: string, param?: string, event?: Event | StickSyntheticEvent): this;
```

**Step 4: Verify tests pass**

**Step 5: Commit**

```bash
git add stick.js stick.d.ts test/stick.test.html
git commit -m "feat(core): add Stick.fire() for programmatic handler invocation"
```

---

### Task 3: `Stick.on()` — lifecycle hooks

**Files:**
- Modify: `stick.js` (add `_hooks` map, `on` method, emit hooks in bind/unbind)
- Modify: `stick.d.ts`
- Test: `test/stick.test.html`

**Step 1: Write the failing test**

```js
suite('Stick.on() lifecycle hooks', () => {
  test('fires "bind" hook when element is bound', () => {
    let hookEl = null;
    Stick.on('bind', (el) => { hookEl = el; });
    const btn = el('<button data-stick="click:log:x"></button>');
    Stick.bind(btn);
    assert(hookEl === btn, 'bind hook should receive the bound element');
  });

  test('fires "unbind" hook when element is unbound', () => {
    let hookEl = null;
    Stick.on('unbind', (el) => { hookEl = el; });
    const btn = el('<button data-stick="click:log:x"></button>');
    btn.removeAttribute('data-stick-bound');
    Stick.bind(btn);
    Stick.unbind(btn);
    assert(hookEl === btn, 'unbind hook should receive the unbound element');
  });

  test('on() is chainable', () => {
    const result = Stick.on('bind', () => {});
    assert(result === Stick, 'on() should return Stick');
  });
});
```

**Step 2: Verify tests fail**

**Step 3: Implement lifecycle hooks**

Add at the top of the IIFE (after `let _debug = false;`):

```js
const _hooks = {};  // { 'bind': [fn, fn], 'unbind': [fn], ... }

function emitHook(name, ...args) {
  (_hooks[name] || []).forEach(fn => {
    try { fn(...args); } catch (err) { console.error(`[Stick] hook "${name}" threw:`, err); }
  });
}
```

Add to Stick object:

```js
on(event, fn) {
  if (!_hooks[event]) _hooks[event] = [];
  _hooks[event].push(fn);
  return this;
},
```

In `bind()`, after `el.setAttribute('data-stick-bound', '');` add:

```js
emitHook('bind', el);
```

In `unbind()`, after `el.removeAttribute('data-stick-bound');` add:

```js
emitHook('unbind', el);
```

Update `stick.d.ts`:

```ts
/** Register a lifecycle hook. Events: 'bind', 'unbind'. Chainable. */
on(event: 'bind' | 'unbind', fn: (el: Element) => void): this;
```

**Step 4: Verify tests pass**

**Step 5: Commit**

```bash
git add stick.js stick.d.ts test/stick.test.html
git commit -m "feat(core): add Stick.on() lifecycle hooks (bind, unbind)"
```

---

### Task 4: `data-stick-group` — mutual exclusivity

**Files:**
- Modify: `stick.js` (modify `show`, `toggle`, `show-modal` handlers)
- Test: `test/stick.test.html`

**Step 1: Write the failing test**

```js
suite('data-stick-group', () => {
  test('showing one element hides others in the same group', () => {
    const a = el('<div data-stick-group="grp1"></div>');
    const b = el('<div data-stick-group="grp1"></div>');
    const c = el('<div data-stick-group="grp1" hidden></div>');
    document.getElementById('fixture').appendChild(a);
    document.getElementById('fixture').appendChild(b);
    document.getElementById('fixture').appendChild(c);
    // Show c — a and b should hide
    Stick.handlers.show(null, '', null, c);
    assert(!c.hidden, 'c should be visible');
    assert(a.hidden, 'a should be hidden');
    assert(b.hidden, 'b should be hidden');
  });

  test('elements without group are not affected', () => {
    const a = el('<div data-stick-group="grp2"></div>');
    const b = el('<div></div>'); // no group
    document.getElementById('fixture').appendChild(a);
    document.getElementById('fixture').appendChild(b);
    Stick.handlers.show(null, '', null, a);
    assert(!b.hidden, 'b should NOT be hidden (no group)');
  });
});
```

**Step 2: Verify tests fail**

**Step 3: Implement group logic**

Add helper function after `resolveTargets`:

```js
function closeGroup(target) {
  const group = target.dataset?.stickGroup;
  if (!group) return;
  document.querySelectorAll(`[data-stick-group="${group}"]`).forEach(el => {
    if (el !== target) el.hidden = true;
  });
}
```

Modify `show` handler:

```js
.add('show', (el, p, e, t) => { t.hidden = false; closeGroup(t); })
```

Modify `toggle` handler:

```js
.add('toggle', (el, p, e, t) => {
  t.hidden = !t.hidden;
  if (!t.hidden) closeGroup(t);
})
```

Modify `show-modal` handler:

```js
.add('show-modal', (el, p, e, t) => { closeGroup(t); t.showModal?.(); })
```

**Step 4: Verify tests pass**

**Step 5: Commit**

```bash
git add stick.js test/stick.test.html
git commit -m "feat(core): add data-stick-group for mutual exclusivity"
```

---

### Task 5: `data-stick-transition` — CSS transition support for show/hide/toggle

**Files:**
- Modify: `stick.js` (new helper `transitionShow`/`transitionHide`, modify show/hide/toggle handlers)
- Test: `test/stick.test.html`

**Step 1: Write the failing test**

```js
suite('data-stick-transition', () => {
  test('show adds transition enter class to target', () => {
    const t = el('<div hidden data-stick-transition="fade"></div>');
    document.getElementById('fixture').appendChild(t);
    Stick.handlers.show(null, '', null, t);
    assert(!t.hidden, 'should be visible');
    // The enter class should be added (fade-enter-active)
    assert(t.classList.contains('fade-enter-active'), 'should have fade-enter-active class');
  });

  test('hide adds transition leave class to target', () => {
    return new Promise((resolve, reject) => {
      const t = el('<div data-stick-transition="fade"></div>');
      // Add a tiny animation so transitionend/animationend fires
      t.style.transition = 'opacity 1ms';
      document.getElementById('fixture').appendChild(t);
      Stick.handlers.hide(null, '', null, t);
      assert(t.classList.contains('fade-leave-active'), 'should have fade-leave-active class');
      // After transition ends, element should be hidden
      setTimeout(() => {
        try {
          assert(t.hidden, 'should be hidden after transition');
          resolve();
        } catch (e) { reject(e); }
      }, 50);
    });
  });

  test('elements without data-stick-transition work as before', () => {
    const t = el('<div hidden></div>');
    Stick.handlers.show(null, '', null, t);
    assert(!t.hidden, 'should be visible');
    assert(!t.classList.contains('undefined-enter-active'), 'should not have transition classes');
  });
});
```

**Step 2: Verify tests fail**

**Step 3: Implement transition support**

Add helper functions before the handlers section:

```js
function transitionShow(target) {
  const name = target.dataset?.stickTransition;
  if (!name) { target.hidden = false; return; }
  target.hidden = false;
  target.classList.add(`${name}-enter-active`);
  const done = () => { target.classList.remove(`${name}-enter-active`); };
  target.addEventListener('animationend', done, { once: true });
  target.addEventListener('transitionend', done, { once: true });
}

function transitionHide(target) {
  const name = target.dataset?.stickTransition;
  if (!name) { target.hidden = true; return; }
  target.classList.add(`${name}-leave-active`);
  const done = () => {
    target.classList.remove(`${name}-leave-active`);
    target.hidden = true;
  };
  target.addEventListener('animationend', done, { once: true });
  target.addEventListener('transitionend', done, { once: true });
  // Fallback: if no transition/animation defined, hide immediately
  const cs = getComputedStyle(target);
  const dur = parseFloat(cs.transitionDuration) + parseFloat(cs.animationDuration);
  if (dur === 0) done();
}
```

Replace show/hide/toggle handlers:

```js
.add('show', (el, p, e, t) => { transitionShow(t); closeGroup(t); })
.add('hide', (el, p, e, t) => { transitionHide(t); })
.add('toggle', (el, p, e, t) => {
  if (t.hidden) { transitionShow(t); closeGroup(t); }
  else transitionHide(t);
})
```

**Step 4: Verify tests pass**

**Step 5: Commit**

```bash
git add stick.js test/stick.test.html
git commit -m "feat(core): add data-stick-transition for CSS enter/leave animations"
```

---

### Task 6: a11y — auto-manage `aria-expanded`

**Files:**
- Modify: `stick.js` (modify show/hide/toggle to set aria-expanded on trigger)
- Test: `test/stick.test.html`

**Step 1: Write the failing test**

```js
suite('a11y: aria-expanded', () => {
  test('show sets aria-expanded=true on trigger element', () => {
    const trigger = el('<button></button>');
    const target = el('<div hidden></div>');
    Stick.handlers.show(trigger, '', null, target);
    eq(trigger.getAttribute('aria-expanded'), 'true');
  });

  test('hide sets aria-expanded=false on trigger element', () => {
    const trigger = el('<button></button>');
    const target = el('<div></div>');
    Stick.handlers.hide(trigger, '', null, target);
    eq(trigger.getAttribute('aria-expanded'), 'false');
  });

  test('toggle flips aria-expanded', () => {
    const trigger = el('<button></button>');
    const target = el('<div></div>');
    Stick.handlers.toggle(trigger, '', null, target);
    eq(trigger.getAttribute('aria-expanded'), 'false');
    Stick.handlers.toggle(trigger, '', null, target);
    eq(trigger.getAttribute('aria-expanded'), 'true');
  });

  test('does not set aria-expanded when trigger is null', () => {
    const target = el('<div hidden></div>');
    Stick.handlers.show(null, '', null, target);
    // no error thrown, target visible
    assert(!target.hidden);
  });
});
```

**Step 2: Verify tests fail**

**Step 3: Implement aria-expanded**

Modify show/hide/toggle handlers:

```js
.add('show', (el, p, e, t) => {
  transitionShow(t); closeGroup(t);
  if (el) el.setAttribute('aria-expanded', 'true');
})
.add('hide', (el, p, e, t) => {
  transitionHide(t);
  if (el) el.setAttribute('aria-expanded', 'false');
})
.add('toggle', (el, p, e, t) => {
  if (t.hidden) { transitionShow(t); closeGroup(t); }
  else transitionHide(t);
  if (el) el.setAttribute('aria-expanded', String(!t.hidden));
})
```

**Step 4: Verify tests pass**

**Step 5: Commit**

```bash
git add stick.js test/stick.test.html
git commit -m "feat(core): auto-manage aria-expanded on show/hide/toggle triggers"
```

---

### Task 7: `set-aria` handler

**Files:**
- Modify: `stick.js` (add `set-aria` handler)
- Modify: `stick.d.ts` (no change needed — it's a standard handler)
- Test: `test/stick.test.html`

**Step 1: Write the failing test**

```js
suite('Built-in: set-aria', () => {
  test('sets an aria attribute', () => {
    const t = el('<div></div>');
    Stick.handlers['set-aria'](null, 'expanded:true', null, t);
    eq(t.getAttribute('aria-expanded'), 'true');
  });

  test('handles aria attribute without aria- prefix', () => {
    const t = el('<div></div>');
    Stick.handlers['set-aria'](null, 'hidden:true', null, t);
    eq(t.getAttribute('aria-hidden'), 'true');
  });
});
```

**Step 2: Verify tests fail**

**Step 3: Implement**

Add after `set-data` handler:

```js
.add('set-aria', (el, p, e, t) => {
  const [attr, ...v] = p.split(':');
  const name = attr.startsWith('aria-') ? attr : `aria-${attr}`;
  t.setAttribute(name, v.join(':'));
})
```

**Step 4: Verify tests pass**

**Step 5: Commit**

```bash
git add stick.js test/stick.test.html
git commit -m "feat(core): add set-aria handler for ARIA attribute management"
```

---

### Task 8: Update version, types, and llms.txt

**Files:**
- Modify: `stick.js:83` (VERSION → '3.0.0')
- Modify: `package.json:3` (version → '3.0.0')
- Modify: `stick.d.ts` (ensure fire, on, debug are typed)
- Modify: `llms.txt` (add new features: fire, on, group, transition, set-aria, error boundary)
- Modify: `CHANGELOG.md` (add v3.0.0 entry)

**Step 1: Update VERSION in stick.js**

```js
const VERSION = '3.0.0';
```

**Step 2: Update package.json**

```json
"version": "3.0.0",
```

**Step 3: Update stick.d.ts**

Ensure these are in `StickInstance`:

```ts
/** Enable/disable verbose console logging. Chainable. */
debug(on?: boolean): this;

/** Invoke a handler programmatically on an element. Chainable. */
fire(el: Element, handler: string, param?: string, event?: Event | StickSyntheticEvent): this;

/** Register a lifecycle hook. Chainable. */
on(event: 'bind' | 'unbind', fn: (el: Element) => void): this;
```

**Step 4: Update llms.txt header with new features**

Add to the relevant sections:
- `Stick.fire(el, handler, param)` — programmatic handler invocation
- `Stick.on(event, fn)` — lifecycle hooks (bind, unbind)
- `data-stick-group="name"` — mutual exclusivity
- `data-stick-transition="name"` — CSS enter/leave transitions
- `set-aria` handler
- Error boundary: handler failures are caught and logged

**Step 5: Update CHANGELOG.md**

Add v3.0.0 entry at top with all Phase 1 features.

**Step 6: Run full test suite to confirm no regressions**

**Step 7: Commit**

```bash
git add stick.js package.json stick.d.ts llms.txt CHANGELOG.md
git commit -m "v3.0.0 — core hardening: error boundary, fire(), on(), group, transition, set-aria"
```

---

## Phase 2: Design System

### Task 9: Create `stick-ui/stick-ui.css` — tokens and dark mode

**Files:**
- Create: `stick-ui/stick-ui.css`

**Step 1: Create directory structure**

```bash
mkdir -p stick-ui/plugins stick-ui/components
```

**Step 2: Write stick-ui.css**

```css
/* stick-ui.css — design tokens for Stick UI components
 * Import this file for styled components. Without it, data-stick behavior works identically.
 * Customize by overriding --stk-* variables on :root.
 * < 5KB gzipped target.
 */

/* ── Tokens ─────────────────────────────────────────── */
:root {
  /* Colors */
  --stk-bg: #ffffff;
  --stk-fg: #09090b;
  --stk-muted: #71717a;
  --stk-muted-fg: #f4f4f5;
  --stk-border: #e4e4e7;
  --stk-ring: #18181b;
  --stk-primary: #18181b;
  --stk-primary-fg: #fafafa;
  --stk-destructive: #ef4444;
  --stk-destructive-fg: #fafafa;
  --stk-success: #22c55e;
  --stk-success-fg: #fafafa;
  --stk-warning: #f59e0b;
  --stk-warning-fg: #09090b;

  /* Radius */
  --stk-radius-sm: 4px;
  --stk-radius-md: 8px;
  --stk-radius-lg: 12px;
  --stk-radius-full: 9999px;

  /* Spacing */
  --stk-space-1: 4px;
  --stk-space-2: 8px;
  --stk-space-3: 12px;
  --stk-space-4: 16px;
  --stk-space-5: 20px;
  --stk-space-6: 24px;
  --stk-space-8: 32px;

  /* Typography */
  --stk-font: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  --stk-font-mono: ui-monospace, 'Cascadia Code', 'Fira Code', monospace;
  --stk-text-xs: 0.75rem;
  --stk-text-sm: 0.875rem;
  --stk-text-base: 1rem;
  --stk-text-lg: 1.125rem;
  --stk-leading: 1.5;

  /* Transitions */
  --stk-duration: 150ms;
  --stk-duration-slow: 300ms;
  --stk-easing: cubic-bezier(0.4, 0, 0.2, 1);

  /* Shadows */
  --stk-shadow-sm: 0 1px 2px rgba(0,0,0,0.05);
  --stk-shadow-md: 0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1);
  --stk-shadow-lg: 0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1);

  /* Z-index scale */
  --stk-z-dropdown: 50;
  --stk-z-sticky: 100;
  --stk-z-modal: 200;
  --stk-z-toast: 300;
  --stk-z-tooltip: 400;
}

/* ── Dark mode ──────────────────────────────────────── */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --stk-bg: #09090b;
    --stk-fg: #fafafa;
    --stk-muted: #a1a1aa;
    --stk-muted-fg: #27272a;
    --stk-border: #27272a;
    --stk-ring: #d4d4d8;
    --stk-primary: #fafafa;
    --stk-primary-fg: #18181b;
    --stk-shadow-sm: 0 1px 2px rgba(0,0,0,0.3);
    --stk-shadow-md: 0 4px 6px -1px rgba(0,0,0,0.4);
    --stk-shadow-lg: 0 10px 15px -3px rgba(0,0,0,0.5);
  }
}
[data-theme="dark"] {
  --stk-bg: #09090b;
  --stk-fg: #fafafa;
  --stk-muted: #a1a1aa;
  --stk-muted-fg: #27272a;
  --stk-border: #27272a;
  --stk-ring: #d4d4d8;
  --stk-primary: #fafafa;
  --stk-primary-fg: #18181b;
  --stk-shadow-sm: 0 1px 2px rgba(0,0,0,0.3);
  --stk-shadow-md: 0 4px 6px -1px rgba(0,0,0,0.4);
  --stk-shadow-lg: 0 10px 15px -3px rgba(0,0,0,0.5);
}

/* ── Transition classes (used by data-stick-transition) ── */
.fade-enter-active {
  animation: stk-fade-in var(--stk-duration) var(--stk-easing);
}
.fade-leave-active {
  animation: stk-fade-out var(--stk-duration) var(--stk-easing);
}
@keyframes stk-fade-in {
  from { opacity: 0; }
  to   { opacity: 1; }
}
@keyframes stk-fade-out {
  from { opacity: 1; }
  to   { opacity: 0; }
}

.slide-enter-active {
  animation: stk-slide-in var(--stk-duration) var(--stk-easing);
}
.slide-leave-active {
  animation: stk-slide-out var(--stk-duration) var(--stk-easing);
}
@keyframes stk-slide-in {
  from { opacity: 0; transform: translateY(-4px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes stk-slide-out {
  from { opacity: 1; transform: translateY(0); }
  to   { opacity: 0; transform: translateY(-4px); }
}

/* ── Base component reset ───────────────────────────── */
[class^="stk-"],
[class*=" stk-"] {
  box-sizing: border-box;
  font-family: var(--stk-font);
  line-height: var(--stk-leading);
}
```

**Step 3: Verify file loads without errors**

Open a test HTML file that includes `<link rel="stylesheet" href="../stick-ui/stick-ui.css">` and confirm no console errors.

**Step 4: Commit**

```bash
git add stick-ui/
git commit -m "feat(ui): add stick-ui.css design tokens, dark mode, transitions"
```

---

## Phase 3: Tier 1 Components (HTML + CSS, no plugin)

### Task 10: Accordion component

**Files:**
- Append to: `stick-ui/stick-ui.css` (accordion styles)
- Create: `stick-ui/components/accordion.html` (copy-paste snippet)
- Test: `test/stick.test.html`

**Step 1: Write the test**

```js
suite('Component: Accordion', () => {
  test('clicking trigger toggles panel and sets aria-expanded', () => {
    const wrap = el(`
      <div>
        <button data-stick="click:toggle" data-stick-target="next"
                aria-expanded="false">Section 1</button>
        <div hidden data-stick-group="acc-test">Panel 1</div>
      </div>
    `);
    document.getElementById('fixture').appendChild(wrap);
    const btn = wrap.querySelector('button');
    const panel = wrap.querySelector('div');
    Stick.bind(btn);
    btn.dispatchEvent(new Event('click'));
    assert(!panel.hidden, 'panel should be visible');
    eq(btn.getAttribute('aria-expanded'), 'true');
  });
});
```

**Step 2: Verify test passes** (should pass — uses existing handlers + new a11y)

**Step 3: Write accordion CSS**

Append to `stick-ui/stick-ui.css`:

```css
/* ── Accordion ──────────────────────────────────────── */
.stk-accordion { display: flex; flex-direction: column; gap: 0; }
.stk-accordion-item { border-bottom: 1px solid var(--stk-border); }
.stk-accordion-trigger {
  display: flex; align-items: center; justify-content: space-between;
  width: 100%; padding: var(--stk-space-4); background: none; border: none;
  font-size: var(--stk-text-base); font-weight: 500; color: var(--stk-fg);
  cursor: pointer; text-align: left;
  transition: background var(--stk-duration) var(--stk-easing);
}
.stk-accordion-trigger:hover { background: var(--stk-muted-fg); }
.stk-accordion-trigger::after {
  content: ''; width: 12px; height: 12px; flex-shrink: 0;
  border-right: 2px solid var(--stk-muted); border-bottom: 2px solid var(--stk-muted);
  transform: rotate(45deg); transition: transform var(--stk-duration) var(--stk-easing);
}
.stk-accordion-trigger[aria-expanded="true"]::after { transform: rotate(-135deg); }
.stk-accordion-content { padding: 0 var(--stk-space-4) var(--stk-space-4); color: var(--stk-muted); font-size: var(--stk-text-sm); }
```

**Step 4: Write component HTML snippet**

Create `stick-ui/components/accordion.html`:

```html
<!-- Stick UI: Accordion
     Requires: stick.js
     Optional: stick-ui.css (for .stk-* styles)
     For exclusive mode, add data-stick-group="accordion-name" to each content panel.
-->
<div class="stk-accordion">
  <div class="stk-accordion-item">
    <button class="stk-accordion-trigger" aria-expanded="false"
            data-stick="click:toggle" data-stick-target="next">
      Section title
    </button>
    <div class="stk-accordion-content" hidden>
      <p>Section content goes here.</p>
    </div>
  </div>
  <div class="stk-accordion-item">
    <button class="stk-accordion-trigger" aria-expanded="false"
            data-stick="click:toggle" data-stick-target="next">
      Another section
    </button>
    <div class="stk-accordion-content" hidden>
      <p>More content here.</p>
    </div>
  </div>
</div>
```

**Step 5: Commit**

```bash
git add stick-ui/ test/stick.test.html
git commit -m "feat(ui): add Accordion component — HTML snippet + CSS"
```

---

### Task 11: Tabs component

**Files:**
- Append to: `stick-ui/stick-ui.css`
- Create: `stick-ui/components/tabs.html`

**Step 1: Write component CSS**

```css
/* ── Tabs ───────────────────────────────────────────── */
.stk-tabs { display: flex; flex-direction: column; }
.stk-tab-list {
  display: flex; gap: 0; border-bottom: 1px solid var(--stk-border);
  role: tablist;
}
.stk-tab {
  padding: var(--stk-space-2) var(--stk-space-4); background: none; border: none;
  border-bottom: 2px solid transparent; margin-bottom: -1px;
  font-size: var(--stk-text-sm); font-weight: 500; color: var(--stk-muted);
  cursor: pointer; transition: all var(--stk-duration) var(--stk-easing);
}
.stk-tab:hover { color: var(--stk-fg); }
.stk-tab[aria-selected="true"] {
  color: var(--stk-fg); border-bottom-color: var(--stk-primary);
}
.stk-tab-panel { padding: var(--stk-space-4) 0; font-size: var(--stk-text-sm); color: var(--stk-fg); }
```

**Step 2: Write component HTML**

Create `stick-ui/components/tabs.html`:

```html
<!-- Stick UI: Tabs
     Requires: stick.js
     Optional: stick-ui.css
-->
<div class="stk-tabs">
  <div class="stk-tab-list" role="tablist">
    <button class="stk-tab" role="tab" aria-selected="true"
            data-stick="click:set-aria:selected:true"
            data-stick-2="click:set-aria:selected:false" data-stick-target-2="siblings"
            data-stick-3="click:hide:" data-stick-target-3="all:.stk-tab-panel"
            data-stick-4="click:show:" data-stick-target-4="#tab-1">Tab 1</button>
    <button class="stk-tab" role="tab" aria-selected="false"
            data-stick="click:set-aria:selected:true"
            data-stick-2="click:set-aria:selected:false" data-stick-target-2="siblings"
            data-stick-3="click:hide:" data-stick-target-3="all:.stk-tab-panel"
            data-stick-4="click:show:" data-stick-target-4="#tab-2">Tab 2</button>
  </div>
  <div id="tab-1" class="stk-tab-panel" role="tabpanel">Content for Tab 1.</div>
  <div id="tab-2" class="stk-tab-panel" role="tabpanel" hidden>Content for Tab 2.</div>
</div>
```

**Step 3: Commit**

```bash
git add stick-ui/
git commit -m "feat(ui): add Tabs component — HTML snippet + CSS"
```

---

### Task 12: Toggle/Switch component

**Files:**
- Append to: `stick-ui/stick-ui.css`
- Create: `stick-ui/components/toggle.html`

**Step 1: Write CSS**

```css
/* ── Toggle / Switch ────────────────────────────────── */
.stk-toggle {
  position: relative; display: inline-flex; align-items: center; gap: var(--stk-space-2);
  cursor: pointer; user-select: none;
}
.stk-toggle-track {
  width: 36px; height: 20px; border-radius: var(--stk-radius-full);
  background: var(--stk-border); transition: background var(--stk-duration) var(--stk-easing);
  position: relative;
}
.stk-toggle-track::after {
  content: ''; position: absolute; top: 2px; left: 2px;
  width: 16px; height: 16px; border-radius: 50%;
  background: var(--stk-bg); box-shadow: var(--stk-shadow-sm);
  transition: transform var(--stk-duration) var(--stk-easing);
}
.stk-toggle[aria-checked="true"] .stk-toggle-track { background: var(--stk-primary); }
.stk-toggle[aria-checked="true"] .stk-toggle-track::after { transform: translateX(16px); }
.stk-toggle-label { font-size: var(--stk-text-sm); color: var(--stk-fg); }
```

**Step 2: Write HTML**

Create `stick-ui/components/toggle.html`:

```html
<!-- Stick UI: Toggle / Switch
     Requires: stick.js + set-aria handler
     Optional: stick-ui.css
-->
<button class="stk-toggle" role="switch" aria-checked="false"
        data-stick="click:toggle-class:on"
        data-stick-2="click:set-aria:checked:{{checked-toggle}}">
  <span class="stk-toggle-track"></span>
  <span class="stk-toggle-label">Feature toggle</span>
</button>
```

Note: `{{checked-toggle}}` needs a small tweak — the toggle reads its own `aria-checked` and flips it. A simpler approach uses two stacked handlers. Update the snippet:

```html
<button class="stk-toggle" role="switch" aria-checked="false"
        data-stick="click:toggle-attr:aria-checked">
  <span class="stk-toggle-track"></span>
  <span class="stk-toggle-label">Feature toggle</span>
</button>
```

Wait — `toggle-attr` sets/removes, not flips true/false. We need a dedicated approach. Simplest: use `toggle-class` + CSS reads the class.

```html
<button class="stk-toggle" role="switch" aria-checked="false"
        data-stick="click:toggle-class:active"
        data-stick-2="click:set-aria:checked:true"
        data-stick-3="click:set-aria:checked:false">
  <span class="stk-toggle-track"></span>
  <span class="stk-toggle-label">Feature toggle</span>
</button>
```

This won't work either — both set-aria fire. Best solution: add a tiny `toggle-aria` to the core set-aria family. Add to Task 7:

```js
.add('toggle-aria', (el, p, e, t) => {
  const name = p.startsWith('aria-') ? p : `aria-${p}`;
  const cur = t.getAttribute(name);
  t.setAttribute(name, cur === 'true' ? 'false' : 'true');
})
```

Then the toggle HTML becomes clean:

```html
<button class="stk-toggle" role="switch" aria-checked="false"
        data-stick="click:toggle-aria:checked">
  <span class="stk-toggle-track"></span>
  <span class="stk-toggle-label">Feature toggle</span>
</button>
```

CSS uses `[aria-checked="true"]` instead of a class — pure a11y-driven styling.

**Step 3: Commit**

```bash
git add stick-ui/ stick.js test/stick.test.html
git commit -m "feat(ui): add Toggle/Switch component + toggle-aria handler"
```

---

### Task 13: Notification Banner component

**Files:**
- Append to: `stick-ui/stick-ui.css`
- Create: `stick-ui/components/notification.html`

**Step 1: Write CSS**

```css
/* ── Notification Banner ────────────────────────────── */
.stk-notification {
  display: flex; align-items: center; gap: var(--stk-space-3);
  padding: var(--stk-space-3) var(--stk-space-4);
  border-radius: var(--stk-radius-md); font-size: var(--stk-text-sm);
  border: 1px solid var(--stk-border); background: var(--stk-bg); color: var(--stk-fg);
}
.stk-notification-info    { border-color: var(--stk-primary); background: color-mix(in srgb, var(--stk-primary) 5%, var(--stk-bg)); }
.stk-notification-success { border-color: var(--stk-success); background: color-mix(in srgb, var(--stk-success) 5%, var(--stk-bg)); }
.stk-notification-warning { border-color: var(--stk-warning); background: color-mix(in srgb, var(--stk-warning) 5%, var(--stk-bg)); }
.stk-notification-error   { border-color: var(--stk-destructive); background: color-mix(in srgb, var(--stk-destructive) 5%, var(--stk-bg)); }
.stk-notification-content { flex: 1; }
.stk-notification-dismiss {
  background: none; border: none; padding: var(--stk-space-1); cursor: pointer;
  color: var(--stk-muted); font-size: var(--stk-text-lg); line-height: 1;
}
.stk-notification-dismiss:hover { color: var(--stk-fg); }
```

**Step 2: Write HTML**

Create `stick-ui/components/notification.html`:

```html
<!-- Stick UI: Notification Banner
     Requires: stick.js
     Optional: stick-ui.css
     Variants: stk-notification-info / success / warning / error
-->
<div class="stk-notification stk-notification-info" data-stick-transition="fade">
  <span class="stk-notification-content">This is an informational message.</span>
  <button class="stk-notification-dismiss"
          data-stick="click:hide:" data-stick-target="parent"
          aria-label="Dismiss">&times;</button>
</div>
```

**Step 3: Commit**

```bash
git add stick-ui/
git commit -m "feat(ui): add Notification Banner component — 4 variants"
```

---

### Task 14: Copy Button component

**Files:**
- Append to: `stick-ui/stick-ui.css`
- Create: `stick-ui/components/copy-button.html`

**Step 1: Write CSS**

```css
/* ── Copy Button ────────────────────────────────────── */
.stk-copy-btn {
  display: inline-flex; align-items: center; gap: var(--stk-space-2);
  padding: var(--stk-space-2) var(--stk-space-3);
  border: 1px solid var(--stk-border); border-radius: var(--stk-radius-md);
  background: var(--stk-bg); color: var(--stk-fg); font-size: var(--stk-text-sm);
  cursor: pointer; transition: all var(--stk-duration) var(--stk-easing);
}
.stk-copy-btn:hover { background: var(--stk-muted-fg); }
```

**Step 2: Write HTML**

Create `stick-ui/components/copy-button.html`:

```html
<!-- Stick UI: Copy Button
     Requires: stick.js
     Optional: stick-ui.css
     Copies text from data-stick-copy attribute or target's textContent
-->
<button class="stk-copy-btn"
        data-stick="click:copy:Text to copy"
        data-stick-2="click:set-text:Copied!"
        data-stick-3="click:wait:1500"
        data-stick-4="click:set-text:Copy">
  Copy
</button>
```

**Step 3: Commit**

```bash
git add stick-ui/
git commit -m "feat(ui): add Copy Button component"
```

---

### Task 15: Loading Skeleton component

**Files:**
- Append to: `stick-ui/stick-ui.css`
- Create: `stick-ui/components/skeleton.html`

**Step 1: Write CSS**

```css
/* ── Loading Skeleton ───────────────────────────────── */
.stk-skeleton {
  background: linear-gradient(90deg, var(--stk-muted-fg) 25%, var(--stk-border) 50%, var(--stk-muted-fg) 75%);
  background-size: 200% 100%;
  animation: stk-shimmer 1.5s infinite;
  border-radius: var(--stk-radius-md);
}
.stk-skeleton-text { height: 1em; margin: var(--stk-space-2) 0; }
.stk-skeleton-heading { height: 1.5em; width: 60%; margin: var(--stk-space-2) 0; }
.stk-skeleton-avatar { width: 40px; height: 40px; border-radius: var(--stk-radius-full); }
.stk-skeleton-card { height: 120px; }
@keyframes stk-shimmer {
  0%   { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```

**Step 2: Write HTML**

Create `stick-ui/components/skeleton.html`:

```html
<!-- Stick UI: Loading Skeleton
     Requires: stick-ui.css (CSS only — no stick.js needed)
     Use hidden attribute to hide when content loads.
     Combine with data-stick="ready:hide:" or fetch loading states.
-->
<div>
  <div class="stk-skeleton stk-skeleton-heading"></div>
  <div class="stk-skeleton stk-skeleton-text" style="width:90%"></div>
  <div class="stk-skeleton stk-skeleton-text" style="width:75%"></div>
  <div class="stk-skeleton stk-skeleton-text" style="width:85%"></div>
</div>
```

**Step 3: Commit**

```bash
git add stick-ui/
git commit -m "feat(ui): add Loading Skeleton component — CSS only"
```

---

## Phase 4: Tier 2 Components (with plugins)

### Task 16: Toast plugin + component

**Files:**
- Create: `stick-ui/plugins/toast.js`
- Append to: `stick-ui/stick-ui.css`
- Create: `stick-ui/components/toast.html`
- Test: `test/stick.test.html`

**Step 1: Write the test**

```js
suite('Plugin: toast', () => {
  test('toast handler creates a toast element in container', () => {
    // Create container
    const container = el('<div id="stk-toast-zone"></div>');
    document.getElementById('fixture').appendChild(container);
    // Register plugin
    Stick.handlers['toast'](el('<button></button>'), 'Hello toast!', null, null);
    const toasts = container.querySelectorAll('.stk-toast');
    assert(toasts.length >= 1, 'should create at least one toast');
  });
});
```

**Step 2: Write plugin**

Create `stick-ui/plugins/toast.js`:

```js
/*!
 * Stick UI — Toast plugin
 * Stick.use(stkToast) or <script src="stick-ui/plugins/toast.js">
 *
 * Usage: data-stick="click:toast:Message here"
 * Container: <div id="stk-toast-zone"></div> (auto-created if missing)
 */
(function (root) {
  'use strict';

  const DEFAULTS = { duration: 3000, position: 'bottom-right' };

  function getContainer() {
    let c = document.getElementById('stk-toast-zone');
    if (!c) {
      c = document.createElement('div');
      c.id = 'stk-toast-zone';
      c.className = 'stk-toast-zone';
      document.body.appendChild(c);
    }
    return c;
  }

  function createToast(message, variant) {
    const t = document.createElement('div');
    t.className = 'stk-toast' + (variant ? ` stk-toast-${variant}` : '');
    t.setAttribute('role', 'status');
    t.setAttribute('aria-live', 'polite');
    t.innerHTML = `<span class="stk-toast-message">${message}</span>
      <button class="stk-toast-dismiss" aria-label="Dismiss">&times;</button>`;
    t.querySelector('.stk-toast-dismiss').addEventListener('click', () => dismiss(t));
    return t;
  }

  function dismiss(t) {
    t.classList.add('stk-toast-exit');
    t.addEventListener('animationend', () => t.remove(), { once: true });
    // Fallback if no animation
    setTimeout(() => { if (t.parentElement) t.remove(); }, 500);
  }

  const stkToast = {
    install(stick) {
      stick.add('toast', (el, param) => {
        // param format: "message" or "variant:message"
        let variant = '', message = param;
        const match = param.match(/^(success|error|warning|info):(.+)/);
        if (match) { variant = match[1]; message = match[2]; }

        const container = getContainer();
        const toast = createToast(message, variant);
        container.appendChild(toast);

        setTimeout(() => dismiss(toast), DEFAULTS.duration);
      });
    }
  };

  // Auto-register if Stick is available, otherwise export
  if (root.Stick) root.Stick.use(stkToast);
  if (typeof module !== 'undefined') module.exports = stkToast;
  root.stkToast = stkToast;
}(typeof window !== 'undefined' ? window : this));
```

**Step 3: Write toast CSS**

```css
/* ── Toast ──────────────────────────────────────────── */
.stk-toast-zone {
  position: fixed; bottom: var(--stk-space-4); right: var(--stk-space-4);
  display: flex; flex-direction: column-reverse; gap: var(--stk-space-2);
  z-index: var(--stk-z-toast); pointer-events: none;
}
.stk-toast {
  display: flex; align-items: center; gap: var(--stk-space-2);
  padding: var(--stk-space-3) var(--stk-space-4);
  background: var(--stk-fg); color: var(--stk-bg); border-radius: var(--stk-radius-md);
  font-size: var(--stk-text-sm); box-shadow: var(--stk-shadow-lg);
  pointer-events: auto;
  animation: stk-toast-in var(--stk-duration-slow) var(--stk-easing);
}
.stk-toast-exit { animation: stk-toast-out var(--stk-duration) var(--stk-easing) forwards; }
.stk-toast-success { background: var(--stk-success); color: var(--stk-success-fg); }
.stk-toast-error   { background: var(--stk-destructive); color: var(--stk-destructive-fg); }
.stk-toast-warning  { background: var(--stk-warning); color: var(--stk-warning-fg); }
.stk-toast-dismiss {
  background: none; border: none; color: inherit; cursor: pointer;
  font-size: var(--stk-text-lg); line-height: 1; opacity: 0.7; pointer-events: auto;
}
.stk-toast-dismiss:hover { opacity: 1; }
@keyframes stk-toast-in {
  from { opacity: 0; transform: translateY(8px) scale(0.95); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes stk-toast-out {
  from { opacity: 1; transform: translateY(0) scale(1); }
  to   { opacity: 0; transform: translateY(8px) scale(0.95); }
}
```

**Step 4: Write component HTML**

Create `stick-ui/components/toast.html`:

```html
<!-- Stick UI: Toast
     Requires: stick.js + stick-ui/plugins/toast.js
     Optional: stick-ui.css
     Container auto-creates. Add <div id="stk-toast-zone"></div> to customize position.
     Variants in param: "success:Saved!" / "error:Failed!" / "warning:Careful!" / "info:FYI"
-->
<button data-stick="click:toast:Item saved successfully!">Default toast</button>
<button data-stick="click:toast:success:Changes saved!">Success toast</button>
<button data-stick="click:toast:error:Something went wrong.">Error toast</button>
```

**Step 5: Commit**

```bash
git add stick-ui/ test/stick.test.html
git commit -m "feat(ui): add Toast plugin + component — 4 variants, auto-dismiss, stacking"
```

---

### Task 17: Dropdown plugin + component

**Files:**
- Create: `stick-ui/plugins/dropdown.js`
- Append to: `stick-ui/stick-ui.css`
- Create: `stick-ui/components/dropdown.html`

**Step 1: Write plugin**

Create `stick-ui/plugins/dropdown.js`:

```js
/*!
 * Stick UI — Dropdown plugin
 * Handles: click-outside close, Escape key close, group exclusivity
 *
 * Usage: data-stick="click:dropdown" data-stick-target="#menu"
 */
(function (root) {
  'use strict';

  const stkDropdown = {
    install(stick) {
      // Track open dropdowns for click-outside
      const openDropdowns = new Set();

      document.addEventListener('click', (e) => {
        openDropdowns.forEach(({ trigger, menu }) => {
          if (!trigger.contains(e.target) && !menu.contains(e.target)) {
            menu.hidden = true;
            trigger.setAttribute('aria-expanded', 'false');
            openDropdowns.delete({ trigger, menu });
          }
        });
        // Clean stale entries
        openDropdowns.forEach(entry => { if (entry.menu.hidden) openDropdowns.delete(entry); });
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          openDropdowns.forEach(({ trigger, menu }) => {
            menu.hidden = true;
            trigger.setAttribute('aria-expanded', 'false');
            trigger.focus();
          });
          openDropdowns.clear();
        }
      });

      stick.add('dropdown', (el, p, e, target) => {
        const isOpen = !target.hidden;
        // Close others in same group
        const group = target.dataset.stickGroup;
        if (group) {
          document.querySelectorAll(`[data-stick-group="${group}"]`).forEach(m => {
            if (m !== target) m.hidden = true;
          });
        }

        target.hidden = isOpen;
        el.setAttribute('aria-expanded', String(!isOpen));

        if (!isOpen) {
          openDropdowns.add({ trigger: el, menu: target });
          // Focus first item
          const first = target.querySelector('[role="menuitem"]');
          if (first) first.focus();
        } else {
          openDropdowns.forEach(entry => { if (entry.menu === target) openDropdowns.delete(entry); });
        }
      });
    }
  };

  if (root.Stick) root.Stick.use(stkDropdown);
  if (typeof module !== 'undefined') module.exports = stkDropdown;
  root.stkDropdown = stkDropdown;
}(typeof window !== 'undefined' ? window : this));
```

**Step 2: Write CSS**

```css
/* ── Dropdown ───────────────────────────────────────── */
.stk-dropdown { position: relative; display: inline-block; }
.stk-dropdown-trigger {
  display: inline-flex; align-items: center; gap: var(--stk-space-2);
  padding: var(--stk-space-2) var(--stk-space-3);
  border: 1px solid var(--stk-border); border-radius: var(--stk-radius-md);
  background: var(--stk-bg); color: var(--stk-fg); font-size: var(--stk-text-sm);
  cursor: pointer;
}
.stk-dropdown-menu {
  position: absolute; top: 100%; left: 0; margin-top: var(--stk-space-1);
  min-width: 160px; padding: var(--stk-space-1) 0;
  background: var(--stk-bg); border: 1px solid var(--stk-border);
  border-radius: var(--stk-radius-md); box-shadow: var(--stk-shadow-md);
  z-index: var(--stk-z-dropdown);
}
.stk-dropdown-item {
  display: block; width: 100%; padding: var(--stk-space-2) var(--stk-space-3);
  background: none; border: none; text-align: left; cursor: pointer;
  font-size: var(--stk-text-sm); color: var(--stk-fg);
  transition: background var(--stk-duration) var(--stk-easing);
}
.stk-dropdown-item:hover, .stk-dropdown-item:focus { background: var(--stk-muted-fg); outline: none; }
.stk-dropdown-separator { height: 1px; background: var(--stk-border); margin: var(--stk-space-1) 0; }
```

**Step 3: Write HTML**

Create `stick-ui/components/dropdown.html`:

```html
<!-- Stick UI: Dropdown
     Requires: stick.js + stick-ui/plugins/dropdown.js
     Optional: stick-ui.css
-->
<div class="stk-dropdown">
  <button class="stk-dropdown-trigger" aria-expanded="false" aria-haspopup="true"
          data-stick="click:dropdown" data-stick-target="next">
    Options
  </button>
  <div class="stk-dropdown-menu" role="menu" hidden>
    <button class="stk-dropdown-item" role="menuitem">Edit</button>
    <button class="stk-dropdown-item" role="menuitem">Duplicate</button>
    <div class="stk-dropdown-separator"></div>
    <button class="stk-dropdown-item" role="menuitem" style="color:var(--stk-destructive)">Delete</button>
  </div>
</div>
```

**Step 4: Commit**

```bash
git add stick-ui/
git commit -m "feat(ui): add Dropdown plugin + component — click-outside, Escape, group"
```

---

### Task 18: Tooltip plugin + component

**Files:**
- Create: `stick-ui/plugins/tooltip.js`
- Append to: `stick-ui/stick-ui.css`
- Create: `stick-ui/components/tooltip.html`

**Step 1: Write plugin**

Create `stick-ui/plugins/tooltip.js`:

```js
/*!
 * Stick UI — Tooltip plugin
 * Usage: data-stick="mouseenter:tooltip:Tooltip text" data-stick-2="mouseleave:tooltip-hide"
 * Or simpler: just add data-stk-tooltip="Text" and use auto-init
 */
(function (root) {
  'use strict';

  let activeTooltip = null;

  function position(tooltip, anchor) {
    const rect = anchor.getBoundingClientRect();
    const pos = anchor.dataset.stkTooltipPos || 'top';
    tooltip.style.position = 'fixed';
    tooltip.style.zIndex = 'var(--stk-z-tooltip, 400)';
    const gap = 6;
    switch (pos) {
      case 'bottom':
        tooltip.style.top = (rect.bottom + gap) + 'px';
        tooltip.style.left = (rect.left + rect.width / 2) + 'px';
        tooltip.style.transform = 'translateX(-50%)';
        break;
      case 'left':
        tooltip.style.top = (rect.top + rect.height / 2) + 'px';
        tooltip.style.left = (rect.left - gap) + 'px';
        tooltip.style.transform = 'translate(-100%, -50%)';
        break;
      case 'right':
        tooltip.style.top = (rect.top + rect.height / 2) + 'px';
        tooltip.style.left = (rect.right + gap) + 'px';
        tooltip.style.transform = 'translateY(-50%)';
        break;
      default: // top
        tooltip.style.top = (rect.top - gap) + 'px';
        tooltip.style.left = (rect.left + rect.width / 2) + 'px';
        tooltip.style.transform = 'translate(-50%, -100%)';
    }
  }

  const stkTooltip = {
    install(stick) {
      stick.add('tooltip', (el, param) => {
        if (activeTooltip) activeTooltip.remove();
        const tip = document.createElement('div');
        tip.className = 'stk-tooltip';
        tip.setAttribute('role', 'tooltip');
        tip.textContent = param;
        document.body.appendChild(tip);
        position(tip, el);
        activeTooltip = tip;
      });

      stick.add('tooltip-hide', () => {
        if (activeTooltip) { activeTooltip.remove(); activeTooltip = null; }
      });
    }
  };

  if (root.Stick) root.Stick.use(stkTooltip);
  if (typeof module !== 'undefined') module.exports = stkTooltip;
  root.stkTooltip = stkTooltip;
}(typeof window !== 'undefined' ? window : this));
```

**Step 2: Write CSS**

```css
/* ── Tooltip ────────────────────────────────────────── */
.stk-tooltip {
  padding: var(--stk-space-1) var(--stk-space-2);
  background: var(--stk-fg); color: var(--stk-bg);
  font-size: var(--stk-text-xs); border-radius: var(--stk-radius-sm);
  white-space: nowrap; pointer-events: none;
  animation: stk-fade-in var(--stk-duration) var(--stk-easing);
  box-shadow: var(--stk-shadow-sm);
}
```

**Step 3: Write HTML**

Create `stick-ui/components/tooltip.html`:

```html
<!-- Stick UI: Tooltip
     Requires: stick.js + stick-ui/plugins/tooltip.js
     Optional: stick-ui.css
     Position: data-stk-tooltip-pos="top|bottom|left|right" (default: top)
-->
<button data-stick="mouseenter:tooltip:This is a tooltip"
        data-stick-2="mouseleave:tooltip-hide:"
        data-stick-3="focus:tooltip:This is a tooltip"
        data-stick-4="blur:tooltip-hide:">
  Hover me
</button>
```

**Step 4: Commit**

```bash
git add stick-ui/
git commit -m "feat(ui): add Tooltip plugin + component — 4 positions, hover+focus"
```

---

### Task 19: Dialog component (enhanced)

**Files:**
- Append to: `stick-ui/stick-ui.css`
- Create: `stick-ui/components/dialog.html`

No new plugin needed — uses existing `show-modal` / `close-modal` + CSS.

**Step 1: Write CSS**

```css
/* ── Dialog ─────────────────────────────────────────── */
.stk-dialog {
  border: none; border-radius: var(--stk-radius-lg); padding: 0;
  box-shadow: var(--stk-shadow-lg); max-width: 420px; width: 90%;
  background: var(--stk-bg); color: var(--stk-fg);
  animation: stk-dialog-in var(--stk-duration-slow) var(--stk-easing);
}
.stk-dialog::backdrop { background: rgba(0,0,0,0.5); }
.stk-dialog-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: var(--stk-space-4) var(--stk-space-6);
  border-bottom: 1px solid var(--stk-border);
}
.stk-dialog-title { font-size: var(--stk-text-lg); font-weight: 600; margin: 0; }
.stk-dialog-close {
  background: none; border: none; padding: var(--stk-space-1); cursor: pointer;
  color: var(--stk-muted); font-size: var(--stk-text-lg); line-height: 1;
}
.stk-dialog-close:hover { color: var(--stk-fg); }
.stk-dialog-body { padding: var(--stk-space-4) var(--stk-space-6); font-size: var(--stk-text-sm); }
.stk-dialog-footer {
  display: flex; justify-content: flex-end; gap: var(--stk-space-2);
  padding: var(--stk-space-4) var(--stk-space-6);
  border-top: 1px solid var(--stk-border);
}
@keyframes stk-dialog-in {
  from { opacity: 0; transform: scale(0.95); }
  to   { opacity: 1; transform: scale(1); }
}
/* Buttons used inside dialog */
.stk-btn {
  display: inline-flex; align-items: center; justify-content: center;
  padding: var(--stk-space-2) var(--stk-space-4);
  border-radius: var(--stk-radius-md); font-size: var(--stk-text-sm); font-weight: 500;
  cursor: pointer; transition: all var(--stk-duration) var(--stk-easing);
  border: 1px solid var(--stk-border); background: var(--stk-bg); color: var(--stk-fg);
}
.stk-btn:hover { background: var(--stk-muted-fg); }
.stk-btn-primary { background: var(--stk-primary); color: var(--stk-primary-fg); border-color: var(--stk-primary); }
.stk-btn-primary:hover { opacity: 0.9; }
.stk-btn-destructive { background: var(--stk-destructive); color: var(--stk-destructive-fg); border-color: var(--stk-destructive); }
.stk-btn-destructive:hover { opacity: 0.9; }
```

**Step 2: Write HTML**

Create `stick-ui/components/dialog.html`:

```html
<!-- Stick UI: Dialog (Modal)
     Requires: stick.js
     Optional: stick-ui.css
     Uses native <dialog> — no plugin needed.
-->
<button class="stk-btn" data-stick="click:show-modal:" data-stick-target="#my-dialog">
  Open dialog
</button>
<dialog id="my-dialog" class="stk-dialog">
  <div class="stk-dialog-header">
    <h3 class="stk-dialog-title">Dialog title</h3>
    <button class="stk-dialog-close" data-stick="click:close-modal:" data-stick-target="closest:dialog"
            aria-label="Close">&times;</button>
  </div>
  <div class="stk-dialog-body">
    <p>Dialog content goes here.</p>
  </div>
  <div class="stk-dialog-footer">
    <button class="stk-btn" data-stick="click:close-modal:" data-stick-target="closest:dialog">Cancel</button>
    <button class="stk-btn stk-btn-primary" data-stick="click:close-modal:confirmed" data-stick-target="closest:dialog">Confirm</button>
  </div>
</dialog>
```

**Step 3: Commit**

```bash
git add stick-ui/
git commit -m "feat(ui): add Dialog component + base button styles (.stk-btn)"
```

---

### Task 20: Toggle Group component

**Files:**
- Append to: `stick-ui/stick-ui.css`
- Create: `stick-ui/components/toggle-group.html`

No plugin needed — uses `add-class` + `remove-class` on siblings.

**Step 1: Write CSS**

```css
/* ── Toggle Group ───────────────────────────────────── */
.stk-toggle-group {
  display: inline-flex; border: 1px solid var(--stk-border); border-radius: var(--stk-radius-md);
  overflow: hidden;
}
.stk-toggle-group-item {
  padding: var(--stk-space-2) var(--stk-space-3); background: var(--stk-bg);
  border: none; border-right: 1px solid var(--stk-border);
  font-size: var(--stk-text-sm); color: var(--stk-fg); cursor: pointer;
  transition: all var(--stk-duration) var(--stk-easing);
}
.stk-toggle-group-item:last-child { border-right: none; }
.stk-toggle-group-item:hover { background: var(--stk-muted-fg); }
.stk-toggle-group-item[aria-pressed="true"] { background: var(--stk-primary); color: var(--stk-primary-fg); }
```

**Step 2: Write HTML**

Create `stick-ui/components/toggle-group.html`:

```html
<!-- Stick UI: Toggle Group
     Requires: stick.js + set-aria / toggle-aria
     Optional: stick-ui.css
     Radio behavior: clicking one deselects siblings.
-->
<div class="stk-toggle-group" role="group" aria-label="View mode">
  <button class="stk-toggle-group-item" role="radio" aria-pressed="true"
          data-stick="click:set-aria:pressed:true"
          data-stick-2="click:set-aria:pressed:false" data-stick-target-2="siblings">Grid</button>
  <button class="stk-toggle-group-item" role="radio" aria-pressed="false"
          data-stick="click:set-aria:pressed:true"
          data-stick-2="click:set-aria:pressed:false" data-stick-target-2="siblings">List</button>
  <button class="stk-toggle-group-item" role="radio" aria-pressed="false"
          data-stick="click:set-aria:pressed:true"
          data-stick-2="click:set-aria:pressed:false" data-stick-target-2="siblings">Table</button>
</div>
```

**Step 3: Commit**

```bash
git add stick-ui/
git commit -m "feat(ui): add Toggle Group component — radio behavior via ARIA"
```

---

## Phase 5: Tier 3 Components (advanced plugins)

> Tier 3 components (Command Palette, Data Table, Stepper, Autocomplete) are complex enough that each deserves its own dedicated plan document once Phases 1-4 are complete. Placeholder tasks:

### Task 21: Plan and implement Command Palette
### Task 22: Plan and implement Data Table (sort + filter + paginate)
### Task 23: Plan and implement Stepper / Wizard
### Task 24: Plan and implement Search Autocomplete

Each will follow the same pattern: write plugin in `stick-ui/plugins/`, CSS in `stick-ui/stick-ui.css`, HTML snippet in `stick-ui/components/`.

---

## Phase 6: Documentation Site

### Task 25: Build docs site

**Files:**
- Create: `docs/index.html` — landing + getting started
- Create: `docs/components.html` — component catalog
- Create: `docs/style.css` — uses stick-ui.css + site styles

The site is built entirely with Stick.js + stick-ui.css (dogfooding). Each component preview IS the real component running. Code blocks have copy buttons using the copy handler.

Detailed implementation to be planned after Phases 1-4 are complete.

**Commit:**

```bash
git add docs/
git commit -m "feat(docs): add documentation site with component catalog"
```
