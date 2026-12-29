function mount(el, ctx, options = {}) {
  const sidebarMode = options?.mode === 'sidebar'
  if (sidebarMode) el.setAttribute('data-sidebar', '')
  else el.removeAttribute('data-sidebar')
  const root = el.shadowRoot || el.attachShadow({ mode: 'open' })
  const life = new AbortController()
  const signal = life.signal
  const $ = s => root.querySelector(s)
  const $$ = s => [...root.querySelectorAll(s)]
  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

  const icons = {downCat:'M6 9l6 6 6-6',manage:'M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6m8 4v6',
    sidebar: 'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM15 4v16',
    expandMain: 'M15 4h5v5M20 4l-7 7M9 20H4v-5M4 20l7-7',
    add: 'M12 4.5v15M4.5 12h15',
    document: 'M5 3h9l5 5v13H5zM14 3v6h5M9 12h6M9 16h4',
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
    plug: 'M9 3v4M15 3v4M6.5 7h11v3.5a5.5 5.5 0 0 1-11 0zM12 16v5',
    code: 'M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15'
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
      --bg: #f4f7f9;
      --surface: #ffffff;
      --surface-2: #edf2f6;
      --ink: #132433;
      --sub: #4a5f72;
      --muted: #6c8092;
      --border: #dce5ec;
      --border-strong: #c5d3de;
      --blue: #067b68;
      --blue-hover: #056354;
      --blue-soft: #e3f5ef;
      --jade: #067b68;
      --jade-soft: #e3f5ef;
      --jade-border: #a9decb;
      --ocean: #036c9c;
      --ocean-soft: #e3f4fc;
      --amber: #9b5408;
      --amber-soft: #fef6e8;
      --amber-border: #f0cf95;
      --danger: #c72c3b;
      --danger-soft: #fdf0f1;
      --shadow-sm: 0 1px 2px rgba(15, 32, 48, .05);
      --shadow-md: 0 8px 24px -6px rgba(15, 32, 48, .12), 0 2px 6px -2px rgba(15, 32, 48, .05);
      --shadow-pop: 0 14px 36px -8px rgba(12, 24, 38, .18), 0 0 0 1px var(--border);
    }
    :host([data-night]) {
      --bg: #10151c;
      --surface: #171e27;
      --surface-2: #202935;
      --ink: #ecf2f8;
      --sub: #a5b5c6;
      --muted: #7d8fa2;
      --border: #283443;
      --border-strong: #39485b;
      --blue: #20b496;
      --blue-hover: #2bc9aa;
      --blue-soft: rgba(32, 180, 150, .15);
      --jade: #20b496;
      --jade-soft: rgba(32, 180, 150, .15);
      --jade-border: rgba(32, 180, 150, .36);
      --ocean: #45b3e5;
      --ocean-soft: rgba(69, 179, 229, .15);
      --amber: #f4b65b;
      --amber-soft: rgba(244, 182, 91, .14);
      --amber-border: rgba(244, 182, 91, .34);
      --danger: #f5737f;
      --danger-soft: rgba(245, 115, 127, .14);
      --shadow-sm: 0 1px 2px rgba(0, 0, 0, .28);
      --shadow-md: 0 10px 28px -6px rgba(0, 0, 0, .45);
      --shadow-pop: 0 16px 38px -8px rgba(0, 0, 0, .58), 0 0 0 1px var(--border);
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
    .btn-outline.active,
    .btn-outline.active:hover:not(:disabled) {
      background: var(--blue-soft);
      border-color: var(--blue);
      color: var(--blue);
      font-weight: 600;
    }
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
      grid-template-columns: repeat(auto-fill, minmax(min(256px, 100%), 1fr));
      gap: 16px;
    }
    #cards:not(.rows) .card-info {
      padding: 10px 12px;
      gap: 6px;
    }
    #cards:not(.rows) .card-created { display: none; }
    #cards:not(.rows) .card-meta {
      white-space: nowrap;
    }
    #cards:not(.rows) .type-tag {
      min-width: 0;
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
      bottom: 10px;
      left: 10px;
      display: flex;
      gap: 6px;
      pointer-events: none;
    }
    .fresh-badge {
      display: inline-flex;
      align-items: center;
      padding: 3px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      color: #fff;
      background: var(--ocean);
      box-shadow: 0 2px 8px rgba(3, 108, 156, .28);
    }
    .search-wrap { position: relative; }
    .recent-pop { left: 0; right: auto; min-width: 240px; }
    .recent-head { font-size: 11.5px; font-weight: 600; color: var(--muted); padding: 4px 8px 6px; }
    .skel-bar {
      height: 12px;
      border-radius: 6px;
      margin: 8px 0;
      background: linear-gradient(90deg, var(--surface-2) 25%, var(--border) 50%, var(--surface-2) 75%);
      background-size: 200% 100%;
      animation: skelMove 1.3s infinite linear;
    }
    @keyframes skelMove { from { background-position: 200% 0 } to { background-position: -200% 0 } }
    .pop-json-helper {
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid var(--border);
      display: grid;
      gap: 7px;
    }
    .pop-json-helper small { font-size: 11.5px; color: var(--muted); }
    .pop-json-btns { display: flex; gap: 6px; flex-wrap: wrap; }
    .pop-json-btns button { flex: 1; font-size: 12px; padding: 5px 8px; }
    .source-diff {
      flex: 1;
      min-height: 0;
      overflow: auto;
      background: var(--surface);
      font: 12.5px/1.62 ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      padding: 10px 0;
    }
    .diff-line {
      display: grid;
      grid-template-columns: 44px 44px 20px 1fr;
      padding: 1px 14px 1px 8px;
      white-space: pre;
    }
    .diff-line .dln {
      color: var(--muted);
      text-align: right;
      padding-right: 8px;
      user-select: none;
    }
    .diff-line.add { background: rgba(6, 123, 104, .12); }
    .diff-line.add .dmk { color: var(--jade); font-weight: 700; }
    .diff-line.del { background: rgba(199, 44, 59, .11); }
    .diff-line.del .dmk { color: var(--danger); font-weight: 700; }
    :host([data-night]) .diff-line.add { background: rgba(32, 180, 150, .18); }
    :host([data-night]) .diff-line.del { background: rgba(245, 115, 127, .16); }
    .diff-empty { padding: 28px 18px; color: var(--sub); font-family: inherit; }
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

    __WEEKLY_CSS__
    /* HTML Source View */
    #source-view {
      flex: 1;
      min-height: 0;
      display: flex;
      padding: 12px;
    }
    .source-shell {
      width: 100%;
      height: 100%;
      min-height: 0;
      display: flex;
      flex-direction: column;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow: hidden;
      box-shadow: var(--shadow-sm);
    }
    .source-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 12px;
      background: var(--surface-2);
      border-bottom: 1px solid var(--border);
      flex-wrap: wrap;
    }
    .source-meta {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      font-size: 12.5px;
      color: var(--sub);
    }
    .source-meta strong {
      font: 600 12.5px/1.4 ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      color: var(--ink);
    }
    #source-stats {
      flex: none;
      font-variant-numeric: tabular-nums;
      color: var(--muted);
    }
    .source-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: none;
    }
    .source-trunc {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 7px 12px;
      font-size: 12.5px;
      color: var(--amber);
      background: var(--amber-soft);
      border-bottom: 1px solid var(--amber-border);
      flex-wrap: wrap;
    }
    .source-scroll {
      flex: 1;
      min-height: 0;
      overflow: auto;
      display: flex;
      align-items: flex-start;
      background: var(--surface);
      font: 12.5px/1.62 ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      tab-size: 2;
    }
    .source-scroll:focus-visible {
      outline: 2px solid var(--blue);
      outline-offset: -2px;
    }
    .source-gutter {
      margin: 0;
      padding: 12px 10px 12px 12px;
      min-width: 46px;
      text-align: right;
      color: var(--muted);
      background: var(--surface);
      border-right: 1px solid var(--border);
      user-select: none;
      flex: none;
      position: sticky;
      left: 0;
      font: inherit;
    }
    .source-code {
      margin: 0;
      padding: 12px 16px;
      flex: 1;
      min-width: 0;
      white-space: pre;
      color: var(--ink);
      font: inherit;
      user-select: text;
    }
    .source-scroll.wrap .source-gutter { display: none; }
    .source-scroll.wrap .source-code {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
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
    @container (min-width: 501px) and (max-width: 570px) {
      #cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @container (max-width: 920px) {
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
      #source-toggle span { display: none; }
    }
    @container (max-width: 500px) {
      #cards { grid-template-columns: 1fr; }
      #canvas, #source-view { padding: 6px; }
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
#catbox .share-note{overflow-wrap:anywhere;color:var(--muted);font-size:12px;line-height:1.6}
#catbox input,#catbox select{width:100%;padding:10px;border-radius:9px;background:var(--surface);border:1px solid var(--border-strong)}
#catbox .swatches{display:flex;flex-wrap:wrap;gap:13px;padding:6px 3px}
#catbox .swatches button{background:var(--dot);width:24px;height:24px;border-radius:50%;padding:0;color:white}
#catbox .swatches .pick{outline:2px solid var(--dot);outline-offset:3px}
#catbox .suggestion{padding:12px;background:var(--blue-soft);color:var(--blue);border-radius:10px;font-size:13px;margin:10px 0;overflow-wrap:anywhere}
#catbox .sep{border-top:1px solid var(--border);margin:10px 0}
#catbox .arrow{font-size:16px}
#catbox:has(#trash-list,#trash-loading){width:min(720px,94vw)}
#catbox:has(#trash-list) .head h2{display:flex;align-items:center;gap:10px}
#catbox .trash-count{font-size:13px;color:var(--blue);background:var(--blue-soft);border-radius:6px;padding:2px 8px;letter-spacing:0}
.trash-tools{position:relative;margin:12px 0}
.trash-tools svg{position:absolute;left:12px;top:12px;color:var(--muted);pointer-events:none}
#catbox #trash-search{padding:9px 12px 9px 36px;background:var(--bg);border-color:var(--border)}
#trash-list{max-height:calc(86dvh - 195px);min-height:80px;overflow:auto;overscroll-behavior:contain;border-top:1px solid var(--border)}
.trash-row{padding:15px 2px;display:grid;align-items:center;gap:10px 13px;grid-template-columns:36px minmax(0,1fr) auto}
.trash-row + .trash-row{border-top:1px solid var(--border)}
.trash-row:last-child{padding-bottom:5px}
.trash-doc{width:36px;height:41px;border-radius:9px;display:grid;place-items:center;background:var(--surface-2);color:var(--sub)}
.trash-name{font-size:15px;font-weight:600;overflow-wrap:anywhere}
.trash-meta{display:flex;flex-wrap:wrap;align-items:center;gap:2px 12px;margin-top:3px;font-size:12px;color:var(--sub);font-variant-numeric:tabular-nums}
.trash-id{color:var(--muted);font-size:11.5px}
.trash-toggle{padding:2px 0;color:var(--blue);gap:3px}
.trash-toggle[aria-expanded=true] svg{transform:rotate(180deg)}
.trash-actions button{padding:6px 10px;font-size:13px}
.trash-restore{background:var(--blue-soft);color:var(--blue);font-weight:600}
.trash-restore:hover:not(:disabled){background:var(--blue);color:var(--surface)}
.trash-remove{color:var(--sub)}
.trash-remove:hover:not(:disabled){color:var(--danger)}
.trash-files,.trash-row .field-error{grid-column:2/-1}
.trash-files{padding:6px 12px;background:var(--bg);border-radius:8px;font-size:12px;color:var(--sub)}
.trash-files div{padding:5px 0;overflow-wrap:anywhere}
.trash-files b{color:var(--blue);display:inline-block;min-width:36px;margin-right:8px}
.trash-empty{display:grid;justify-items:center;text-align:center;gap:8px;padding:38px 0}
.trash-empty svg{color:var(--muted);margin-bottom:5px}
.trash-empty span{font-size:13px;color:var(--sub)}
#catbox .trash-confirm-files{overflow-wrap:anywhere;font-size:13px}
#catbox .trash-confirm-files .line{display:block;padding:9px 0}
@media(max-width:640px){
  .trash-row{grid-template-columns:30px minmax(0,1fr);gap:7px 10px;align-items:start}
  .trash-doc{width:30px;height:35px}
  .trash-actions{grid-column:2}
  .trash-meta{gap:3px 9px}
  .trash-files,.trash-row .field-error{grid-column:1/-1}
  #trash-list{max-height:calc(86dvh - 218px)}
}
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

    /* Compact Right-Sidebar Mode */
    .sb-switch-wrap { position: relative; display: inline-flex; align-items: center; min-width: 0; }
    .sb-switch-btn {
      max-width: 156px;
      padding: 4px 8px;
      border-radius: 7px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--ink);
      font-size: 12.5px;
      font-weight: 600;
      gap: 5px;
    }
    .sb-switch-btn:hover { border-color: var(--border-strong); background: var(--surface-2); }
    .sb-switch-pop { left: 0; right: auto; min-width: 230px; max-height: 55vh; overflow-y: auto; }
    .sb-switch-search {
      width: 100%;
      padding: 6px 8px;
      margin-bottom: 5px;
      border-radius: 7px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      font-size: 12.5px;
      outline: none;
    }
    .sb-switch-search:focus { border-color: var(--blue); background: var(--surface); }
    .banner-update {
      background: var(--jade-soft);
      color: var(--jade);
      border-bottom: 1px solid var(--jade-border);
    }
    .sidebar-missing {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 28px 18px;
      text-align: center;
      color: var(--sub);
    }
    :host([data-sidebar]) .lib-top { padding: 10px 12px; }
    :host([data-sidebar]) .lib-header { gap: 8px; }
    :host([data-sidebar]) .lib-header h1,
    :host([data-sidebar]) .lib-header .divider,
    :host([data-sidebar]) #sync-wrap,
    :host([data-sidebar]) .lib-header .grow,
    :host([data-sidebar]) #share-manage,
    :host([data-sidebar]) #trash,
    :host([data-sidebar]) #import,
    :host([data-sidebar]) #create,
    :host([data-sidebar]) .lib-bar,
    :host([data-sidebar]) #search-kbd { display: none !important; }
    :host([data-sidebar]) .search-wrap { flex: 1; width: 100%; }
    :host([data-sidebar]) .search-box { width: 100%; }
    :host([data-sidebar]) .lib-body { padding: 10px 12px 24px; }
    :host([data-sidebar]) #cards {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    :host([data-sidebar]) .card {
      flex-direction: row;
      align-items: center;
      border-radius: 9px;
      padding: 9px 11px;
      box-shadow: none;
    }
    :host([data-sidebar]) .card:hover { transform: none; border-color: var(--blue); background: var(--blue-soft); }
    :host([data-sidebar]) .card .cover,
    :host([data-sidebar]) .card .card-created,
    :host([data-sidebar]) .card .card-actions,
    :host([data-sidebar]) .card .source-tag { display: none !important; }
    :host([data-sidebar]) .card .card-info {
      padding: 0;
      width: 100%;
      flex-direction: row;
      align-items: center;
      gap: 8px;
    }
    :host([data-sidebar]) .card .card-heading { flex: 1; min-width: 0; }
    :host([data-sidebar]) .card .card-title { font-size: 13px; }
    :host([data-sidebar]) .card .card-meta { flex: none; gap: 6px; }
    :host([data-sidebar]) .viewer-bar {
      min-height: 40px;
      padding: 5px 8px;
      gap: 5px;
      flex-wrap: nowrap;
    }
    :host([data-sidebar]) #back,
    :host([data-sidebar]) #title,
    :host([data-sidebar]) #detail-cat,
    :host([data-sidebar]) .seg-viewport,
    :host([data-sidebar]) #full,
    :host([data-sidebar]) #source-toggle,
    :host([data-sidebar]) #file-info-wrap,
    :host([data-sidebar]) #share,
    :host([data-sidebar]) #open-sidebar { display: none !important; }
    :host([data-sidebar]) .ver-select { padding: 3px 6px; font-size: 12px; }
    :host([data-sidebar]) button.live-capsule { padding: 3px 8px; font-size: 11.5px; }
    :host([data-sidebar]) #edit { padding: 5px 9px; font-size: 12px; }
    :host([data-sidebar]) #run,
    :host([data-sidebar]) #sb-open-main,
    :host([data-sidebar]) #more-btn { padding: 5px; }
    :host([data-sidebar]) #canvas { padding: 8px; }
    @container (max-width: 420px) {
      :host([data-sidebar]) #edit span,
      :host([data-sidebar]) #live-capsule-text { display: none; }
      :host([data-sidebar]) .sb-switch-btn { max-width: 112px; }
    }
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
          <div class="search-wrap">
            <label class="search-box">
              ${icon('search', 15)}
              <input id="query" type="text" placeholder="搜索活页或分类" autocomplete="off">
              <button type="button" id="clear-q" class="clear-q" hidden title="清除搜索" aria-label="清除搜索">${icon('close', 13)}</button>
              <span class="kbd" id="search-kbd">/</span>
            </label>
            <div class="popover recent-pop" id="recent-pop" hidden></div>
          </div>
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
      <div class="sb-switch-wrap" id="sb-switch-wrap" ${sidebarMode ? '' : 'hidden'}>
        <button type="button" id="sb-switch-btn" class="sb-switch-btn" title="切换活页" aria-haspopup="menu" aria-expanded="false">
          <span class="clip" id="sb-switch-label">活页</span>${icon('downCat', 13)}
        </button>
        <div class="popover sb-switch-pop" id="sb-switch-pop" hidden>
          <input type="text" id="sb-switch-q" class="sb-switch-search" placeholder="筛选活页…" autocomplete="off">
          <div id="sb-switch-list"></div>
        </div>
      </div>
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
          <div class="pop-json-helper" id="pop-json-helper" hidden>
            <small>外部脚本写入同名 .data.json 即可自动刷新</small>
            <div class="pop-json-btns">
              <button type="button" id="pop-copy-json-path" class="btn-outline">复制路径</button>
              <button type="button" id="pop-copy-json-node" class="btn-outline">Node 脚本</button>
              <button type="button" id="pop-copy-json-sh" class="btn-outline">Shell 脚本</button>
            </div>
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
      <button id="source-toggle" type="button" class="btn-outline" aria-pressed="false" title="查看 HTML 源码" aria-label="查看 HTML 源码">${icon('code')}<span>源码</span></button>

      <span class="tip-wrap align-right" id="file-info-wrap">
        <button type="button" class="tip-btn" aria-label="文件信息">i</button>
        <span class="tip-pop" id="file-info-pop"></span>
      </span>

      ${bt('share', 'share', '分享', 'btn-outline', '局域网分享当前活页')}
      <button id="open-sidebar" type="button" class="btn-outline" hidden title="在会话右侧栏打开当前活页" aria-label="侧栏打开">${icon('sidebar', 15)}<span>侧栏打开</span></button>
      ${bt('edit', 'edit', sidebarMode ? '改此页' : '在 DSH 中修改', 'btn-primary', sidebarMode ? '将修改指令填入当前会话' : '在新会话中修改当前版本')}
      <button id="sb-open-main" type="button" class="btn-icon" ${sidebarMode ? '' : 'hidden'} title="在主视图打开" aria-label="在主视图打开">${icon('expandMain', 15)}</button>

      <div class="menu-wrap">
        ${bt('more-btn', 'more', '', 'btn-outline btn-icon', '更多操作')}
        <div class="popover" id="more-menu" hidden>
          <button type="button" id="menu-mobile" class="menu-item" ${sidebarMode ? '' : 'hidden'}>${icon('phone', 15)}<span id="menu-mobile-label">手机宽度预览 (390px)</span></button>
          <button type="button" id="menu-source" class="menu-item" ${sidebarMode ? '' : 'hidden'}>${icon('code', 15)}<span id="menu-source-label">查看 HTML 源码</span></button>
          <button type="button" id="menu-share" class="menu-item" ${sidebarMode ? '' : 'hidden'}>${icon('share', 15)}<span>局域网分享</span></button>
          <div class="menu-sep" id="menu-sb-sep" ${sidebarMode ? '' : 'hidden'}></div>
          <button type="button" id="menu-export" class="menu-item">${icon('up', 15)}<span>导出 HTML</span></button>
          <button type="button" id="menu-copy-html" class="menu-item">${icon('code', 15)}<span>复制 HTML 源码</span></button>
          <button type="button" id="menu-copy" class="menu-item">${icon('copy', 15)}<span>复制文件路径</span></button>
          <button type="button" id="menu-clear-state" class="menu-item" hidden>${icon('history', 15)}<span id="menu-clear-state-label">清除已保存状态</span></button>
          <div class="menu-sep" id="menu-sep"></div>
          <button type="button" id="menu-remove" class="menu-item danger">${icon('trash', 15)}<span id="menu-remove-label">移至回收站</span></button>
        </div>
      </div>
    </header>

    <div class="banner banner-update" id="auto-update-banner" hidden>
      ${icon('pulse', 15)}
      <span class="banner-msg" id="auto-update-msg"></span>
      <button type="button" id="auto-update-revert" class="btn-outline btn-xs" hidden></button>
      <button type="button" id="auto-update-dismiss" class="btn-icon" title="关闭提示" aria-label="关闭提示">${icon('close', 13)}</button>
    </div>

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

    <div class="banner" hidden id="agent-bar"></div>
    <div id="canvas">
      <div class="frame-shell">
        <div id="weekly-tabs" hidden>
          <button id="stats-open" class="active">统计概览</button><button id="weekly-open">工作汇报</button>
          <small>汇报需手动生成，不随统计页分享</small>
        </div>
        <div id="weekly" hidden></div>
        <iframe id="page" title="活页预览" sandbox="allow-scripts" allow="clipboard-write" referrerpolicy="no-referrer"></iframe>
      </div>
    </div>

    <div id="source-view" hidden>
      <div class="source-shell">
        <div class="source-bar">
          <div class="source-meta clip">
            <strong id="source-filename" class="clip"></strong>
            <span id="source-stats"></span>
          </div>
          <div class="source-actions">
            <button type="button" id="source-diff" class="btn-outline btn-xs" aria-pressed="false" hidden>对比上一版</button>
            <button type="button" id="source-wrap" class="btn-outline btn-xs" aria-pressed="false">自动换行</button>
            <button type="button" id="source-copy" class="btn-primary btn-xs">${icon('copy', 14)}<span>复制源码</span></button>
            <button type="button" id="source-close" class="btn-outline btn-xs">返回预览</button>
          </div>
        </div>
        <div id="source-trunc-bar" class="source-trunc" hidden>
          <span id="source-trunc-msg"></span>
          <button type="button" id="source-show-all" class="btn-outline btn-xs">加载全部</button>
        </div>
        <div class="source-scroll" id="source-scroll" tabindex="0" aria-label="HTML 源码内容">
          <pre class="source-gutter" id="source-gutter" aria-hidden="true"></pre>
          <pre class="source-code" id="source-code"></pre>
        </div>
        <div class="source-diff" id="source-diff-view" hidden tabindex="0" aria-label="与上一版本差异对比"></div>
      </div>
    </div>
  </section>

  <section id="sidebar-missing" class="sidebar-missing" hidden>
    <p id="sidebar-missing-msg">该活页已移至回收站或不存在。</p>
    <button type="button" id="sidebar-pick-other" class="btn-primary">选择其他活页</button>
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
  let capturePort=null, captureListener=null, capturePending=null, guideChatListener=null, lastLiveData=null, hasLastLiveData=false
  let sourceOpen = false, sourceWrap = false, sourceExpanded = false, sourceDiff = false, sourceCopyTimer
  let tabVisible = options?.visible !== false
  let pendingTarget = options?.initialTarget || null
  let followLatest = pendingTarget?.followLatest !== false
  let autoUpdatePrevVer = null
  let sidebarMissingBase = null
  let sidebarMobile = false
  const freshBases = new Set()
  const diffCache = new Map()
  const SOURCE_PREVIEW_LIMIT = 512 * 1024
  const SOURCE_GUTTER_MAX_LINES = 50000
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

  const writeLocal = list => writeStore(localKey(scopeId),list.filter(a=>!a.indexedImport).map(a=>a.example?{...a,html:undefined}:a))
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

  function pushIframeTheme() {
    if (!version?.example) return
    const frame = $('#page')
    try { frame?.contentWindow?.postMessage({ kind: 'livepage-theme', dark: el.hasAttribute('data-night') }, '*') } catch {}
  }

  let ready = false
  function syncTheme() {
    const night = document.documentElement.classList.contains('dark') ||
      (() => { const c = getComputedStyle(el.parentNode || document.body).color.match(/\d+/g); return !!c && +c[0] > 170 })()
    const prev = el.hasAttribute('data-night')
    el.toggleAttribute('data-night', night)
    if (ready && prev !== night) {
      pushIframeTheme()
      if (publisher) schedulePublish()
      if (!page) render()
    }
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
    return identify({...previous,name:'活页灵感中心.v1.livepage.html',base:GUIDE_BASE,n:1,local:true,example:true,createdAt:guideCreatedAt,html:guideHTML})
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

  async function scan(force = false, allowWhileOpen = false) {
    if (signal.aborted || (page && !allowWhileOpen) || document.hidden || (sidebarMode && !tabVisible)) return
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
        if (pendingTarget) void resolvePendingTarget()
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
      const freshItems = lastKey ? next.filter(x => !catalog.some(a => a.name === x.name)) : []
      for (const fi of freshItems) freshBases.add(fi.base)
      lastKey = skipped ? '' : key
      applyCatalog(next)
      setSync(
        skipped ? `已同步 (${skipped} 项跳过)` : '已同步 · 全局目录',
        skipped ? 'warn' : 'ok',
         `自动收录全局目录下的 *.vN.livepage.html，当前共 ${catalog.length} 张全局活页${skipped ? `，${skipped} 项超限或读取失败` : ''}。单文件上限 10 MiB。`
      )
      if (freshItems.length && !sidebarMode) {
        const first = freshItems[0]
        notify(
          freshItems.length === 1 ? `已自动收录「${first.title}」` : `已自动收录 ${freshItems.length} 项更新`,
          '立即打开',
          () => openPage(first)
        )
      }
      if (pendingTarget) void resolvePendingTarget()
    } catch (e) {
      if (!signal.aborted&&epoch===scanEpoch) {
        setSync('读取失败', 'warn', `${e.message || '读取失败'}（可在全局目录创建活页后重试）`)
        if (pendingTarget) void resolvePendingTarget()
      }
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

  function sandbox(s, preview, fallbackInfo = null) {
    const csp = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'; script-src " + (preview ? "'none'" : "'unsafe-inline'")
    const head = '<!doctype html><meta http-equiv="Content-Security-Policy" content="' + csp + '"><style>body{margin:0}</style>'
    if (!preview) return head + s.replace(/<meta\s+[^>]*http-equiv\s*=\s*["']?refresh[^>]*>/gi, '')
    const tpl = document.createElement('template')
    tpl.innerHTML = s
    tpl.content.querySelectorAll('script,meta,iframe,object,embed,link,base,noscript,template,foreignObject,animate,set').forEach(e => e.remove())
    for (const node of tpl.content.querySelectorAll('*')) {
      for (const attr of [...node.attributes]) if (/^on/i.test(attr.name)) node.removeAttribute(attr.name)
    }
    if (fallbackInfo) {
      const clone = tpl.content.cloneNode(true)
      clone.querySelectorAll('title,style').forEach(e => e.remove())
      const textLen = (clone.textContent || '').replace(/\s+/g, '').length
      const hasVisual = !!clone.querySelector('svg,img,canvas,table,hr')
      if (!textLen && !hasVisual) {
        return head + '<style>html,body{height:100%;overflow:hidden;margin:0;font-family:"PingFang SC","Microsoft YaHei",sans-serif;background:linear-gradient(135deg,#ffffff 0%,#eef4f8 100%);color:#132433}.fb{height:100%;padding:48px 54px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between}.band{width:84px;height:10px;border-radius:99px;background:' + esc(fallbackInfo.color || '#067b68') + '}.ttl{font-size:44px;font-weight:700;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.sub{font-size:24px;color:#5c7082;margin-top:12px}.meta{display:flex;justify-content:space-between;font:600 22px/1 ui-monospace,monospace;color:#6c8092}</style><div class="fb"><div class="band"></div><div><div class="ttl">' + esc(fallbackInfo.title) + '</div><div class="sub">动态脚本渲染页 · 点开查看完整界面</div></div><div class="meta"><span>' + esc(fallbackInfo.cat) + '</span><span>V' + fallbackInfo.n + '</span></div></div>'
      }
    }
    return head + '<style>html{overflow:hidden}body{pointer-events:none}</style>' + tpl.innerHTML
  }

  const itemKey = a => scopeId + '/' + (a.local ? 'local/' : '') + a.base
  const meta = a => prefs[itemKey(a)] || (legacyScope ? prefs[legacyScope + '/' + (a.local ? 'local/' : '') + a.base] : null) || {}

  function aggregate(m,workspaceId) {
    const state = ctx.sessions.list.getSnapshot()
    const w = ctx.workspaces.list.getSnapshot()
    if (state.phase && state.phase !== 'ready') throw Error('会话摘要暂不可用')
    const selected=workspaceId && w.items?.find(x=>x.workspaceId===workspaceId)
    if(workspaceId&&!Array.isArray(selected?.sessionIds))throw Error('工作区已变化，请重新分享')
    const ids = workspaceId ? [...new Set(selected.sessionIds)] : Object.keys(state.byId || {})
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
    const sbPop = $('#sb-switch-pop')
    if (sbPop) {
      sbPop.hidden = true
      $('#sb-switch-btn')?.setAttribute('aria-expanded', 'false')
    }
    const recPop = $('#recent-pop')
    if (recPop) recPop.hidden = true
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
    notify(shareFor(version)?.mode==='background'?'已暂停本页更新。后台分享仍在运行，可在「正在分享」停止。':'已暂停自动更新')
  }

  async function revokeTrust() {
    if (!version || version.example) return
    const revokedPage=version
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
    try{
      if(!backgroundCapable)await refreshShares(true)
      if(backgroundCapable){await sharePost('revoke',{key:shareKey(revokedPage),name:revokedPage.name});void refreshShares()}
    }catch{notify('本页已撤销授权，但未确认后台分享已停止。请到「正在分享」核对。');return}
    notify(saved ? '已撤销此版本的实时数据授权' : '本次已停止更新，但无法保存撤销；请检查浏览器存储')
  }

  let agentBridge, stateBridge, publisher
  function updateStateMenu(snap){
    const btn=$('#menu-clear-state')
    if(!btn)return
    btn.hidden=!snap?.exists
    if(snap?.exists)$('#menu-clear-state-label').textContent='清除已保存状态（'+formatBytes(snap.bytes)+'）'
  }
  function stopPublishing(){
    if(!publisher)return
    clearTimeout(publisher.timer)
    publisher.port.postMessage({kind:'watch-files',enabled:false})
    publisher=null
  }
  // Bind publishing to the exact frame that started the share. Never attach
  // another tab or a different version to a link discovered through the list.
  function schedulePublish(){
    const job=publisher
    if(!job)return
    job.dirty=true
    if(job.busy||job.timer||sourceOpen)return
    job.timer=setTimeout(async()=>{
      job.timer=null
      if(job!==publisher||signal.aborted||version!==job.page||sourceOpen)return
      job.dirty=false
      job.busy=true
      try{
        const payload={id:job.item.id,key:job.item.key,name:job.item.name,theme:el.hasAttribute('data-night')?'dark':'light'}
        if(job.watchFiles){
          const cap=await captureView(job.page)
          if(job!==publisher||version!==job.page)return
          payload.files=cap.files||[]
        }
        if(job.connected&&hasLastLiveData)payload.data=publishedData(job)
        if(job.watchState&&stateBridge){
          const snap=stateBridge.snapshot()
          payload.pageState=snap.exists?snap.value:null
        }
        if(sourceOpen){job.dirty=true;return}
        await sharePost('update',payload)
        job.failed=false
      }catch(e){
        if(job!==publisher)return
        if(!job.failed)notify('分享未更新，访客仍看到上次内容。'+e.message)
        job.failed=true
        void refreshShares()
      }finally{
        job.busy=false
        if(job===publisher&&job.dirty)schedulePublish()
      }
    },300)
  }
  function clearShareCapture(){
    stopPublishing()
    agentBridge?.close();agentBridge=null
    stateBridge?.close();stateBridge=null
    updateStateMenu(null)
    if(captureListener)window.removeEventListener('message',captureListener)
    captureListener=null
    if(guideChatListener)window.removeEventListener('message',guideChatListener)
    guideChatListener=null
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
        if(ev.data?.kind==='file-rendered'){schedulePublish();return}
        const pending=capturePending
        if(!pending||ev.data?.id!==pending.id)return
        capturePending=null;clearTimeout(pending.timer)
        if(ev.data.error)pending.reject(Error(String(ev.data.error).slice(0,180)))
        else pending.resolve({...ev.data,port:ev.target})
      }
    }
    window.addEventListener('message',captureListener,{signal})
    const pageUsesState=!page.example&&/\bLivePage\b/.test(version.html)&&/\bstate\b/.test(version.html)
    if(pageUsesState){
      stateBridge=connectState({
        frame,
        version,
        isLocal:!!page.local,
        storageKey:storage+'local-state:'+page.base,
        apiUrl,
        onChange:(snap,mutated)=>{
          updateStateMenu(snap)
          if(mutated&&publisher?.watchState)schedulePublish()
        }
      })
    }
    if(storeDir&&!page.local&&!page.example)agentBridge=connectAgent(ctx,frame,version,storeDir,$('#agent-bar'))
    let hostBridge = (stateBridge?.script||'') + (agentBridge?.script||'')
    if (version?.example) {
      const darkNow = el.hasAttribute('data-night')
      hostBridge += '<script>(()=>{const apply=d=>{document.documentElement.dataset.theme=d?"dark":"light";const h=document.getElementById("help");if(h)h.dataset.theme=d?"dark":"light"};apply(' + JSON.stringify(darkNow) + ');window.addEventListener("message",e=>{if(e.source===parent&&e.data&&e.data.kind==="livepage-theme")apply(!!e.data.dark)})})()<\/script>'
      if (version.base === GUIDE_BASE && version.html === guideHTML) {
        const chatNonce = crypto.randomUUID()
        guideChatListener = e => {
          if (e.source !== frame.contentWindow || e.data?.kind !== 'livepage-create-chat' || e.data?.nonce !== chatNonce) return
          const text = typeof e.data.prompt === 'string' ? e.data.prompt.slice(0, 12000) : ''
          if (text.trim()) void startWithPrompt(text)
        }
        window.addEventListener('message', guideChatListener, { signal })
        hostBridge += '<script>(()=>{window.LivePageHost=Object.freeze({createChat(prompt){parent.postMessage({kind:"livepage-create-chat",nonce:' + JSON.stringify(chatNonce) + ',prompt:String(prompt||"")},"*")}})})()<\/script>'
      }
    }
    const bridge='<script>'+shareCaptureScript+';shareViewCapture('+JSON.stringify(nonce)+');<\/script>'
    frame.srcdoc=sandbox(bridge+hostBridge+html,false)
  }
  async function captureView(a,preview=false){
    const end=Date.now()+2500
    while(!capturePort&&Date.now()<end&&version===a&&!signal.aborted)await new Promise(r=>setTimeout(r,35))
    if(!capturePort||version!==a||signal.aborted)throw Error('当前页面尚未准备好，请稍后重试')
    if(capturePending)throw Error('正在捕获页面')
    return new Promise((resolve,reject)=>{
      const id=crypto.randomUUID()
      const timer=setTimeout(()=>{if(capturePending?.id===id){capturePending=null;reject(Error('当前页面捕获超时，请重试'))}},8000)
      capturePending={id,timer,resolve,reject}
      capturePort.postMessage({kind:'capture',id,preview})
    })
  }

  function prepare() {
    const seq = ++prepareEpoch
    clearShareCapture()
    stopLive()
    liveConnected = false
    lastLiveData = null
    hasLastLiveData = false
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
        $('#pop-json-helper').hidden = m.source !== 'json'
        $('#error-banner').hidden = ok
        if (!ok) $('#error-msg').textContent = msg
      }

      function send(data) {
        if (sig.aborted || !port) return
        const payload = JSON.stringify(data)
        if (previous !== payload) {
          previous = payload
          lastLiveData = data
          hasLastLiveData = true
          lastTime = new Date().toLocaleTimeString('zh-CN', { hour12: false })
          port.postMessage({ data, at: Date.now() })
          schedulePublish()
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
        if (sig.aborted || (document.hidden && !publisher)) return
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
        lastLiveData = null
        hasLastLiveData = false
        manualRefreshLive = null
        stopLive = () => {}
      }

      window.addEventListener('message', ready, { signal: sig })
      updateUI(true)
      $('#live-capsule-text').textContent = '连接中…'
      const bridge = '<script>(()=>{const ch=new MessageChannel(),callbacks=new Set();let last;window.LivePage=Object.freeze({...window.LivePage,subscribe(fn){callbacks.add(fn);if(last)fn(last.data,last.at);return ()=>callbacks.delete(fn)}});ch.port1.onmessage=e=>{last=e.data;for(const f of callbacks)try{f(last.data,last.at)}catch(err){console.error(err)}};parent.postMessage("' + nonce + '","*",[ch.port2])})()<\/script>'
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
    dlg.setAttribute('aria-label',title)
    dlg.classList.toggle('wide',wide)
    dlg.innerHTML='<div class="head flex"><h2 class="grow">'+esc(title)+'</h2>'+bt('quit','close','','','关闭')+'</div><p>'+esc(desc)+'</p>'+html
    on('#quit',()=>dlg.close())
    if(!dlg.open)dlg.showModal()
    dlg.scrollTop=0
  }
  let backgroundCapable=false
  const shareKey=a=>(a.example?'example:':a.local?'local:':'file:')+a.base
  const shareFor=a=>a&&shares.find(x=>x.key===shareKey(a))
  function updateShareButtons(){
    if(publisher&&!shares.some(x=>x.id===publisher.item.id))stopPublishing()
    $('#share-manage').hidden=!shares.length
    $('#share-manage span').textContent='正在分享 '+shares.length
    $('#share span').textContent=shareFor(version)?'分享中':'分享'
  }
  async function refreshShares(strict=false){
    const seq=++sharesEpoch
    try{
      const result=await apiGet('/livepage-api/shares')
      if(!Array.isArray(result.shares)||!Array.isArray(result.networks))throw Error('分享状态不可用')
      if(seq===sharesEpoch&&!signal.aborted){shares=result.shares;shareNetworks=result.networks;backgroundCapable=result.backgroundVersion===1;updateShareButtons()}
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
  const trashVersionList=files=>'<div class="cat-choice-list trash-confirm-files">'+files.map(name=>'<div class="line">'+esc(name)+'</div>').join('')+'</div>'
  async function confirmRecycle(a){
    const seq=++trashUiEpoch,current=()=>!signal.aborted&&dlg.open&&seq===trashUiEpoch
    box('移至回收站',a.title,'<div id="trash-inspecting"><p>正在核对所有版本…</p><div class="skel-bar" style="width:78%"></div><div class="skel-bar" style="width:52%"></div></div>')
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
          if(page&&!page.local&&page.base===a.base){
            closeViewer(false)
            if(sidebarMode)showSidebarMissing(a.base)
          }else if(!page)render()
          void scan(true)
          notify('已移至回收站，可随时恢复','查看回收站',()=>void showTrash())
        }catch(e){if(!signal.aborted){if(current()&&$('#trash-confirm')){button.disabled=false;button.textContent='移至回收站';const error=$('#trash-error');error.textContent=e.message;error.hidden=false;error.scrollIntoView({block:'nearest'})}else notify(e.message)}}
      })
    }catch(e){if(current()&&$('#trash-inspecting'))box('移至回收站',a.title,'<p class="danger">'+esc(e.message)+'</p>')}
  }
  const trashRecordLabel=record=>{const date=new Date(record.recycledAt);return (Number.isFinite(date.getTime())?date.toLocaleString('zh-CN',{hour12:false})+' · ':'')+'编号 '+record.id.slice(0,8)}
  async function confirmPurge(record,query){
    const seq=++trashUiEpoch,current=()=>!signal.aborted&&dlg.open&&seq===trashUiEpoch
    box('彻底删除','正在核对这条回收记录。','<p id="trash-purge-loading">正在读取版本…</p>')
    try{
      const data=await apiGet('/livepage-api/trash/purge-inspect?id='+encodeURIComponent(record.id))
      if(!current()||!$('#trash-purge-loading'))return
      if(data.id!==record.id||!Array.isArray(data.files)||!data.files.length||!data.files.every(f=>typeof f==='string'&&pattern.test(f)&&f.match(pattern)[1]===data.files[0].match(pattern)[1])||!(/^[a-f0-9]{24}$/.test(data.revision)))throw Error('无法核对回收记录')
      const title=data.files[0].match(pattern)[1]
      box('彻底删除','将永久删除回收站中「'+title+'」的全部 '+data.files.length+' 个版本。',
        '<p class="share-note">'+esc(trashRecordLabel(data))+'</p><p class="danger" role="note"><b>此操作不可恢复。</b> 请确认以下版本不再需要。全局目录中的同名活页和数据文件不会被删除。</p>'+trashVersionList(data.files)+'<p id="trash-purge-error" class="field-error" role="alert" hidden></p><div class="bar"><button id="trash-purge-cancel" class="btn-outline">取消</button><button id="trash-purge-confirm" class="btn-primary" style="background:var(--danger);border-color:var(--danger)">确认彻底删除</button></div>')
      on('#trash-purge-cancel',()=>void showTrash(query))
      on('#trash-purge-confirm',async()=>{
        if(!current())return
        const button=$('#trash-purge-confirm');button.disabled=true;button.textContent='正在删除…'
        const cancel=$('#trash-purge-cancel');cancel.disabled=true
        try{
          const result=await trashPost('purge',{id:record.id,revision:data.revision})
          if(signal.aborted)return
          if(result.id!==record.id||!Array.isArray(result.purged)||result.purged.length!==data.files.length)throw Error('无法确认删除结果，请刷新核对')
          if(current()&&$('#trash-purge-confirm'))void showTrash(query)
          notify('已彻底删除该回收记录')
        }catch(e){if(!signal.aborted){if(current()&&button.isConnected){const error=$('#trash-purge-error');error.textContent=e.message;error.hidden=false;error.scrollIntoView({block:'nearest'});cancel.disabled=false;button.textContent='重新核对';button.disabled=false;button.onclick=()=>void confirmPurge(record,query)}else notify(e.message)}}
      })
    }catch(e){
      if(current()&&$('#trash-purge-loading')){
        box('彻底删除','无法核对回收记录','<p class="danger">'+esc(e.message)+'</p><div class="bar"><button id="trash-purge-back" class="btn-outline">返回回收站</button></div>')
        on('#trash-purge-back',()=>void showTrash(query))
      }
    }
  }
  function trashRow(record, i) {
    const title = record.files[0].match(pattern)[1]
    const date = new Date(record.recycledAt)
    const stamp = Number.isFinite(+date)
      ? date.toLocaleString('zh-CN', { year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hour12:false })
      : '时间未记录'
    return `<article class="trash-row" data-trash-id="${esc(record.id)}">
      <div class="trash-doc">${icon('document', 22)}</div>
      <div>
        <div class="trash-name">${esc(title)}</div>
        <div class="trash-meta">
          <span>${esc(stamp)} 移入</span>
          <button class="trash-toggle" aria-expanded="false" aria-controls="trash-files-${i}">${record.files.length} 个版本 ${icon('downCat',13)}</button>
          <span class="trash-id">编号 ${esc(record.id.slice(0,8))}</span>
        </div>
      </div>
      <div class="trash-actions flex">
        <button id="trash-restore-${i}" class="trash-restore">${icon('history',15)}恢复</button>
        <button id="trash-purge-${i}" class="trash-remove">彻底删除</button>
      </div>
      <div class="trash-files" id="trash-files-${i}" hidden></div>
      <p id="trash-restore-error-${i}" class="field-error" role="alert" hidden></p>
    </article>`
  }
  function renderTrash(records, query) {
    const search = records.length ? `<div class="trash-tools">${icon('search')}
      <input id="trash-search" type="search" aria-label="搜索活页名称或编号" placeholder="搜索活页名称或编号" value="${esc(query)}">
    </div>` : ''
    const empty = `<div class="trash-empty">${icon('trash',36)}<b>回收站为空。</b><span>移入回收站的活页和历史版本会显示在这里。</span></div>`
    box('回收站', records.length ? '恢复活页时，将一并恢复所有历史版本。' : '',
      search + `<div id="trash-list">${records.length ? records.map(trashRow).join('') : empty}
        <div class="trash-empty" id="trash-missing" hidden>${icon('search',30)}<b>没有匹配的活页</b>
          <button class="btn-outline" id="trash-clear">清除搜索</button>
        </div>
      </div>`)
    if (!records.length) return
    const input = $('#trash-search')
    const rows = $$('#trash-list .trash-row')
    const count = document.createElement('span')
    count.className = 'trash-count'
    count.setAttribute('role','status')
    $('#catbox h2').append(count)
    function filter() {
      const term = input.value.trim().toLowerCase()
      let found = 0
      rows.forEach((row, i) => {
        const record = records[i]
        row.hidden = !record.files[0].match(pattern)[1].toLowerCase().includes(term) && !record.id.includes(term)
        if (!row.hidden) found++
      })
      count.textContent = term ? found + ' / ' + records.length : String(records.length)
      $('#trash-missing').hidden = !!found
      $('#trash-list').scrollTop = 0
    }
    input.oninput = filter
    on('#trash-clear', () => { input.value = ''; filter(); input.focus() })
    filter()
    rows.forEach((row, i) => {
      const toggle = row.querySelector('.trash-toggle')
      const files = row.querySelector('.trash-files')
      toggle.onclick = () => {
        if (!files.childElementCount) {
          files.innerHTML = [...records[i].files].reverse().map(name =>
            '<div><b>V' + name.match(pattern)[2] + '</b>' + esc(name) + '</div>').join('')
        }
        files.hidden = !files.hidden
        toggle.setAttribute('aria-expanded', String(!files.hidden))
      }
    })
  }
  async function showTrash(query=''){
    const seq=++trashUiEpoch,current=()=>!signal.aborted&&dlg.open&&seq===trashUiEpoch
    box('回收站','可恢复全部历史版本，也可彻底删除不再需要的记录。','<div id="trash-loading"><p>正在读取回收站…</p><div class="skel-bar" style="width:82%"></div><div class="skel-bar" style="width:56%"></div></div>')
    try{
      const result=await apiGet('/livepage-api/trash')
      if(!current()||!$('#trash-loading'))return
      if(!Array.isArray(result.records))throw Error('回收站记录无效')
      const records=result.records.filter(x=>typeof x.id==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x.id)&&Array.isArray(x.files)&&x.files.length&&x.files.every(f=>typeof f==='string'&&pattern.test(f)))
      records.sort((a,b)=>(Date.parse(b.recycledAt)||0)-(Date.parse(a.recycledAt)||0))
      renderTrash(records,query)
      records.forEach((x,i)=>on('#trash-purge-'+i,()=>void confirmPurge(x,$('#trash-search').value)))
      records.forEach((x,i)=>on('#trash-restore-'+i,async()=>{
        const button=$('#trash-restore-'+i);button.disabled=true
        try{
          const restored=await trashPost('restore',{id:x.id})
          if(signal.aborted)return
          if(!Array.isArray(restored.restored)||!restored.restored.length)throw Error('无法确认恢复结果，请刷新核对')
          scanEpoch++;lastKey='';void scan(true);notify('已恢复活页及历史版本')
          if(current()&&$('#trash-list'))void showTrash($('#trash-search').value)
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
  const shareStateText=x=>x.mode==='background'?(x.status==='revoked'?'来源已变更，需重新分享':x.status==='paused'?'后台同步已暂停':'后台自动同步'):(x.mode==='foreground'?'交互页面 · 跟随本页更新':'交互页面')
  function eligibleScope(a){
    if(!liveConnected||livePaused||!a)return null
    if(a.example&&a.html===sampleHTML){
      const ws=ctx.workspaces?.list?.getSnapshot(),sessions=ctx.sessions?.list?.getSnapshot()
      if(!ws?.items?.length||ws.phase&&ws.phase!=='ready'||sessions?.phase&&sessions.phase!=='ready')return null
      const byId=sessions?.byId||{},items=ws.items
      const active=items.find(w=>w.sessionIds?.some(id=>byId[id]?.retainedBy?.mainView>0))
      const newest=w=>(w.sessionIds||[]).reduce((t,id)=>Math.max(t,byId[id]?.updatedAt||0),Date.parse(w.createdAt)||0)
      const chosen=active||items.reduce((a,b)=>newest(b)>newest(a)?b:a)
      return chosen?.workspaceId?{workspaceId:chosen.workspaceId}:null
    }
    if(a.local||spec(a)?.source!=='json'||!activeTrustKey||revokedKeys.has(activeTrustKey)||readStore(activeTrustKey,false)!==true||!crypto.subtle)return null
    return {html:a.html}
  }
  function publishedData(plan){
    if(plan.workspaceId)return aggregate(plan.sourceSpec,plan.workspaceId)
    return sharePolicy.project(plan.scope,lastLiveData)
  }
  function stateShareSummary(snap){
    if(!snap?.exists)return '当前尚无已保存状态；本页停留期间的新勾选或备注修改会自动同步给访客。'
    const rawKeys=snap.value&&typeof snap.value==='object'&&!Array.isArray(snap.value)?Object.keys(snap.value):[]
    const keys=rawKeys.slice(0,6)
    const keyText=keys.length?'（字段：'+keys.join('、')+(rawKeys.length>6?' 等':'')+'）':''
    return '包含当前已保存状态（'+formatBytes(snap.bytes)+'）'+keyText+'，本页停留期间修改会自动同步给访客；访客端为只读预览，不会改写你的数据。'
  }
  function sharingNotice(plan,offer){
    const {scope,sourceSpec,connected,watchFiles,watchState,canShareState,stateSnap,names,workspaceId}=plan
    let data=''
    if(offer)data=esc(offer.notice)+(offer.preview?'<br>当前公开数值：'+esc(offer.preview):'')
    else if(connected){
      if(scope?.kind==='metrics')data='JSON 仅同步公开数值：'+esc(scope.fields.map(f=>f.label+'（'+f.key+'）').join('、'))+'。'
      else if(sourceSpec.source==='json')data='同步 '+esc(plan.page.base)+'.data.json 的全部数据，包括未展示和后续新增的字段。'
      else data=(workspaceId?'仅工作区「'+esc(plan.workspaceTitle)+'」':'全部工作区')+'未归档会话的汇总数量及指标：'+esc(sourceSpec.fields.join('、'))+'。'
    }else data='不发送实时数据。'
    if(watchFiles)data+='<br><b>原始文件</b> '+(names.length?names.map(esc).join('、'):'当前未导入')+'。后续导入或替换也会同步整份文件，包括隐藏工作表。'
    else data+='<br>不发送本地导入文件。'
    if(canShareState){
      data+='<br><b>页面状态</b> '+(watchState?esc(stateShareSummary(stateSnap)):'不发送已保存状态，访客看到初始视图。')
    }
    const mode=offer?'关闭浏览器后 DSH 仍会同步，直到停止分享或退出 DSH。':
      connected||watchFiles||watchState?'仅在本页打开期间同步，离开后保留最后一次内容。':''
    return '<p class="share-note" id="share-disclosure"><b>完整交互页面</b>　访客可查看和保存 HTML 源码、脚本、隐藏内容和内嵌数据，无法调用本机 Agent。</p>'+
      '<p class="share-note" '+(offer?'id="share-scope"':'id="share-foreground"')+'><b>'+(offer?'后台自动同步':connected||watchFiles||watchState?'跟随本页更新':'分享范围')+'</b>　'+data+'<br>'+mode+'</p>'+
      '<p class="share-note">点「生成分享链接」即同意以上范围。局域网 HTTP 不适合敏感资料。</p>'
  }
  async function backgroundOffer(a){
    const which=eligibleScope(a);if(!which)return null
    const req={key:shareKey(a),name:a.name}
    if(which.html){req.digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(which.html)))].map(x=>x.toString(16).padStart(2,'0')).join('')}
    else req.workspaceId=which.workspaceId
    const offer=(await sharePost('prepare',req)).background
    return offer&&typeof offer.ticket==='string'&&typeof offer.notice==='string'?{...offer,workspaceId:which.workspaceId}:null
  }
  function showShareDetails(item,a) {
    const seq=shareUiEpoch
    box('局域网分享','正在分享 · '+item.title,
      '<p id="share-current" class="share-note">'+esc(shareStateText(item))+' · 已分享'+(item.passwordProtected?' · 需要访问密码':' · 无需密码')+'。停止前请勿转发给无关人员。</p>'+
      '<input id="share-url" class="share-link" readonly aria-label="分享链接" value="'+esc(item.url)+'">'+
      '<div class="bar"><button id="share-copy" class="btn-outline">复制链接</button><button id="share-stop" class="btn-primary">停止分享</button></div>')
    on('#share-copy',()=>copyShare($('#share-url')))
    on('#share-stop',()=>void stopShare(item,$('#share-stop'),()=>{if(seq===shareUiEpoch&&dlg.open&&$('#share-current')&&version===a)void showShareDialog(a)}))
  }
  async function showShareDialog(a){
    if(agentBridge&&!window.confirm("当前视图可能包含 AI 结果，分享后对方也能看到。继续分享吗？"))return
    if(!a||signal.aborted)return
    closePopovers()
    if(sourceOpen){
      setSourceView(false)
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      if(!a||version!==a||signal.aborted)return
    }
    const seq=++shareUiEpoch, current=()=>seq===shareUiEpoch&&!signal.aborted&&dlg.open&&version===a
    box('局域网分享',a.title,'<div id="share-loading"><p>正在读取本机分享服务…</p><div class="skel-bar" style="width:74%"></div><div class="skel-bar" style="width:48%"></div></div>')
    let state
    try{state=await refreshShares(true)}catch(e){
      if(current()&&$('#share-loading'))box('局域网分享',a.title,'<p class="danger">无法连接分享服务：'+esc(e.message)+'</p>')
      return
    }
    if(!current()||!$('#share-loading'))return
    const existing=state.shares.find(x=>x.key===shareKey(a))
    if(existing){showShareDetails(existing,a);return}
    const available=state.networks.length>0
    const sourceSpec=spec(a)
    let offer=null
    if(available&&state.backgroundVersion===1)try{offer=await backgroundOffer(a)}catch{}
    if(!current()||!$('#share-loading'))return
    const scope=sharePolicy.foreground(a.html)
    const connected=liveConnected&&!livePaused
    const workspaceId=!offer&&eligibleScope(a)?.workspaceId
    const workspaceTitle=workspaceId&&(ctx.workspaces.list.getSnapshot().items.find(w=>w.workspaceId===workspaceId)?.title||workspaceId)
    const plan={page:a,scope,sourceSpec,connected,workspaceId,workspaceTitle,epoch:prepareEpoch}
    try{
      if(scope?.kind==='invalid')throw Error('分享声明无效，请检查数据源和公开字段后重试。')
      if(!offer&&available){
        if(connected&&a.example&&a.html===sampleHTML&&!workspaceId)throw Error('暂时无法确认统计所属的工作区，请稍后重试。')
        if(connected&&!hasLastLiveData)throw Error('尚未收到实时数据，请在数据加载后重新分享。')
        const [preview,stateSnap]=await Promise.all([captureView(a,true),stateBridge?stateBridge.ready():Promise.resolve({exists:false,value:null,updatedAt:null,bytes:0})])
        if(!current()||!$('#share-loading'))return
        plan.port=preview.port
        plan.revision=preview.revision
        plan.names=preview.names
        plan.watchFiles=scope?.kind!=='metrics'&&!!preview.hasFileInput
        const usesStateApi=!a.example&&/\bLivePage\b/.test(a.html)&&/\bstate\b/.test(a.html)
        plan.stateSnap=stateSnap
        plan.canShareState=scope?.kind!=='metrics'&&!!stateBridge&&(stateSnap.exists||usesStateApi)
        plan.watchState=plan.canShareState&&stateSnap.exists
      }
    }catch(e){
      if(current()&&$('#share-loading'))box('局域网分享',a.title,'<p class="danger">'+esc(e.message)+'</p>')
      return
    }
    const stateOptHtml=plan.canShareState?'<label class="share-option" for="share-include-state"><input id="share-include-state" type="checkbox"'+(plan.watchState?' checked':'')+'><span>包含当前已保存的状态（勾选、备注等'+(plan.stateSnap.exists?'，'+formatBytes(plan.stateSnap.bytes):'')+'）</span></label>':''
    box('局域网分享',a.title,
      '<div id="share-notice-box">'+sharingNotice(plan,offer)+'</div>'+
      stateOptHtml+
      '<label for="share-password">访问密码（可选）</label><input id="share-password" type="password" maxlength="128" placeholder="留空则无需密码" autocomplete="new-password" aria-describedby="share-password-error"><p id="share-password-error" class="field-error" role="alert" hidden></p>'+
      (!available?'<p class="danger">未发现可用的局域网地址。</p>':'')+
      '<div class="bar"><button id="share-start" class="btn-primary" '+(!available?'disabled':'')+'>生成分享链接</button></div>')
    const stateCheck=$('#share-include-state')
    if(stateCheck){
      stateCheck.onchange=()=>{
        plan.watchState=stateCheck.checked
        const boxEl=$('#share-notice-box')
        if(boxEl)boxEl.innerHTML=sharingNotice(plan,offer)
      }
    }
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
        let files=[],port,dynamic=false
        const checkPlan=()=>{
          if((workspaceId&&eligibleScope(a)?.workspaceId!==workspaceId)||prepareEpoch!==plan.epoch||connected!==(liveConnected&&!livePaused)||(!offer&&plan.port!==capturePort))
            throw Error('数据授权已变化，请重新打开分享框')
        }
        checkPlan()
        const theme=el.hasAttribute('data-night')?'dark':'light'
        if(offer){
          const scope=eligibleScope(a)
          if(!scope||scope.workspaceId!==offer.workspaceId)throw Error('本页数据授权或工作区已改变，请关闭并重新打开分享框')
        }else{
          const cap=await captureView(a)
          if(!current())return
          checkPlan()
          if(cap.revision!==plan.revision||cap.port!==plan.port)throw Error('导入文件已变化，请重新打开分享框核对')
          files=cap.files||[]
          port=cap.port
          dynamic=connected||plan.watchFiles||plan.watchState
        }
        input.value=''
        const req={key:shareKey(a),name:a.name,title:a.title,password,theme}
        if(offer)req.backgroundTicket=offer.ticket
        else {
          req.html=a.html
          if(connected)req.data=publishedData(plan)
          if(plan.watchFiles)req.files=files
          if(plan.watchState){
            const latestSnap=stateBridge?stateBridge.snapshot():{exists:false,value:null}
            req.pageState=latestSnap.exists?latestSnap.value:null
          }
          if(dynamic)req.dynamic=true
        }
        const response=await sharePost('start',req)
        const item=response.share
        if(dynamic&&version===a&&capturePort===port){
          publisher={...plan,item,port}
          if(plan.watchFiles)port.postMessage({kind:'watch-files',enabled:true})
        }
        sharesEpoch++
        shares=[...shares.filter(x=>x.key!==item.key),item];updateShareButtons()
        if(current()&&$('#share-start'))showShareDetails(item,a)
        else notify('局域网分享已启动，可在分享管理中停止')
      }catch(e){if(current()&&$('#share-start')===button){button.disabled=false;button.textContent='生成分享链接';showPasswordError(e.message)}void refreshShares()}
    })
  }
  async function showShareManager(){
    const seq=++shareUiEpoch
    box('局域网分享管理','查看并停止正在运行的本机分享服务。','<div id="share-loading"><p>正在读取本机分享服务…</p><div class="skel-bar" style="width:74%"></div><div class="skel-bar" style="width:48%"></div></div>')
    try{
      const state=await refreshShares(true)
      if(signal.aborted||seq!==shareUiEpoch||!dlg.open||!$('#share-loading'))return
      box('局域网分享管理','停止后链接立即失效。已保存的内容无法收回。',
        state.shares.map((x,i)=>'<div class="share-entry"><b>'+esc(x.title)+'</b><p class="share-note">'+esc(x.name)+' · '+esc(shareStateText(x))+(x.passwordProtected?' · 需要密码':'')+'</p><input readonly class="share-link" id="share-link-'+i+'" value="'+esc(x.url)+'"><div class="bar"><button id="share-cp-'+i+'" class="btn-outline">复制链接</button><button id="share-off-'+i+'" class="btn-outline">停止分享</button></div></div>').join('')||'<p>当前没有正在分享的活页。</p>')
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
      return Number(!!meta(b).star) - Number(!!meta(a).star) || Number(!!spec(b)) - Number(!!spec(a)) || b.n - a.n || a.title.localeCompare(b.title, 'zh')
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

      const isFresh = freshBases.has(a.base)

      return `<article tabindex="0" class="card${starred ? ' starred' : ''}" data-i="${i}">
        <div class="cover">
          <iframe tabindex="-1" loading="lazy" sandbox="" referrerpolicy="no-referrer" title="${esc(a.title)} 预览"></iframe>
          ${sp || isFresh ? `<div class="cover-badges">${sp ? `<span class="live-badge"><i></i>${esc(sp.shortLabel)}</span>` : ''}${isFresh ? '<span class="fresh-badge">刚更新</span>' : ''}</div>` : ''}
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
      const c = forItem(a)
      const cv = card.querySelector('.cover')
      const iframe = cv.querySelector('iframe')
      if (!sidebarMode) {
        resizeObs.observe(cv)
        iframe.onload = () => iframe.classList.add('ready')
        iframe.srcdoc = sandbox(a.example ? exampleCover(a) : a.html, true, a.example ? null : { title: a.title, cat: c.name, color: c.color, n: a.n })
      }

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

  function formatBytes(n) {
    if (n < 1024) return `${n} B`
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KiB`
    return `${(n / (1024 * 1024)).toFixed(2)} MiB`
  }

  function countLines(text) {
    if (!text) return 0
    const end = text.endsWith('\n') ? text.length - 1 : text.length
    if (end <= 0) return 1
    let count = 1, idx = 0
    while ((idx = text.indexOf('\n', idx)) !== -1 && idx < end) {
      count++
      idx++
    }
    return count
  }

  function buildGutter(n) {
    if (n <= 0) return ''
    const out = new Array(n)
    for (let i = 0; i < n; i++) out[i] = String(i + 1)
    return out.join('\n')
  }

  function resetSourceCopyBtn() {
    clearTimeout(sourceCopyTimer)
    const btn = $('#source-copy')
    if (btn) btn.innerHTML = `${icon('copy', 14)}<span>复制源码</span>`
  }

  function prevVersionEntry() {
    if (!page?.versions || page.versions.length < 2 || !version) return null
    const idx = page.versions.findIndex(v => v.n === version.n)
    return idx >= 0 && idx + 1 < page.versions.length ? page.versions[idx + 1] : null
  }

  function computeLineDiff(oldText, newText) {
    const a = String(oldText || '').split('\n'), b = String(newText || '').split('\n')
    if (a.length * b.length > 2_500_000) return null
    const n = a.length, m = b.length
    let start = 0
    while (start < n && start < m && a[start] === b[start]) start++
    let endA = n - 1, endB = m - 1
    while (endA >= start && endB >= start && a[endA] === b[endB]) { endA--; endB-- }
    const midA = a.slice(start, endA + 1), midB = b.slice(start, endB + 1)
    const rows = []
    for (let i = 0; i < start; i++) rows.push({ t: 'eq', o: i + 1, n: i + 1, s: a[i] })
    const r = midA.length, c = midB.length
    if (r * c <= 1_200_000) {
      const dp = Array.from({ length: r + 1 }, () => new Uint32Array(c + 1))
      for (let i = r - 1; i >= 0; i--) {
        for (let j = c - 1; j >= 0; j--) {
          dp[i][j] = midA[i] === midB[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
        }
      }
      let i = 0, j = 0
      while (i < r && j < c) {
        if (midA[i] === midB[j]) { rows.push({ t: 'eq', o: start + i + 1, n: start + j + 1, s: midA[i] }); i++; j++ }
        else if (dp[i + 1][j] >= dp[i][j + 1]) { rows.push({ t: 'del', o: start + i + 1, n: '', s: midA[i] }); i++ }
        else { rows.push({ t: 'add', o: '', n: start + j + 1, s: midB[j] }); j++ }
      }
      while (i < r) { rows.push({ t: 'del', o: start + i + 1, n: '', s: midA[i] }); i++ }
      while (j < c) { rows.push({ t: 'add', o: '', n: start + j + 1, s: midB[j] }); j++ }
    } else {
      for (let i = 0; i < r; i++) rows.push({ t: 'del', o: start + i + 1, n: '', s: midA[i] })
      for (let j = 0; j < c; j++) rows.push({ t: 'add', o: '', n: start + j + 1, s: midB[j] })
    }
    for (let k = 0; k < n - 1 - endA; k++) {
      rows.push({ t: 'eq', o: endA + 2 + k, n: endB + 2 + k, s: a[endA + 1 + k] })
    }
    return rows
  }

  async function renderSourceDiff(prev) {
    const view = $('#source-diff-view')
    const curVer = version
    view.innerHTML = '<div class="diff-empty">正在加载上一版 V' + prev.n + ' 进行对比…</div>'
    try {
      const cacheKey = `${page.base}:${prev.n}->${curVer.n}`
      let prevHtml = diffCache.get(prev.name)
      if (typeof prevHtml !== 'string') {
        const loaded = await load(prev)
        prevHtml = loaded.html
        diffCache.set(prev.name, prevHtml)
      }
      if (!sourceOpen || !sourceDiff || version !== curVer || signal.aborted) return
      const rows = computeLineDiff(prevHtml, curVer.html)
      if (!rows) {
        view.innerHTML = '<div class="diff-empty">文件行数过大，暂不支持浏览器端逐行对比，请复制或导出查看。</div>'
        return
      }
      let adds = 0, dels = 0
      const changedIdx = new Set()
      rows.forEach((r, idx) => {
        if (r.t === 'add') adds++
        if (r.t === 'del') dels++
        if (r.t !== 'eq') for (let k = Math.max(0, idx - 3); k <= Math.min(rows.length - 1, idx + 3); k++) changedIdx.add(k)
      })
      $('#source-stats').textContent = `对比 V${prev.n} → V${curVer.n} · +${adds} / -${dels} 行`
      if (!adds && !dels) {
        view.innerHTML = '<div class="diff-empty">与 V' + prev.n + ' 源码内容完全一致。</div>'
        return
      }
      let lastShown = -1
      const out = []
      rows.forEach((r, idx) => {
        if (!changedIdx.has(idx)) return
        if (lastShown >= 0 && idx > lastShown + 1) out.push('<div class="diff-line"><span class="dln">…</span><span class="dln">…</span><span class="dmk"></span><span style="color:var(--muted)">省略 ' + (idx - lastShown - 1) + ' 行未改动内容</span></div>')
        lastShown = idx
        const mk = r.t === 'add' ? '+' : r.t === 'del' ? '-' : ' '
        out.push('<div class="diff-line ' + (r.t === 'eq' ? '' : r.t) + '"><span class="dln">' + r.o + '</span><span class="dln">' + r.n + '</span><span class="dmk">' + mk + '</span><span>' + esc(r.s) + '</span></div>')
      })
      view.innerHTML = out.join('')
    } catch {
      if (sourceOpen && sourceDiff && version === curVer && !signal.aborted) {
        view.innerHTML = '<div class="diff-empty">无法读取上一版本进行对比。</div>'
      }
    }
  }

  function renderSourceView() {
    if (!version || !sourceOpen) return
    const html = String(version.html ?? '')
    const bytes = new TextEncoder().encode(html).length
    const totalLines = countLines(html)
    const prev = prevVersionEntry()
    if (!prev) sourceDiff = false
    const diffBtn = $('#source-diff')
    diffBtn.hidden = !prev
    if (prev) {
      diffBtn.textContent = sourceDiff ? `返回纯源码` : `对比 V${prev.n}`
      diffBtn.classList.toggle('active', sourceDiff)
      diffBtn.setAttribute('aria-pressed', String(sourceDiff))
    }
    $('#source-filename').textContent = version.name
    $('#source-stats').textContent = `${totalLines} 行 · ${formatBytes(bytes)}`
    $('#source-scroll').hidden = sourceDiff
    $('#source-diff-view').hidden = !sourceDiff
    $('#source-wrap').hidden = sourceDiff
    if (sourceDiff && prev) {
      $('#source-trunc-bar').hidden = true
      void renderSourceDiff(prev)
      return
    }
    const truncated = !sourceExpanded && html.length > SOURCE_PREVIEW_LIMIT
    const shown = truncated ? html.slice(0, SOURCE_PREVIEW_LIMIT) : html
    const shownLines = truncated ? countLines(shown) : totalLines
    $('#source-trunc-bar').hidden = !truncated
    if (truncated) {
      $('#source-trunc-msg').textContent = `文件较大（${formatBytes(bytes)}），当前预览前 512K 字符；复制源码会复制完整 HTML。`
    }
    $('#source-code').textContent = shown
    const hideGutter = sourceWrap || shownLines > SOURCE_GUTTER_MAX_LINES
    $('#source-gutter').hidden = hideGutter
    $('#source-gutter').textContent = hideGutter ? '' : buildGutter(shownLines)
    $('#source-scroll').classList.toggle('wrap', sourceWrap)
    $('#source-wrap').classList.toggle('active', sourceWrap)
    $('#source-wrap').setAttribute('aria-pressed', String(sourceWrap))
  }

  function setSourceView(open) {
    sourceOpen = !!open
    if (!sourceOpen) {
      sourceExpanded = false
      sourceDiff = false
      $('#source-code').textContent = ''
      $('#source-gutter').textContent = ''
      $('#source-diff-view').innerHTML = ''
      $('#source-trunc-bar').hidden = true
      resetSourceCopyBtn()
    }
    $('#canvas').hidden = sourceOpen
    if(!sourceOpen&&publisher?.dirty)schedulePublish()
    $('#source-view').hidden = !sourceOpen
    const toggle = $('#source-toggle')
    toggle.classList.toggle('active', sourceOpen)
    toggle.setAttribute('aria-pressed', String(sourceOpen))
    const tip = sourceOpen ? '返回页面预览' : '查看 HTML 源码'
    toggle.title = tip
    toggle.setAttribute('aria-label', tip)
    $('#wide').disabled = sourceOpen
    $('#narrow').disabled = sourceOpen
    $('#run').disabled = sourceOpen
    if (sourceOpen) {
      renderSourceView()
      $('#source-scroll').scrollTop = 0
      $('#source-scroll').scrollLeft = 0
    }
  }

  async function copyText(text) {
    if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(text); return true } catch {}
    }
    const prev = document.activeElement
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;pointer-events:none'
    document.body.append(ta)
    try {
      ta.focus({ preventScroll: true })
      ta.select()
      ta.setSelectionRange(0, text.length)
      return !!document.execCommand?.('copy')
    } catch {
      return false
    } finally {
      ta.remove()
      if (prev && typeof prev.focus === 'function') prev.focus({ preventScroll: true })
    }
  }

  async function copyHtmlSource(triggerBtn = null) {
    if (!version || typeof version.html !== 'string') return
    const html = version.html
    const ok = await copyText(html)
    if (signal.aborted) return
    if (!ok) {
      notify('复制失败，请手动选中源码或使用导出 HTML')
      return
    }
    const bytes = new TextEncoder().encode(html).length
    notify(`已复制 HTML 源码（${formatBytes(bytes)}）`)
    if (triggerBtn && triggerBtn === $('#source-copy') && sourceOpen) {
      clearTimeout(sourceCopyTimer)
      triggerBtn.innerHTML = `${icon('check', 14)}<span>已复制</span>`
      sourceCopyTimer = setTimeout(resetSourceCopyBtn, 1800)
    }
  }

  const weekly=weeklyPanel({
    ctx,$,$$,on,esc,icon,apiUrl,copyText,notify,readStore,writeStore,storage,signal,
    onOpenWeekly(target) {
      const sample = local.find(x => x.example && x.html === sampleHTML) || sampleItem()
      if (!page || !(page.example && page.html === sampleHTML)) openPage(sample)
      weekly.focus(target)
    },
    onSavedLivepage(baseName, ver) {
      scanEpoch++; lastKey = ''
      void scan(true)
      notify(`已另存为活页「${baseName}」V${ver || 1}`, '立即打开', async () => {
        await scan(true)
        const target = catalog.find(x => x.base === baseName)
        if (target) openPage(target)
      })
    },
  })
  function showSidebarMissing(baseName) {
    stopLive()
    closePopovers()
    setSourceView(false)
    sidebarMissingBase = baseName || ''
    page = null
    version = null
    autoUpdatePrevVer = null
    $('#page').srcdoc = ''
    $('#lib').hidden = true
    $('#viewer').hidden = true
    $('#sidebar-missing').hidden = false
    $('#sidebar-missing-msg').textContent = baseName ? `活页「${baseName}」已移至回收站或不存在。` : '该活页已移至回收站或不存在。'
    options?.onStateChange?.(baseName ? { base: baseName, version: null, title: baseName, followLatest: true } : null)
  }

  function renderAutoUpdateBanner() {
    const bar = $('#auto-update-banner')
    if (!bar) return
    if (!sidebarMode || !page || !autoUpdatePrevVer || !version) {
      bar.hidden = true
      return
    }
    bar.hidden = false
    $('#auto-update-msg').textContent = `已自动更新到 V${version.n}`
    const revBtn = $('#auto-update-revert')
    const hasPrev = (page.versions || []).some(v => v.n === autoUpdatePrevVer)
    revBtn.hidden = !hasPrev
    if (hasPrev) revBtn.textContent = `回看 V${autoUpdatePrevVer}`
  }

  function renderSidebarSwitcher(queryText = '') {
    const listEl = $('#sb-switch-list')
    if (!listEl) return
    const kw = String(queryText || '').trim().toLowerCase()
    const all = [...local, ...catalog].filter(a => !kw || (a.title + ' ' + a.base + ' ' + forItem(a).name).toLowerCase().includes(kw))
    all.sort((a, b) => (meta(b).time || 0) - (meta(a).time || 0) || b.n - a.n || a.title.localeCompare(b.title, 'zh'))
    listEl.innerHTML = (all.length
      ? all.map((a, i) => `<button type="button" class="cat-more-item${page && a.base === page.base ? ' selected' : ''}" data-sb-pick="${i}">${dot(forItem(a))}<span class="clip">${esc(a.title)}</span><small>V${a.n}</small></button>`).join('')
      : '<div style="padding:8px 10px;font-size:12px;color:var(--muted)">没有匹配的活页</div>'
    ) + '<div class="menu-sep"></div><button type="button" class="cat-more-item" data-sb-all="1"><span>查看全部活页列表</span></button>'
    listEl.querySelectorAll('[data-sb-pick]').forEach(btn => {
      btn.onclick = () => {
        closePopovers()
        autoUpdatePrevVer = null
        followLatest = true
        openPage(all[+btn.dataset.sbPick])
      }
    })
    const allBtn = listEl.querySelector('[data-sb-all]')
    if (allBtn) allBtn.onclick = () => {
      closePopovers()
      closeViewer(true)
    }
  }

  async function openTargetBySpec(target) {
    if (!target?.base) return false
    const all = [...local, ...catalog]
    const found = all.find(a => a.base === target.base)
    if (!found) return false
    autoUpdatePrevVer = target.fromAutoOpen && target.prevVersion && target.prevVersion < (target.version || found.n) ? target.prevVersion : null
    openPage(found)
    if (target.version && target.version !== found.n && Array.isArray(found.versions)) {
      const idx = found.versions.findIndex(v => v.n === target.version)
      if (idx > 0) {
        try {
          const loaded = await load(found.versions[idx])
          if (!signal.aborted && page && page.base === found.base) {
            version = loaded
            $('#versions').selectedIndex = idx
            followLatest = false
            runPage()
          }
        } catch {}
      }
    }
    return true
  }

  async function resolvePendingTarget() {
    const target = pendingTarget
    if (!target?.base) return
    pendingTarget = null
    if (await openTargetBySpec(target)) return
    if (sidebarMode) showSidebarMissing(target.base)
  }

  async function refreshCurrentSidebarPage(updatedItem) {
    if (!sidebarMode || !page || page.local || !updatedItem || updatedItem.base !== page.base) return
    try {
      const res = await apiGet('/livepage-api/list')
      if (signal.aborted || !page || page.base !== updatedItem.base) return
      const versions = (res.entries || [])
        .filter(f => f && typeof f.name === 'string' && pattern.test(f.name))
        .map(f => { const m = f.name.match(pattern); return { name: f.name, base: m[1], n: +m[2], size: f.size } })
        .filter(f => f.base === page.base && f.size <= fileLimits.htmlBytes)
        .sort((a, b) => b.n - a.n)
      if (!versions.length) {
        showSidebarMissing(page.base)
        return
      }
      const latestItem = versions[0]
      const prevN = version?.n ?? page.n
      const loadedLatest = await load(latestItem)
      if (signal.aborted || !page || page.base !== updatedItem.base) return
      const nextPage = { ...loadedLatest, versions, createdAt: page.createdAt }
      const cIdx = catalog.findIndex(x => x.base === page.base)
      if (cIdx >= 0) catalog[cIdx] = nextPage
      else catalog.unshift(nextPage)
      page = nextPage
      if (followLatest) {
        if (latestItem.n > prevN) autoUpdatePrevVer = prevN
        version = nextPage
        $('#versions').innerHTML = versions.map((t, idx) => `<option value="${t.n}">V${t.n}${idx === 0 && versions.length > 1 ? ' · 最新' : ''}${t.size ? ' · ' + formatBytes(t.size) : ''}</option>`).join('')
        $('#versions').hidden = versions.length <= 1
        $('#versions').selectedIndex = 0
        runPage()
      } else {
        const curIdx = versions.findIndex(v => v.n === prevN)
        $('#versions').innerHTML = versions.map((t, idx) => `<option value="${t.n}">V${t.n}${idx === 0 && versions.length > 1 ? ' · 最新' : ''}${t.size ? ' · ' + formatBytes(t.size) : ''}</option>`).join('')
        $('#versions').hidden = versions.length <= 1
        if (curIdx >= 0) $('#versions').selectedIndex = curIdx
        const latestN = versions[0].n
        $('#history-banner').hidden = !(prevN < latestN)
        if (prevN < latestN) $('#history-msg').textContent = `当前正在查看历史版本 V${prevN}（最新为 V${latestN}）`
      }
    } catch {}
  }

  function openPage(a) {
    sidebarMissingBase = null
    $('#sidebar-missing').hidden = true
    freshBases.delete(a.base)
    weekly.open(a.example && a.html===sampleHTML)
    livePaused = false
    activeTrustKey = null
    sessionGrant = null
    page = { ...a }
    version = a
    followLatest = true
    setSourceView(false)
    $('#lib').hidden = true
    $('#viewer').hidden = false
    el.scrollTop = 0
    prefs[itemKey(a)] = { ...meta(a), time: Date.now() }
    writeStore(storage + 'prefs', prefs)
    const versions = a.versions || [a]
    $('#versions').innerHTML = versions.map((t, idx) => `<option value="${t.n}">V${t.n}${idx === 0 && versions.length > 1 ? ' · 最新' : ''}${t.size ? ' · ' + formatBytes(t.size) : ''}</option>`).join('')
    $('#versions').hidden = versions.length <= 1
    $('#menu-copy').hidden = !!a.local
    $('#menu-remove-label').textContent = a.example?'隐藏示例':a.local ? '移除本地导入' : '移至回收站'
    $('#edit').disabled = !!a.local
    $('#edit').hidden = !!a.local
    const openSbBtn = $('#open-sidebar')
    if (openSbBtn) openSbBtn.hidden = sidebarMode || !!a.local || !livepageSidebar.isAvailable()
    $('#page').setAttribute('allow', a.example && a.html === guideHTML ? 'clipboard-write; fullscreen' : 'clipboard-write')
    runPage()
  }

  function runPage() {updateLabel()
    updateShareButtons()
    void refreshShares()
    prepare()
    $('#title').textContent = version.title
    const sbLabel = $('#sb-switch-label')
    if (sbLabel) sbLabel.textContent = version.title
    const latestN = page.versions?.[0]?.n ?? page.n
    const isOld = version.n < latestN
    followLatest = !isOld
    if (isOld) autoUpdatePrevVer = null
    renderAutoUpdateBanner()
    $('#history-banner').hidden = !isOld
    if (isOld) $('#history-msg').textContent = `当前正在查看历史版本 V${version.n}（最新为 V${latestN}）`
    $('#edit').querySelector('span').textContent = sidebarMode ? '改此页' : (isOld ? `基于 V${version.n} 修改` : '在 DSH 中修改')
    $('#edit').title = page.local
      ? '仅全局活页文件支持在 DSH 会话中修改'
      : (sidebarMode ? `将修改 ${version.name} 的指令填入当前会话` : `在新会话中修改 ${version.name}`)
    const mSrc = $('#menu-source-label')
    if (mSrc) mSrc.textContent = sourceOpen ? '返回页面预览' : '查看 HTML 源码'
    if (sidebarMode) {
      options?.onStateChange?.({ base: page.base, version: version.n, title: version.title, followLatest })
    }
    const fullFile = storeDir ? storeDir.replace(/[\\/]+$/, '') + '/' + version.name : version.name
    const pathText = page.example ? '示例活页' : page.local ? `本机浏览器导入 · ${version.name}` : fullFile
    const extra = page.example ? (page.base === GUIDE_BASE ? '六个可试玩模板、创建指令及使用指南，隐藏示例不影响全局目录文件。' : '统计未归档会话的文本变更。工作汇报由插件单独提供，不包含在导出或分享的统计页中，隐藏示例不影响全局目录文件。') : page.local ? '仅存在当前浏览器，未写入全局目录。' : '修改将打开 DSH 会话；移至回收站可在当前页面确认并恢复。'
    $('#file-info-pop').textContent = `${pathText}。${extra}`
    resetSourceCopyBtn()
    if (sourceOpen) {
      sourceExpanded = false
      renderSourceView()
      $('#source-scroll').scrollTop = 0
      $('#source-scroll').scrollLeft = 0
    }
  }

  function closeViewer(rescan = true) {
    if ($('#weekly').dataset.dirty && !window.confirm('汇报有未保存的更改，确定放弃并返回列表？')) return
    weekly.close()
    setSourceView(false)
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
    autoUpdatePrevVer = null
    sidebarMissingBase = null
    $('#sidebar-missing').hidden = true
    $('#auto-update-banner').hidden = true
    $('#page').srcdoc = ''
    $('#viewer').hidden = true
    $('#lib').hidden = false
    if (sidebarMode) options?.onStateChange?.(null)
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
  on('#full', () => $(sourceOpen ? '.source-shell' : '.frame-shell').requestFullscreen().catch(() => notify('当前环境不支持全屏')))
  on('#source-toggle', () => { closePopovers(); setSourceView(!sourceOpen); const m = $('#menu-source-label'); if (m) m.textContent = sourceOpen ? '返回页面预览' : '查看 HTML 源码' })
  on('#source-close', () => { setSourceView(false); const m = $('#menu-source-label'); if (m) m.textContent = '查看 HTML 源码' })
  on('#sb-switch-btn', e => {
    e.stopPropagation()
    const pop = $('#sb-switch-pop')
    const willOpen = pop.hidden
    closePopovers()
    pop.hidden = !willOpen
    $('#sb-switch-btn').setAttribute('aria-expanded', String(willOpen))
    if (willOpen) {
      $('#sb-switch-q').value = ''
      renderSidebarSwitcher('')
      setTimeout(() => $('#sb-switch-q')?.focus(), 10)
    }
  })
  const sbQ = $('#sb-switch-q')
  if (sbQ) sbQ.oninput = () => renderSidebarSwitcher(sbQ.value)
  on('#sb-open-main', () => {
    if (!page) return
    livepageSidebar.openInMainPanel(page.base, version?.n)
  })
  on('#open-sidebar', async () => {
    if (!page) return
    const ok = await livepageSidebar.openInSidebar(page.base, { version: version?.n })
    if (!ok) notify('请先在 DSH 打开或新建一个会话，再从侧边栏查看')
  })
  on('#menu-mobile', () => {
    closePopovers()
    sidebarMobile = !sidebarMobile
    $('#canvas').classList.toggle('mobile-mode', sidebarMobile)
    $('#wide').classList.toggle('active', !sidebarMobile)
    $('#narrow').classList.toggle('active', sidebarMobile)
    $('#menu-mobile-label').textContent = (sidebarMobile ? '✓ ' : '') + '手机宽度预览 (390px)'
  })
  on('#menu-source', () => {
    closePopovers()
    setSourceView(!sourceOpen)
    $('#menu-source-label').textContent = sourceOpen ? '返回页面预览' : '查看 HTML 源码'
  })
  on('#menu-share', () => {
    closePopovers()
    $('#share')?.click()
  })
  on('#auto-update-dismiss', () => {
    autoUpdatePrevVer = null
    renderAutoUpdateBanner()
  })
  on('#auto-update-revert', () => {
    if (!page || !autoUpdatePrevVer) return
    const idx = (page.versions || []).findIndex(v => v.n === autoUpdatePrevVer)
    autoUpdatePrevVer = null
    renderAutoUpdateBanner()
    if (idx >= 0) {
      $('#versions').selectedIndex = idx
      $('#versions').dispatchEvent(new Event('change'))
    }
  })
  on('#sidebar-pick-other', () => {
    sidebarMissingBase = null
    $('#sidebar-missing').hidden = true
    closeViewer(true)
  })
  on('#source-diff', () => { sourceDiff = !sourceDiff; renderSourceView() })
  on('#source-wrap', () => { sourceWrap = !sourceWrap; renderSourceView() })
  on('#source-copy', () => void copyHtmlSource($('#source-copy')))
  on('#source-show-all', () => { sourceExpanded = true; renderSourceView() })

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
  on('#pop-copy-json-path', async () => {
    if (!version) return
    const p = (storeDir ? storeDir.replace(/[\\/]+$/, '') : '~/.dsh/livepages') + '/' + version.base + '.data.json'
    notify((await copyText(p)) ? '已复制数据文件路径' : p)
  })
  on('#pop-copy-json-node', async () => {
    if (!version) return
    const f = (storeDir ? storeDir.replace(/[\\/]+$/, '') : '~/.dsh/livepages') + '/' + version.base + '.data.json'
    const script = `import fs from 'node:fs'\nconst file = ${JSON.stringify(f)}\nconst data = { updatedAt: new Date().toISOString() }\nfs.writeFileSync(file + '.tmp', JSON.stringify(data, null, 2))\nfs.renameSync(file + '.tmp', file)\n`
    notify((await copyText(script)) ? '已复制 Node.js 原子写入脚本' : '复制失败')
  })
  on('#pop-copy-json-sh', async () => {
    if (!version) return
    const base = version.base
    const script = `DIR="\${LIVEPAGE_DIR:-\${DSH_HOME:-$HOME/.dsh}/livepages}"\nmkdir -p "$DIR"\ncat <<'EOF' > "$DIR/${base}.data.json.tmp"\n{"updatedAt":"$(date -Iseconds)"}\nEOF\nmv "$DIR/${base}.data.json.tmp" "$DIR/${base}.data.json"\n`
    notify((await copyText(script)) ? '已复制 Shell 原子写入脚本' : '复制失败')
  })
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
  on('#menu-copy-html', () => {
    closePopovers()
    void copyHtmlSource()
  })
  on('#menu-copy', async () => {
    closePopovers()
    const p = storeDir ? storeDir.replace(/[\\/]+$/, '') + '/' + version.name : version.name
    try { await navigator.clipboard.writeText(p); notify(`已复制路径：${p}`) }
    catch { notify(`文件路径：${p}`) }
  })
  on('#menu-clear-state', async () => {
    closePopovers()
    if (!stateBridge || !stateBridge.snapshot().exists) return
    if (!window.confirm('确定清除此活页已保存的状态（如勾选记录、备注等）？清除后页面将恢复为初始状态。')) return
    try {
      await stateBridge.clearFromHost()
      if (!publisher) runPage()
      notify('已清除此活页的已保存状态')
    } catch (e) {
      notify(e?.message || '清除已保存状态失败')
    }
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
    if (!e.target.closest('.menu-wrap') && !e.target.closest('.live-capsule-wrap') && !e.target.closest('.cat-more-wrap') && !e.target.closest('.search-wrap') && !e.target.closest('.sb-switch-wrap')) closePopovers()
  }, {signal})

  async function startWithPrompt(promptText) {
    if (pending) return
    pending = true
    $('#create').disabled = true
    try {
      await newChat(ctx, undefined, promptText, signal)
    } catch (e) {
      if (!signal.aborted) notify('新建会话失败 · ' + e.message)
    } finally {
      pending = false
      if (!signal.aborted) $('#create').disabled = false
    }
  }

  async function start(edit = false, target = page, ver = version) {
    if (pending || (edit && !target)) return
    pending = true
    $('#create').disabled = true
    try {
      const prompt = edit
        ? `/livepage 活页统一存放在全局目录。请用 manage.mjs 修改全局活页「${target.base}」（查看版本 ${(ver || target).name}）。先 inspect 核对最新版本，读取所选版本作为修改基线，用 update 保留旧版本。若有 LivePage.agent.run，同步修改界面、筛选、输入和固定指令，保留每次运行的宿主确认。`
        : '/livepage 我想创建一个活页，关于 '
      const names=db.groups.map(c=>JSON.stringify(c.name))
      const hint=!edit||!names.length?'':'\n可选分类：'+names.join('、')+'\n'
      const fullPrompt = edit ? prompt + hint + '修改要求：' : prompt
      if (sidebarMode && edit) {
        const res = await livepageSidebar.fillSessionDraft(options?.sessionId, fullPrompt, signal)
        if (!signal.aborted) notify(res === 'appended' ? '检测到已有草稿，已追加修改指令到末尾' : '已将修改指令填入当前会话输入框')
        return
      }
      await newChat(ctx, undefined, fullPrompt, signal)
      if (!sidebarMode && edit && !target.local && livepageSidebar.isAvailable()) {
        void livepageSidebar.openInSidebar(target.base, { version: (ver || target).n })
      }
    } catch (e) {
      if (!signal.aborted) notify((sidebarMode && edit ? '填入修改指令失败 · ' : '新建会话失败 · ') + e.message)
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
  function renderRecentPop() {
    const pop = $('#recent-pop')
    if (!pop) return
    if ($('#query').value.trim()) { pop.hidden = true; return }
    const recent = [...local, ...catalog]
      .filter(a => Number(meta(a).time) > 0)
      .sort((a, b) => (meta(b).time || 0) - (meta(a).time || 0))
      .slice(0, 3)
    if (!recent.length) { pop.hidden = true; return }
    pop.innerHTML = '<div class="recent-head">最近打开</div>' + recent.map((a, i) =>
      `<button type="button" class="cat-more-item" data-recent="${i}">${dot(forItem(a))}<span class="clip">${esc(a.title)}</span><small>V${a.n}</small></button>`
    ).join('')
    pop.hidden = false
    pop.querySelectorAll('[data-recent]').forEach(btn => {
      btn.onclick = () => { closePopovers(); openPage(recent[+btn.dataset.recent]) }
    })
  }
  $('#query').onfocus = renderRecentPop
  $('#query').oninput = () => { $('#recent-pop').hidden = true; render() }
  on('#clear-q', () => { $('#query').value = ''; $('#query').focus(); render(); renderRecentPop() })

  on('#reset-filter', resetFilters)
  on('#refresh', () => scan(true))

  // Keyboard shortcuts: '/' focuses search, 'Esc' closes popovers, source view, or returns from viewer
  const onKey = e => {if(dlg.open||$('dialog[open]')||el.hidden||(sidebarMode&&!tabVisible))return
    if (e.key === 'Escape') {
      const sbOpen = $('#sb-switch-pop') && !$('#sb-switch-pop').hidden
      if (!$('#live-popover').hidden || !$('#more-menu').hidden || !$('#cat-more-pop').hidden || !$('#recent-pop').hidden || sbOpen) { closePopovers(); return }
      if (page && sourceOpen) {
        setSourceView(false)
        const m = $('#menu-source-label')
        if (m) m.textContent = '查看 HTML 源码'
        return
      }
      if (sidebarMode) return
      if (page) { closeViewer(true); return }
      if ($('#query').value) { $('#query').value = ''; render(); return }
    }
    if (!sidebarMode && e.key === '/' && !page && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      e.preventDefault()
      $('#query').focus()
    }
  }
  window.addEventListener('keydown', onKey, { signal })

  const unsubCatalog = livepageSidebar.onCatalogChanged(({ updated }) => {
    if (signal.aborted) return
    if (sidebarMode && page) {
      const hit = updated.find(u => u.base === page.base)
      if (hit) void refreshCurrentSidebarPage(hit)
    } else if (!page && (!sidebarMode || tabVisible)) {
      void scan(true)
    }
  })

  const unsubMainTarget = !sidebarMode
    ? livepageSidebar.onMainTarget(target => {
        if (signal.aborted || !target?.base) return
        pendingTarget = target
        void openTargetBySpec(target).then(ok => {
          if (ok) pendingTarget = null
          else void scan(true, true)
        })
      })
    : () => {}

  ready = true
  render()
  void loadImports()
  void scan()
  void refreshShares()
  const listTimer = setInterval(() => {
    if (!signal.aborted && !page && !document.hidden && !dlg.open && (!sidebarMode || tabVisible)) void scan()
  }, 5000)
  // The list is refreshed on entry, every 5s while browsing, on return and explicit refresh.
  const themeObserver = new MutationObserver(syncTheme)
  themeObserver.observe(document.documentElement, {attributes:true, attributeFilter:['class','data-theme']})
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !page && (!sidebarMode || tabVisible)) scan()
  }, {signal})

  const dispose = () => {
    unsubCatalog()
    unsubMainTarget()
    clearShareCapture()
    stopLive()
    life.abort()
    clearInterval(listTimer)
    resizeObs.disconnect()
    barResizeObs.disconnect()
    themeObserver.disconnect()
    clearTimeout(toastTimer)
    clearTimeout(sourceCopyTimer)
    root.replaceChildren()
  }

  if (!sidebarMode) return dispose
  return {
    dispose,
    setVisible(v) {
      const next = !!v
      if (tabVisible === next) return
      tabVisible = next
      if (next && !signal.aborted) {
        if (page && !page.local) void refreshCurrentSidebarPage({ base: page.base })
        else if (!page) void scan(true)
      }
    },
    navigateTo(target) {
      if (!target?.base || signal.aborted) return
      pendingTarget = target
      void openTargetBySpec(target).then(ok => {
        if (ok) pendingTarget = null
        else void scan(true, true)
      })
    },
  }
}
