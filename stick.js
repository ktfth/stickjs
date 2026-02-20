/*!
 * Stick.js — declarative behavior for HTML elements
 * https://github.com/kaiquekandykoga/Stickjs
 *
 * Syntax:
 *   data-stick="event:handler:param"
 *   data-stick-target="#selector"        apply handler to another element
 *   data-stick-2="event:handler:param"   stack multiple behaviors (up to 5)
 *   data-stick-once                      run only once, then remove listener
 *   data-stick-method="POST"             HTTP method for fetch handler
 *
 * Handler signature:
 *   Stick.add('name', (el, param, event, target) => { ... })
 *     el     — element with data-stick (the trigger)
 *     param  — string after the second colon (may contain colons)
 *     event  — original DOM Event
 *     target — resolved target element (data-stick-target or el itself)
 *
 * Manual scan (after dynamic content):
 *   Stick.init()            // whole document
 *   Stick.init(container)   // scoped
 */

(function (global) {
  'use strict';

  const handlers = {};
  const bound = new WeakSet(); // prevent double-binding

  // ── core ──────────────────────────────────────────────────────────

  const Stick = {
    add(name, fn) {
      handlers[name] = fn;
      return this;
    },

    // Parse "event:handler:rest of param (may have colons)"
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
      if (bound.has(el)) return; // already bound
      bound.add(el);

      const targetSel = el.dataset.stickTarget;
      const target = targetSel ? document.querySelector(targetSel) : el;
      if (targetSel && !target) {
        console.warn(`[Stick] target not found: "${targetSel}"`);
      }

      const once = 'stickOnce' in el.dataset;

      // Support data-stick, data-stick-2 … data-stick-5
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

        const fn = (e) => handlers[handler](el, param, e, target || el);
        el.addEventListener(event, fn, { once });
      });
    },

    init(root = document) {
      root.querySelectorAll('[data-stick]').forEach((el) => this.bind(el));
      return this;
    },

    // Watch for new [data-stick] elements added to the DOM
    observe(root = document.body) {
      new MutationObserver((mutations) => {
        mutations.forEach(({ addedNodes }) => {
          addedNodes.forEach((node) => {
            if (node.nodeType !== 1) return;
            if (node.matches('[data-stick]')) this.bind(node);
            node.querySelectorAll?.('[data-stick]').forEach((el) => this.bind(el));
          });
        });
      }).observe(root, { childList: true, subtree: true });
      return this;
    },
  };

  // ── built-in handlers ─────────────────────────────────────────────

  Stick
    // Visibility
    .add('show',         (el, p, e, t) => { t.hidden = false; })
    .add('hide',         (el, p, e, t) => { t.hidden = true; })
    .add('toggle',       (el, p, e, t) => { t.hidden = !t.hidden; })
    // CSS classes
    .add('add-class',    (el, p, e, t) => { t.classList.add(p); })
    .add('remove-class', (el, p, e, t) => { t.classList.remove(p); })
    .add('toggle-class', (el, p, e, t) => { t.classList.toggle(p); })
    // Content
    .add('set-text',     (el, p, e, t) => { t.textContent = p; })
    .add('set-html',     (el, p, e, t) => { t.innerHTML = p; })
    .add('set-value',    (el, p, e, t) => { t.value = p; })
    .add('clear',        (el, p, e, t) => { t.textContent = ''; })
    // Focus & scroll
    .add('focus',        (el, p, e, t) => { t.focus(); })
    .add('scroll-to',    (el, p, e, t) => { t.scrollIntoView({ behavior: 'smooth' }); })
    // Clipboard
    .add('copy',         (el, p)       => { navigator.clipboard?.writeText(p || el.textContent.trim()); })
    // Navigation
    .add('navigate',     (el, p)       => { window.location.href = p; })
    // Forms
    .add('submit',       (el, p, e, t) => { (t.tagName === 'FORM' ? t : t.closest('form'))?.submit(); })
    .add('reset',        (el, p, e, t) => { (t.tagName === 'FORM' ? t : t.closest('form'))?.reset(); })
    // Events
    .add('prevent',      (el, p, e)    => { e.preventDefault(); })
    .add('stop',         (el, p, e)    => { e.stopPropagation(); })
    // Debug
    .add('log',          (el, p)       => { console.log('[Stick]', p || el); })
    .add('alert',        (el, p)       => { window.alert(p); })
    // Network — fetch URL, inject response HTML into target
    .add('fetch', async (el, param, e, target) => {
      e.preventDefault();
      const method  = (el.dataset.stickMethod || 'GET').toUpperCase();
      const loading = el.dataset.stickLoading || '';
      const prev    = el.textContent;
      if (loading) el.textContent = loading;
      el.setAttribute('aria-busy', 'true');
      try {
        const res  = await fetch(param, { method });
        const text = await res.text();
        target.innerHTML = text;
        Stick.init(target); // bind any new [data-stick] elements in response
      } catch (err) {
        console.error('[Stick:fetch]', err);
        target.textContent = `Error: ${err.message}`;
      } finally {
        if (loading) el.textContent = prev;
        el.removeAttribute('aria-busy');
      }
    });

  // ── auto-init & observe ───────────────────────────────────────────

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { Stick.init(); Stick.observe(); });
  } else {
    Stick.init();
    Stick.observe();
  }

  global.Stick = Stick;
})(window);
