/*!
 * Stick.js — declarative behavior for HTML elements
 * https://github.com/kaiquekandykoga/Stickjs
 *
 * Syntax:
 *   data-stick="event:handler:param"
 *   data-stick-target="#selector"   (optional — apply handler to another element)
 *   data-stick-2="event:handler:param"  (stack multiple behaviors)
 *
 * Examples:
 *   <button data-stick="click:toggle-class:open" data-stick-target="#menu">Menu</button>
 *   <button data-stick="click:copy:text to copy">Copy</button>
 *   <input  data-stick="input:add-class:dirty">
 *
 * Register custom handlers:
 *   Stick.add('name', (el, param, event, target) => { ... })
 *     el     — element with data-stick (the trigger)
 *     param  — string after second colon
 *     event  — original DOM Event
 *     target — resolved target (data-stick-target selector, or el itself)
 *
 * Manual scan:
 *   Stick.init()             // whole document
 *   Stick.init(container)    // scoped to a node (after dynamic render)
 */

(function (global) {
  'use strict';

  const handlers = {};

  // ── core ──────────────────────────────────────────────────────────

  const Stick = {
    add(name, fn) {
      handlers[name] = fn;
      return this;
    },

    parse(value) {
      if (!value) return null;
      const i1 = value.indexOf(':');
      const i2 = value.indexOf(':', i1 + 1);
      if (i1 === -1 || i2 === -1) return null;
      return {
        event:   value.slice(0, i1).trim(),
        handler: value.slice(i1 + 1, i2).trim(),
        param:   value.slice(i2 + 1).trim(),
      };
    },

    bind(el) {
      // Resolve target element: data-stick-target="#id" or el itself
      const targetSel = el.dataset.stickTarget;
      const target = targetSel ? document.querySelector(targetSel) : el;

      if (targetSel && !target) {
        console.warn(`[Stick] target not found: "${targetSel}"`);
      }

      // Support data-stick, data-stick-2, data-stick-3 …
      ['stick', 'stick2', 'stick3', 'stick4', 'stick5'].forEach((key) => {
        const value = el.dataset[key];
        if (!value) return;

        const parsed = this.parse(value);
        if (!parsed) return;

        const { event, handler, param } = parsed;

        if (typeof handlers[handler] !== 'function') {
          console.warn(`[Stick] unknown handler: "${handler}"`);
          return;
        }

        el.addEventListener(event, (e) => {
          handlers[handler](el, param, e, target || el);
        });
      });
    },

    init(root = document) {
      root.querySelectorAll('[data-stick]').forEach((el) => this.bind(el));
      return this;
    },
  };

  // ── built-in handlers ─────────────────────────────────────────────

  Stick
    .add('show',         (el, p, e, t) => { t.hidden = false; })
    .add('hide',         (el, p, e, t) => { t.hidden = true; })
    .add('toggle',       (el, p, e, t) => { t.hidden = !t.hidden; })
    .add('add-class',    (el, p, e, t) => { t.classList.add(p); })
    .add('remove-class', (el, p, e, t) => { t.classList.remove(p); })
    .add('toggle-class', (el, p, e, t) => { t.classList.toggle(p); })
    .add('set-text',     (el, p, e, t) => { t.textContent = p; })
    .add('set-value',    (el, p, e, t) => { t.value = p; })
    .add('focus',        (el, p, e, t) => { t.focus(); })
    .add('scroll-to',    (el, p, e, t) => { t.scrollIntoView({ behavior: 'smooth' }); })
    .add('copy',         (el, p)       => { navigator.clipboard?.writeText(p || el.textContent.trim()); })
    .add('log',          (el, p)       => { console.log('[Stick]', p || el); })
    .add('alert',        (el, p)       => { window.alert(p); })
    .add('submit',       (el, p, e, t) => { t.closest('form')?.submit(); })
    .add('reset',        (el, p, e, t) => { t.closest('form')?.reset(); })
    .add('prevent',      (el, p, e)    => { e.preventDefault(); });

  // ── auto-init ─────────────────────────────────────────────────────

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Stick.init());
  } else {
    Stick.init();
  }

  global.Stick = Stick;
})(window);
