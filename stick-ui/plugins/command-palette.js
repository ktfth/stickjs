/*!
 * Stick UI — Command Palette plugin
 * Usage: data-stick="click:command-palette"
 * Global shortcut: Ctrl+K (Cmd+K on Mac)
 * API: stkCommandPalette.register([{ id, label, group?, shortcut?, action }])
 */
(function (root) {
  'use strict';

  var commands = [];
  var overlay = null;
  var input = null;
  var list = null;
  var selectedIndex = -1;
  var filtered = [];

  function buildDOM() {
    if (overlay) return;

    overlay = document.createElement('div');
    overlay.className = 'stk-command-palette-overlay';
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
    });

    var dialog = document.createElement('div');
    dialog.className = 'stk-command-palette';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-label', 'Command palette');

    input = document.createElement('input');
    input.className = 'stk-command-palette-input';
    input.type = 'text';
    input.placeholder = 'Type a command\u2026';
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', 'stk-command-palette-listbox');
    input.addEventListener('input', onInput);
    input.addEventListener('keydown', onKeydown);

    list = document.createElement('div');
    list.className = 'stk-command-palette-list';
    list.id = 'stk-command-palette-listbox';
    list.setAttribute('role', 'listbox');

    dialog.appendChild(input);
    dialog.appendChild(list);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
  }

  function destroyDOM() {
    if (overlay && overlay.parentElement) {
      overlay.parentElement.removeChild(overlay);
    }
    overlay = null;
    input = null;
    list = null;
  }

  function isOpen() {
    return overlay && !overlay.hidden;
  }

  function open() {
    buildDOM();
    overlay.hidden = false;
    input.value = '';
    selectedIndex = -1;
    render('');
    // Focus after paint so animation + focus work together
    setTimeout(function () { input.focus(); }, 0);
  }

  function close() {
    if (overlay) overlay.hidden = true;
  }

  function toggle() {
    if (isOpen()) close(); else open();
  }

  /* ── Filtering ─────────────────────────────────────── */

  function match(text, query) {
    return text.toLowerCase().indexOf(query.toLowerCase()) !== -1;
  }

  function getFiltered(query) {
    if (!query) return commands.slice();
    return commands.filter(function (cmd) {
      return match(cmd.label, query) || (cmd.group && match(cmd.group, query));
    });
  }

  /* ── Rendering ─────────────────────────────────────── */

  function render(query) {
    filtered = getFiltered(query);
    list.innerHTML = '';

    if (filtered.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'stk-command-palette-empty';
      empty.textContent = 'No results found.';
      list.appendChild(empty);
      selectedIndex = -1;
      return;
    }

    var currentGroup = null;
    for (var i = 0; i < filtered.length; i++) {
      var cmd = filtered[i];

      // Group header
      if (cmd.group && cmd.group !== currentGroup) {
        currentGroup = cmd.group;
        var groupEl = document.createElement('div');
        groupEl.className = 'stk-command-palette-group';
        groupEl.textContent = currentGroup;
        list.appendChild(groupEl);
      }

      var item = document.createElement('div');
      item.className = 'stk-command-palette-item';
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', 'false');
      item.dataset.index = String(i);

      var label = document.createElement('span');
      label.className = 'stk-command-palette-label';
      label.textContent = cmd.label;
      item.appendChild(label);

      if (cmd.shortcut) {
        var badge = document.createElement('span');
        badge.className = 'stk-command-palette-shortcut';
        badge.textContent = cmd.shortcut;
        item.appendChild(badge);
      }

      item.addEventListener('click', (function (idx) {
        return function () { execute(idx); };
      })(i));

      item.addEventListener('mouseenter', (function (idx) {
        return function () { select(idx); };
      })(i));

      list.appendChild(item);
    }

    // Default select first item
    if (filtered.length > 0) {
      selectedIndex = 0;
      updateSelection();
    }
  }

  function updateSelection() {
    var items = list.querySelectorAll('.stk-command-palette-item');
    for (var i = 0; i < items.length; i++) {
      var sel = (i === selectedIndex);
      items[i].setAttribute('aria-selected', String(sel));
    }
    // Scroll selected into view
    if (selectedIndex >= 0 && items[selectedIndex]) {
      items[selectedIndex].scrollIntoView({ block: 'nearest' });
    }
    // Update aria-activedescendant
    if (input && selectedIndex >= 0 && items[selectedIndex]) {
      items[selectedIndex].id = 'stk-cp-opt-' + selectedIndex;
      input.setAttribute('aria-activedescendant', items[selectedIndex].id);
    }
  }

  function select(idx) {
    selectedIndex = idx;
    updateSelection();
  }

  function execute(idx) {
    var cmd = filtered[idx];
    if (cmd && typeof cmd.action === 'function') {
      close();
      cmd.action();
    }
  }

  /* ── Input handlers ────────────────────────────────── */

  function onInput() {
    selectedIndex = -1;
    render(input.value);
  }

  function onKeydown(e) {
    var count = filtered.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (count) {
        selectedIndex = (selectedIndex + 1) % count;
        updateSelection();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (count) {
        selectedIndex = (selectedIndex - 1 + count) % count;
        updateSelection();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0) execute(selectedIndex);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  }

  /* ── Global shortcut Ctrl+K / Cmd+K ────────────────── */

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      toggle();
    }
    // Also close on Escape if palette is open (handles focus outside input)
    if (e.key === 'Escape' && isOpen()) {
      close();
    }
  });

  /* ── Public API ─────────────────────────────────────── */

  var stkCommandPalette = {
    install: function (stick) {
      stick.add('command-palette', function () {
        toggle();
      });
    },

    /**
     * Register commands.
     * @param {Array<{id:string, label:string, group?:string, shortcut?:string, action:Function}>} cmds
     */
    register: function (cmds) {
      if (!Array.isArray(cmds)) return;
      for (var i = 0; i < cmds.length; i++) {
        var cmd = cmds[i];
        if (cmd && cmd.id && cmd.label) {
          // Replace existing command with same id
          var found = false;
          for (var j = 0; j < commands.length; j++) {
            if (commands[j].id === cmd.id) {
              commands[j] = cmd;
              found = true;
              break;
            }
          }
          if (!found) commands.push(cmd);
        }
      }
      // Sort by group then label for consistent ordering
      commands.sort(function (a, b) {
        var ga = a.group || '';
        var gb = b.group || '';
        if (ga !== gb) return ga < gb ? -1 : 1;
        return a.label < b.label ? -1 : a.label > b.label ? 1 : 0;
      });
    },

    /** Open the palette programmatically. */
    open: open,

    /** Close the palette programmatically. */
    close: close,

    /** Toggle the palette. */
    toggle: toggle,

    /** Clear all registered commands. */
    clear: function () {
      commands = [];
    }
  };

  if (root.Stick) root.Stick.use(stkCommandPalette);
  if (typeof module !== 'undefined' && module.exports) module.exports = stkCommandPalette;
  root.stkCommandPalette = stkCommandPalette;
}(typeof window !== 'undefined' ? window : this));
