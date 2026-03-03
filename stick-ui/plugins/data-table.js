/*!
 * Stick UI — Data Table plugin
 * Provides sort, filter, and pagination for HTML tables.
 *
 * Handlers:
 *   table-sort      click:table-sort:COL_INDEX   — cycle asc/desc/none on column
 *   table-filter    input:table-filter:.stk-table — substring search across all cells
 *   table-paginate  click:table-paginate:next     — next/prev/first/last/N
 *   table-page-size change:table-page-size:.stk-table — change rows per page
 *
 * Initialise:  stkDataTable.init(tableEl, { pageSize: 10 })
 */
(function (root) {
  'use strict';

  /* ── State store (WeakMap — no globals on the element) ───── */
  var STATE = new WeakMap();

  function getState(table) {
    return STATE.get(table);
  }

  function ensureState(table, opts) {
    if (STATE.has(table)) return STATE.get(table);
    var pageSize = Number(table.getAttribute('data-stk-page-size')) ||
                   (opts && opts.pageSize) || 10;
    var state = {
      currentPage: 1,
      pageSize: pageSize,
      sortCol: -1,
      sortDir: 'none',       // 'none' | 'ascending' | 'descending'
      filterValue: '',
      allRows: [],            // original <tr> references (from <tbody>)
      filteredRows: []
    };
    STATE.set(table, state);
    return state;
  }

  /* ── Helpers ─────────────────────────────────────────────── */

  function getTable(el, param) {
    // param may be a CSS selector for the table; fall back to closest table
    if (param) {
      var t = document.querySelector(param);
      if (t) {
        if (t.tagName === 'TABLE') return t;
        var inner = t.querySelector('table');
        if (inner) return inner;
      }
    }
    return el.closest('table') || el.closest('.stk-table-wrapper');
  }

  function getTableFromSelector(sel) {
    if (!sel) return null;
    var el = document.querySelector(sel);
    if (!el) return null;
    if (el.tagName === 'TABLE') return el;
    return el.querySelector('table') || el;
  }

  function collectRows(table) {
    var tbody = table.querySelector('tbody');
    if (!tbody) return [];
    return Array.prototype.slice.call(tbody.querySelectorAll('tr'));
  }

  function cellText(row, colIdx) {
    var cells = row.querySelectorAll('td');
    if (colIdx < 0 || colIdx >= cells.length) return '';
    return (cells[colIdx].getAttribute('data-sort-value') || cells[colIdx].textContent || '').trim();
  }

  function isNumeric(val) {
    return val !== '' && !isNaN(Number(val));
  }

  /* ── Sort ────────────────────────────────────────────────── */

  function applySort(table) {
    var state = getState(table);
    if (!state) return;

    // Reset aria-sort on all headers
    var headers = table.querySelectorAll('th[data-stk-sortable]');
    for (var i = 0; i < headers.length; i++) {
      headers[i].removeAttribute('aria-sort');
    }

    if (state.sortCol < 0 || state.sortDir === 'none') {
      // Restore original order
      state.filteredRows = filterRows(state.allRows, state.filterValue);
      applyPagination(table);
      return;
    }

    // Mark active header
    var activeHeader = table.querySelectorAll('th')[state.sortCol];
    if (activeHeader) {
      activeHeader.setAttribute('aria-sort', state.sortDir);
    }

    // Decide numeric vs string
    var col = state.sortCol;
    var rows = state.filteredRows.length ? state.filteredRows : filterRows(state.allRows, state.filterValue);
    var allNumeric = rows.every(function (r) {
      var v = cellText(r, col);
      return v === '' || isNumeric(v);
    });

    var sorted = rows.slice().sort(function (a, b) {
      var va = cellText(a, col);
      var vb = cellText(b, col);
      var cmp;
      if (allNumeric) {
        cmp = (Number(va) || 0) - (Number(vb) || 0);
      } else {
        cmp = va.localeCompare(vb, undefined, { sensitivity: 'base' });
      }
      return state.sortDir === 'descending' ? -cmp : cmp;
    });

    state.filteredRows = sorted;
    applyPagination(table);
  }

  /* ── Filter ──────────────────────────────────────────────── */

  function filterRows(allRows, filterValue) {
    if (!filterValue) return allRows.slice();
    var needle = filterValue.toLowerCase();
    return allRows.filter(function (row) {
      return (row.textContent || '').toLowerCase().indexOf(needle) !== -1;
    });
  }

  function applyFilter(table) {
    var state = getState(table);
    if (!state) return;
    state.filteredRows = filterRows(state.allRows, state.filterValue);
    state.currentPage = 1;
    // Re-apply sort on filtered set
    if (state.sortCol >= 0 && state.sortDir !== 'none') {
      applySort(table);
    } else {
      applyPagination(table);
    }
  }

  /* ── Pagination ──────────────────────────────────────────── */

  function totalPages(state) {
    return Math.max(1, Math.ceil(state.filteredRows.length / state.pageSize));
  }

  function applyPagination(table) {
    var state = getState(table);
    if (!state) return;

    var total = totalPages(state);
    if (state.currentPage > total) state.currentPage = total;
    if (state.currentPage < 1) state.currentPage = 1;

    var start = (state.currentPage - 1) * state.pageSize;
    var end = start + state.pageSize;

    // Hide all rows first
    state.allRows.forEach(function (row) {
      row.hidden = true;
    });

    // Show only current page of filtered rows
    state.filteredRows.forEach(function (row, idx) {
      row.hidden = (idx < start || idx >= end);
    });

    updatePaginationUI(table, state);
  }

  function updatePaginationUI(table, state) {
    // Find wrapper
    var wrapper = table.closest('.stk-table-wrapper') || table.parentElement;
    if (!wrapper) return;

    var total = totalPages(state);
    var start = (state.currentPage - 1) * state.pageSize + 1;
    var end = Math.min(state.currentPage * state.pageSize, state.filteredRows.length);
    var count = state.filteredRows.length;

    // Update page info text
    var info = wrapper.querySelector('.stk-table-page-info');
    if (info) {
      if (count === 0) {
        info.textContent = 'No results';
      } else {
        info.textContent = 'Showing ' + start + '\u2013' + end + ' of ' + count;
      }
    }

    // Enable/disable prev/next buttons
    var prevBtns = wrapper.querySelectorAll('[data-stk-page="prev"]');
    var nextBtns = wrapper.querySelectorAll('[data-stk-page="next"]');
    var firstBtns = wrapper.querySelectorAll('[data-stk-page="first"]');
    var lastBtns = wrapper.querySelectorAll('[data-stk-page="last"]');

    for (var i = 0; i < prevBtns.length; i++) {
      prevBtns[i].disabled = (state.currentPage <= 1);
    }
    for (i = 0; i < firstBtns.length; i++) {
      firstBtns[i].disabled = (state.currentPage <= 1);
    }
    for (i = 0; i < nextBtns.length; i++) {
      nextBtns[i].disabled = (state.currentPage >= total);
    }
    for (i = 0; i < lastBtns.length; i++) {
      lastBtns[i].disabled = (state.currentPage >= total);
    }

    // Update page number indicator if present
    var pageNum = wrapper.querySelector('.stk-table-page-num');
    if (pageNum) {
      pageNum.textContent = 'Page ' + state.currentPage + ' of ' + total;
    }
  }

  /* ── Auto-create pagination controls ─────────────────────── */

  function createPaginationControls(table) {
    var wrapper = table.closest('.stk-table-wrapper') || table.parentElement;
    if (!wrapper) return;
    // Only auto-create if data-stk-paginate exists and no pagination bar yet
    if (!table.hasAttribute('data-stk-paginate') &&
        !wrapper.hasAttribute('data-stk-paginate')) return;
    if (wrapper.querySelector('.stk-table-pagination')) return;

    var bar = document.createElement('div');
    bar.className = 'stk-table-pagination';

    var info = document.createElement('span');
    info.className = 'stk-table-page-info';
    info.setAttribute('aria-live', 'polite');
    info.setAttribute('role', 'status');
    bar.appendChild(info);

    var nav = document.createElement('span');
    nav.className = 'stk-table-page-nav';

    var prevBtn = document.createElement('button');
    prevBtn.className = 'stk-table-page-btn';
    prevBtn.setAttribute('data-stk-page', 'prev');
    prevBtn.textContent = '\u2039 Prev';
    prevBtn.type = 'button';

    var pageNum = document.createElement('span');
    pageNum.className = 'stk-table-page-num';

    var nextBtn = document.createElement('button');
    nextBtn.className = 'stk-table-page-btn';
    nextBtn.setAttribute('data-stk-page', 'next');
    nextBtn.textContent = 'Next \u203A';
    nextBtn.type = 'button';

    nav.appendChild(prevBtn);
    nav.appendChild(pageNum);
    nav.appendChild(nextBtn);
    bar.appendChild(nav);

    // Insert after table
    if (table.nextSibling) {
      wrapper.insertBefore(bar, table.nextSibling);
    } else {
      wrapper.appendChild(bar);
    }

    // Wire up click handlers on the auto-created buttons
    prevBtn.addEventListener('click', function () {
      navigatePage(table, 'prev');
    });
    nextBtn.addEventListener('click', function () {
      navigatePage(table, 'next');
    });
  }

  function navigatePage(table, param) {
    var state = getState(table);
    if (!state) return;
    var total = totalPages(state);
    switch (param) {
      case 'next':  state.currentPage = Math.min(state.currentPage + 1, total); break;
      case 'prev':  state.currentPage = Math.max(state.currentPage - 1, 1); break;
      case 'first': state.currentPage = 1; break;
      case 'last':  state.currentPage = total; break;
      default:
        var n = parseInt(param, 10);
        if (!isNaN(n) && n >= 1 && n <= total) state.currentPage = n;
    }
    applyPagination(table);
  }

  /* ── Plugin API ──────────────────────────────────────────── */

  var stkDataTable = {

    /**
     * Register Stick handlers.
     */
    install: function (stick) {

      /* table-sort — click:table-sort:COL_INDEX */
      stick.add('table-sort', function (el, param) {
        var colIdx = parseInt(param, 10);
        if (isNaN(colIdx)) return;
        var table = el.closest('table');
        if (!table) return;

        var state = getState(table);
        if (!state) {
          stkDataTable.init(table);
          state = getState(table);
        }

        // Cycle: none → ascending → descending → none
        if (state.sortCol !== colIdx) {
          state.sortCol = colIdx;
          state.sortDir = 'ascending';
        } else {
          switch (state.sortDir) {
            case 'none':       state.sortDir = 'ascending'; break;
            case 'ascending':  state.sortDir = 'descending'; break;
            case 'descending': state.sortDir = 'none'; state.sortCol = -1; break;
          }
        }

        state.currentPage = 1;
        // Re-filter then sort
        state.filteredRows = filterRows(state.allRows, state.filterValue);
        applySort(table);
      });

      /* table-filter — input:table-filter:.stk-table */
      stick.add('table-filter', function (el, param) {
        var table = getTableFromSelector(param) || el.closest('table');
        if (!table) return;

        var state = getState(table);
        if (!state) {
          stkDataTable.init(table);
          state = getState(table);
        }

        state.filterValue = (el.value || '').trim();
        applyFilter(table);
      });

      /* table-paginate — click:table-paginate:next */
      stick.add('table-paginate', function (el, param) {
        var wrapper = el.closest('.stk-table-wrapper');
        var table = wrapper ? wrapper.querySelector('table') : el.closest('table');
        if (!table) return;

        var state = getState(table);
        if (!state) {
          stkDataTable.init(table);
          state = getState(table);
        }

        navigatePage(table, param);
      });

      /* table-page-size — change:table-page-size:.stk-table */
      stick.add('table-page-size', function (el, param) {
        var table = getTableFromSelector(param) || el.closest('table');
        if (!table) return;

        var state = getState(table);
        if (!state) {
          stkDataTable.init(table);
          state = getState(table);
        }

        var newSize = parseInt(el.value, 10);
        if (isNaN(newSize) || newSize < 1) return;
        state.pageSize = newSize;
        state.currentPage = 1;
        applyPagination(table);
      });
    },

    /**
     * Initialise a table for data-table features.
     * @param {HTMLTableElement} table
     * @param {Object} [opts]
     * @param {number} [opts.pageSize=10]
     */
    init: function (table, opts) {
      if (!table) return;
      // Resolve table if a wrapper was passed
      if (table.tagName !== 'TABLE') {
        var inner = table.querySelector('table');
        if (inner) table = inner;
      }

      var state = ensureState(table, opts);
      state.allRows = collectRows(table);
      state.filteredRows = state.allRows.slice();

      // Apply page size from options (override default if provided)
      if (opts && opts.pageSize) {
        state.pageSize = opts.pageSize;
      }

      // Auto-create pagination bar if attribute present
      createPaginationControls(table);

      // Initial render
      applyPagination(table);
    }
  };

  /* ── UMD export ──────────────────────────────────────────── */
  if (root.Stick) root.Stick.use(stkDataTable);
  if (typeof module !== 'undefined' && module.exports) module.exports = stkDataTable;
  root.stkDataTable = stkDataTable;

}(typeof window !== 'undefined' ? window : this));
