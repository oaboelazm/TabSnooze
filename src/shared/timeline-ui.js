import { ESTIMATED_MB_PER_TAB, TAB_GROUP_COLORS } from './constants.js';
import {
  formatExactDateTime,
  formatRelativeCountdown,
  formatShortDaysList,
  getDomainLabel,
  groupSnoozesByBucket,
} from './time.js';
import { renderFavicon } from './ui-helpers.js';

export function mountTimelineUI(container, { getState, getT, onRefresh, onOpenEdit, showStats = true }) {
  let subView = 'upcoming'; // 'upcoming' | 'recurring' | 'history'
  const expandedCards = new Set();

  container.innerHTML = `
    ${showStats ? `
      <section class="stats-grid">
        <div class="stat-card">
          <span class="stat-value" data-role="stat-waiting">0</span>
          <span class="stat-label" data-tl-i18n="statsWaiting">Waiting</span>
        </div>
        <div class="stat-card">
          <span class="stat-value" data-role="stat-woken">0</span>
          <span class="stat-label" data-tl-i18n="statsWoken">Woken</span>
        </div>
        <div class="stat-card">
          <span class="stat-value accent" data-role="stat-ram">0 MB</span>
          <span class="stat-label" data-tl-i18n="statsRam">RAM Freed</span>
        </div>
      </section>
    ` : ''}
    <section class="controls-bar">
      <div class="tabs-bar">
        <button type="button" class="tab-pill active" data-subview="upcoming"></button>
        <button type="button" class="tab-pill" data-subview="recurring"></button>
        <button type="button" class="tab-pill" data-subview="history"></button>
      </div>
      <div class="search-box">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input data-role="search" type="search" />
      </div>
    </section>
    <div class="timeline-container" data-role="list"></div>
  `;

  const statWaiting = container.querySelector('[data-role="stat-waiting"]');
  const statWoken = container.querySelector('[data-role="stat-woken"]');
  const statRam = container.querySelector('[data-role="stat-ram"]');
  const tabUpcoming = container.querySelector('[data-subview="upcoming"]');
  const tabRecurring = container.querySelector('[data-subview="recurring"]');
  const tabHistory = container.querySelector('[data-subview="history"]');
  const searchInput = container.querySelector('[data-role="search"]');
  const listEl = container.querySelector('[data-role="list"]');

  function matchesSearch(item, query) {
    if (!query) return true;
    const q = query.toLowerCase();
    if ((item.title || '').toLowerCase().includes(q)) return true;
    if ((item.url || '').toLowerCase().includes(q)) return true;
    if ((item.note || '').toLowerCase().includes(q)) return true;
    if (Array.isArray(item.tabs)) {
      return item.tabs.some(
        (sub) =>
          (sub.title || '').toLowerCase().includes(q) ||
          (sub.url || '').toLowerCase().includes(q)
      );
    }
    return false;
  }

  function toggleExpand(id) {
    if (expandedCards.has(id)) expandedCards.delete(id);
    else expandedCards.add(id);
    render();
  }

  function buildCard(item, { isHistory = false } = {}) {
    const state = getState();
    const t = getT();
    const nowMs = Date.now();
    const isOverdue = !isHistory && !item.paused && item.wakeAt <= nowMs;
    const isExpanded = expandedCards.has(item.id);

    const card = document.createElement('article');
    card.className = `snooze-card${isOverdue ? ' overdue' : ''}${item.paused ? ' paused' : ''}${isExpanded ? ' expanded' : ''}`;

    const top = document.createElement('div');
    top.className = 'card-top';
    top.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      toggleExpand(item.id);
    });

    const fav = document.createElement('div');
    fav.className = 'favicon-box';
    const domain = getDomainLabel(item.url || item.tabs?.[0]?.url);
    renderFavicon(fav, item.favIconUrl, domain);

    const main = document.createElement('div');
    main.className = 'card-main';

    const titleRow = document.createElement('div');
    titleRow.className = 'card-title-row';

    const titleBtn = document.createElement('button');
    titleBtn.type = 'button';
    titleBtn.className = 'card-title-btn';
    titleBtn.textContent = item.title;

    const titleAction = state.settings.titleClickAction || 'preview';
    titleBtn.title = isHistory
      ? item.url || item.title
      : titleAction === 'expand'
        ? t('detailsNoteLabel')
        : titleAction === 'complete'
          ? t('completeTitle')
          : t('peekTitle');

    titleBtn.addEventListener('click', async () => {
      if (isHistory) {
        await chrome.runtime.sendMessage({ type: 'OPEN_HISTORY_ITEM', id: item.id });
        await onRefresh();
        return;
      }
      if (titleAction === 'expand') {
        toggleExpand(item.id);
        return;
      }
      if (titleAction === 'complete') {
        await chrome.runtime.sendMessage({ type: 'WAKE_NOW', id: item.id });
        await onRefresh();
        return;
      }
      await chrome.runtime.sendMessage({ type: 'PEEK_SNOOZE', id: item.id });
    });
    titleRow.appendChild(titleBtn);

    if (item.repeat && item.repeat !== 'none' && !isHistory) {
      const repBadge = document.createElement('span');
      repBadge.className = 'badge badge-accent';
      const customDaysLabel =
        item.repeat === 'custom' && item.repeatConfig?.customDays?.length
          ? formatShortDaysList(item.repeatConfig.customDays, state.settings.lang)
          : '';
      repBadge.textContent = customDaysLabel || t(`repeat_${item.repeat}`);
      titleRow.appendChild(repBadge);
    }

    if (item.paused) {
      const pBadge = document.createElement('span');
      pBadge.className = 'badge badge-warning';
      pBadge.textContent = t('pausedBadge');
      titleRow.appendChild(pBadge);
    }

    if (isHistory && item.status === 'notify-pending') {
      const pendBadge = document.createElement('span');
      pendBadge.className = 'badge badge-success';
      pendBadge.textContent = t('notifyPendingBadge');
      titleRow.appendChild(pendBadge);
    }

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    const isCollection = (item.kind === 'bundle' || item.kind === 'group') && item.tabs?.length;
    if (item.kind === 'group') {
      const grpBadge = document.createElement('span');
      grpBadge.className = 'badge';
      grpBadge.style.display = 'inline-flex';
      grpBadge.style.alignItems = 'center';
      grpBadge.style.gap = '4px';
      const dot = document.createElement('span');
      dot.className = 'group-dot';
      dot.style.backgroundColor = TAB_GROUP_COLORS[item.groupColor] || TAB_GROUP_COLORS.blue;
      grpBadge.append(dot, document.createTextNode(`${t('groupBadgeLabel')} · ${t('tabsCount', item.tabs?.length || 1)}`));
      meta.appendChild(grpBadge);
    } else if (isCollection) {
      const bundleBadge = document.createElement('span');
      bundleBadge.className = 'badge badge-accent';
      bundleBadge.textContent = t('tabsCount', item.tabs.length);
      meta.appendChild(bundleBadge);
    } else {
      const domSpan = document.createElement('span');
      domSpan.textContent = domain;
      meta.appendChild(domSpan);
    }

    if (item.note && !isExpanded) {
      const noteBadge = document.createElement('span');
      noteBadge.className = 'badge badge-accent';
      noteBadge.textContent = '📝';
      meta.appendChild(noteBadge);
    }

    const chevronBtn = document.createElement('button');
    chevronBtn.type = 'button';
    chevronBtn.className = 'expand-chevron';
    chevronBtn.title = t('detailsNoteLabel');
    chevronBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>`;
    chevronBtn.addEventListener('click', () => toggleExpand(item.id));

    main.append(titleRow, meta);
    top.append(fav, main, chevronBtn);
    card.appendChild(top);

    if (item.note && !isExpanded) {
      const noteEl = document.createElement('div');
      noteEl.className = 'card-note';
      noteEl.textContent = `📝 ${item.note}`;
      card.appendChild(noteEl);
    }

    if (isExpanded) {
      const details = document.createElement('div');
      details.className = 'card-details';

      const noteBlock = document.createElement('div');
      noteBlock.className = 'details-row';
      const noteLbl = document.createElement('span');
      noteLbl.className = 'details-label';
      noteLbl.textContent = t('detailsNoteLabel');
      const noteVal = document.createElement('div');
      if (item.note) {
        noteVal.className = 'card-note';
        noteVal.textContent = `📝 ${item.note}`;
      } else {
        noteVal.className = 'details-muted';
        noteVal.textContent = t('noNotePlaceholder');
      }
      noteBlock.append(noteLbl, noteVal);
      details.appendChild(noteBlock);

      const urlBlock = document.createElement('div');
      urlBlock.className = 'details-row';
      const urlLbl = document.createElement('span');
      urlLbl.className = 'details-label';
      urlLbl.textContent = t('detailsUrlLabel');
      urlBlock.appendChild(urlLbl);

      if ((item.kind === 'bundle' || item.kind === 'group') && item.tabs?.length) {
        const drawer = document.createElement('div');
        drawer.className = 'bundle-drawer';
        for (const sub of item.tabs) {
          const link = document.createElement('a');
          link.className = 'bundle-link';
          link.href = sub.url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          const subTitle = document.createElement('span');
          subTitle.className = 'bundle-link-title';
          subTitle.textContent = sub.title || sub.url;
          const subDom = document.createElement('span');
          subDom.textContent = getDomainLabel(sub.url);
          link.append(subTitle, subDom);
          drawer.appendChild(link);
        }
        urlBlock.appendChild(drawer);
      } else {
        const link = document.createElement('a');
        link.className = 'details-url';
        link.href = item.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = item.url;
        urlBlock.appendChild(link);
      }

      details.appendChild(urlBlock);
      card.appendChild(details);
    }

    const bottom = document.createElement('div');
    bottom.className = 'card-bottom';

    const timeBox = document.createElement('div');
    timeBox.className = 'card-time';
    if (isHistory) {
      timeBox.textContent = formatExactDateTime(item.wokenAt, state.settings);
    } else {
      const cd = document.createElement('span');
      cd.className = `card-countdown${isOverdue ? ' overdue' : ''}`;
      cd.textContent = formatRelativeCountdown(item.wakeAt, nowMs, state.settings.lang);
      const exact = document.createElement('span');
      exact.textContent = `· ${formatExactDateTime(item.wakeAt, state.settings)}`;
      timeBox.append(cd, exact);
    }

    const actions = document.createElement('div');
    actions.className = 'card-actions';

    if (isHistory) {
      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'act-btn primary';
      openBtn.textContent = t('wakeNow');
      openBtn.addEventListener('click', async () => {
        await chrome.runtime.sendMessage({ type: 'OPEN_HISTORY_ITEM', id: item.id });
        await onRefresh();
      });
      actions.appendChild(openBtn);
    } else {
      const peekBtn = document.createElement('button');
      peekBtn.type = 'button';
      peekBtn.className = 'act-btn primary';
      peekBtn.title = t('peekTitle');
      peekBtn.textContent = t('peekOpen');
      peekBtn.addEventListener('click', async () => {
        await chrome.runtime.sendMessage({ type: 'PEEK_SNOOZE', id: item.id });
      });

      const doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.className = 'act-btn success';
      doneBtn.title = t('completeTitle');
      doneBtn.textContent = t('completeOpen');
      doneBtn.addEventListener('click', async () => {
        await chrome.runtime.sendMessage({ type: 'WAKE_NOW', id: item.id });
        await onRefresh();
      });

      const bumpBtn = document.createElement('button');
      bumpBtn.type = 'button';
      bumpBtn.className = 'act-btn';
      bumpBtn.textContent = t('plusOneHour');
      bumpBtn.addEventListener('click', async () => {
        await chrome.runtime.sendMessage({
          type: 'BUMP_SNOOZE',
          id: item.id,
          deltaMs: 3_600_000,
        });
        await onRefresh();
      });

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'act-btn';
      editBtn.textContent = t('edit');
      editBtn.addEventListener('click', () => onOpenEdit(item));

      actions.append(peekBtn, doneBtn, bumpBtn, editBtn);

      if (item.repeat && item.repeat !== 'none') {
        const pauseBtn = document.createElement('button');
        pauseBtn.type = 'button';
        pauseBtn.className = 'act-btn';
        pauseBtn.textContent = item.paused ? t('resume') : t('pause');
        pauseBtn.addEventListener('click', async () => {
          await chrome.runtime.sendMessage({
            type: 'UPDATE_SNOOZE',
            id: item.id,
            patch: { paused: !item.paused },
          });
          await onRefresh();
        });
        actions.appendChild(pauseBtn);
      }

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'act-btn danger';
      delBtn.title = t('deleteTitle');
      delBtn.textContent = t('delete');
      delBtn.addEventListener('click', async () => {
        await chrome.runtime.sendMessage({ type: 'DELETE_SNOOZE', id: item.id });
        await onRefresh();
      });
      actions.appendChild(delBtn);
    }

    bottom.append(timeBox, actions);
    card.appendChild(bottom);
    return card;
  }

  function renderEmpty(messageKey) {
    const t = getT();
    const box = document.createElement('div');
    box.className = 'empty-state';
    box.innerHTML = `
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
      <span>${t(messageKey)}</span>
    `;
    listEl.appendChild(box);
  }

  function render() {
    const state = getState();
    const t = getT();
    if (!state) return;

    container.querySelectorAll('[data-tl-i18n]').forEach((n) => {
      n.textContent = t(n.dataset.tlI18n);
    });
    searchInput.placeholder = t('searchPlaceholder');

    const waitingTabs = state.snoozes.reduce(
      (sum, s) => sum + ((s.kind === 'bundle' || s.kind === 'group') ? s.tabs?.length || 1 : 1),
      0
    );
    const recurringCount = state.snoozes.filter((s) => s.repeat && s.repeat !== 'none').length;

    if (showStats) {
      statWaiting.textContent = String(waitingTabs);
      statWoken.textContent = String(state.stats.totalWoken || 0);
      const mb = waitingTabs * ESTIMATED_MB_PER_TAB;
      statRam.textContent = mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`;
    }

    tabUpcoming.textContent = `${t('filterUpcoming')} (${state.snoozes.length})`;
    tabRecurring.textContent = `${t('filterRecurring')} (${recurringCount})`;
    tabHistory.textContent = `${t('filterHistory')} (${state.history.length})`;

    [tabUpcoming, tabRecurring, tabHistory].forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.subview === subView);
    });

    listEl.innerHTML = '';
    const query = searchInput.value.trim();

    if (subView === 'history') {
      const items = state.history.filter((h) => matchesSearch(h, query));
      if (items.length === 0) {
        renderEmpty(query ? 'emptySearch' : 'emptyHistory');
        return;
      }
      const head = document.createElement('div');
      head.className = 'history-head';
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'btn-ghost';
      clearBtn.textContent = t('clearHistory');
      clearBtn.addEventListener('click', async () => {
        await chrome.runtime.sendMessage({ type: 'CLEAR_HISTORY' });
        await onRefresh();
      });
      head.appendChild(clearBtn);
      listEl.appendChild(head);

      for (const item of items) {
        listEl.appendChild(buildCard(item, { isHistory: true }));
      }
      return;
    }

    const baseItems =
      subView === 'recurring'
        ? state.snoozes.filter((s) => s.repeat && s.repeat !== 'none')
        : state.snoozes;

    const filtered = baseItems.filter((s) => matchesSearch(s, query));
    if (filtered.length === 0) {
      renderEmpty(
        query ? 'emptySearch' : subView === 'recurring' ? 'emptyRecurring' : 'emptyUpcoming'
      );
      return;
    }

    if (subView === 'recurring') {
      const sorted = [...filtered].sort((a, b) => a.wakeAt - b.wakeAt);
      for (const item of sorted) {
        listEl.appendChild(buildCard(item));
      }
      return;
    }

    const buckets = groupSnoozesByBucket(filtered, Date.now());
    const order = ['overdue', 'today', 'tomorrow', 'week', 'later'];
    for (const key of order) {
      const list = buckets[key];
      if (!list || list.length === 0) continue;
      const section = document.createElement('section');
      section.className = 'bucket-group';

      const head = document.createElement('div');
      head.className = `bucket-head${key === 'overdue' ? ' overdue' : ''}`;
      head.innerHTML = `<span>${t(`bucket_${key}`)}</span><span class="bucket-count">${list.length}</span>`;
      section.appendChild(head);

      for (const item of list) {
        section.appendChild(buildCard(item));
      }
      listEl.appendChild(section);
    }
  }

  [tabUpcoming, tabRecurring, tabHistory].forEach((btn) => {
    btn.addEventListener('click', () => {
      subView = btn.dataset.subview;
      render();
    });
  });

  searchInput.addEventListener('input', render);

  return {
    render,
    setSubView(v) {
      if (v === 'upcoming' || v === 'recurring' || v === 'history') {
        subView = v;
        render();
      }
    },
  };
}
