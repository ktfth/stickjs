/*!
 * Stick UI — Stepper / Wizard plugin
 * Usage:
 *   data-stick="click:step-next" data-stick-target="#my-stepper"
 *   data-stick="click:step-prev" data-stick-target="#my-stepper"
 *   data-stick="click:step-goto:2" data-stick-target="#my-stepper"
 *
 * Markup:
 *   <div id="my-stepper" class="stk-stepper" data-stk-stepper role="group" aria-label="...">
 *     <div class="stk-stepper-header">
 *       <div class="stk-stepper-indicator" data-stk-step-indicator aria-current="step">1</div>
 *       <div class="stk-stepper-connector"></div>
 *       <div class="stk-stepper-indicator" data-stk-step-indicator>2</div>
 *       ...
 *     </div>
 *     <div class="stk-stepper-body">
 *       <div class="stk-stepper-step" data-stk-step>Step 1 content</div>
 *       <div class="stk-stepper-step" data-stk-step hidden>Step 2 content</div>
 *       ...
 *     </div>
 *   </div>
 */
(function (root) {
  'use strict';

  var state = new WeakMap();

  function getState(container) {
    if (!state.has(container)) {
      var steps = container.querySelectorAll('[data-stk-step]');
      state.set(container, { currentStep: 0, totalSteps: steps.length });
    }
    return state.get(container);
  }

  function getSteps(container) {
    return container.querySelectorAll('[data-stk-step]');
  }

  function getIndicators(container) {
    return container.querySelectorAll('[data-stk-step-indicator]');
  }

  function getConnectors(container) {
    return container.querySelectorAll('.stk-stepper-connector');
  }

  /**
   * Validate required fields in the given step element.
   * Returns true if all required fields have values, false otherwise.
   */
  function validateStep(stepEl) {
    var required = stepEl.querySelectorAll('[required]');
    var valid = true;
    for (var i = 0; i < required.length; i++) {
      var input = required[i];
      if (!input.value || !input.value.trim()) {
        valid = false;
        input.classList.add('stk-stepper-invalid');
        // Remove the class after the animation plays
        (function (el) {
          setTimeout(function () { el.classList.remove('stk-stepper-invalid'); }, 800);
        })(input);
      }
    }
    return valid;
  }

  /**
   * Navigate to a specific step index.
   * @param {Element} container - The stepper container
   * @param {number}  index     - 0-based target step
   * @param {boolean} skipValidation - skip validation (used for going backward)
   */
  function goTo(container, index, skipValidation) {
    var s = getState(container);
    var steps = getSteps(container);
    var indicators = getIndicators(container);
    var connectors = getConnectors(container);

    if (index < 0 || index >= s.totalSteps) return;

    // Validate current step when moving forward
    if (!skipValidation && index > s.currentStep) {
      if (!validateStep(steps[s.currentStep])) return;
    }

    // Hide all steps, show target
    for (var i = 0; i < steps.length; i++) {
      steps[i].hidden = (i !== index);
    }

    // Update indicators
    for (var j = 0; j < indicators.length; j++) {
      indicators[j].removeAttribute('aria-current');
      if (j < index) {
        indicators[j].setAttribute('data-stk-step-complete', '');
      } else {
        indicators[j].removeAttribute('data-stk-step-complete');
      }
      if (j === index) {
        indicators[j].setAttribute('aria-current', 'step');
      }
    }

    // Update connectors — connector at index i sits between indicator i and i+1
    for (var k = 0; k < connectors.length; k++) {
      if (k < index) {
        connectors[k].setAttribute('data-complete', '');
      } else {
        connectors[k].removeAttribute('data-complete');
      }
    }

    s.currentStep = index;
  }

  var stkStepper = {
    install: function (stick) {

      stick.add('step-next', function (el, param, e, target) {
        var container = target && target.hasAttribute('data-stk-stepper') ? target : el.closest('[data-stk-stepper]');
        if (!container) return;
        var s = getState(container);
        if (s.currentStep >= s.totalSteps - 1) {
          // Already on the last step — emit completion event
          container.dispatchEvent(new CustomEvent('stepper-complete', { bubbles: true }));
          return;
        }
        goTo(container, s.currentStep + 1, false);
      });

      stick.add('step-prev', function (el, param, e, target) {
        var container = target && target.hasAttribute('data-stk-stepper') ? target : el.closest('[data-stk-stepper]');
        if (!container) return;
        var s = getState(container);
        goTo(container, s.currentStep - 1, true);
      });

      stick.add('step-goto', function (el, param, e, target) {
        var container = target && target.hasAttribute('data-stk-stepper') ? target : el.closest('[data-stk-stepper]');
        if (!container) return;
        var index = parseInt(param, 10);
        if (isNaN(index)) return;
        var s = getState(container);
        var skipValidation = index <= s.currentStep;
        goTo(container, index, skipValidation);
      });
    }
  };

  if (root.Stick) root.Stick.use(stkStepper);
  if (typeof module !== 'undefined' && module.exports) module.exports = stkStepper;
  root.stkStepper = stkStepper;
}(typeof window !== 'undefined' ? window : this));
