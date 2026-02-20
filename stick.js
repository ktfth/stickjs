/*!
 * Stick.js — declarative behavior for HTML elements
 *
 * Syntax:  data-stick="event:handler:param"
 * Example: data-stick="click:log:hello world"
 *
 * Register handlers: Stick.add('name', (el, param, event) => { ... })
 * Manual scan:       Stick.init()           // whole document
 *                    Stick.init(container)  // scoped to a node
 */

(function (global) {
  'use strict';

  const handlers = {};

  const Stick = {
    /**
     * Register a named handler.
     * @param {string}   name
     * @param {Function} fn   (el, param, event) => void
     * @returns {Stick}  chainable
     */
    add(name, fn) {
      handlers[name] = fn;
      return this;
    },

    /**
     * Parse a data-stick value.
     * Format: "event:handler:param"  (param may contain colons)
     * @param  {string} value
     * @returns {{ event, handler, param } | null}
     */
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

    /**
     * Bind a single element.
     * @param {Element} el
     */
    bind(el) {
      const parsed = this.parse(el.dataset.stick);
      if (!parsed) return;

      const { event, handler, param } = parsed;

      if (typeof handlers[handler] !== 'function') {
        console.warn(`[Stick] Unknown handler: "${handler}"`);
        return;
      }

      el.addEventListener(event, (e) => handlers[handler](el, param, e));
    },

    /**
     * Scan and bind all [data-stick] elements inside root.
     * @param {Document|Element} root  defaults to document
     * @returns {Stick} chainable
     */
    init(root = document) {
      root.querySelectorAll('[data-stick]').forEach((el) => this.bind(el));
      return this;
    },
  };

  // Auto-init after DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Stick.init());
  } else {
    Stick.init();
  }

  global.Stick = Stick;
})(window);
