function mount(el, ctx) {
  const root = el.shadowRoot || el.attachShadow({ mode: 'open' })
  const life = new AbortController()
  const signal = life.signal
  const $ = s => root.querySelector(s)
  const $$ = s => [...root.querySelectorAll(s)]
  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

  const icons = {downCat:'M6 9l6 6 6-6',manage:'M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6m8 4v6',
    add: 'M12 4.5v15M4.5 12h15',
    folder: 'M2.5 6.5a2 2 0 0 1 2-2h5.2l1.8 2.4h8a2 2 0 0 1 2 2v8.6a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z',
    up: 'M12 15.5V4m-4.5 4.5L12 4l4.5 4.5M4 15.5v3a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5v-3',
    down: 'M12 4v11.5m-4.5-4.5L12 15.5l4.5-4.5M4 15.5v3a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5v-3',
    back: 'M19 12H5m6-6-6 6 6 6',
    reload: 'M20 5v5h-5M20 10a8 8 0 1 0-1.6 5.2',
    search: 'M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0m-1.5 4.5 4.8 4.8',
    grid: 'M3.5 3.5h6.5v6.5H3.5zM14 3.5h6.5v6.5H14zM3.5 14h6.5v6.5H3.5zM14 14h6.5v6.5H14z',
    list: 'M8 6.5h12.5M8 12h12.5M8 17.5h12.5M3.5 6.5h.6M3.5 12h.6M3.5 17.5h.6',
    star: 'M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9z',
    edit: 'M4 16.5 16.3 4.2a1.4 1.4 0 0 1 2 0l1.5 1.5a1.4 1.4 0 0 1 0 2L7.5 20H4zM13.5 7l3.5 3.5',
    max: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    phone: 'M7 2.5h10a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20V4A1.5 1.5 0 0 1 7 2.5zM11 18.5h2',
    monitor: 'M3 4.5h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM12 17.5v3M8 20.5h8',
    check: 'M4.5 12.5l5 5 10-10.5',
    close: 'M6 6l12 12M18 6 6 18',
    more: 'M5.5 12a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0M10.8 12a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0M16.1 12a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0',
    trash: 'M4.5 6.5h15M9.5 4h5M7 6.5l.8 12.6a1.5 1.5 0 0 0 1.5 1.4h5.4a1.5 1.5 0 0 0 1.5-1.4L17 6.5M10 10.5v6M14 10.5v6',
    copy: 'M9 9h10a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 21H9a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 9 9zM5.5 15H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 3h9a1.5 1.5 0 0 1 1.5 1.5V5',
    info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 10.5v5.5M12 7.5h.01',
    pulse: 'M3 12h4l2.5-6 4 12 2.5-6h5',
    alert: 'M12 3.5 21 19.5H3zM12 9.5v4.5M12 16.8h.01',
    history: 'M4 12a8 8 0 1 0 2.3-5.6L4 8.7M4 4.5v4.2h4.2M12 8v4.2l2.8 1.8',
    share: 'M8 12l8-5m-8 5 8 5M8 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0M22 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0m0 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    plug: 'M9 3v4M15 3v4M6.5 7h11v3.5a5.5 5.5 0 0 1-11 0zM12 16v5'
  }
  const icon = (n, w = 16) =>
    `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[n] || ''}"/></svg>`
  const bt = (id, i, t = '', cl = '', tip = t) =>
    `<button id="${id}" type="button" class="${cl}" title="${esc(tip)}" aria-label="${esc(tip)}">${i ? icon(i) : ''}${t ? `<span>${esc(t)}</span>` : ''}</button>`










  root.innerHTML = `<style>
    :host {
      display: block;
      height: 100%;
      container-type: inline-size;
      font: 14px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
      color: var(--ink);
      background: var(--bg);
      --bg: #f6f7f9;
      --surface: #ffffff;
      --surface-2: #f1f3f7;
      --ink: #141923;
      --sub: #556074;
      --muted: #727e92;
      --border: #e2e6ee;
      --border-strong: #cdd4e0;
      --blue: #2e60e5;
      --blue-hover: #214fc9;
      --blue-soft: #edf2fe;
      --jade: #09816a;
      --jade-soft: #e6f5f1;
      --jade-border: #b3e1d6;
      --amber: #9f5207;
      --amber-soft: #fef5e6;
      --amber-border: #f3ce88;
      --danger: #c72c3b;
      --danger-soft: #fdf0f1;
      --shadow-sm: 0 1px 2px rgba(17, 25, 40, .05);
      --shadow-md: 0 8px 24px -6px rgba(17, 32, 68, .12), 0 2px 6px -2px rgba(17, 32, 68, .05);
      --shadow-pop: 0 14px 36px -8px rgba(15, 23, 42, .18), 0 0 0 1px var(--border);
    }
    :host([data-night]) {
      --bg: #15171c;
      --surface: #1e2128;
      --surface-2: #272b35;
      --ink: #eef1f6;
      --sub: #a5afc2;
      --muted: #808b9f;
      --border: #2f3441;
      --border-strong: #41485a;
      --blue: #6490ff;
      --blue-hover: #7ca2ff;
      --blue-soft: rgba(100, 144, 255, .15);
      --jade: #38cba9;
      --jade-soft: rgba(56, 203, 169, .14);
      --jade-border: rgba(56, 203, 169, .34);
      --amber: #f4b65b;
      --amber-soft: rgba(244, 182, 91, .14);
      --amber-border: rgba(244, 182, 91, .34);
      --danger: #f5737f;
      --danger-soft: rgba(245, 115, 127, .14);
      --shadow-sm: 0 1px 2px rgba(0, 0, 0, .24);
      --shadow-md: 0 10px 28px -6px rgba(0, 0, 0, .42);
      --shadow-pop: 0 16px 38px -8px rgba(0, 0, 0, .55), 0 0 0 1px var(--border);
    }
    * { box-sizing: border-box; }
    button, input, select { font: inherit; color: inherit; }
    button, select { cursor: pointer; }
    svg { flex: none; display: block; }
    h1, h2, p { margin: 0; }
    [hidden] { display: none !important; }
    .flex { display: flex; align-items: center; gap: 8px; }
    .grow { flex: 1; min-width: 0; }
    .clip { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }

    /* Buttons */
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 8px;
      padding: 7px 11px;
      white-space: nowrap;
      transition: background-color .14s, border-color .14s, color .14s, transform .14s;
    }
    button:hover:not(:disabled) { background: var(--surface-2); }
    button:focus-visible, select:focus-visible, .card:focus-visible, input:focus-visible {
      outline: 2px solid var(--blue);
      outline-offset: 2px;
    }
    button:disabled { opacity: .45; cursor: not-allowed; }
    .btn-primary {
      background: var(--blue);
      color: #fff;
      border-color: var(--blue);
      font-weight: 500;
      padding: 7px 14px;
      box-shadow: var(--shadow-sm);
    }
    .btn-primary:hover:not(:disabled) { background: var(--blue-hover); border-color: var(--blue-hover); }
    .btn-jade {
      background: var(--jade);
      color: #fff;
      border-color: var(--jade);
      font-weight: 500;
      padding: 6px 13px;
    }
    .btn-jade:hover:not(:disabled) { filter: brightness(1.06); background: var(--jade); }
    .btn-outline {
      background: var(--surface);
      border-color: var(--border);
      box-shadow: var(--shadow-sm);
    }
    .btn-outline:hover:not(:disabled) { border-color: var(--border-strong); background: var(--surface-2); }
    .btn-icon { padding: 7px; color: var(--sub); }
    .btn-icon:hover:not(:disabled) { color: var(--ink); }
    .btn-xs { padding: 4px 9px; font-size: 12px; border-radius: 6px; }

    /* Info Tip Bubble (①) */
    .tip-wrap { position: relative; display: inline-flex; align-items: center; }
    .tip-btn {
      width: 20px;
      height: 20px;
      padding: 0;
      border-radius: 50%;
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
      border: 1px solid var(--border);
      background: var(--surface);
      line-height: 1;
    }
    .tip-btn:hover { color: var(--blue); border-color: var(--blue); background: var(--blue-soft); }
    .tip-pop {
      position: absolute;
      top: calc(100% + 8px);
      left: 50%;
      transform: translateX(-50%);
      width: max-content;
      max-width: 280px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--surface);
      color: var(--ink);
      font-size: 12px;
      line-height: 1.55;
      box-shadow: var(--shadow-pop);
      z-index: 40;
      white-space: normal;
      pointer-events: none;
      opacity: 0;
      transition: opacity .14s;
    }
    .tip-wrap.align-right .tip-pop { left: auto; right: 0; transform: none; }
    .tip-wrap.align-left .tip-pop { left: 0; transform: none; }
    .tip-wrap:hover .tip-pop, .tip-wrap:focus-within .tip-pop, .tip-wrap.open .tip-pop {
      opacity: 1;
      pointer-events: auto;
    }

    /* Library View */
    #lib {
      min-height: 100%;
      display: flex;
      flex-direction: column;
    }
    .lib-top {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 18px clamp(18px, 3cqw, 40px) 0;
      position: sticky;
      top: 0;
      z-index: 15;
    }
    .lib-top-inner, .lib-body {
      width: 100%;
      max-width: 1620px;
      margin: 0 auto;
    }
    .lib-header {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .brand svg { width: 23px; height: 23px; display: block; }
    .lib-header h1 {
      display: flex; align-items: center; gap: 7px;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -.4px;
    }
    .divider {
      width: 1px;
      height: 18px;
      background: var(--border);
      margin: 0 2px;
    }
    .sync-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: var(--sub);
      padding: 3px 6px 3px 8px;
      border-radius: 999px;
      background: transparent;
    }
    .sync-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--jade);
      flex: none;
    }
    .sync-dot.busy { background: var(--blue); animation: pulse 1.1s infinite; }
    .sync-dot.warn { background: var(--amber); }
    .sync-dot.idle { background: var(--muted); }
    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: .45; transform: scale(.8); }
    }
    .sync-refresh {
      padding: 4px;
      border-radius: 6px;
      color: var(--muted);
    }
    .sync-refresh:hover { color: var(--ink); }

    .search-box {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      width: clamp(175px, 20cqw, 260px);
      background: var(--surface-2);
      border: 1px solid transparent;
      border-radius: 9px;
      padding: 6px 8px 6px 10px;
      color: var(--sub);
      transition: background-color .15s, border-color .15s, box-shadow .15s;
    }
    .search-box:focus-within {
      background: var(--surface);
      border-color: var(--blue);
      box-shadow: 0 0 0 3px var(--blue-soft);
    }
    .search-box input {
      border: 0;
      background: none;
      outline: none;
      width: 100%;
      min-width: 0;
      color: var(--ink);
      font-size: 13.5px;
    }
    .search-box input::placeholder { color: var(--muted); }
    .kbd {
      font: 11px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
      color: var(--muted);
      border: 1px solid var(--border);
      background: var(--surface);
      padding: 2px 5px;
      border-radius: 5px;
    }
    .clear-q { padding: 2px; border-radius: 5px; color: var(--muted); }

    /* Unified Single-Row Filter Bar (Scheme 1) */
    .lib-bar {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 12px;
      padding: 9px 0 11px;
      border-top: 1px solid var(--border);
      flex-wrap: wrap;
    }
    .cat-area {
      display: flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
      flex: 1 1 auto;
    }
    .cat-scroll {
      min-width: 0;
      display: flex;
      align-items: center;
      overflow-x: auto;
      gap: 4px;
      scrollbar-width: none;
      padding: 1px 0;
    }
    .cat-scroll::-webkit-scrollbar { display: none; }
    .cat-scroll button,
    .cat-more-btn {
      font-size: 13px;
      color: var(--sub);
      padding: 5px 10px;
      border-radius: 8px;
      flex: none;
      font-weight: 500;
      gap: 6px;
    }
    .cat-scroll button:hover,
    .cat-more-btn:hover {
      background: var(--surface-2);
      color: var(--ink);
    }
    .cat-scroll .selected,
    .cat-scroll .selected:hover,
    .cat-more-btn.selected,
    .cat-more-btn.selected:hover {
      color: var(--blue);
      background: var(--blue-soft);
      font-weight: 600;
    }
    .cat-scroll small,
    .cat-more-btn small {
      font-size: 11.5px;
      opacity: .76;
      font-variant-numeric: tabular-nums;
    }
    .cat-scroll .selected small,
    .cat-more-btn.selected small { opacity: 1; }
    .cat-more-wrap {
      position: relative;
      flex: none;
    }
    .cat-more-pop {
      left: 0;
      right: auto;
      min-width: 196px;
      max-height: 50vh;
      overflow-y: auto;
    }
    .cat-more-item {
      width: 100%;
      justify-content: flex-start;
      padding: 7px 10px;
      font-size: 13px;
      border-radius: 7px;
      color: var(--ink);
      gap: 8px;
    }
    .cat-more-item:hover { background: var(--surface-2); }
    .cat-more-item.selected {
      background: var(--blue-soft);
      color: var(--blue);
      font-weight: 600;
    }
    .cat-more-item small {
      margin-left: auto;
      font-size: 11.5px;
      opacity: .75;
      font-variant-numeric: tabular-nums;
    }
    .cat-utils {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      flex: none;
      margin-left: 2px;
    }
    .cat-util-btn {
      width: 28px;
      height: 28px;
      padding: 0;
      border-radius: 7px;
      color: var(--muted);
      flex: none;
    }
    .cat-util-btn.dashed {
      border: 1px dashed var(--border-strong);
    }
    .cat-util-btn:hover {
      color: var(--ink);
      background: var(--surface-2);
      border-color: var(--border-strong);
    }
    .live-dot-sm {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--jade);
      flex: none;
    }
    .toolbar {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-left: auto;
      flex: none;
      flex-wrap: wrap;
    }
    .attr-filters {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .attr-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--sub);
      font-size: 12.5px;
      font-weight: 500;
      box-shadow: var(--shadow-sm);
    }
    .attr-pill:hover {
      border-color: var(--border-strong);
      color: var(--ink);
      background: var(--surface-2);
    }
    .attr-pill .attr-num {
      font-size: 11.5px;
      opacity: .76;
      font-variant-numeric: tabular-nums;
    }
    .attr-pill.active .attr-num { opacity: 1; }
    #filter-live.active,
    #filter-live.active:hover {
      background: var(--jade-soft);
      border-color: var(--jade-border);
      color: var(--jade);
      font-weight: 600;
    }
    #filter-fav.active,
    #filter-fav.active:hover {
      background: var(--amber-soft);
      border-color: var(--amber-border);
      color: var(--amber);
      font-weight: 600;
    }
    #filter-fav.active svg { fill: currentColor; }
    .bar-sep {
      width: 1px;
      height: 16px;
      background: var(--border);
      flex: none;
    }
    .filter-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: var(--blue);
      background: var(--blue-soft);
      padding: 3px 6px 3px 10px;
      border-radius: 999px;
    }
    .filter-chip button {
      padding: 1px 4px;
      font-size: 11.5px;
      color: var(--blue);
      border-radius: 999px;
    }
    .select-clean {
      border: 1px solid var(--border);
      background: var(--surface);
      border-radius: 8px;
      padding: 5px 8px;
      font-size: 13px;
      color: var(--sub);
    }
    .select-clean:hover { border-color: var(--border-strong); color: var(--ink); }
    .seg {
      display: inline-flex;
      background: var(--surface-2);
      padding: 2px;
      border-radius: 8px;
      gap: 2px;
    }
    .seg button {
      padding: 5px 7px;
      border-radius: 6px;
      color: var(--sub);
      border: 0;
    }
    .seg button.active {
      background: var(--surface);
      color: var(--ink);
      box-shadow: var(--shadow-sm);
    }

    /* Cards Area */
    .lib-body {
      flex: 1;
      padding: 22px clamp(18px, 3cqw, 40px) 42px;
    }
    #cards {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 18px;
    }
    .card {
      position: relative;
      display: flex;
      flex-direction: column;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 13px;
      overflow: hidden;
      cursor: pointer;
      box-shadow: var(--shadow-sm);
      transition: transform .16s ease, box-shadow .16s ease, border-color .16s ease;
    }
    .card:hover {
      transform: translateY(-2px);
      border-color: var(--border-strong);
      box-shadow: var(--shadow-md);
    }
    .cover {
      width: 100%;
      aspect-ratio: 16 / 9.4;
      background: var(--surface-2);
      overflow: hidden;
      position: relative;
      border-bottom: 1px solid var(--border);
    }
    .cover iframe {
      width: 820px;
      height: 490px;
      transform-origin: 0 0;
      border: 0;
      display: block;
      pointer-events: none;
      background: #fff;
      opacity: 0;
      transition: opacity .22s ease;
    }
    .cover iframe.ready { opacity: 1; }
    :host([data-night]) .cover iframe { filter: brightness(.92) contrast(.98); }
    :host([data-night]) .card:hover .cover iframe { filter: none; }
    .cover-badges {
      position: absolute;
      top: 10px;
      left: 10px;
      display: flex;
      gap: 6px;
      pointer-events: none;
    }
    .live-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 600;
      color: #066d5a;
      background: rgba(255, 255, 255, .92);
      border: 1px solid rgba(9, 129, 106, .24);
      backdrop-filter: blur(6px);
      box-shadow: 0 2px 8px rgba(10, 30, 26, .08);
    }
    .live-badge i {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #0d9d81;
      display: block;
    }
    .card-actions {
      position: absolute;
      top: 8px;
      right: 8px;
      display: flex;
      gap: 4px;
      opacity: 0;
      transition: opacity .15s;
    }
    .card:hover .card-actions,
    .card:focus-within .card-actions,
    .card.starred .card-actions {
      opacity: 1;
    }
    .card-act {
      width: 30px;
      height: 30px;
      padding: 0;
      border-radius: 8px;
      background: rgba(255, 255, 255, .92);
      color: #465064;
      border: 1px solid rgba(15, 23, 42, .1);
      backdrop-filter: blur(6px);
      box-shadow: 0 2px 6px rgba(15, 23, 42, .08);
    }
    :host([data-night]) .card-act {
      background: rgba(30, 33, 40, .88);
      color: #cbd3e2;
      border-color: rgba(255, 255, 255, .12);
    }
    .card-act:hover { background: var(--surface); color: var(--blue); border-color: var(--blue); }
    .card-act.star-on { color: #e59600; opacity: 1; }
    .card-act.star-on svg { fill: #f5aa1c; stroke: #e59600; }
    .card.starred .card-act:not(.star-on) { opacity: 0; }
    .card.starred:hover .card-act:not(.star-on),
    .card.starred:focus-within .card-act:not(.star-on) { opacity: 1; }

    .card-info {
      padding: 12px 14px 13px;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .card-heading { min-width: 0; display: grid; gap: 4px; }
    .card-created {
      color: var(--sub);
      font-size: 12px;
      line-height: 1.45;
      font-variant-numeric: tabular-nums;
    }
    .card-created time { white-space: nowrap; }
    .card-title {
      font-size: 14.5px;
      font-weight: 600;
      color: var(--ink);
      line-height: 1.35;
    }
    .card-meta {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 12px;
      color: var(--sub);
    }
    .type-tag {
      display: inline-flex;
      align-items: center;
      padding: 1.5px 7px;
      border-radius: 6px;
      font-size: 11.5px;
      font-weight: 500;
    }
    .source-tag {
      color: var(--muted);
      font-size: 12px;
    }
    .ver-pill {
      margin-left: auto;
      font-size: 11.5px;
      font-variant-numeric: tabular-nums;
      color: var(--sub);
      background: var(--surface-2);
      padding: 1.5px 7px;
      border-radius: 6px;
      font-weight: 500;
    }
    .ver-pill.multi {
      color: var(--blue);
      background: var(--blue-soft);
    }

    /* List (Rows) View */
    #cards.rows {
      display: flex;
      flex-direction: column;
      gap: 0;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
    }
    #cards.rows .card {
      flex-direction: row;
      align-items: center;
      border: 0;
      border-bottom: 1px solid var(--border);
      border-radius: 0;
      box-shadow: none;
      padding: 10px 14px;
      gap: 14px;
      transform: none;
    }
    #cards.rows .card:last-child { border-bottom: 0; }
    #cards.rows .card:hover { background: var(--surface-2); }
    #cards.rows .cover {
      width: 88px;
      height: 52px;
      aspect-ratio: auto;
      border: 1px solid var(--border);
      border-radius: 7px;
      flex: none;
    }
    #cards.rows .cover-badges { display: none; }
    #cards.rows .card-info {
      flex: 1;
      min-width: 0;
      padding: 0;
      flex-direction: row;
      align-items: center;
      gap: 12px;
    }
    #cards.rows .card-heading { flex: 1; min-width: 0; }
    #cards.rows .card-meta { flex: none; gap: 10px; }
    #cards.rows .ver-pill { margin-left: 0; min-width: 68px; text-align: center; }
    #cards.rows .card-actions {
      position: static;
      opacity: 1;
      flex: none;
      margin-left: 4px;
    }
    #cards.rows .card-act {
      background: transparent;
      border-color: transparent;
      box-shadow: none;
    }
    #cards.rows .card.starred .card-act:not(.star-on) { opacity: .65; }
    #cards.rows .card:hover .card-act:not(.star-on) { opacity: 1; }
    .row-live-pill {
      display: none;
      align-items: center;
      gap: 4px;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--jade);
      background: var(--jade-soft);
      padding: 2px 7px;
      border-radius: 999px;
    }
    #cards.rows .row-live-pill { display: inline-flex; }

    /* Empty State (Strictly 1 sentence + 1 action button) */
    .empty {
      grid-column: 1 / -1;
      text-align: center;
      padding: 80px 24px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
    }
    .empty-ico {
      width: 52px;
      height: 52px;
      border-radius: 14px;
      background: var(--surface);
      border: 1px solid var(--border);
      display: grid;
      place-items: center;
      color: var(--blue);
      box-shadow: var(--shadow-sm);
    }
    .empty p { color: var(--sub); font-size: 14.5px; }

    /* Viewer View */
    #viewer {
      height: 100%;
      display: flex;
      flex-direction: column;
      background: var(--bg);
    }
    .viewer-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 16px;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      min-height: 54px;
      flex-wrap: wrap;
    }
    .viewer-title {
      font-size: 15.5px;
      font-weight: 650;
      color: var(--ink);
    }
    .ver-select {
      border: 1px solid var(--border);
      background: var(--surface-2);
      border-radius: 7px;
      padding: 4px 8px;
      font-size: 12.5px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      color: var(--ink);
    }

    /* Live Connected Capsule in Viewer Bar */
    .live-capsule-wrap { position: relative; }
    button.live-capsule {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      color: var(--jade);
      background: var(--jade-soft);
      border: 1px solid var(--jade-border);
    }
    button.live-capsule:hover:not(:disabled) {
      background: var(--jade-soft);
      filter: brightness(.96);
    }
    button.live-capsule.err,
    button.live-capsule.err:hover:not(:disabled) {
      color: var(--amber);
      background: var(--amber-soft);
      border-color: var(--amber-border);
    }
    .live-capsule .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: currentColor;
      animation: pulse 2s infinite;
    }
    .live-capsule.err .dot { animation: none; }
    .popover {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      min-width: 220px;
      background: var(--surface);
      border-radius: 11px;
      padding: 6px;
      box-shadow: var(--shadow-pop);
      z-index: 35;
    }
    .live-capsule-wrap .popover { left: 0; right: auto; min-width: 270px; padding: 12px; }
    .pop-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 12.5px;
      color: var(--sub);
      padding: 4px 0;
    }
    .pop-row strong { color: var(--ink); font-weight: 600; }
    .pop-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid var(--border);
    }
    .pop-actions button { flex: 1; font-size: 12.5px; padding: 6px 10px; }

    /* More Menu */
    .menu-wrap { position: relative; }
    .menu-item {
      width: 100%;
      justify-content: flex-start;
      padding: 8px 10px;
      font-size: 13.5px;
      border-radius: 7px;
      color: var(--ink);
    }
    .menu-item:hover { background: var(--surface-2); }
    .menu-item.danger { color: var(--danger); }
    .menu-item.danger:hover { background: var(--danger-soft); }
    .menu-sep { height: 1px; background: var(--border); margin: 5px 4px; }

    /* Contextual Banners (Only shown when needed) */
    .banner {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 9px 18px;
      font-size: 13px;
      border-bottom: 1px solid var(--border);
      flex-wrap: wrap;
    }
    .banner-auth {
      background: var(--jade-soft);
      border-bottom-color: var(--jade-border);
      color: var(--ink);
    }
    .banner-auth .tag {
      font-weight: 600;
      color: var(--jade);
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .banner-warn {
      background: var(--amber-soft);
      border-bottom-color: var(--amber-border);
      color: var(--amber);
    }
    .banner-history {
      background: var(--blue-soft);
      border-bottom-color: rgba(46, 96, 229, .2);
      color: var(--blue);
    }
    .banner-msg { flex: 1; min-width: 200px; }

    /* Canvas */
    #canvas {
      flex: 1;
      min-height: 0;
      display: flex;
      justify-content: center;
      align-items: stretch;
      padding: 12px;
      overflow: auto;
      transition: padding .2s ease;
    }
    #canvas.mobile-mode {
      padding: 20px 16px;
      align-items: flex-start;
    }
    .frame-shell {
      width: 100%;
      height: 100%;
      background: #fff;
      border-radius: 10px;
      border: 1px solid var(--border);
      overflow: hidden;
      box-shadow: var(--shadow-sm);
      transition: width .22s cubic-bezier(.22, 1, .36, 1), box-shadow .22s ease, border-radius .22s ease;
      display: flex;
      flex-direction: column;
    }
    #canvas.mobile-mode .frame-shell {
      width: min(392px, 100%);
      min-height: min(740px, 100%);
      border-radius: 26px;
      border: 6px solid #1f2430;
      box-shadow: 0 20px 48px -12px rgba(15, 23, 42, .28);
    }
    #page {
      width: 100%;
      height: 100%;
      flex: 1;
      border: 0;
      background: #fff;
      display: block;
    }

    /* Toast */
    #toast {
      position: fixed;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%);
      display: inline-flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      background: #1a202c;
      color: #f8fafc;
      border-radius: 10px;
      font-size: 13px;
      box-shadow: 0 12px 30px rgba(0, 0, 0, .28);
      z-index: 60;
      max-width: 88vw;
    }
    #toast button {
      padding: 4px 10px;
      font-size: 12px;
      font-weight: 600;
      background: rgba(255, 255, 255, .14);
      color: #fff;
      border-radius: 6px;
    }
    #toast button:hover { background: rgba(255, 255, 255, .24); }

    /* Responsive Container Queries */
    @container (min-width: 1360px) {
      #cards { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    }
    @container (max-width: 920px) {
      #cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .search-box { width: 170px; }
    }
    @container (max-width: 680px) {
      .search-box { order: 8; width: 100%; }
      .divider, .bar-sep { display: none; }
      .lib-bar { gap: 8px; padding: 8px 0 10px; }
      .toolbar { width: 100%; justify-content: flex-end; }
      #cards.rows .card-meta .source-tag { display: none; }
      .viewer-bar { padding: 8px 10px; }
      .seg-viewport { display: none; }
    }
    @container (max-width: 500px) {
      #cards { grid-template-columns: 1fr; }
      #canvas { padding: 6px; }
    }
.cat-dot{width:8px;height:8px;flex:none;border-radius:3px;display:inline-block;background:var(--dot)}
button.type-tag{font-size:12px;gap:4px;padding:2px 7px;max-width:145px;color:var(--ink);background:color-mix(in srgb,var(--dot) 10%,var(--surface))}
button.type-tag:hover{border-color:var(--dot);background:color-mix(in srgb,var(--dot) 17%,var(--surface))}
button.type-tag svg{opacity:.8}
#detail-cat{font-size:12px;padding:5px 8px}
#catbox{color:var(--ink);background:var(--surface);border:1px solid var(--border);width:min(480px,94vw);max-height:88dvh;overflow:auto;border-radius:18px;padding:22px;box-shadow:var(--shadow-pop)}
#catbox.wide{width:min(575px,94vw)}
#catbox::backdrop{background:rgba(17,26,48,.26);backdrop-filter:blur(2px)}
#catbox h2{font-size:19px;letter-spacing:-.4px}
#catbox p{font-size:13px;line-height:1.65;color:var(--sub);margin:6px 0 14px;overflow-wrap:anywhere}
#catbox .head button,#catbox .line button{padding:6px 7px;color:var(--sub)}
#catbox .line{padding:12px 0;border-top:1px solid var(--border);gap:5px}
#catbox .cat-dot{width:11px;height:11px;margin:0 5px}
#catbox small{font-size:12px;font-weight:400;color:var(--muted);display:block}
#catbox .bar{margin-top:17px;display:flex;align-items:center;gap:8px;justify-content:flex-end}
#catbox .choice{width:100%;justify-content:start;gap:11px;padding:10px 7px;text-align:left}
#catbox .chosen-cat{background:var(--blue-soft);color:var(--blue)}
#catbox .danger{color:var(--danger)!important}
#catbox .field-error{margin:8px 0 5px;color:var(--danger);font-size:12px;font-weight:500}
#catbox input[aria-invalid="true"]{border-color:var(--danger)}
#catbox label{display:block;font-size:13px;font-weight:550;margin:16px 0 6px}
#catbox .share-option{display:flex;align-items:center;gap:8px;line-height:1.6}
#catbox .share-option input{width:auto;margin:0}
#catbox .share-link{font-size:12px;font-family:ui-monospace,monospace}
#catbox .share-entry{border-bottom:1px solid var(--border);padding:12px 0}
#catbox .share-entry:last-child{border-bottom:0}
#catbox .share-note{color:var(--muted);font-size:12px;line-height:1.6}
#catbox input,#catbox select{width:100%;padding:10px;border-radius:9px;background:var(--surface);border:1px solid var(--border-strong)}
#catbox .swatches{display:flex;flex-wrap:wrap;gap:13px;padding:6px 3px}
#catbox .swatches button{background:var(--dot);width:24px;height:24px;border-radius:50%;padding:0;color:white}
#catbox .swatches .pick{outline:2px solid var(--dot);outline-offset:3px}
#catbox .suggestion{padding:12px;background:var(--blue-soft);color:var(--blue);border-radius:10px;font-size:13px;margin:10px 0;overflow-wrap:anywhere}
#catbox .sep{border-top:1px solid var(--border);margin:10px 0}
#catbox .arrow{font-size:16px}
#catbox .cat-choice-list{max-height:42vh;overflow:auto}
@container (max-width: 740px) {
  #cards.rows .card-info { flex-direction: column; align-items: stretch; gap: 5px; }
  #cards.rows .card-meta { row-gap: 4px; }
}
@container (max-width: 500px) {
  #cards.rows .card { padding: 9px 8px; gap: 8px; }
  #cards.rows .cover { width: 52px; height: 38px; }
  #cards.rows .card-actions { gap: 1px; margin-left: 0; }
}
@container(max-width:740px){.cat-scroll button,.cat-more-btn{padding:5px 8px}.attr-pill{padding:4px 8px;font-size:12px}#cards.rows .card-meta{flex-wrap:wrap;flex-shrink:1}button.type-tag{max-width:115px}}
@media(max-width:530px){#catbox{padding:16px}#catbox .line{gap:2px}#catbox .line button{padding:5px}#catbox .bar{flex-wrap:wrap}}
  </style>

  <section id="lib">
    <div class="lib-top">
      <div class="lib-top-inner">
        <div class="lib-header">
          <h1><span class="brand" aria-hidden="true">__LIVEPAGE_ICON__</span>活页</h1>
          <span class="divider"></span>
          <div class="sync-pill" id="sync-wrap">
            <span class="sync-dot" id="sync-dot"></span>
            <span id="sync-text">已同步</span>
            <span class="tip-wrap align-left">
              <button type="button" class="tip-btn" aria-label="收录规则说明">i</button>
              <span class="tip-pop" id="sync-tip">自动收录全局目录下的 *.vN.livepage.html，单文件上限 10 MiB。</span>
            </span>
            <button type="button" id="refresh" class="sync-refresh" title="重新扫描目录" aria-label="重新扫描目录">${icon('reload', 14)}</button>
          </div>
          <div class="grow"></div>
          <label class="search-box">
            ${icon('search', 15)}
            <input id="query" type="text" placeholder="搜索活页或分类" autocomplete="off">
            <button type="button" id="clear-q" class="clear-q" hidden title="清除搜索" aria-label="清除搜索">${icon('close', 13)}</button>
            <span class="kbd" id="search-kbd">/</span>
          </label>
          <button id="share-manage" type="button" class="btn-outline" hidden>${icon('share')}<span>正在分享</span></button>
          ${bt('trash', 'trash', '回收站', 'btn-outline', '查看并恢复已移至回收站的活页')}
          ${bt('import', 'down', '导入 HTML', 'btn-outline', '导入本地 HTML 到当前浏览器')}
          ${bt('create', 'add', '新建活页', 'btn-primary', '在 DSH 新会话中创建活页')}
          <input type="file" accept=".html,.htm" id="upload" hidden>
        </div>

        <div class="lib-bar">
          <div class="cat-area">
            <div class="cat-scroll" id="categories" role="tablist" aria-label="活页分类"></div>
            <div class="cat-more-wrap" id="cat-more-wrap" hidden>
              <button type="button" id="cat-more-btn" class="cat-more-btn" aria-haspopup="menu" aria-expanded="false"></button>
              <div class="popover cat-more-pop" id="cat-more-pop" hidden></div>
            </div>
            <div class="cat-utils">
              ${bt('plusCat', 'add', '', 'cat-util-btn dashed', '新建分类')}
              ${bt('manage', 'manage', '', 'cat-util-btn', '管理分类')}
            </div>
          </div>
          <div class="toolbar">
            <span class="filter-chip" id="filter-chip" hidden>
              <span id="filter-summary"></span>
              <button type="button" id="reset-filter" title="清除筛选">清除</button>
            </span>
            <div class="attr-filters" role="group" aria-label="快捷筛选">
              <button type="button" id="filter-live" class="attr-pill" aria-pressed="false" title="只看动态数据活页">
                <span class="live-dot-sm"></span><span>动态</span><span class="attr-num" id="num-live">0</span>
              </button>
              <button type="button" id="filter-fav" class="attr-pill" aria-pressed="false" title="只看收藏的活页">
                ${icon('star', 13)}<span>收藏</span><span class="attr-num" id="num-fav">0</span>
              </button>
            </div>
            <span class="bar-sep"></span>
            <select id="sort" class="select-clean" aria-label="排序方式">
              <option value="smart">默认排序</option>
              <option value="recent">最近打开</option>
              <option value="version">按版本号</option>
              <option value="name">按名称</option>
            </select>
            <div class="seg" role="group" aria-label="视图切换">
              ${bt('view-grid', 'grid', '', 'active', '网格视图')}
              ${bt('view-list', 'list', '', '', '列表视图')}
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="lib-body">
      <div id="cards"></div>
    </div>
  </section>

  <section id="viewer" hidden>
    <header class="viewer-bar">
      ${bt('back', 'back', '', 'btn-icon', '返回活页列表 (Esc)')}
      <strong class="viewer-title clip" id="title"></strong><button class="type-tag" id="detail-cat" title="调整分类"></button>
      <select id="versions" class="ver-select" aria-label="切换版本"></select>

      <div class="live-capsule-wrap" id="live-capsule-wrap" hidden>
        <button type="button" id="live-capsule" class="live-capsule">
          <span class="dot"></span>
          <span id="live-capsule-text">已订阅</span>
        </button>
        <div class="popover" id="live-popover" hidden>
          <div class="pop-row"><span>数据来源</span><strong id="pop-source">—</strong></div>
          <div class="pop-row"><span>同步方式</span><strong id="pop-mode">—</strong></div>
          <div class="pop-row"><span>最近更新</span><strong id="pop-time">—</strong></div>
          <div class="pop-actions">
            <button type="button" id="pop-retry" class="btn-outline">立即刷新</button>
            <button type="button" id="pop-disconnect" class="btn-outline">暂停更新</button>
            <button type="button" id="pop-revoke" class="btn-outline" style="color:var(--danger)" hidden>撤销信任</button>
          </div>
        </div>
      </div>

      <div class="grow"></div>

      <div class="seg seg-viewport" role="group" aria-label="预览宽度">
        ${bt('wide', 'monitor', '', 'active', '桌面宽度')}
        ${bt('narrow', 'phone', '', '', '手机宽度 (390px)')}
      </div>
      ${bt('run', 'reload', '', 'btn-icon', '重新运行页面')}
      ${bt('full', 'max', '', 'btn-icon', '全屏查看')}

      <span class="tip-wrap align-right" id="file-info-wrap">
        <button type="button" class="tip-btn" aria-label="文件信息">i</button>
        <span class="tip-pop" id="file-info-pop"></span>
      </span>

      ${bt('share', 'share', '分享', 'btn-outline', '局域网分享当前活页')}
      ${bt('edit', 'edit', '在 DSH 中修改', 'btn-primary', '在新会话中修改当前版本')}

      <div class="menu-wrap">
        ${bt('more-btn', 'more', '', 'btn-outline btn-icon', '更多操作')}
        <div class="popover" id="more-menu" hidden>
          <button type="button" id="menu-export" class="menu-item">${icon('up', 15)}<span>导出 HTML</span></button>
          <button type="button" id="menu-copy" class="menu-item">${icon('copy', 15)}<span>复制文件路径</span></button>
          <div class="menu-sep" id="menu-sep"></div>
          <button type="button" id="menu-remove" class="menu-item danger">${icon('trash', 15)}<span id="menu-remove-label">移至回收站</span></button>
        </div>
      </div>
    </header>

    <div class="banner banner-history" id="history-banner" hidden>
      ${icon('history', 16)}
      <span class="banner-msg" id="history-msg"></span>
      <button type="button" id="back-latest" class="btn-outline btn-xs">回到最新版本</button>
    </div>

    <div class="banner banner-auth" id="auth-banner" hidden>
      <span class="tag">${icon('pulse', 15)}动态数据</span>
      <span class="banner-msg" id="auth-msg"></span>
      <span class="tip-wrap align-right">
        <button type="button" class="tip-btn" aria-label="数据权限说明">i</button>
        <span class="tip-pop">插件仅向当前活页只读推送声明的数据快照，不提供写文件能力。自建活页中的脚本可能通过跳转页面传出已收到的数据，只信任来源确定的版本。离开页面后停止更新。</span>
      </span>
      <button type="button" id="connect" class="btn-jade">信任此版本并更新</button>
      <button type="button" id="revoke-trust" class="btn-outline btn-xs" hidden>撤销信任</button>
    </div>

    <div class="banner banner-warn" id="error-banner" hidden>
      ${icon('alert', 16)}
      <span class="banner-msg" id="error-msg"></span>
      <button type="button" id="error-retry" class="btn-outline btn-xs">立即重试</button>
      <button type="button" id="error-disconnect" class="btn-outline btn-xs">暂停更新</button>
    </div>

    <div id="canvas">
      <div class="frame-shell">
        <iframe id="page" title="活页预览" sandbox="allow-scripts" allow="clipboard-write" referrerpolicy="no-referrer"></iframe>
      </div>
    </div>
  </section>

<dialog id="catbox" aria-label="分类设置"></dialog>  <div role="status" id="toast" hidden>
    <span id="toast-text"></span>
    <button type="button" id="toast-action" hidden></button>
  </div>`

  const readStore = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback } catch { return fallback } }
  const storage = 'livepage:v1:' + location.origin + ':'
  const scopeId = 'global'
  const prefs = readStore(storage + 'prefs', {})
  const legacyRaw = readStore(storage + 'workspace', '')
  const legacyScope = typeof legacyRaw === 'string' && legacyRaw ? legacyRaw : ''
  const localKey = id => storage + id
  let toastTimer, liveOnly = false, favOnly = false, viewMode = readStore(storage + 'view', 'grid'), sortMode = readStore(storage + 'sort', 'smart')
  let catalog = [], page = null, version = null, rows = [], busy = false, pending = false, lastKey = '', local = [], storeDir = '', scanAgain = false, scanEpoch = 0
  let stopLive = () => {}, manualRefreshLive = null, liveConnected = false
  let livePaused = false, prepareEpoch = 0, activeTrustKey = null, sessionGrant = null
  let shares = [], shareNetworks = [], shareUiEpoch = 0, sharesEpoch = 0
  let capturePort=null, captureListener=null, capturePending=null
  const revokedKeys = new Set()

  function writeStore(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true }
    catch { notify('浏览器存储不足，未能保存'); return false }
  }

  function notify(text, actionLabel = '', actionFn = null) {
    clearTimeout(toastTimer)
    $('#toast-text').textContent = text
    const btn = $('#toast-action')
    if (actionLabel && actionFn) {
      btn.textContent = actionLabel
      btn.hidden = false
      btn.onclick = () => { $('#toast').hidden = true; actionFn() }
    } else {
      btn.hidden = true
      btn.onclick = null
    }
    $('#toast').hidden = false
    toastTimer = setTimeout(() => { $('#toast').hidden = true }, actionLabel ? 6500 : 3800)
  }

  function setSync(text, state = 'ok', tip = '') {
    const dot = 'sync-dot' + (state === 'ok' ? '' : ' ' + state)
    if ($('#sync-text').textContent !== text) $('#sync-text').textContent = text
    if ($('#sync-dot').className !== dot) $('#sync-dot').className = dot
    if (tip && $('#sync-tip').textContent !== tip) $('#sync-tip').textContent = tip
  }

  const writeLocal = list => writeStore(localKey(scopeId),list.filter(a=>!a.indexedImport))
  async function importStorage(mode, operation) {
    const database=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('dsh-livepage:imports:v1',1)
      req.onupgradeneeded=()=>req.result.createObjectStore('imports',{keyPath:'base'})
      req.onsuccess=()=>resolve(req.result)
      req.onerror=()=>reject(req.error)
      req.onblocked=()=>reject(Error('浏览器导入存储被占用'))
    })
    try {
      return await new Promise((resolve,reject)=>{
        const tx=database.transaction('imports',mode)
        let request
        tx.oncomplete=()=>resolve(request.result)
        tx.onabort=()=>reject(tx.error||Error('浏览器存储操作未完成'))
        request=operation(tx.objectStore('imports'))
      })
    } finally { database.close() }
  }
  const persistImport = item=>importStorage('readwrite',store=>store.put(item))
  const removeImport = item=>importStorage('readwrite',store=>store.delete(item.base))
  async function loadImports() {
    try {
      const stored=await importStorage('readonly',store=>store.getAll())
      if(signal.aborted)return
      const imports=stored.filter(a=>a?.indexedImport&&a.local&&!a.example&&typeof a.html==='string'&&new TextEncoder().encode(a.html).length<=fileLimits.htmlBytes)
        .sort((a,b)=>(b.importedAt||0)-(a.importedAt||0))
      const fresh=imports.filter(a=>!local.some(x=>x.base===a.base))
      if(fresh.length){local.unshift(...fresh);if(!page)render()}
    } catch { if(!signal.aborted)notify('无法读取本机导入存储') }
  }

  const on = (sel, fn) => { const n = $(sel); if (n) n.onclick = fn }

  function syncTheme() {
    const night = document.documentElement.classList.contains('dark') ||
      (() => { const c = getComputedStyle(el.parentNode || document.body).color.match(/\d+/g); return !!c && +c[0] > 170 })()
    const prev = el.hasAttribute('data-night')
    el.toggleAttribute('data-night', night)
    if (prev !== night && !page) render()
  }
  syncTheme()

  const resizeObs = new ResizeObserver(entries => {
    for (const entry of entries) {
      const iframe = entry.target.querySelector('iframe')
      if (iframe) iframe.style.transform = `scale(${entry.contentRect.width / 820})`
    }
  })

  const hiddenExamplesKey = storage + 'hidden-examples:' + scopeId
  function readHiddenExamples() {
    const arr = readStore(hiddenExamplesKey, [])
    return Array.isArray(arr) ? arr : []
  }
  function writeHiddenExamples(list) {
    writeStore(hiddenExamplesKey, [...new Set(list)])
  }

  function loadLocal() {
    let saved = readStore(localKey(scopeId), null)
    if (saved === null && legacyScope) saved = readStore(localKey(legacyScope), null)
    if (!Array.isArray(saved)) return defaultSamples()
    const list = saved.map(a => a.example ? rebuildExample(a) : a)
    const hasAnyExample = list.some(a => a.example)
    if (hasAnyExample) {
      const hidden = new Set(readHiddenExamples())
      const missing = defaultSamples().filter(d => !hidden.has(d.base) && !list.some(a => a.example && a.base === d.base))
      if (missing.length) list.unshift(...missing)
    }
    return list
  }

  function apiUrl(path) {
    const relative = String(path).replace(/^\/+/, '')
    return typeof document === 'undefined' ? '/' + relative : new URL(relative, document.baseURI).href
  }

  async function apiGet(path, sig = signal) {
    const r = await fetch(apiUrl(path), { method: 'GET', credentials: 'same-origin', cache: 'no-store', signal: sig })
    let body = null
    try { body = await r.json() } catch {}
    if (!r.ok || !body || body.ok === false) {
      throw Error(body?.message || (r.status === 404 ? '插件宿主读取接口未就绪，请重启 DSH Web 加载新版本' : `读取失败 (${r.status})`))
    }
    return body
  }

  const pattern = /^([-_\p{L}\d]{1,80})\.v([1-9]\d{0,6})\.livepage\.html$/u

  function identify(item) {
    const html = item.html
    const category=html.match(/<meta\s+name=["']livepage-category["']\s+content="([^"]+)"/i)?.[1]
    const tag = html.match(/<meta\s+name=["']livepage-type["']\s+content=["']([^"']+)["']/i)?.[1]
    const title = html.match(/<title>([^<]{1,120})<\/title>/i)?.[1] || item.base
    return {...item,title,category,type:tag||''}
  }

  // Keep the original base as the storage identity for existing favorites and category assignments.
  const GUIDE_BASE = 'LivePage使用指南'
  // Birth times of the two original bundled V1 source files, retained as release
  // metadata: rebuilding or installing the package must not give them a new date.
  const sampleCreatedAt = Date.parse('2026-12-24T03:45:03.637Z')
  const guideCreatedAt = Date.parse('2026-12-24T06:02:19.418Z')
  function sampleItem(previous = {}) {
    return identify({...previous,name:'工作统计.v1.livepage.html',base:'DSH文档变更',n:1,local:true,example:true,createdAt:sampleCreatedAt,html:sampleHTML})
  }
  function guideItem(previous = {}) {
    return identify({...previous,name:'活页使用指南.v1.livepage.html',base:GUIDE_BASE,n:1,local:true,example:true,createdAt:guideCreatedAt,html:guideHTML})
  }
  function defaultSamples() {
    return [guideItem(), sampleItem()]
  }
  function rebuildExample(a) {
    return a.base === GUIDE_BASE ? guideItem(a) : sampleItem(a)
  }
  function exampleCover(a) {
    return a.base === GUIDE_BASE ? guideCover : sampleCover
  }

  function spec(a) {
    if (!a || (a.local&&!a.example)) return null
    const raw = a.html.match(/<script id="livepage" type="application\/json">([\s\S]*?)<\/script>/i)
    if (!raw) return null
    try {
      const m = JSON.parse(raw[1])
      if (m.v !== 1) throw Error()
      if (m.source === 'json') {
        return {
          source: 'json',
          shortLabel: '动态 · JSON',
          sourceText: `${storeDir ? storeDir + '/' : ''}${a.base}.data.json`,
          label: `将只读定时读取全局活页目录下的 ${a.base}.data.json（上限 256 KiB）`
        }
      }
      const validKey = k => typeof k === 'string' && /^[a-zA-Z][a-zA-Z0-9_]{0,47}$/.test(k) && !['constructor', 'prototype'].includes(k)
      if (m.source === 'sessions' && validKey(m.projection) && Array.isArray(m.fields) && m.fields.length > 0 && m.fields.length <= 12 && m.fields.every(validKey)) {
        const fields = [...new Set(m.fields)]
        const span = Number.isInteger(m.days) && m.days >= 1 && m.days <= 30 ? m.days : 7
        return {
          source: 'sessions',
          projection: m.projection, daily: m.daily === true, days: span,
          fields,
          shortLabel: '动态 · 会话',
          sourceText: `全部未归档会话 · ${fields.length} 项指标`,
          label: `将汇总全部未归档会话的 ${m.projection} 数值字段：${fields.join('、')}`
        }
      }
    } catch {}
    return { invalid: true, shortLabel: '声明无效', label: '数据声明无效，未建立连接' }
  }

  const timestamp = ms => Number.isFinite(ms) && ms > 0 && ms <= 8.64e15 ? Math.trunc(ms) : null
  function importTime(a) {
    if (timestamp(a.importedAt)) return timestamp(a.importedAt)
    // Older importers used either the filename or the basename followed by -Date.now().
    // Match only that exact generated key; a number in a user-supplied filename is not a date.
    if (a.indexedImport || typeof a.name !== 'string' || typeof a.base !== 'string') return null
    const m = a.base.match(/^(.*)-(\d{13})$/u)
    return m && (m[1] === a.name || m[1] === a.name.replace(/\.html?$/i, '')) ? timestamp(+m[2]) : null
  }
  function creationLine(a) {
    const imported = a.local && !a.example
    const label = imported ? '导入时间' : '创建时间'
    const ms = imported ? importTime(a) : timestamp(a.createdAt)
    if (ms === null) return '<div class="card-created">' + label + ' 未记录</div>'
    const d = new Date(ms), pad = n => String(n).padStart(2, '0')
    const display = d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
    const source = imported ? '加入当前浏览器的时间' : a.example ? '内置示例 V1 源文件的创建时间' : '全局目录中 V1 文件的创建时间'
    return '<div class="card-created" title="' + source + '（本地时间）">' + label + ' <time datetime="' + d.toISOString() + '">' + display + '</time></div>'
  }

  // Retrying a failed read must not reload the other previews.
  function applyCatalog(next) {
    const changed = next.length !== catalog.length || next.some((item, i) => {
      const prev = catalog[i]
      return item.name !== prev.name || item.html !== prev.html || item.createdAt !== prev.createdAt ||
        item.versions.length !== prev.versions.length ||
        item.versions.some((v, j) => v.name !== prev.versions[j].name)
    })
    catalog = next
    if (changed) render()
  }

  async function scan(force = false) {
    if (signal.aborted || page || document.hidden) return
    if (busy) { if (force) scanAgain = true; return }
    busy = true
    const epoch=scanEpoch
    try {
      if (force) setSync('扫描中…', 'busy')
      const res = await apiGet('/livepage-api/list')
      if (signal.aborted||epoch!==scanEpoch) return
      storeDir = res.dir || storeDir
      const matched = (res.entries || []).filter(f => f && typeof f.name === 'string' && pattern.test(f.name))
        .sort((a, b) => a.name.localeCompare(b.name))
      const key = JSON.stringify(matched.map(f => [f.name, f.size, timestamp(f.createdAt)]))
      if (lastKey === key && !force) {
        setSync('已同步 · 全局目录', 'ok', `自动收录全局目录下的 *.vN.livepage.html，当前共 ${catalog.length} 张活页，单文件上限 10 MiB。`)
        return
      }
      const map = new Map(), firstCreated = new Map()
      let skipped = 0
      for (const f of matched) {
        const [, base, n] = f.name.match(pattern)
        if (n === '1') firstCreated.set(base, timestamp(f.createdAt))
        if (f.size > fileLimits.htmlBytes) { skipped++; continue }
        const list = map.get(base) || []
        list.push({ name: f.name, base, n: +n, size: f.size })
        map.set(base, list)
      }
      const next = []
      for (const versions of map.values()) {
        versions.sort((a, b) => b.n - a.n)
        const item = versions[0]
        try {
          const old = catalog.find(a => a.name === item.name)
          const obj = old && old.size === item.size && !force ? old : await load(item)
          if (signal.aborted||epoch!==scanEpoch) return
          next.push({ ...obj, versions, createdAt: firstCreated.get(item.base) ?? null })
        } catch { skipped++ }
      }
      if (signal.aborted||epoch!==scanEpoch) return
      const fresh = lastKey && next.filter(x => !catalog.some(a => a.name === x.name)).length
      lastKey = skipped ? '' : key
      applyCatalog(next)
      setSync(
        skipped ? `已同步 (${skipped} 项跳过)` : '已同步 · 全局目录',
        skipped ? 'warn' : 'ok',
         `自动收录全局目录下的 *.vN.livepage.html，当前共 ${catalog.length} 张全局活页${skipped ? `，${skipped} 项超限或读取失败` : ''}。单文件上限 10 MiB。`
      )
      if (fresh) notify(`已自动收录 ${fresh} 项更新`)
    } catch (e) {
      if (!signal.aborted&&epoch===scanEpoch) setSync('读取失败', 'warn', `${e.message || '读取失败'}（可在全局目录创建活页后重试）`)
    } finally {
      busy = false
      if (scanAgain && !signal.aborted && !page) { scanAgain = false; void scan(true) }
    }
  }

  async function load(item) {
    const res = await apiGet('/livepage-api/file?name=' + encodeURIComponent(item.name))
    const html = res.html
    if (typeof html !== 'string' || new TextEncoder().encode(html).length > fileLimits.htmlBytes) throw Error('文件超限')
    if (!/<\/html>\s*$/i.test(html)) throw Error('文件未写完')
    return identify({ ...item, html })
  }

  function sandbox(s, preview) {
    const csp = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'; script-src " + (preview ? "'none'" : "'unsafe-inline'")
    const head = '<!doctype html><meta http-equiv="Content-Security-Policy" content="' + csp + '"><style>body{margin:0}</style>'
    if (!preview) return head + s.replace(/<meta\s+[^>]*http-equiv\s*=\s*["']?refresh[^>]*>/gi, '')
    const tpl = document.createElement('template')
    tpl.innerHTML = s
    tpl.content.querySelectorAll('script,meta,iframe,object,embed,link,base,noscript,template,foreignObject,animate,set').forEach(e => e.remove())
    for (const node of tpl.content.querySelectorAll('*')) {
      for (const attr of [...node.attributes]) if (/^on/i.test(attr.name)) node.removeAttribute(attr.name)
    }
    return head + '<style>html{overflow:hidden}body{pointer-events:none}</style>' + tpl.innerHTML
  }

  const itemKey = a => scopeId + '/' + (a.local ? 'local/' : '') + a.base
  const meta = a => prefs[itemKey(a)] || (legacyScope ? prefs[legacyScope + '/' + (a.local ? 'local/' : '') + a.base] : null) || {}

  function aggregate(m) {
    const state = ctx.sessions.list.getSnapshot()
    const w = ctx.workspaces.list.getSnapshot()
    if (state.phase && state.phase !== 'ready') throw Error('会话摘要暂不可用')
    const ids = Object.keys(state.byId || {})
    const ignore = new Set(w.archivedSessionIds || [])
    const days={}
    const span = m.days || 7
    if(m.daily)for(let i=span-1;i>=0;i--){
      const date=new Date()
      date.setDate(date.getDate()-i)
      const key=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
      days[key]=Object.fromEntries(m.fields.map(k=>[k,0]))
    }
    const sums = Object.fromEntries(m.fields.map(k => [k, 0]))
    let count = 0, reported = 0
    for (const id of ids) {
      if (ignore.has(id)) continue
      count++
      const projections = state.byId[id]?.projectionValues
      if (!projections || !Object.hasOwn(projections, m.projection)) continue
      const row = projections[m.projection]
      if(m.daily){
        if(!row?.days)continue
        for(const key of Object.keys(days)){
          const values=row.days[key]
          if(!values)continue
          let dayActive=false
          for(const k of m.fields)if(Number.isFinite(values[k])){
            days[key][k]+=values[k];sums[k]+=values[k]
            if(k!=='skipped'&&values[k]>0)dayActive=true
          }
          if(dayActive&&m.fields.includes('sessions')&&!Number.isFinite(values.sessions)){
            days[key].sessions+=1;sums.sessions+=1
          }
        }
        reported++;continue
      }
      if (!row || !m.fields.every(k => Object.hasOwn(row, k) && Number.isFinite(row[k]))) continue
      for (const k of m.fields) sums[k] += row[k]
      reported++
    }
    return { count, reported, ...(m.daily?{days}:{}), sums: reported ? sums : null }
  }

  function closePopovers() {
    $('#live-popover').hidden = true
    $('#more-menu').hidden = true
    const catPop = $('#cat-more-pop')
    if (catPop) {
      catPop.hidden = true
      $('#cat-more-btn')?.setAttribute('aria-expanded', 'false')
    }
  }

  // Exact page content + source identity; a modified HTML version or a different
  // global store must be explicitly trusted again. Do not persist HTML/data.
  async function trustKey(a, m) {
    if (!storeDir || !crypto.subtle) return null
    try {
      const content = JSON.stringify([a.name, a.base, storeDir, m.source, m.projection, m.daily, m.fields, a.html])
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(content))
      return storage + 'trust-v1:' + [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2,'0')).join('')
    } catch { return null }
  }

  function showSourceNotice(m, state, resume) {
    $('#auth-banner').hidden = false
    $('#live-capsule-wrap').hidden = true
    $('#error-banner').hidden = true
    const paused = state === 'paused'
    $('#auth-msg').textContent = m.invalid ? m.label : paused
      ? '已暂停自动更新。恢复后继续读取原数据源。'
      : m.label + '。活页脚本可能通过跳转传出收到的数据；仅信任你确认的版本。'
    $('#connect').hidden = !!m.invalid
    $('#connect').textContent = paused ? '恢复更新' : '信任此版本并更新'
    $('#connect').onclick = m.invalid ? null : resume
    $('#revoke-trust').hidden = !paused || !!version?.example
  }

  function pauseUpdates() {
    const m = spec(version)
    if (!m || m.invalid) return
    livePaused = true
    stopLive()
    closePopovers()
    // Keep the last rendered snapshot in place while paused.
    showSourceNotice(m, 'paused', () => { livePaused = false; prepare() })
    notify('已暂停自动更新')
  }

  function revokeTrust() {
    if (!version || version.example) return
    let saved = true
    if (activeTrustKey) {
      revokedKeys.add(activeTrustKey)
      try { localStorage.removeItem(activeTrustKey) }
      catch { saved = false }
    }
    activeTrustKey = null
    sessionGrant = null
    livePaused = false
    prepare()
    notify(saved ? '已撤销此版本的实时数据授权' : '本次已停止更新，但无法保存撤销；请检查浏览器存储')
  }

  function clearShareCapture(){
    if(captureListener)window.removeEventListener('message',captureListener)
    captureListener=null
    capturePort?.close()
    capturePort=null
    if(capturePending){const p=capturePending;capturePending=null;clearTimeout(p.timer);p.reject(Error('页面已切换，请重新分享'))}
  }
  function setViewerFrame(html){
    clearShareCapture()
    const frame=$('#page'), nonce=crypto.randomUUID()
    captureListener=e=>{
      if(e.source!==frame.contentWindow||e.data?.kind!=='share-view-ready'||e.data?.nonce!==nonce||!e.ports[0])return
      window.removeEventListener('message',captureListener)
      captureListener=null;capturePort=e.ports[0]
      capturePort.onmessage=ev=>{
        const pending=capturePending
        if(!pending||ev.data?.id!==pending.id)return
        capturePending=null;clearTimeout(pending.timer)
        if(ev.data.error)pending.reject(Error(String(ev.data.error).slice(0,180)))
        else if(ev.data.view?.root)pending.resolve(ev.data.view)
        else pending.reject(Error('当前视图不可用'))
      }
    }
    window.addEventListener('message',captureListener,{signal})
    const bridge='<script>'+shareCaptureScript+';shareViewCapture('+JSON.stringify(nonce)+','+JSON.stringify(shareViewSchema)+','+JSON.stringify(fileLimits)+');<\/script>'
    frame.srcdoc=sandbox(bridge+html,false)
  }
  async function captureView(a){
    const end=Date.now()+2500
    while(!capturePort&&Date.now()<end&&version===a&&!signal.aborted)await new Promise(r=>setTimeout(r,35))
    if(!capturePort||version!==a||signal.aborted)throw Error('当前页面尚未准备好，请稍后重试')
    if(capturePending)throw Error('正在捕获页面')
    return new Promise((resolve,reject)=>{
      const id=crypto.randomUUID()
      const timer=setTimeout(()=>{if(capturePending?.id===id){capturePending=null;reject(Error('当前页面捕获超时，请重试'))}},8000)
      capturePending={id,timer,resolve,reject}
      capturePort.postMessage({kind:'capture',id})
    })
  }

  function prepare() {
    const seq = ++prepareEpoch
    clearShareCapture()
    stopLive()
    liveConnected = false
    manualRefreshLive = null
    activeTrustKey = null
    closePopovers()
    const frame = $('#page'), a = version, m = spec(a)
    const current = () => seq === prepareEpoch && !signal.aborted && version === a
    $('#live-capsule-wrap').hidden = true
    $('#error-banner').hidden = true
    $('#auth-banner').hidden = true
    $('#connect').onclick = null
    $('#pop-revoke').hidden = !m || !!a.example
    if (!m || m.invalid) {
      setViewerFrame(a.html)
      if (m?.invalid) showSourceNotice(m, 'invalid')
      return
    }

    function startLive() {
      if (!current()) return
      const ac = new AbortController(), sig = ac.signal
      const nonce = crypto.randomUUID()
      let port, unsub, loop, delay, queue = false, running = false, previous = null, trigger = '连接中', lastTime = ''

      const requested=new Map()
      let hydrating=false
      async function loadMissing(){
        if(hydrating||sig.aborted||typeof ctx.sessions.refreshProjections!=='function')return
        hydrating=true
        try{
          const archived=new Set(ctx.workspaces.list.getSnapshot().archivedSessionIds||[])
          const entries=ctx.sessions.list.getSnapshot().byId
          const pending=Object.keys(entries).filter(id=>!archived.has(id)&&!entries[id]?.projectionValues?.[m.projection]&&Date.now()-(requested.get(id)||0)>60000)
          for(let i=0;!sig.aborted&&i<pending.length;i+=2){
            await Promise.allSettled(pending.slice(i,i+2).map(async id=>{
              requested.set(id,Date.now())
              await ctx.sessions.refreshProjections(id)
            }))
          }
          if(pending.length&&!sig.aborted)refresh()
        }finally{hydrating=false}
      }

      function updateUI(ok, msg) {
        if (sig.aborted) return
        $('#auth-banner').hidden = true
        $('#live-capsule-wrap').hidden = false
        $('#live-capsule').classList.toggle('err', !ok)
        $('#live-capsule-text').textContent = ok ? (lastTime ? `已订阅 · ${lastTime}` : '已订阅') : '数据异常'
        $('#pop-source').textContent = m.sourceText
        $('#pop-mode').textContent = trigger
        $('#pop-time').textContent = lastTime || '等待首次数据'
        $('#error-banner').hidden = ok
        if (!ok) $('#error-msg').textContent = msg
      }

      function send(data) {
        if (sig.aborted || !port) return
        const payload = JSON.stringify(data)
        if (previous !== payload) {
          previous = payload
          lastTime = new Date().toLocaleTimeString('zh-CN', { hour12: false })
          port.postMessage({ data, at: Date.now() })
        }
        updateUI(true)
      }

      function fail(reason = '') {
        const msg = `${reason || '数据暂不可用'}，${lastTime ? `已保留 ${lastTime} 的有效数据` : '等待首次数据'}，正自动重试。`
        updateUI(false, msg)
      }

      async function readData() {
        if (sig.aborted) return
        if (running) { queue = true; return }
        running = true
        try {
          if (m.source === 'sessions') { send(aggregate(m)); void loadMissing(); return }
          const result = await apiGet('/livepage-api/data?base=' + encodeURIComponent(a.base), sig)
          send(result.value)
        } catch (err) {
          if (!sig.aborted) fail(err.message)
        } finally {
          running = false
          if (queue && !sig.aborted) { queue = false; void readData() }
        }
      }

      const refresh = () => {
        if (sig.aborted || document.hidden) return
        clearTimeout(delay)
        delay = setTimeout(readData, 100)
      }
      manualRefreshLive = () => { void readData() }

      const ready = e => {
        if (sig.aborted || e.source !== frame.contentWindow || e.data !== nonce || !e.ports[0] || port) return
        port = e.ports[0]
        liveConnected = true
        trigger = m.source === 'json' ? '定时读取' : '会话订阅'
        if (m.source === 'sessions') {
          const off1 = ctx.sessions.list.subscribe(refresh)
          const off2 = ctx.workspaces.list.subscribe(refresh)
          unsub = () => { off1(); off2() }
        }
        document.addEventListener('visibilitychange', refresh, { signal: sig })
        loop = setInterval(refresh, m.source === 'json' ? 2500 : 5000)
        void readData()
      }

      stopLive = () => {
        ac.abort()
        clearTimeout(delay)
        clearInterval(loop)
        unsub?.()
        port?.close()
        liveConnected = false
        manualRefreshLive = null
        stopLive = () => {}
      }

      window.addEventListener('message', ready, { signal: sig })
      updateUI(true)
      $('#live-capsule-text').textContent = '连接中…'
      const bridge = '<script>(()=>{const ch=new MessageChannel(),callbacks=new Set();let last;window.LivePage=Object.freeze({subscribe(fn){callbacks.add(fn);if(last)fn(last.data,last.at);return ()=>callbacks.delete(fn)}});ch.port1.onmessage=e=>{last=e.data;for(const f of callbacks)try{f(last.data,last.at)}catch(err){console.error(err)}};parent.postMessage("' + nonce + '","*",[ch.port2])})()<\/script>'
      setViewerFrame(bridge + a.html)
    }

    const launch = () => {
      if (!current()) return
      if (livePaused) {
        setViewerFrame(a.html)
        showSourceNotice(m, 'paused', () => { livePaused = false; prepare() })
      } else startLive()
    }
    // The built-in sample is always rebuilt from plugin-owned sampleHTML.
    if (a.example && a.html === sampleHTML) {
      launch()
      return
    }
    // No data bridge or page script runs while a persisted grant is being checked.
    clearShareCapture()
    frame.srcdoc = ''
    void trustKey(a, m).then(key => {
      if (!current()) return
      activeTrustKey = key
      if (sessionGrant === a || (key && !revokedKeys.has(key) && readStore(key, false) === true)) {
        launch()
        return
      }
      setViewerFrame(a.html)
      showSourceNotice(m, 'untrusted', () => {
        if (!current()) return
        sessionGrant = a
        if (key) { revokedKeys.delete(key); writeStore(key, true) }
        livePaused = false
        startLive()
      })
    })
  }

  const palette=['#4878e8','#16a085','#9b68dc','#e29737','#d35e8d','#3fa3bc','#91725e','#687991']
  const unc={id:'none',name:'未分类',color:palette[7],words:''}
  const catKey=id=>storage+'categories:'+id
  const sampleCategoryName='示例活页'
  const initial=()=>({groups:[{id:'examples',name:sampleCategoryName,words:'',color:palette[0]}],links:{},sampleCategoryId:'examples',sampleCategorySchema:1})
  let db,filter='',currentScope=scopeId
  local = loadLocal()
  {
    const saved = readStore(catKey(scopeId), null)
    const found = saved || (legacyScope ? readStore(catKey(legacyScope), null) : null)
    db = found && Array.isArray(found.groups) && found.links && typeof found.links === 'object'
      ? { ...found, groups: found.groups, links: found.links }
      : initial()
  }
  const dlg=$('#catbox')
  const idOf=a=>(a.local?'i:':'w:')+a.base
  const group=id=>db.groups.find(c=>c.id===id)||unc
  const record=a=>db.links[idOf(a)]
  const norm=s=>String(s||'').trim().normalize('NFKC').toLowerCase()
  const namedSampleCategory=()=>db.groups.find(c=>norm(c.name)===norm(sampleCategoryName))
  const sampleCategory=()=>db.groups.find(c=>c.id===db.sampleCategoryId)||namedSampleCategory()

  // Upgrade only the old automatic default, without overriding explicit assignments
  // or repurposing a default group that other pages or manual choices still use.
  if (db.sampleCategorySchema!==1) {
    const sampleKey=idOf(sampleItem())
    const oldLink=db.links[sampleKey]
    const legacy=db.groups.find(c=>c.id==='docs'&&c.name==='文档统计'&&c.words==='文档变更、文档统计、行数'&&c.color===palette[0])
    const unused=legacy&&!Object.entries(db.links).some(([key,x])=>x?.id===legacy.id&&(key!==sampleKey||x.manual))
    let target=namedSampleCategory()
    if (unused) {
      if (target) db.groups=db.groups.filter(c=>c!==legacy)
      else {
        Object.assign(legacy,{name:sampleCategoryName,words:''})
        target=legacy
      }
    }
    if (!target) {
      target={id:db.groups.some(c=>c.id==='examples')?crypto.randomUUID():'examples',name:sampleCategoryName,words:'',color:palette[0]}
      db.groups.push(target)
    }
    db.sampleCategoryId=target.id
    db.sampleCategorySchema=1
    if (!oldLink?.manual) db.links[sampleKey]={...oldLink,id:target.id,why:'内置示例默认分类',version:1,prompt:oldLink?.prompt||'',manual:false}
    persist()
  }
  const dot=c=>'<i class="cat-dot" style="--dot:'+c.color+'"></i>'
  const keyList=c=>c.words.split(/[，、,;；\n\s]+/).map(norm).filter(Boolean)
  function classify(a){
    if(a.example){
      const c=sampleCategory()
      return c?{id:c.id,why:'内置示例默认分类'}:{id:'none',why:'默认示例分类已移除'}
    }
    const pick=db.groups.find(c=>norm(c.name)===norm(a.category))
    if(pick)return {id:pick.id,why:'DSH 推荐「'+pick.name+'」'}
    const subject=norm(a.title+' '+(a.base||'')+' '+(a.prompt||''))
    const candidates=db.groups.map(c=>{
      const found=keyList(c).filter(k=>subject.includes(k))
      const named=subject.includes(norm(c.name))
      const exact=norm(c.name)===norm(a.type)
      return {id:c.id,score:named?1000+norm(c.name).length:found.length?(found.some(k=>norm(a.title).includes(k))?300:0)+Math.max(...found.map(k=>k.length))*10+found.length:exact?2:0,why:named?'名称匹配「'+c.name+'」':found.length?'命中关键词「'+found.join('、')+'」':'匹配页面类型「'+(a.type||'')+'」'}
    }).sort((a,b)=>b.score-a.score)
    const best=candidates[0]
    if(!best?.score||best.score===candidates[1]?.score)return {id:'none',why:best?.score?'多个分类同样匹配，等你选择':'没有匹配到已有分类'}
    return {id:best.id,why:best.why}
  }
  function decide(a){
    const old=record(a)
    if(old?.manual)return old
    const x=classify({...a,prompt:a.prompt||old?.prompt})
    db.links[idOf(a)]={...x,version:a.n,prompt:a.prompt||old?.prompt||'',manual:false}
    return record(a)
  }
  function persist(){return writeStore(catKey(currentScope),db)}
  const forItem=a=>group(record(a)?.id)
  const label=c=>dot(c)+'<span class="clip">'+esc(c.name)+'</span>'+icon('downCat',12)
  function updateLabel(){
    if(!page)return
    const c=forItem(page)
    $('#detail-cat').innerHTML=label(c)
    $('#detail-cat').style.setProperty('--dot',c.color)
  }
  function commit(){
    persist()
    if(filter&&group(filter).id!==filter)filter=''
    render();updateLabel()
  }
  function assign(a,id,manual=true){
    const prev=record(a)
    db.links[idOf(a)]={...prev,id,manual}
    if(!manual)decide(a)
    commit()
  }
  let lastInlineCap = 4
  function catCap(){
    const w = $('.lib-top')?.clientWidth || 0
    return !w || w >= 960 ? 4 : w >= 720 ? 3 : 2
  }
  function catRow(all){
    const pool=all.filter(a=>(!liveOnly||spec(a))&&(!favOnly||meta(a).star))
    const hasUnc=all.some(a=>forItem(a).id===unc.id)||filter===unc.id
    const cats=hasUnc?[...db.groups,unc]:[...db.groups]
    lastInlineCap=catCap()
    const inlineCats=cats.slice(0,lastInlineCap)
    const moreCats=cats.slice(lastInlineCap)
    const bar=$('#categories')
    const pos=bar.scrollLeft
    bar.onwheel=e=>{if(bar.scrollWidth>bar.clientWidth&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){bar.scrollLeft+=e.deltaY;e.preventDefault()}}
    bar.innerHTML=[{id:'',name:'全部'},...inlineCats].map(c=>{
      const cnt=c.id?pool.filter(a=>forItem(a).id===c.id).length:pool.length
      return '<button type="button" role="tab" data-cat="'+c.id+'" aria-selected="'+(filter===c.id)+'" class="'+(filter===c.id?'selected':'')+'">'+(c.id?dot(c):'')+esc(c.name)+'<small>'+cnt+'</small></button>'
    }).join('')
    bar.scrollLeft=pos
    bar.querySelectorAll('button').forEach(b=>b.onclick=()=>{filter=b.dataset.cat;closePopovers();render()})

    const moreWrap=$('#cat-more-wrap'),moreBtn=$('#cat-more-btn'),morePop=$('#cat-more-pop')
    moreWrap.hidden=!moreCats.length
    if(!moreCats.length){
      morePop.hidden=true
      moreBtn.setAttribute('aria-expanded','false')
      return
    }
    const activeMore=moreCats.find(c=>c.id===filter)
    moreBtn.classList.toggle('selected',!!activeMore)
    if(activeMore){
      const cnt=pool.filter(a=>forItem(a).id===activeMore.id).length
      moreBtn.innerHTML=dot(activeMore)+'<span class="clip">'+esc(activeMore.name)+'</span><small>'+cnt+'</small>'+icon('downCat',12)
    }else{
      moreBtn.innerHTML='<span>更多 +'+moreCats.length+'</span>'+icon('downCat',12)
    }
    morePop.innerHTML=moreCats.map(c=>{
      const cnt=pool.filter(a=>forItem(a).id===c.id).length
      return '<button type="button" class="cat-more-item'+(filter===c.id?' selected':'')+'" data-cat="'+c.id+'">'+dot(c)+'<span class="clip">'+esc(c.name)+'</span><small>'+cnt+'</small></button>'
    }).join('')
    morePop.querySelectorAll('button').forEach(b=>b.onclick=()=>{filter=b.dataset.cat;closePopovers();render()})
  }
  function box(title,desc,html,wide=false){
    dlg.classList.toggle('wide',wide)
    dlg.innerHTML='<div class="head flex"><h2 class="grow">'+esc(title)+'</h2>'+bt('quit','close','','','关闭')+'</div><p>'+esc(desc)+'</p>'+html
    on('#quit',()=>dlg.close())
    if(!dlg.open)dlg.showModal()
    dlg.scrollTop=0
  }
  const shareKey=a=>(a.example?'example:':a.local?'local:':'file:')+a.base
  const shareFor=a=>a&&shares.find(x=>x.key===shareKey(a))
  function updateShareButtons(){
    $('#share-manage').hidden=!shares.length
    $('#share-manage span').textContent='正在分享 '+shares.length
    $('#share span').textContent=shareFor(version)?'分享中':'分享'
  }
  async function refreshShares(strict=false){
    const seq=++sharesEpoch
    try{
      const result=await apiGet('/livepage-api/shares')
      if(!Array.isArray(result.shares)||!Array.isArray(result.networks))throw Error('分享状态不可用')
      if(seq===sharesEpoch&&!signal.aborted){shares=result.shares;shareNetworks=result.networks;updateShareButtons()}
      return result
    }catch(e){if(strict)throw e}
  }
  async function sharePost(action, payload){
    const r=await fetch(apiUrl('/livepage-api/share/'+action),{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify(payload),signal})
    let out=null
    try{out=await r.json()}catch{}
    if(!r.ok||!out?.ok)throw Error(out?.message||(r.status===404?'分享功能需要加载新版 DSH 宿主':'分享操作失败 ('+r.status+')'))
    return out
  }
  async function trashPost(action,payload){
    const r=await fetch(apiUrl('/livepage-api/trash/'+action),{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify(payload),signal})
    let out=null
    try{out=await r.json()}catch{}
    if(!r.ok||!out?.ok)throw Error(out?.message||(r.status===404?'回收站接口未就绪，请加载新版 DSH':'回收站操作失败，请刷新核对'))
    return out
  }
  let trashUiEpoch=0
  const trashVersionList=files=>'<div class="cat-choice-list">'+files.map(name=>'<div class="line">'+esc(name)+'</div>').join('')+'</div>'
  async function confirmRecycle(a){
    const seq=++trashUiEpoch,current=()=>!signal.aborted&&dlg.open&&seq===trashUiEpoch
    box('移至回收站',a.title,'<p id="trash-inspecting">正在核对所有版本…</p>')
    try{
      const result=await apiGet('/livepage-api/trash/inspect?base='+encodeURIComponent(a.base))
      if(!current()||!$('#trash-inspecting')||page!==a)return
      if(result.base!==a.base||!Array.isArray(result.files)||!result.files.length||!result.files.every(f=>pattern.test(f)&&f.match(pattern)[1]===a.base)||!/^([a-f0-9]{24})$/.test(result.revision))throw Error('无法核对活页版本')
      box('移至回收站','将「'+a.title+'」的全部 '+result.files.length+' 个版本移至回收站，可以恢复。',trashVersionList(result.files)+'<p class="share-note">正在分享的活页需要先停止分享。</p><p id="trash-error" role="alert" class="field-error" hidden></p><div class="bar"><button id="trash-cancel" class="btn-outline">取消</button><button id="trash-confirm" class="btn-primary">移至回收站</button></div>')
      on('#trash-cancel',()=>dlg.close())
      on('#trash-confirm',async()=>{
        if(!current()||page!==a)return
        const button=$('#trash-confirm');button.disabled=true;button.textContent='正在移入…'
        try{
          const moved=await trashPost('recycle',{base:a.base,revision:result.revision})
          if(signal.aborted)return
          if(!Array.isArray(moved.recycled)||moved.recycled.length!==result.files.length||!moved.restoreId)throw Error('无法确认回收结果，请刷新核对')
          scanEpoch++;lastKey='';catalog=catalog.filter(item=>item.base!==a.base)
          if(current()&&$('#trash-confirm'))dlg.close()
          if(page&&!page.local&&page.base===a.base)closeViewer(false);else if(!page)render()
          void scan(true)
          notify('已移至回收站，可随时恢复','查看回收站',()=>void showTrash())
        }catch(e){if(!signal.aborted){if(current()&&$('#trash-confirm')){button.disabled=false;button.textContent='移至回收站';const error=$('#trash-error');error.textContent=e.message;error.hidden=false;error.scrollIntoView({block:'nearest'})}else notify(e.message)}}
      })
    }catch(e){if(current()&&$('#trash-inspecting'))box('移至回收站',a.title,'<p class="danger">'+esc(e.message)+'</p>')}
  }
  const trashRecordLabel=record=>{const date=new Date(record.recycledAt);return (Number.isFinite(date.getTime())?date.toLocaleString('zh-CN',{hour12:false})+' · ':'')+'编号 '+record.id.slice(0,8)}
  async function confirmPurge(record){
    const seq=++trashUiEpoch,current=()=>!signal.aborted&&dlg.open&&seq===trashUiEpoch
    box('彻底删除','正在核对这条回收记录。','<p id="trash-purge-loading">正在读取版本…</p>')
    try{
      const data=await apiGet('/livepage-api/trash/purge-inspect?id='+encodeURIComponent(record.id))
      if(!current()||!$('#trash-purge-loading'))return
      if(data.id!==record.id||!Array.isArray(data.files)||!data.files.length||!data.files.every(f=>typeof f==='string'&&pattern.test(f)&&f.match(pattern)[1]===data.files[0].match(pattern)[1])||!(/^[a-f0-9]{24}$/.test(data.revision)))throw Error('无法核对回收记录')
      const title=data.files[0].match(pattern)[1]
      box('彻底删除','将永久删除回收站中「'+title+'」的全部 '+data.files.length+' 个版本。',
        '<p class="share-note">'+esc(trashRecordLabel(data))+'</p><p class="danger" role="note"><b>此操作不可恢复。</b> 请确认以下版本不再需要。全局目录中的同名活页和数据文件不会被删除。</p>'+trashVersionList(data.files)+'<p id="trash-purge-error" class="field-error" role="alert" hidden></p><div class="bar"><button id="trash-purge-cancel" class="btn-outline">取消</button><button id="trash-purge-confirm" class="btn-primary" style="background:var(--danger);border-color:var(--danger)">确认彻底删除</button></div>')
      on('#trash-purge-cancel',()=>void showTrash())
      on('#trash-purge-confirm',async()=>{
        if(!current())return
        const button=$('#trash-purge-confirm');button.disabled=true;button.textContent='正在删除…'
        const cancel=$('#trash-purge-cancel');cancel.disabled=true
        try{
          const result=await trashPost('purge',{id:record.id,revision:data.revision})
          if(signal.aborted)return
          if(result.id!==record.id||!Array.isArray(result.purged)||result.purged.length!==data.files.length)throw Error('无法确认删除结果，请刷新核对')
          if(current()&&$('#trash-purge-confirm'))void showTrash()
          notify('已彻底删除该回收记录')
        }catch(e){if(!signal.aborted){if(current()&&button.isConnected){const error=$('#trash-purge-error');error.textContent=e.message;error.hidden=false;error.scrollIntoView({block:'nearest'});cancel.disabled=false;button.textContent='重新核对';button.disabled=false;button.onclick=()=>void confirmPurge(record)}else notify(e.message)}}
      })
    }catch(e){
      if(current()&&$('#trash-purge-loading')){
        box('彻底删除','无法核对回收记录','<p class="danger">'+esc(e.message)+'</p><div class="bar"><button id="trash-purge-back" class="btn-outline">返回回收站</button></div>')
        on('#trash-purge-back',()=>void showTrash())
      }
    }
  }
  async function showTrash(){
    const seq=++trashUiEpoch,current=()=>!signal.aborted&&dlg.open&&seq===trashUiEpoch
    box('回收站','可恢复全部历史版本，也可彻底删除不再需要的记录。','<p id="trash-loading">正在读取回收站…</p>')
    try{
      const result=await apiGet('/livepage-api/trash')
      if(!current()||!$('#trash-loading'))return
      if(!Array.isArray(result.records))throw Error('回收站记录无效')
      const records=result.records.filter(x=>typeof x.id==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x.id)&&Array.isArray(x.files)&&x.files.length&&x.files.every(f=>typeof f==='string'&&pattern.test(f)))
      box('回收站','可恢复全部历史版本，也可彻底删除不再需要的记录。','<div id="trash-list">'+(records.length?records.map((x,i)=>'<div class="share-entry" data-trash-id="'+esc(x.id)+'"><b>'+esc(x.files[0].match(pattern)[1])+'</b><p class="share-note">'+x.files.length+' 个版本 · '+esc(trashRecordLabel(x))+'</p>'+trashVersionList(x.files)+'<p id="trash-restore-error-'+i+'" class="field-error" role="alert" hidden></p><div class="bar"><button id="trash-restore-'+i+'" class="btn-outline">恢复</button><button id="trash-purge-'+i+'" class="btn-outline danger">彻底删除</button></div></div>').join(''):'<p>回收站为空。</p>')+'</div>')
      records.forEach((x,i)=>on('#trash-purge-'+i,()=>void confirmPurge(x)))
      records.forEach((x,i)=>on('#trash-restore-'+i,async()=>{
        const button=$('#trash-restore-'+i);button.disabled=true
        try{
          const restored=await trashPost('restore',{id:x.id})
          if(signal.aborted)return
          if(!Array.isArray(restored.restored)||!restored.restored.length)throw Error('无法确认恢复结果，请刷新核对')
          scanEpoch++;lastKey='';void scan(true);notify('已恢复活页及历史版本')
          if(current()&&$('#trash-list'))void showTrash()
        }catch(e){if(!signal.aborted){if(current()&&button.isConnected){button.disabled=false;const error=$('#trash-restore-error-'+i);error.textContent=e.message;error.hidden=false;error.scrollIntoView({block:'nearest'})}else notify(e.message)}}
      }))
    }catch(e){if(current()&&$('#trash-loading'))box('回收站','读取失败','<p class="danger">'+esc(e.message)+'</p>')}
  }
  on('#trash',()=>void showTrash())
  function copyShare(input){
    const text=input.value
    if(navigator.clipboard)navigator.clipboard.writeText(text).then(()=>notify('已复制分享链接'),()=>{input.focus();input.select();notify('请复制选中的分享链接')})
    else{input.focus();input.select();notify('请复制选中的分享链接')}
  }
  async function stopShare(item,button,after){
    button.disabled=true
    try{
      await sharePost('stop',{id:item.id})
      shares=shares.filter(x=>x.id!==item.id);updateShareButtons()
      notify('已停止分享，链接已失效')
      after()
    }catch(e){
      button.disabled=false
      notify(e.message)
      void refreshShares()
    }
  }
  function showShareDetails(item,a) {
    const seq=shareUiEpoch
    box('局域网分享','正在分享 · '+item.title,
      '<p id="share-current" class="share-note">当前视图已分享'+(item.passwordProtected?' · 需要访问密码':' · 无需密码')+'。停止前请勿转发给无关人员。</p>'+
      '<input id="share-url" class="share-link" readonly aria-label="分享链接" value="'+esc(item.url)+'">'+
      '<div class="bar"><button id="share-copy" class="btn-outline">复制链接</button><button id="share-stop" class="btn-primary">停止分享</button></div>')
    on('#share-copy',()=>copyShare($('#share-url')))
    on('#share-stop',()=>void stopShare(item,$('#share-stop'),()=>{if(seq===shareUiEpoch&&dlg.open&&$('#share-current')&&version===a)void showShareDialog(a)}))
  }
  async function showShareDialog(a){
    if(!a||signal.aborted)return
    closePopovers()
    const seq=++shareUiEpoch, current=()=>seq===shareUiEpoch&&!signal.aborted&&dlg.open&&version===a
    box('局域网分享',a.title,'<p id="share-loading">正在读取本机分享服务…</p>')
    let state
    try{state=await refreshShares(true)}catch(e){
      if(current()&&$('#share-loading'))box('局域网分享',a.title,'<p class="danger">无法连接分享服务：'+esc(e.message)+'</p>')
      return
    }
    if(!current()||!$('#share-loading'))return
    const existing=state.shares.find(x=>x.key===shareKey(a))
    if(existing){showShareDetails(existing,a);return}
    const available=state.networks.length>0
    box('局域网分享',a.title,
      '<p class="share-note">分享当前显示的页面内容和状态。自动选择本机局域网地址；链接在停止分享前有效。局域网 HTTP 不适合敏感资料。</p>'+
      '<label for="share-password">访问密码（可选）</label><input id="share-password" type="password" maxlength="128" placeholder="留空则无需密码" autocomplete="new-password" aria-describedby="share-password-error"><p id="share-password-error" class="field-error" role="alert" hidden></p>'+
      (!available?'<p class="danger">未发现可用的局域网地址。</p>':'')+
      '<div class="bar"><button id="share-start" class="btn-primary" '+(!available?'disabled':'')+'>生成分享链接</button></div>')
    const passwordInput=$('#share-password'),passwordError=$('#share-password-error')
    const clearPasswordError=()=>{passwordError.hidden=true;passwordError.textContent='';passwordInput.removeAttribute('aria-invalid')}
    const showPasswordError=(message,invalid=false)=>{passwordError.textContent=message;passwordError.hidden=false;if(invalid){passwordInput.setAttribute('aria-invalid','true');passwordInput.focus({preventScroll:true})}passwordError.scrollIntoView({block:'nearest'})}
    passwordInput.oninput=clearPasswordError
    on('#share-start',async()=>{
      if(!current())return
      const button=$('#share-start'),input=passwordInput,password=input.value
      clearPasswordError()
      if(password&&password.length<4){showPasswordError('访问密码至少 4 个字符',true);return}
      if(new TextEncoder().encode(password).length>128){showPasswordError('访问密码最多 128 字节',true);return}
      button.disabled=true;button.textContent='正在分享…'
      try{
        const view=await captureView(a)
        if(!current())return
        input.value=''
        const response=await sharePost('start',{key:shareKey(a),name:a.name,title:a.title,view,password})
        const item=response.share
        shares=[...shares.filter(x=>x.key!==item.key),item];updateShareButtons()
        if(current()&&$('#share-start'))showShareDetails(item,a)
        else notify('局域网分享已启动，可在分享管理中停止')
      }catch(e){if(current()&&$('#share-start')===button){button.disabled=false;button.textContent='生成分享链接';showPasswordError(e.message)}void refreshShares()}
    })
  }
  async function showShareManager(){
    const seq=++shareUiEpoch
    box('局域网分享管理','查看并停止正在运行的本机分享服务。','<p id="share-loading">正在读取本机分享服务…</p>')
    try{
      const state=await refreshShares(true)
      if(signal.aborted||seq!==shareUiEpoch||!dlg.open||!$('#share-loading'))return
      box('局域网分享管理','停止后链接立即失效。已保存的内容无法收回。',
        state.shares.map((x,i)=>'<div class="share-entry"><b>'+esc(x.title)+'</b><p class="share-note">'+esc(x.name)+(x.passwordProtected?' · 需要密码':'')+'</p><input readonly class="share-link" id="share-link-'+i+'" value="'+esc(x.url)+'"><div class="bar"><button id="share-cp-'+i+'" class="btn-outline">复制链接</button><button id="share-off-'+i+'" class="btn-outline">停止分享</button></div></div>').join('')||'<p>当前没有正在分享的活页。</p>')
      state.shares.forEach((x,i)=>{on('#share-cp-'+i,()=>copyShare($('#share-link-'+i)));on('#share-off-'+i,()=>void stopShare(x,$('#share-off-'+i),()=>{if(dlg.open&&seq===shareUiEpoch)void showShareManager()}))})
    }catch(e){if(dlg.open&&seq===shareUiEpoch&&$('#share-loading'))box('局域网分享管理','分享状态不可用','<p class="danger">'+esc(e.message)+'</p>')}
  }
  on('#share',()=>void showShareDialog(version))
  on('#share-manage',()=>void showShareManager())

  const count=c=>[...catalog,...local].filter(a=>forItem(a).id===c.id).length
  function manager(){
    box('管理分类','全局活页库 · DSH 生成时参考分类名称和关键词。手动选择的分类会保留。',db.groups.map((c,i)=>
      '<div class="line flex">'+dot(c)+'<div class="grow clip"><b>'+esc(c.name)+'</b> <span style="color:var(--muted)">'+count(c)+'</span><small class="clip">'+esc(c.words||'按分类名称匹配')+'</small></div>'+
      '<button class="arrow" aria-label="上移" data-up="'+i+'" '+(!i?'disabled':'')+'>↑</button><button class="arrow" aria-label="下移" data-down="'+i+'" '+(i===db.groups.length-1?'disabled':'')+'>↓</button>'+bt('change'+i,'edit','','','编辑 '+c.name)+bt('drop'+i,'trash','','danger','删除或合并 '+c.name)+'</div>').join('')+
      '<div class="line flex">'+dot(unc)+'<div class="grow">未分类 · '+count(unc)+'<small>没有明确匹配时放在这里</small></div></div><div class="bar"><button id="redo" class="btn-outline">重新自动归类</button><span class="grow"></span>'+bt('newCat','add','新建分类','btn-primary')+'</div>',true)
    db.groups.forEach((c,i)=>{
      on('#change'+i,()=>editCat(c,manager))
      on('#drop'+i,()=>removeCat(c))
    })
    dlg.querySelectorAll('.arrow').forEach(b=>b.onclick=()=>{
      const i=Number(b.dataset.up??b.dataset.down),j=i+(b.hasAttribute('data-up')?-1:1)
      db.groups.splice(j,0,db.groups.splice(i,1)[0]);commit();manager()
    })
    const missingSamples = defaultSamples().filter(d => !local.some(a => a.example && a.base === d.base))
    if(missingSamples.length){
      const btn=document.createElement('button')
      btn.textContent='恢复示例'
      $('#catbox .bar').prepend(btn)
      btn.onclick=()=>{
        const toAdd = defaultSamples().filter(d => !local.some(a => a.example && a.base === d.base))
        if (toAdd.length) local.unshift(...toAdd)
        writeHiddenExamples([])
        writeLocal(local);commit();manager()
      }
    }
    on('#newCat',()=>editCat(null,manager))
    on('#redo',()=>{
      let n=0;for(const a of [...catalog,...local]){const old=forItem(a).id;if(!record(a)?.manual&&decide(a).id!==old)n++}
      commit();dlg.close();notify('已调整 '+n+' 张活页，手动分类保持不变')
    })
  }
  function editCat(c,back,target){
    let color=c?.color||palette[db.groups.length%palette.length]
    box(c?'编辑分类':'新建分类',target?'保存后会将「'+target.title+'」移入这个分类。':'分类在所有项目的全局活页间通用生效。已有作品可在管理分类中重新归类。',
      '<form id="editCat"><label for="catName">分类名称</label><input id="catName" required maxlength="18" placeholder="例如：版本发布" value="'+esc(c?.name||'')+'"><label for="words">自动归类关键词（可选）</label><input id="words" maxlength="150" placeholder="发版、发布、上线、回滚" value="'+esc(c?.words||'')+'"><p>多个词用逗号分隔。生成活页时会优先匹配分类名称。</p><label>分类颜色</label><div class="swatches">'+palette.map((x,i)=>'<button type="button" aria-label="颜色 '+(i+1)+'" style="--dot:'+x+'"></button>').join('')+'</div><p id="warn" class="danger" role="alert"></p><div class="bar"><button type="button" id="cancelCat">取消</button><button class="btn-primary" type="submit">'+(c?'保存修改':target?'新建并移入':'创建分类')+'</button></div></form>')
    function pick(x){color=x;$$('.swatches button').forEach((b,i)=>{b.classList.toggle('pick',palette[i]===x);b.innerHTML=palette[i]===x?icon('check',15):''})}
    $$('.swatches button').forEach((b,i)=>b.onclick=()=>pick(palette[i]));pick(color)
    on('#cancelCat',back);$('#catName').focus()
    $('#editCat').onsubmit=e=>{
      e.preventDefault()
      const name=$('#catName').value.trim(),words=$('#words').value.trim()
      if(!name||[...db.groups,unc,{name:'全部'},{name:'全部分类'}].some(x=>x!==c&&norm(x.name)===norm(name)))return $('#warn').textContent='请填写不重复的分类名称。'
      const obj=c||{id:crypto.randomUUID()}
      Object.assign(obj,{name,words,color})
      if(!c)db.groups.push(obj)
      if(target){assign(target,obj.id);dlg.close();notify('已移入「'+name+'」');return}
      commit();back();if(!dlg.open){$('#categories').scrollLeft=$('#categories').scrollWidth;notify('已创建「'+name+'」')}
    }
  }
  function removeCat(c){
    box('移除「'+c.name+'」','当前有 '+count(c)+' 张活页。请选择它们的新位置，活页和历史版本都会保留。',
      '<label for="dest">移入分类</label><select id="dest">'+[unc,...db.groups.filter(x=>x!==c)].map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('')+'</select><div class="bar"><button id="abortMove">取消</button><button id="doneMove" class="btn-primary">删除分类</button></div>')
    on('#abortMove',manager)
    $('#dest').onchange=()=>$('#doneMove').textContent=$('#dest').value==='none'?'删除分类':'合并分类'
    on('#doneMove',()=>{
      const id=$('#dest').value
      for(const x of Object.values(db.links))if(x.id===c.id){x.id=id;x.why='原分类已移除';if(id!=='none')x.manual=true}
      db.groups=db.groups.filter(x=>x!==c);if(filter===c.id)filter=id
      commit();manager()
    })
  }
  function choose(a){
    const x=record(a),c=forItem(a),guess=classify({...a,prompt:x?.prompt})
    box('调整分类',a.title,'<div class="suggestion">'+(x.manual?'手动指定 · 改版时保留此分类':'自动归类 · '+esc(x.id===guess.id?guess.why:'分类规则已变化，可重新自动归类'))+'</div><div class="cat-choice-list">'+[...db.groups,unc].map(t=>'<button data-pick="'+t.id+'" class="choice '+(c.id===t.id?'chosen-cat':'')+'">'+dot(t)+'<span class="grow clip">'+esc(t.name)+'</span>'+(c.id===t.id?icon('check'):'')+'</button>').join('')+'</div><div class="sep"></div>'+bt('createHere','add','新建分类')+'<button id="autoHere" style="float:right;color:var(--blue)">恢复自动归类</button>')
    const finish=(id,manual)=>{
      const before=record(a),scope=currentScope
      assign(a,id,manual);dlg.close()
      notify((manual?'已手动移入':'已自动归入')+'「'+forItem(a).name+'」','撤销',()=>{if(scope===currentScope){db.links[idOf(a)]=before;commit()}})
    }
    $$('#catbox [data-pick]').forEach(b=>b.onclick=()=>finish(b.dataset.pick,true))
    on('#createHere',()=>editCat(null,()=>choose(a),a))
    on('#autoHere',()=>finish(null,false))
  }
  on('#detail-cat',()=>choose(page))
  on('#manage',manager)
  on('#plusCat',()=>editCat(null,()=>dlg.close()))
  function render() {
    const all = [...local, ...catalog]
    let dirty=false
    for(const a of all)if(!record(a)||(!record(a).manual&&record(a).version!==a.n)){decide(a);dirty=true}
    if(dirty)persist()
    catRow(all)
    const catPool = all.filter(x => !filter || forItem(x).id === filter)
    const liveItems = catPool.filter(x => !!spec(x))
    const favItems = catPool.filter(x => !!meta(x).star)
    $('#num-live').textContent = liveItems.length
    $('#num-fav').textContent = favItems.length
    $('#filter-live').classList.toggle('active', liveOnly)
    $('#filter-live').setAttribute('aria-pressed', String(liveOnly))
    $('#filter-fav').classList.toggle('active', favOnly)
    $('#filter-fav').setAttribute('aria-pressed', String(favOnly))

    const q = $('#query').value.trim().toLowerCase()
    const typeVal = filter
    $('#clear-q').hidden = !q
    $('#search-kbd').hidden = !!q

    rows = all.filter(x => {
      if (liveOnly && !spec(x)) return false
      if (favOnly && !meta(x).star) return false
      if (typeVal && forItem(x).id !== typeVal) return false
      if (q && !(x.title + ' ' + x.base + ' ' + forItem(x).name).toLowerCase().includes(q)) return false
      return true
    })

    const activeSort = sortMode
    rows.sort((a, b) => {
      if (activeSort === 'recent') return (meta(b).time || 0) - (meta(a).time || 0) || a.title.localeCompare(b.title, 'zh')
      if (activeSort === 'version') return b.n - a.n || a.title.localeCompare(b.title, 'zh')
      if (activeSort === 'name') return a.title.localeCompare(b.title, 'zh')
      return Number(!!spec(b)) - Number(!!spec(a)) || Number(!!meta(b).star) - Number(!!meta(a).star) || b.n - a.n || a.title.localeCompare(b.title, 'zh')
    })

    const filterDims = (q ? 1 : 0) + (typeVal ? 1 : 0) + (liveOnly ? 1 : 0) + (favOnly ? 1 : 0)
    const showFilterChip = !!q || filterDims >= 2
    $('#filter-chip').hidden = !showFilterChip
    if (showFilterChip) $('#filter-summary').textContent = `找到 ${rows.length} / ${all.length}`

    resizeObs.disconnect()
    const cards = $('#cards')
    cards.classList.toggle('rows', viewMode === 'list')
    const isDark = el.hasAttribute('data-night')

    if (!rows.length) {
      let msg = '全局目录还没有活页。', btnText = '新建活页', btnId = 'empty-create'
      if (all.length) {
        if (q || filterDims >= 2) { msg = '没有符合当前筛选条件的活页。'; btnText = '清除筛选'; btnId = 'empty-reset' }
        else if (favOnly) { msg = '还没有收藏的活页。'; btnText = '查看全部活页'; btnId = 'empty-reset' }
        else if (liveOnly) { msg = '还没有动态数据活页。'; btnText = '新建活页'; btnId = 'empty-create' }
        else if (typeVal) { msg = '当前分类还没有活页。'; btnText = '查看全部活页'; btnId = 'empty-reset' }
      }
      cards.innerHTML = `<div class="empty"><div class="empty-ico">${icon(filterDims ? 'search' : 'folder', 24)}</div><p>${msg}</p><button type="button" id="${btnId}" class="${btnId === 'empty-create' ? 'btn-primary' : 'btn-outline'}">${btnText}</button></div>`
      on('#empty-create', () => start())
      on('#empty-reset', resetFilters)
      return
    }

    cards.innerHTML = rows.map((a, i) => {
      const sp = spec(a)
      const starred = !!meta(a).star
      const verCount = a.versions?.length || 1
      const c=forItem(a)

      return `<article tabindex="0" class="card${starred ? ' starred' : ''}" data-i="${i}">
        <div class="cover">
          <iframe tabindex="-1" loading="lazy" sandbox="" referrerpolicy="no-referrer" title="${esc(a.title)} 预览"></iframe>
          ${sp ? `<div class="cover-badges"><span class="live-badge"><i></i>${esc(sp.shortLabel)}</span></div>` : ''}
        </div>
        <div class="card-info">
          <div class="card-heading">
            <div class="card-title clip" title="${esc(a.title)}">${esc(a.title)}</div>
            ${creationLine(a)}
          </div>
          <div class="card-meta">
<button type="button" title="调整分类" class="type-tag adjust" style="--dot:${c.color}">${label(c)}</button>
            ${sp ? `<span class="row-live-pill">${esc(sp.shortLabel)}</span>` : ''}
            ${a.example&&norm(c.name)===norm(sampleCategoryName)?'':`<span class="source-tag">${a.example?'示例活页':a.local ? '本机导入' : '全局活页'}</span>`}
            <span class="ver-pill${verCount > 1 ? ' multi' : ''}" title="${verCount > 1 ? `共 ${verCount} 个版本，当前最新 V${a.n}` : `版本 V${a.n}`}">V${a.n}${verCount > 1 ? ` · ${verCount}版` : ''}</span>
          </div>
        </div>
        <div class="card-actions">
          ${!a.local ? `<button type="button" class="card-act act-edit" data-i="${i}" title="在 DSH 中修改" aria-label="在 DSH 中修改">${icon('edit', 14)}</button>` : ''}
          <button type="button" class="card-act act-star${starred ? ' star-on' : ''}" data-i="${i}" title="${starred ? '取消收藏' : '收藏'}" aria-label="${starred ? '取消收藏' : '收藏'}">${icon('star', 14)}</button>
        </div>
      </article>`
    }).join('')

    cards.querySelectorAll('article').forEach((card, i) => {
      const a = rows[i]
      const cv = card.querySelector('.cover')
      const iframe = cv.querySelector('iframe')
      resizeObs.observe(cv)
      iframe.onload = () => iframe.classList.add('ready')
      iframe.srcdoc = sandbox(a.example?exampleCover(a):a.html, true)

      card.querySelector('.adjust').onclick=e=>{e.stopPropagation();choose(a)}
      card.onclick = () => openPage(a)
      card.onkeydown = e => { if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openPage(a) } }

      card.querySelector('.act-star').onclick = e => {
        e.stopPropagation()
        prefs[itemKey(a)] = { ...meta(a), star: !meta(a).star }
        writeStore(storage + 'prefs', prefs)
        render()
      }
      const editBtn = card.querySelector('.act-edit')
      if (editBtn) {
        editBtn.onclick = e => {
          e.stopPropagation()
          start(true, a, a)
        }
      }
    })
  }

  function openPage(a) {
    livePaused = false
    activeTrustKey = null
    sessionGrant = null
    page = { ...a }
    version = a
    $('#lib').hidden = true
    $('#viewer').hidden = false
    el.scrollTop = 0
    prefs[itemKey(a)] = { ...meta(a), time: Date.now() }
    writeStore(storage + 'prefs', prefs)
    const versions = a.versions || [a]
    $('#versions').innerHTML = versions.map((t, idx) => `<option value="${t.n}">V${t.n}${idx === 0 && versions.length > 1 ? ' · 最新' : ''}</option>`).join('')
    $('#versions').hidden = versions.length <= 1
    $('#menu-copy').hidden = !!a.local
    $('#menu-remove-label').textContent = a.example?'隐藏示例':a.local ? '移除本地导入' : '移至回收站'
    $('#edit').disabled = !!a.local
    $('#edit').hidden = !!a.local
    runPage()
  }

  function runPage() {updateLabel()
    updateShareButtons()
    void refreshShares()
    prepare()
    $('#title').textContent = version.title
    const latestN = page.versions?.[0]?.n ?? page.n
    const isOld = version.n < latestN
    $('#history-banner').hidden = !isOld
    if (isOld) $('#history-msg').textContent = `当前正在查看历史版本 V${version.n}（最新为 V${latestN}）`
    $('#edit').querySelector('span').textContent = isOld ? `基于 V${version.n} 修改` : '在 DSH 中修改'
    $('#edit').title = page.local ? '仅全局活页文件支持在 DSH 会话中修改' : `在新会话中修改 ${version.name}`
    const fullFile = storeDir ? storeDir.replace(/[\\/]+$/, '') + '/' + version.name : version.name
    const pathText = page.example ? '示例活页' : page.local ? `本机浏览器导入 · ${version.name}` : fullFile
    const extra = page.example ? (page.base === GUIDE_BASE ? '面向新手的功能介绍与常用指令，隐藏示例不影响全局目录文件。' : '按全部未归档会话汇总最近的文本变更，隐藏示例不影响全局目录文件。') : page.local ? '仅存在当前浏览器，未写入全局目录。' : '修改将打开 DSH 会话；移至回收站可在当前页面确认并恢复。'
    $('#file-info-pop').textContent = `${pathText}。${extra}`
  }

  function closeViewer(rescan = true) {
    clearShareCapture()
    shareUiEpoch++
    prepareEpoch++
    livePaused = false
    activeTrustKey = null
    sessionGrant = null
    stopLive()
    closePopovers()
    page = null
    version = null
    $('#page').srcdoc = ''
    $('#viewer').hidden = true
    $('#lib').hidden = false
    render()
    void refreshShares()
    if (rescan) scan()
  }

  $('#versions').onchange = async e => {
    const a = page, i = e.target.selectedIndex
    try {
      const nextVer = i === 0 ? a : await load(a.versions[i])
      if (page === a && i === $('#versions').selectedIndex) {
        version = nextVer
        runPage()
      }
    } catch {
      notify('无法打开该历史版本')
      e.target.selectedIndex = a.versions.findIndex(t => t.n === version.n)
    }
  }

  on('#back-latest', () => {
    $('#versions').selectedIndex = 0
    $('#versions').dispatchEvent(new Event('change'))
  })
  on('#back', () => closeViewer(true))
  on('#run', () => { runPage(); notify('已重新运行当前页面') })
  on('#full', () => $('.frame-shell').requestFullscreen().catch(() => notify('当前环境不支持全屏')))

  for (const mode of ['wide', 'narrow']) {
    on('#' + mode, () => {
      $('#canvas').classList.toggle('mobile-mode', mode === 'narrow')
      $('#wide').classList.toggle('active', mode === 'wide')
      $('#narrow').classList.toggle('active', mode === 'narrow')
    })
  }

  // Popovers & More menu
  on('#live-capsule', e => {
    e.stopPropagation()
    $('#more-menu').hidden = true
    $('#live-popover').hidden = !$('#live-popover').hidden
  })
  on('#pop-retry', () => { closePopovers(); manualRefreshLive?.(); notify('已重新读取数据') })
  on('#pop-disconnect', pauseUpdates)
  on('#pop-revoke', revokeTrust)
  on('#revoke-trust', revokeTrust)
  on('#error-retry', () => { manualRefreshLive?.(); notify('正在重试读取数据…') })
  on('#error-disconnect', pauseUpdates)

  on('#more-btn', e => {
    e.stopPropagation()
    $('#live-popover').hidden = true
    $('#more-menu').hidden = !$('#more-menu').hidden
  })
  on('#menu-export', () => {
    closePopovers()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([version.html], { type: 'text/html;charset=utf-8' }))
    a.download = version.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    notify(`已导出 ${version.name}`)
  })
  on('#menu-copy', async () => {
    closePopovers()
    const p = storeDir ? storeDir.replace(/[\\/]+$/, '') + '/' + version.name : version.name
    try { await navigator.clipboard.writeText(p); notify(`已复制路径：${p}`) }
    catch { notify(`文件路径：${p}`) }
  })
  on('#menu-remove', async () => {
    closePopovers()
    if (page.local) {
      const removed = page
      const idx = local.findIndex(x => x.base === removed.base)
      if (idx >= 0) {
        try {
          if(removed.indexedImport)await removeImport(removed)
          else if(!writeLocal(local.filter(x=>x.base!==removed.base)))return
        } catch { return notify('无法移除本机导入，原文件已保留') }
        if(signal.aborted)return
        local=local.filter(x=>x.base!==removed.base)
        if (removed.example) writeHiddenExamples([...readHiddenExamples(), removed.base])
        if(page===removed)closeViewer(false)
        notify(`已${removed.example ? '隐藏' : '移除'}「${removed.title}」`, '撤销', async () => {
          if(local.some(x=>x.base===removed.base))return
          try {
            if(removed.indexedImport)await persistImport(removed)
            else if(!writeLocal([removed,...local]))return
          } catch { return notify('无法恢复本机导入') }
          if(signal.aborted)return
          if (removed.example) writeHiddenExamples(readHiddenExamples().filter(b => b !== removed.base))
          local.unshift(removed)
          if(!page)render()
        })
      }
      return
    }
    void confirmRecycle(page)
  })

  root.addEventListener('click', e => {
    if (!e.target.closest('.menu-wrap') && !e.target.closest('.live-capsule-wrap') && !e.target.closest('.cat-more-wrap')) closePopovers()
  })

  async function start(edit = false, target = page, ver = version) {
    if (pending || (edit && !target)) return
    pending = true
    $('#create').disabled = true
    try {
      const prompt = edit
        ? `/livepage 活页统一存放在全局目录。请用 manage.mjs 修改全局活页「${target.base}」（当前最新 ${(ver || target).name}），用 update 保留旧版本。`
        : '/livepage 我想创建一个活页，关于 '
      const names=db.groups.map(c=>JSON.stringify(c.name))
      const hint=!edit||!names.length?'':'\n可选分类：'+names.join('、')+'\n'
      await newChat(ctx, undefined, edit?prompt+hint+'修改要求：':prompt,signal)
    } catch (e) {
      if (!signal.aborted) notify('新建会话失败 · ' + e.message)
    } finally {
      pending = false
      if (!signal.aborted) $('#create').disabled = false
    }
  }

  on('#create', () => start())
  on('#edit', () => start(true))
  on('#import', () => $('#upload').click())

  $('#upload').onchange = async e => {
    const f = e.target.files[0]
    if (!f) return
    e.target.value = ''
    if (f.size > fileLimits.htmlBytes || !/[.]html?$/i.test(f.name)) return notify('请选择 10 MiB 以内的 HTML 文件')
    try {
      const html=await f.text()
      if(signal.aborted)return
      if(!html.trim())return notify('HTML 文件内容为空')
      if(new TextEncoder().encode(html).length>fileLimits.htmlBytes)return notify('请选择 10 MiB 以内的 HTML 文件')
      const importedAt=Date.now()
      const item=identify({name:f.name,n:1,base:f.name.replace(/\.html?$/i,'')+'-'+importedAt+'-'+Math.random().toString(36).slice(2),local:true,indexedImport:true,importedAt,html})
      await persistImport(item)
      if(signal.aborted)return
      local.unshift(item)
      $('#query').value='';filter='';liveOnly=false;favOnly=false
      if(!page)render()
      notify('已导入到当前浏览器（不写入全局目录）')
    } catch { if(!signal.aborted)notify('浏览器存储不可用或空间不足，未能导入') }
  }

  function resetFilters() {
    $('#query').value = ''
    filter = ''
    liveOnly = false
    favOnly = false
    closePopovers()
    render()
  }
  on('#filter-live', () => { liveOnly = !liveOnly; render() })
  on('#filter-fav', () => { favOnly = !favOnly; render() })
  on('#cat-more-btn', e => {
    e.stopPropagation()
    const pop = $('#cat-more-pop')
    const willOpen = pop.hidden
    closePopovers()
    pop.hidden = !willOpen
    $('#cat-more-btn').setAttribute('aria-expanded', String(willOpen))
  })
  const barResizeObs = new ResizeObserver(() => {
    if (!page && catCap() !== lastInlineCap) catRow([...local, ...catalog])
  })
  barResizeObs.observe($('.lib-top'))

  function applyView(mode) {
    viewMode = mode
    writeStore(storage + 'view', mode)
    $('#view-grid').classList.toggle('active', mode === 'grid')
    $('#view-list').classList.toggle('active', mode === 'list')
    render()
  }
  applyView(viewMode)
  on('#view-grid', () => applyView('grid'))
  on('#view-list', () => applyView('list'))

  $('#sort').value = sortMode
  $('#sort').onchange = e => { sortMode = e.target.value; writeStore(storage + 'sort', sortMode); render() }
  $('#query').oninput = render
  on('#clear-q', () => { $('#query').value = ''; $('#query').focus(); render() })

  on('#reset-filter', resetFilters)
  on('#refresh', () => scan(true))

  // Keyboard shortcuts: '/' focuses search, 'Esc' closes popovers or returns from viewer
  const onKey = e => {if(dlg.open||el.hidden)return
    if (e.key === 'Escape') {
      if (!$('#live-popover').hidden || !$('#more-menu').hidden || !$('#cat-more-pop').hidden) { closePopovers(); return }
      if (page) { closeViewer(true); return }
      if ($('#query').value) { $('#query').value = ''; render(); return }
    }
    if (e.key === '/' && !page && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      e.preventDefault()
      $('#query').focus()
    }
  }
  window.addEventListener('keydown', onKey, { signal })

  render()
  void loadImports()
  void scan()
  void refreshShares()
  const listTimer = setInterval(() => {
    if (!signal.aborted && !page && !document.hidden && !dlg.open) void scan()
  }, 5000)
  // The list is refreshed on entry, every 5s while browsing, on return and explicit refresh.
  const themeObserver = new MutationObserver(syncTheme)
  themeObserver.observe(document.documentElement, {attributes:true, attributeFilter:['class','data-theme']})
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !page) scan()
  }, {signal})

  return () => {
    clearShareCapture()
    stopLive()
    life.abort()
    clearInterval(listTimer)
    resizeObs.disconnect()
    barResizeObs.disconnect()
    themeObserver.disconnect()
    clearTimeout(toastTimer)
    root.replaceChildren()
  }
}
