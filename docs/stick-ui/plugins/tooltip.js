/*!
 * Stick UI — Tooltip plugin
 * Usage: data-stick="mouseenter:tooltip:Text" data-stick-2="mouseleave:tooltip-hide:"
 * Position: data-stk-tooltip-pos="top|bottom|left|right" (default: top)
 */
(function (root) {
  'use strict';

  var active = null;

  function position(tip, anchor) {
    var rect = anchor.getBoundingClientRect();
    var pos = anchor.dataset.stkTooltipPos || 'top';
    var gap = 6;
    tip.style.position = 'fixed';
    tip.style.zIndex = '400';
    // Reset
    tip.style.transform = '';
    tip.style.top = '';
    tip.style.left = '';

    switch (pos) {
      case 'bottom':
        tip.style.top = (rect.bottom + gap) + 'px';
        tip.style.left = (rect.left + rect.width / 2) + 'px';
        tip.style.transform = 'translateX(-50%)';
        break;
      case 'left':
        tip.style.top = (rect.top + rect.height / 2) + 'px';
        tip.style.left = (rect.left - gap) + 'px';
        tip.style.transform = 'translate(-100%, -50%)';
        break;
      case 'right':
        tip.style.top = (rect.top + rect.height / 2) + 'px';
        tip.style.left = (rect.right + gap) + 'px';
        tip.style.transform = 'translateY(-50%)';
        break;
      default: // top
        tip.style.top = (rect.top - gap) + 'px';
        tip.style.left = (rect.left + rect.width / 2) + 'px';
        tip.style.transform = 'translate(-50%, -100%)';
    }
  }

  var stkTooltip = {
    install: function(stick) {
      stick.add('tooltip', function(el, param) {
        if (active) active.remove();
        var tip = document.createElement('div');
        tip.className = 'stk-tooltip';
        tip.setAttribute('role', 'tooltip');
        tip.textContent = param;
        document.body.appendChild(tip);
        position(tip, el);
        active = tip;
      });

      stick.add('tooltip-hide', function() {
        if (active) { active.remove(); active = null; }
      });
    }
  };

  if (root.Stick) root.Stick.use(stkTooltip);
  if (typeof module !== 'undefined' && module.exports) module.exports = stkTooltip;
  root.stkTooltip = stkTooltip;
}(typeof window !== 'undefined' ? window : this));
