/*!
 * Stick UI — Autocomplete plugin
 * Usage: data-stick="input:autocomplete:#list-id"
 *        data-stick="input:autocomplete" data-stk-autocomplete-url="/api/search?q="
 * API:   stkAutocomplete.setOptions(inputEl, [{label, value}])
 */
(function (root) {
  'use strict';

  var uid = 0;
  var instances = [];       // track all active autocompletes for click-outside

  /* ── Helpers ─────────────────────────────────────────── */

  function escapeHTML(str) {
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  function highlightMatch(text, query) {
    if (!query) return escapeHTML(text);
    var idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return escapeHTML(text);
    return escapeHTML(text.substring(0, idx)) +
      '<mark>' + escapeHTML(text.substring(idx, idx + query.length)) + '</mark>' +
      escapeHTML(text.substring(idx + query.length));
  }

  function normalizeOption(item) {
    if (typeof item === 'string') return { label: item, value: item };
    return { label: item.label || item.value || '', value: item.value || item.label || '' };
  }

  function debounce(fn, ms) {
    var timer;
    return function () {
      var ctx = this, args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, ms);
    };
  }

  /* ── Instance state ─────────────────────────────────── */

  function getInstance(input) {
    for (var i = 0; i < instances.length; i++) {
      if (instances[i].input === input) return instances[i];
    }
    return null;
  }

  function createInstance(input) {
    var existing = getInstance(input);
    if (existing) return existing;

    var id = 'stk-ac-' + (++uid);

    // Create dropdown
    var dropdown = document.createElement('div');
    dropdown.className = 'stk-autocomplete-dropdown';
    dropdown.id = id + '-listbox';
    dropdown.setAttribute('role', 'listbox');
    dropdown.hidden = true;

    // Insert dropdown after input (inside the .stk-autocomplete wrapper if present)
    var wrapper = input.closest('.stk-autocomplete');
    if (wrapper) {
      wrapper.appendChild(dropdown);
    } else {
      input.parentNode.insertBefore(dropdown, input.nextSibling);
    }

    // ARIA on input
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', dropdown.id);
    input.setAttribute('autocomplete', 'off');

    var inst = {
      input: input,
      dropdown: dropdown,
      options: [],           // [{label, value}]
      filtered: [],
      selectedIndex: -1,
      remoteUrl: null,
      minChars: 1,
      fetching: false
    };

    instances.push(inst);
    return inst;
  }

  /* ── Options loading ────────────────────────────────── */

  function loadStaticOptions(inst, selector) {
    var src = selector || inst.input.getAttribute('data-stk-autocomplete-src');
    if (!src) return;

    var el = document.querySelector(src);
    if (!el) return;

    var items = [];
    if (el.tagName === 'DATALIST') {
      var opts = el.querySelectorAll('option');
      for (var i = 0; i < opts.length; i++) {
        items.push({ label: opts[i].textContent || opts[i].value, value: opts[i].value || opts[i].textContent });
      }
    } else {
      // <ul> or similar — grab <li> children
      var lis = el.querySelectorAll('li');
      for (var j = 0; j < lis.length; j++) {
        var val = lis[j].getAttribute('data-value') || lis[j].textContent.trim();
        items.push({ label: lis[j].textContent.trim(), value: val });
      }
    }

    inst.options = items;
  }

  function fetchRemote(inst, query) {
    if (inst.fetching) return;
    inst.fetching = true;
    showLoading(inst);

    var url = inst.remoteUrl + encodeURIComponent(query);
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.setRequestHeader('Accept', 'application/json');

    xhr.onload = function () {
      inst.fetching = false;
      hideLoading(inst);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          var data = JSON.parse(xhr.responseText);
          if (Array.isArray(data)) {
            inst.options = data.map(normalizeOption);
            filterAndRender(inst, query);
          }
        } catch (e) { /* ignore parse errors */ }
      }
    };

    xhr.onerror = function () {
      inst.fetching = false;
      hideLoading(inst);
    };

    xhr.send();
  }

  /* ── Rendering ──────────────────────────────────────── */

  function filterAndRender(inst, query) {
    if (!query || query.length < inst.minChars) {
      closeDropdown(inst);
      return;
    }

    var q = query.toLowerCase();
    inst.filtered = inst.options.filter(function (opt) {
      return opt.label.toLowerCase().indexOf(q) !== -1;
    });
    inst.selectedIndex = -1;

    renderItems(inst, query);

    if (inst.filtered.length > 0 || query.length >= inst.minChars) {
      openDropdown(inst);
    }
  }

  function renderItems(inst, query) {
    var dd = inst.dropdown;
    dd.innerHTML = '';

    if (inst.filtered.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'stk-autocomplete-empty';
      empty.textContent = 'No results found.';
      dd.appendChild(empty);
      return;
    }

    for (var i = 0; i < inst.filtered.length; i++) {
      var opt = inst.filtered[i];
      var item = document.createElement('div');
      item.className = 'stk-autocomplete-item';
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', 'false');
      item.id = dd.id + '-opt-' + i;
      item.dataset.index = String(i);
      item.innerHTML = highlightMatch(opt.label, query);

      // Click handler (closure)
      item.addEventListener('mousedown', (function (idx) {
        return function (e) {
          e.preventDefault();   // prevent blur on input
          selectOption(inst, idx);
        };
      })(i));

      item.addEventListener('mouseenter', (function (idx) {
        return function () {
          setHighlight(inst, idx);
        };
      })(i));

      dd.appendChild(item);
    }
  }

  function showLoading(inst) {
    var dd = inst.dropdown;
    dd.innerHTML = '';
    var loader = document.createElement('div');
    loader.className = 'stk-autocomplete-loading';
    loader.textContent = 'Loading\u2026';
    dd.appendChild(loader);
    openDropdown(inst);
  }

  function hideLoading(inst) {
    var loader = inst.dropdown.querySelector('.stk-autocomplete-loading');
    if (loader) loader.remove();
  }

  /* ── Dropdown open/close ────────────────────────────── */

  function openDropdown(inst) {
    inst.dropdown.hidden = false;
    inst.input.setAttribute('aria-expanded', 'true');
  }

  function closeDropdown(inst) {
    inst.dropdown.hidden = true;
    inst.input.setAttribute('aria-expanded', 'false');
    inst.selectedIndex = -1;
    inst.input.removeAttribute('aria-activedescendant');
  }

  /* ── Highlight / select ─────────────────────────────── */

  function setHighlight(inst, idx) {
    inst.selectedIndex = idx;
    var items = inst.dropdown.querySelectorAll('.stk-autocomplete-item');
    for (var i = 0; i < items.length; i++) {
      items[i].setAttribute('aria-selected', String(i === idx));
    }
    if (idx >= 0 && items[idx]) {
      items[idx].scrollIntoView({ block: 'nearest' });
      inst.input.setAttribute('aria-activedescendant', items[idx].id);
    } else {
      inst.input.removeAttribute('aria-activedescendant');
    }
  }

  function selectOption(inst, idx) {
    var opt = inst.filtered[idx];
    if (!opt) return;
    inst.input.value = opt.label;
    closeDropdown(inst);

    // Dispatch custom event
    var ev;
    try {
      ev = new CustomEvent('autocomplete-selected', { bubbles: true, detail: { value: opt.value, label: opt.label } });
    } catch (e) {
      ev = document.createEvent('CustomEvent');
      ev.initCustomEvent('autocomplete-selected', true, true, { value: opt.value, label: opt.label });
    }
    inst.input.dispatchEvent(ev);
  }

  /* ── Keyboard handler ───────────────────────────────── */

  function onKeydown(inst, e) {
    var count = inst.filtered.length;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!inst.dropdown.hidden && count) {
        setHighlight(inst, (inst.selectedIndex + 1) % count);
      } else if (inst.dropdown.hidden && inst.input.value.length >= inst.minChars) {
        filterAndRender(inst, inst.input.value);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (count) {
        setHighlight(inst, (inst.selectedIndex - 1 + count) % count);
      }
    } else if (e.key === 'Enter') {
      if (inst.selectedIndex >= 0 && !inst.dropdown.hidden) {
        e.preventDefault();
        selectOption(inst, inst.selectedIndex);
      }
    } else if (e.key === 'Escape') {
      if (!inst.dropdown.hidden) {
        e.preventDefault();
        closeDropdown(inst);
      }
    } else if (e.key === 'Tab') {
      if (inst.selectedIndex >= 0 && !inst.dropdown.hidden) {
        selectOption(inst, inst.selectedIndex);
      }
    }
  }

  /* ── Click outside ──────────────────────────────────── */

  document.addEventListener('click', function (e) {
    for (var i = 0; i < instances.length; i++) {
      var inst = instances[i];
      if (!inst.dropdown.hidden &&
          !inst.input.contains(e.target) &&
          !inst.dropdown.contains(e.target)) {
        closeDropdown(inst);
      }
    }
  }, true);

  /* ── Public API ──────────────────────────────────────── */

  var stkAutocomplete = {
    install: function (stick) {

      /* autocomplete handler — called on input events */
      stick.add('autocomplete', function (el, param, e) {
        var inst = getInstance(el);

        // First-time init
        if (!inst) {
          inst = createInstance(el);

          // Determine data source
          var remoteUrl = el.getAttribute('data-stk-autocomplete-url');
          var minAttr = el.getAttribute('data-stk-autocomplete-min');
          inst.minChars = minAttr ? parseInt(minAttr, 10) : 1;

          if (remoteUrl) {
            inst.remoteUrl = remoteUrl;
          } else {
            loadStaticOptions(inst, param || null);
          }

          // Attach keydown once
          el.addEventListener('keydown', function (ke) {
            onKeydown(inst, ke);
          });

          // Close on blur (with small delay so click on item registers)
          el.addEventListener('blur', function () {
            setTimeout(function () { closeDropdown(inst); }, 150);
          });
        }

        // On each input event, filter
        var query = el.value;
        if (inst.remoteUrl) {
          if (query.length >= inst.minChars) {
            // Use debounced fetch
            if (!inst._debouncedFetch) {
              inst._debouncedFetch = debounce(function (q) {
                fetchRemote(inst, q);
              }, 300);
            }
            inst._debouncedFetch(query);
          } else {
            closeDropdown(inst);
          }
        } else {
          filterAndRender(inst, query);
        }
      });

      /* autocomplete-select handler — manually trigger selection */
      stick.add('autocomplete-select', function (el, param, e, target) {
        // Find the autocomplete input this belongs to
        var input = target || el.closest('.stk-autocomplete');
        if (input) input = input.querySelector('[role="combobox"]');
        if (!input) return;

        var inst = getInstance(input);
        if (!inst) return;

        var value = param || el.textContent.trim();
        // Find matching option
        for (var i = 0; i < inst.filtered.length; i++) {
          if (inst.filtered[i].value === value || inst.filtered[i].label === value) {
            selectOption(inst, i);
            return;
          }
        }
        // Fallback: set raw value
        input.value = value;
        closeDropdown(inst);
      });
    },

    /**
     * Set options programmatically for an input element.
     * @param {HTMLInputElement} inputEl
     * @param {Array<string|{label:string, value:string}>} options
     */
    setOptions: function (inputEl, options) {
      var inst = getInstance(inputEl);
      if (!inst) inst = createInstance(inputEl);
      inst.options = (options || []).map(normalizeOption);
      // If input has a value, re-filter
      if (inputEl.value) {
        filterAndRender(inst, inputEl.value);
      }
    }
  };

  if (root.Stick) root.Stick.use(stkAutocomplete);
  if (typeof module !== 'undefined' && module.exports) module.exports = stkAutocomplete;
  root.stkAutocomplete = stkAutocomplete;
}(typeof window !== 'undefined' ? window : this));
