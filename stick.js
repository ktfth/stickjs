/*!
 * Stick.js — declarative behavior for HTML elements
 * https://github.com/kaiquekandykoga/Stickjs
 *
 * Syntax:
 *   data-stick="event:handler:param"
 *   data-stick-target="#selector"        apply handler to another element
 *   data-stick-2="event:handler:param"   stack behaviors (up to data-stick-5)
 *   data-stick-once                      remove listener after first run
 *   data-stick-debounce="300"            debounce (ms) before running handler
 *   data-stick-confirm="Are you sure?"   require confirmation before handler
 *   data-stick-method="POST"             HTTP method for fetch handler
 *   data-stick-swap="beforeend"          fetch insertion mode (default: innerHTML)
 *   data-stick-loading="Loading…"        button text while fetch is in-flight
 *
 * Synthetic events:
 *   intersect  — fires when element enters the viewport (IntersectionObserver)
 *
 * Handler signature:
 *   Stick.add('name', (el, param, event, target) => { ... })
 *     el     — element with data-stick (the trigger)
 *     param  — string after the second colon (may contain colons)
 *     event  — original DOM Event (or synthetic {type})
 *     target — resolved target element (data-stick-target or el)
 *
 * API:
 *   Stick.add(name, fn)    register a handler (chainable)
 *   Stick.init(root?)      scan and bind [data-stick] elements (chainable)
 *   Stick.observe(root?)   auto-bind new elements via MutationObserver (chainable)
 *   Stick.parse(value)     parse data-stick string → { event, handler, param }
 */

(function (global) {
  'use strict';

  const handlers = {};
  const bound    = new WeakSet();

  // ── helpers ────────────────────────────────────────────────────────

  function debounce(fn, ms) {
    let t;
    return function (...args) { clearTimeout(t); t = setTimeout(() => fn.apply(this, args), ms); };
  }

  // Insert HTML into target according to swap mode
  function swap(target, html, mode) {
    switch (mode) {
      case 'outerHTML':   target.outerHTML = html;                    break;
      case 'beforeend':   target.insertAdjacentHTML('beforeend', html); break;
      case 'afterend':    target.insertAdjacentHTML('afterend',  html); break;
      case 'beforebegin': target.insertAdjacentHTML('beforebegin', html); break;
      case 'afterbegin':  target.insertAdjacentHTML('afterbegin',  html); break;
      default:            target.innerHTML = html;                    break; // innerHTML
    }
  }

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
      if (bound.has(el)) return;
      bound.add(el);

      const targetSel = el.dataset.stickTarget;
      const target    = targetSel ? document.querySelector(targetSel) : el;
      if (targetSel && !target) console.warn(`[Stick] target not found: "${targetSel}"`);

      const once        = 'stickOnce'    in el.dataset;
      const confirmMsg  = el.dataset.stickConfirm;
      const debounceMs  = parseInt(el.dataset.stickDebounce, 10) || 0;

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

        // Synthetic: intersect (IntersectionObserver)
        if (event === 'intersect') {
          const io = new IntersectionObserver((entries, obs) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              if (confirmMsg && !window.confirm(confirmMsg)) return;
              handlers[handler](el, param, { type: 'intersect', entry }, target || el);
              if (once) obs.unobserve(el);
            });
          });
          io.observe(el);
          return;
        }

        let fn = (e) => {
          if (confirmMsg && !window.confirm(confirmMsg)) return;
          handlers[handler](el, param, e, target || el);
        };

        if (debounceMs > 0) fn = debounce(fn, debounceMs);

        el.addEventListener(event, fn, { once });
      });
    },

    init(root = document) {
      root.querySelectorAll('[data-stick]').forEach((el) => this.bind(el));
      return this;
    },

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
    // Attr
    .add('set-attr',     (el, p, e, t) => { const [a, ...v] = p.split(':'); t.setAttribute(a, v.join(':')); })
    .add('remove-attr',  (el, p, e, t) => { t.removeAttribute(p); })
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
    // Network
    .add('fetch', async (el, param, e, target) => {
      e?.preventDefault?.();
      const method  = (el.dataset.stickMethod  || 'GET').toUpperCase();
      const swapMode = el.dataset.stickSwap    || 'innerHTML';
      const loading  = el.dataset.stickLoading || '';
      const prev     = el.textContent;
      if (loading) el.textContent = loading;
      el.setAttribute('aria-busy', 'true');
      try {
        const body = method === 'GET' ? undefined
          : new FormData(el.closest('form') || el);
        const res  = await fetch(param, { method, body });
        const text = await res.text();
        swap(target, text, swapMode);
        Stick.init(target);
      } catch (err) {
        console.error('[Stick:fetch]', err);
        target.textContent = `Error: ${err.message}`;
      } finally {
        if (loading) el.textContent = prev;
        el.removeAttribute('aria-busy');
      }
    });

  // ── auto-init ─────────────────────────────────────────────────────

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { Stick.init(); Stick.observe(); });
  } else {
    Stick.init();
    Stick.observe();
  }

  global.Stick = Stick;
})(window);
