/**
 * ui-select.js — ブラウザ標準のプルダウンを、検索つきの選択パネルに置き換える（UI刷新）
 *
 * 元の <select> は隠して残し、値の読み書きと change イベントはそのまま使う。
 * 選択肢は開くたびに <select> から作り直すので、admin.js が選択肢を入れ替えても追従する。
 * option に data-last-used="YYYY-MM-DD" があれば、行の右に最後に使った日を出す。
 * data-ended があれば「終わった現場（N件）」にたたみ、開いたときと検索したときだけ出す。
 */
(function () {
  'use strict';

  const esc = (t) => (window.UI && UI.escapeHtml ? UI.escapeHtml(t) : String(t == null ? '' : t));
  const norm = (t) => String(t || '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const ICON_CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
  const ICON_CHECK = '<svg class="ui-dd-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l4 4L19 7"/></svg>';

  function formatLastUsed(dateStr) {
    const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    const y = parseInt(m[1], 10);
    const md = `${parseInt(m[2], 10)}/${parseInt(m[3], 10)}`;
    return y === new Date().getFullYear() ? md : `${y}/${md}`;
  }

  /**
   * @param {string} selectId 置き換える <select> の id
   * @param {object} opts { label, searchPlaceholder, listHeading, emptyText }
   */
  function enhanceSelect(selectId, opts) {
    const select = document.getElementById(selectId);
    if (!select || select.dataset.uiDd) return;
    select.dataset.uiDd = '1';
    const o = Object.assign({ label: '', searchPlaceholder: '名前で検索', listHeading: '', emptyText: '一致するものはありません' }, opts || {});
    const listId = `${selectId}-listbox`;

    const wrap = document.createElement('div');
    wrap.className = 'ui-dd';
    wrap.innerHTML = `
      <button type="button" class="ui-dd-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="${listId}"${o.label ? ` aria-label="${esc(o.label)}"` : ''}>
        <span class="ui-dd-value"></span>${ICON_CHEVRON}
      </button>
      <div class="ui-dd-panel" hidden>
        <label class="ui-dd-search">${ICON_SEARCH}<input type="text" autocomplete="off" placeholder="${esc(o.searchPlaceholder)}" aria-label="${esc(o.searchPlaceholder)}" aria-controls="${listId}"></label>
        <ul class="ui-dd-list" role="listbox" id="${listId}"${o.label ? ` aria-label="${esc(o.label)}"` : ''}></ul>
        <p class="ui-dd-empty" hidden></p>
      </div>`;
    select.classList.add('ui-dd-native');
    select.insertAdjacentElement('afterend', wrap);

    const btn = wrap.querySelector('.ui-dd-btn');
    const valueEl = wrap.querySelector('.ui-dd-value');
    const panel = wrap.querySelector('.ui-dd-panel');
    const search = wrap.querySelector('.ui-dd-search input');
    const list = wrap.querySelector('.ui-dd-list');
    const empty = wrap.querySelector('.ui-dd-empty');
    let items = [];   // 表示中の選択肢 { value, el }
    let active = -1;  // キーボードで選んでいる行

    function syncLabel() {
      const opt = select.options[select.selectedIndex];
      valueEl.textContent = opt ? opt.textContent : '';
    }

    let showEnded = false; // 「終わった現場」を開いているか

    function optionRow(opt, i, extraClass) {
      const id = `${listId}-o${i}`;
      const meta = formatLastUsed(opt.dataset.lastUsed);
      const tag = opt.dataset.ended ? '<span class="ui-dd-tag">終了</span>' : '';
      items.push({ value: opt.value, id });
      return `<li class="ui-dd-opt${extraClass || ''}" role="option" id="${id}" data-value="${esc(opt.value)}" aria-selected="${opt.value === select.value}">${ICON_CHECK}<span class="ui-dd-name">${esc(opt.textContent)}${tag}</span>${meta ? `<span class="ui-dd-meta">${esc(meta)}</span>` : '<span></span>'}</li>`;
    }

    function render() {
      const q = norm(search.value);
      const all = Array.from(select.options).map((opt, i) => ({ opt, i }));
      const html = [];
      items = [];
      if (q) {
        // 検索中は終わった現場も含めて、使っている現場を先に出す
        const hits = all.filter(({ opt }) => opt.value !== '' && norm(opt.textContent).includes(q));
        hits.sort((x, y) => (x.opt.dataset.ended ? 1 : 0) - (y.opt.dataset.ended ? 1 : 0));
        hits.forEach(({ opt, i }) => html.push(optionRow(opt, i)));
      } else {
        const live = all.filter(({ opt }) => opt.value !== '' && !opt.dataset.ended);
        const ended = all.filter(({ opt }) => opt.dataset.ended);
        all.filter(({ opt }) => opt.value === '').forEach(({ opt, i }) => html.push(optionRow(opt, i, ' ui-dd-opt--all')));
        if (live.length && o.listHeading) html.push(`<li class="ui-dd-head" role="presentation">${esc(o.listHeading)}</li>`);
        live.forEach(({ opt, i }) => html.push(optionRow(opt, i)));
        if (ended.length) {
          const id = `${listId}-ended`;
          items.push({ action: 'toggle-ended', id });
          html.push(`<li class="ui-dd-more" role="option" id="${id}" aria-selected="false" aria-expanded="${showEnded}">${ICON_CHEVRON}<span>${showEnded ? '終わった現場をたたむ' : `終わった現場（${ended.length}件）`}</span></li>`);
          if (showEnded) ended.forEach(({ opt, i }) => html.push(optionRow(opt, i, ' ui-dd-opt--ended')));
        }
      }
      list.innerHTML = html.join('');
      items.forEach((it) => { it.el = document.getElementById(it.id); });
      const realCount = items.filter((it) => !it.action).length;
      empty.hidden = realCount > 0;
      if (!realCount) empty.textContent = `「${search.value.trim()}」${o.emptyText}`;
      const sel = items.findIndex((it) => !it.action && it.value === select.value);
      setActive(q ? 0 : Math.max(sel, 0), !q);
    }

    function activate(it) {
      if (!it) return;
      if (it.action === 'toggle-ended') {
        showEnded = !showEnded;
        const id = it.id;
        render();
        const k = items.findIndex((x) => x.id === id);
        setActive(showEnded ? k + 1 : k);
        return;
      }
      pick(it.value);
    }

    function setActive(i, scroll) {
      if (!items.length) { active = -1; search.removeAttribute('aria-activedescendant'); return; }
      active = Math.max(0, Math.min(i, items.length - 1));
      items.forEach((it, k) => it.el.classList.toggle('is-active', k === active));
      search.setAttribute('aria-activedescendant', items[active].id);
      if (scroll !== false) items[active].el.scrollIntoView({ block: 'nearest' });
    }

    function open() {
      if (!panel.hidden) return;
      search.value = '';
      const cur = select.options[select.selectedIndex];
      showEnded = !!(cur && cur.dataset.ended); // 終わった現場を選んでいるときは開いておく
      render();
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      search.focus();
      if (items[active]) items[active].el.scrollIntoView({ block: 'center' });
    }

    function close(focusBtn) {
      if (panel.hidden) return;
      panel.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (focusBtn) btn.focus();
    }

    function pick(value) {
      const changed = select.value !== value;
      select.value = value;
      syncLabel();
      close(true);
      if (changed) select.dispatchEvent(new Event('change', { bubbles: true }));
    }

    btn.addEventListener('click', () => (panel.hidden ? open() : close(false)));
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); }
    });
    search.addEventListener('input', render);
    search.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
      else if (e.key === 'End') { e.preventDefault(); setActive(items.length - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); activate(items[active]); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') { close(false); }
    });
    list.addEventListener('mousedown', (e) => e.preventDefault()); // 検索欄からフォーカスを外さない
    list.addEventListener('click', (e) => {
      const li = e.target.closest('.ui-dd-opt, .ui-dd-more');
      if (li) activate(items.find((it) => it.id === li.id));
    });
    document.addEventListener('mousedown', (e) => { if (!wrap.contains(e.target)) close(false); });

    // admin.js が選択肢を入れ替えたり、値を直接書き換えたりしたときに表示を合わせる
    select.addEventListener('change', syncLabel);
    new MutationObserver(() => { syncLabel(); if (!panel.hidden) render(); }).observe(select, { childList: true, subtree: true });
    syncLabel();
  }

  function init() {
    enhanceSelect('filter-site', {
      label: '現場',
      searchPlaceholder: '現場名で検索',
      listHeading: '最近使った順（右は最後に使った日）',
      emptyText: 'に一致する現場はありません',
    });
  }

  window.UI = window.UI || {};
  window.UI.enhanceSelect = enhanceSelect;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
