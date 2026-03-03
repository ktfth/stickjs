/*!
 * Stick UI — Dropdown plugin
 * Usage: data-stick="click:dropdown" data-stick-target="#menu"
 * Features: click-outside close, Escape key, group exclusivity
 */
(function (root) {
  'use strict';

  var stkDropdown = {
    install: function(stick) {
      var openMenus = [];

      function closeAll() {
        openMenus.forEach(function(entry) {
          entry.menu.hidden = true;
          entry.trigger.setAttribute('aria-expanded', 'false');
        });
        openMenus = [];
      }

      document.addEventListener('click', function(e) {
        var remaining = [];
        openMenus.forEach(function(entry) {
          if (!entry.trigger.contains(e.target) && !entry.menu.contains(e.target)) {
            entry.menu.hidden = true;
            entry.trigger.setAttribute('aria-expanded', 'false');
          } else {
            remaining.push(entry);
          }
        });
        openMenus = remaining;
      }, true);

      document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && openMenus.length) {
          var last = openMenus[openMenus.length - 1];
          closeAll();
          last.trigger.focus();
        }
      });

      stick.add('dropdown', function(el, p, e, target) {
        var isOpen = !target.hidden;

        // Close others in same group
        var group = target.dataset.stickGroup;
        if (group) {
          document.querySelectorAll('[data-stick-group="' + group + '"]').forEach(function(m) {
            if (m !== target) m.hidden = true;
          });
        }

        target.hidden = isOpen;
        el.setAttribute('aria-expanded', String(!isOpen));

        if (!isOpen) {
          openMenus.push({ trigger: el, menu: target });
          var first = target.querySelector('[role="menuitem"]');
          if (first) first.focus();
        } else {
          openMenus = openMenus.filter(function(entry) { return entry.menu !== target; });
        }
      });
    }
  };

  if (root.Stick) root.Stick.use(stkDropdown);
  if (typeof module !== 'undefined' && module.exports) module.exports = stkDropdown;
  root.stkDropdown = stkDropdown;
}(typeof window !== 'undefined' ? window : this));
