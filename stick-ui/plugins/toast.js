/*!
 * Stick UI — Toast plugin
 * Usage: data-stick="click:toast:Message here"
 *        data-stick="click:toast:success:Saved!"
 * Container: auto-created, or add <div id="stk-toast-zone"></div>
 */
(function (root) {
  'use strict';

  function getContainer() {
    var c = document.getElementById('stk-toast-zone');
    if (!c) {
      c = document.createElement('div');
      c.id = 'stk-toast-zone';
      c.className = 'stk-toast-zone';
      document.body.appendChild(c);
    }
    return c;
  }

  function dismiss(t) {
    t.classList.add('stk-toast-exit');
    t.addEventListener('animationend', function() { t.remove(); }, { once: true });
    setTimeout(function() { if (t.parentElement) t.remove(); }, 500);
  }

  var stkToast = {
    install: function(stick) {
      stick.add('toast', function(el, param) {
        var variant = '', message = param;
        var match = param.match(/^(success|error|warning|info):(.+)/);
        if (match) { variant = match[1]; message = match[2]; }

        var container = getContainer();
        var toast = document.createElement('div');
        toast.className = 'stk-toast' + (variant ? ' stk-toast-' + variant : '');
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');
        toast.innerHTML = '<span class="stk-toast-message">' + message + '</span>' +
          '<button class="stk-toast-dismiss" aria-label="Dismiss">&times;</button>';
        toast.querySelector('.stk-toast-dismiss').addEventListener('click', function() { dismiss(toast); });
        container.appendChild(toast);
        setTimeout(function() { dismiss(toast); }, 3000);
      });
    }
  };

  if (root.Stick) root.Stick.use(stkToast);
  if (typeof module !== 'undefined' && module.exports) module.exports = stkToast;
  root.stkToast = stkToast;
}(typeof window !== 'undefined' ? window : this));
