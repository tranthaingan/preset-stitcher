/* 缝缝器（预设缝合神器）· SillyTavern 扩展版
   不需要酒馆助手。装好后在「扩展」面板里找到「缝缝器」，勾选/取消「启用缝缝器」即可开关；
   同一处还有「自动更新」「检测更新」「更新」，更新失败会给出可复制的扩展链接。
   开启后，预设页「提示词」上方会多出「酒馆当前预设编辑」「预设缝合入口」两条入口；
   原生预设列表里的分组、⋯ 菜单、未连接🔗 等功能也随之生效。 */

const PST_EXT = 'fengfengqi';
const PST_DEFAULTS = { enabled: true, autoUpdate: true, notify: true, skipSha: '' };

function pstStart() {
  'use strict';
  var P = window.parent, D = P.document;
  if (P.__pstCleanup) { try { P.__pstCleanup(); } catch (e) {} }

  /* =========================================================
     0. 小工具
     ========================================================= */
  var VER = 'v2.32';
  var PAL = ['#7aa2ff', '#4fd1a5', '#ffb454', '#ff7a90', '#c58bff', '#4fd1e8', '#e6d35a', '#ff8f5a'];   /* 分组颜色：每个组一种，方便一眼区分 */
  var MEM = {};   /* 浏览器不让存时的内存兜底 */
  function lsGet(k, d) { try { var v = P.localStorage.getItem('pst_' + k); return v == null ? (k in MEM ? MEM[k] : d) : JSON.parse(v); } catch (e) { return k in MEM ? MEM[k] : d; } }
  function lsSet(k, v) { MEM[k] = v; try { P.localStorage.setItem('pst_' + k, JSON.stringify(v)); } catch (e) {} }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function uuid() {
    if (P.crypto && P.crypto.randomUUID) { try { return P.crypto.randomUUID(); } catch (e) {} }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  }
  function h(tag, a, kids) {
    var e = D.createElement(tag);
    if (a) for (var k in a) {
      var v = a[k];
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'style') e.style.cssText = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
    }
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? D.createTextNode(c) : c); });
    return e;
  }
  var SVG = {
    grip: '<svg width="16" height="22" viewBox="0 0 16 22" fill="currentColor"><circle cx="4" cy="4" r="1.8"/><circle cx="12" cy="4" r="1.8"/><circle cx="4" cy="11" r="1.8"/><circle cx="12" cy="11" r="1.8"/><circle cx="4" cy="18" r="1.8"/><circle cx="12" cy="18" r="1.8"/></svg>',
    chev: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8 L12 17 L20.5 8"/></svg>',
    plus: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 4v16M4 12h16"/></svg>',
    more: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4 L7 12 L15 20"/></svg>',
    undo: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 L4 9 L9 4"/><path d="M4 9 H15 a5 5 0 0 1 0 10 H11"/></svg>',
    redo: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14 L20 9 L15 4"/><path d="M20 9 H9 a5 5 0 0 0 0 10 H13"/></svg>',
    search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg>',
    close: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg>'
  };
  function cleanName(s) { return String(s == null ? '' : s).replace(/[\u00a0\u3000]/g, ' ').replace(/\s+/g, ' ').trim(); }

  /* =========================================================
     1. 读取 / 保存预设（走酒馆自己的接口）
     ========================================================= */
  function stCtx() { try { return P.SillyTavern.getContext(); } catch (e) { return null; } }
  async function getHeaders() {
    var c = stCtx();
    if (c && typeof c.getRequestHeaders === 'function') { try { return c.getRequestHeaders(); } catch (e) {} }
    var hd = { 'Content-Type': 'application/json' };
    try { var r = await P.fetch('/csrf-token'); var j = await r.json(); if (j && j.token) hd['X-CSRF-Token'] = j.token; } catch (e) {}
    return hd;
  }
  async function loadPresets() {
    var r = await P.fetch('/api/settings/get', { method: 'POST', headers: await getHeaders(), body: JSON.stringify({}) });
    if (!r.ok) throw new Error('读取预设失败（' + r.status + '）');
    var j = await r.json();
    var names = j.openai_setting_names || [];
    if (!Array.isArray(names)) names = Object.keys(names);
    var arr = j.openai_settings || [], map = {}, ok = [];
    names.forEach(function (n, i) {
      var o = arr[i];
      if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { o = null; } }
      if (o && Array.isArray(o.prompts)) { map[n] = o; ok.push(n); }
    });
    var worlds = j.world_names;
    if (!Array.isArray(worlds)) worlds = (worlds && typeof worlds === 'object') ? Object.keys(worlds) : [];
    return { all: names, ok: ok, map: map, worlds: worlds };
  }
  async function savePreset(name, preset) {
    var r = await P.fetch('/api/presets/save', { method: 'POST', headers: await getHeaders(), body: JSON.stringify({ apiId: 'openai', name: name, preset: preset }) });
    if (!r.ok) throw new Error('保存失败（' + r.status + '）');
    var j = {}; try { j = await r.json(); } catch (e) {}
    return (j && j.name) || name;
  }

  /* =========================================================
     2. 预设 → 编辑模型（只动 prompts 和 prompt_order，其余原样保留）
     ========================================================= */
  function buildModel(raw) {
    var src = clone(raw), prompts = src.prompts || [], orders = Array.isArray(src.prompt_order) ? src.prompt_order : [];
    var tIdx = -1, i;
    for (i = 0; i < orders.length; i++) if (orders[i] && orders[i].character_id === 100001 && Array.isArray(orders[i].order)) tIdx = i;
    if (tIdx < 0) for (i = 0; i < orders.length; i++) if (orders[i] && Array.isArray(orders[i].order) && (tIdx < 0 || orders[i].order.length > orders[tIdx].order.length)) tIdx = i;
    var byId = {};
    prompts.forEach(function (p, k) { byId[p.identifier] = { p: p, seq: k, en: p.enabled !== false, meta: null, used: false }; });
    var used = [];
    if (tIdx >= 0) {
      orders[tIdx].order.forEach(function (o) {
        var it = byId[o.identifier];
        if (!it || it.used) return;
        it.used = true; it.en = o.enabled !== false; it.meta = o; used.push(it);
      });
    } else {
      prompts.forEach(function (p) { var it = byId[p.identifier]; it.used = true; used.push(it); });
    }
    var unused = prompts.map(function (p) { return byId[p.identifier]; }).filter(function (it) { return !it.used; });
    return { src: src, tIdx: tIdx, used: used, unused: unused, seq: prompts.length };
  }
  /* 预设自带的正则：extensions.regex_scripts；酒馆助手脚本：extensions.tavern_helper.scripts */
  function readRS(raw) {
    var ext = (raw && raw.extensions && typeof raw.extensions === 'object') ? raw.extensions : {};
    var regex = Array.isArray(ext.regex_scripts) ? clone(ext.regex_scripts) : [];
    var scripts = [], shape = 'new', th = ext.tavern_helper;
    if (Array.isArray(th)) { scripts = clone(th); shape = 'array'; }
    else if (th && typeof th === 'object' && Array.isArray(th.scripts)) { scripts = clone(th.scripts); shape = 'obj'; }
    else if (Array.isArray(ext.TavernHelper_scripts)) { scripts = clone(ext.TavernHelper_scripts); shape = 'legacy'; }
    return { regex: regex, scripts: scripts, shape: shape };
  }
  function writeRS(out) {
    if (!out.extensions || typeof out.extensions !== 'object' || Array.isArray(out.extensions)) out.extensions = {};
    var ext = out.extensions;
    if (S.regex.length || Array.isArray(ext.regex_scripts)) ext.regex_scripts = clone(S.regex);
    if (S.shape === 'array') ext.tavern_helper = clone(S.scripts);
    else if (S.shape === 'legacy') ext.TavernHelper_scripts = clone(S.scripts);
    else if (S.scripts.length || S.shape === 'obj') {
      if (!ext.tavern_helper || typeof ext.tavern_helper !== 'object' || Array.isArray(ext.tavern_helper)) ext.tavern_helper = {};
      ext.tavern_helper.scripts = clone(S.scripts);
    }
  }
  function rsNewIds(o) { o.id = uuid(); if (Array.isArray(o.scripts)) o.scripts.forEach(function (c) { c.id = uuid(); }); return o; }
  function rxName(r) { return cleanName(r.scriptName || r.script_name || r.name) || '（未命名正则）'; }
  function scName(x) { return cleanName(x.name) || '（未命名脚本）'; }
  function rxOn(r) { return r.disabled !== true && r.enabled !== false; }
  function rxSet(r, on) { if ('disabled' in r || !('enabled' in r)) r.disabled = !on; if ('enabled' in r) r.enabled = on; }

  /* 按预设在酒馆里的实际排列顺序取词条（已启用列表在前，未使用的在后） */
  function orderedPrompts(raw) {
    var m = buildModel(raw);
    return m.used.map(function (x) { return x.p; }).concat(m.unused.map(function (x) { return x.p; }));
  }
  function exportPreset() {
    var out = clone(S.src);
    var all = S.used.concat(S.unused).sort(function (a, b) { return a.seq - b.seq; });
    var keep = {};
    out.prompts = all.map(function (it) {
      var p = clone(it.p); keep[p.identifier] = 1;
      if ('enabled' in p && it.used !== false && S.used.indexOf(it) >= 0) p.enabled = !!it.en;
      return p;
    });
    if (S.rsTouched) writeRS(out);
    writeGroups(out);
    var order = S.used.map(function (it) {
      var o = clone(it.meta || {}); o.identifier = it.p.identifier; o.enabled = !!it.en; return o;
    });
    if (!Array.isArray(out.prompt_order)) out.prompt_order = [];
    if (S.tIdx >= 0 && out.prompt_order[S.tIdx]) out.prompt_order[S.tIdx].order = order;
    else out.prompt_order.unshift({ character_id: 100001, order: order });
    out.prompt_order.forEach(function (po, i) {
      if (i === S.tIdx || !po || !Array.isArray(po.order)) return;
      var cid = String(po.character_id);
      if (cid === '100000' || cid === '100001') {
        /* 酒馆不同版本读的“全局顺序”可能是 100000 也可能是 100001：两份都改成你拖好的顺序，免得酒馆读到旧的那份 */
        var old = {}; po.order.forEach(function (o) { if (o) old[o.identifier] = o; });
        po.order = S.used.map(function (it) {
          var o = clone(old[it.p.identifier] || it.meta || {}); o.identifier = it.p.identifier; o.enabled = !!it.en; return o;
        });
      } else po.order = po.order.filter(function (o) { return keep[o.identifier]; });
    });
    return out;
  }
  function newPrompt(name, content, role) {
    return { identifier: uuid(), name: name || '', enabled: true, role: role || 'system', content: content || '', marker: false, system_prompt: false,
      injection_position: 0, injection_depth: 4, injection_order: 100, injection_trigger: [], forbid_overrides: false };
  }

  /* =========================================================
     3. 主题（跟随酒馆当前主题）
     ========================================================= */
  function resolveColor(expr) {
    var t = h('div', { style: 'position:absolute;visibility:hidden;color:' + expr }); D.body.appendChild(t);
    var c = P.getComputedStyle(t).color; t.remove();
    var m = String(c).match(/[\d.]+/g) || [128, 128, 128];
    return { r: +m[0], g: +m[1], b: +m[2], a: m.length > 3 ? +m[3] : 1 };
  }
  function lum(c) { return (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255; }
  function mix(a, b, t) { return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t, a: 1 }; }
  function css(c) { return 'rgb(' + Math.round(c.r) + ',' + Math.round(c.g) + ',' + Math.round(c.b) + ')'; }
  /* 默认用我们自己的固定配色（夜间 / 日间）；勾选「跟随酒馆美化」才读酒馆当前的主题色 */
  var THEMES = {
    night: { bg: '#141830', card: '#1e2344', card2: '#2a3060', tx: '#eef0fc', dim: '#a3a9d4', bd: '#383f72', bd2: '#5d659f', ac: '#b9a9f5', on: '#141830' },
    day:   { bg: '#fffaf6', card: '#fff0e4', card2: '#ffe3d0', tx: '#4b3a42', dim: '#8a6f78', bd: '#efd2c1', bd2: '#d9ae93', ac: '#7c64d8', on: '#ffffff' }
  };
  function followTheme() { return lsGet('follow', false) === true; }
  function curTheme() { var k = lsGet('theme', 'night'); return THEMES[k] ? k : 'night'; }
  function applyTheme() {
    try {
      var s = ROOT.style;
      if (followTheme()) {
        var text = resolveColor('var(--SmartThemeBodyColor,#dcdcdc)'), tint = resolveColor('var(--SmartThemeBlurTintColor,rgba(24,24,28,.92))');
        var quote = resolveColor('var(--SmartThemeQuoteColor,#9ab)'), dark = lum(text) > 0.5;
        var base = dark ? { r: 20, g: 20, b: 24, a: 1 } : { r: 246, g: 246, b: 250, a: 1 };
        var bg = mix(base, tint, Math.min(1, tint.a)), card = mix(bg, text, 0.07), card2 = mix(bg, text, 0.15);
        s.setProperty('--bg', css(bg)); s.setProperty('--card', css(card)); s.setProperty('--card2', css(card2));
        s.setProperty('--tx', css(text)); s.setProperty('--dim', css(mix(text, bg, 0.45))); s.setProperty('--bd', css(mix(bg, text, 0.2))); s.setProperty('--bd2', css(mix(bg, text, 0.4)));
        s.setProperty('--ac', css(quote)); s.setProperty('--on', lum(quote) > 0.55 ? '#111' : '#fff');
        s.setProperty('color-scheme', dark ? 'dark' : 'light');
        s.setProperty('background-color', css(bg), 'important');
        ROOT.setAttribute('data-theme', 'follow');
      } else {
        var k = curTheme(), t = THEMES[k];
        ['bg', 'card', 'card2', 'tx', 'dim', 'bd', 'bd2', 'ac', 'on'].forEach(function (n) { s.setProperty('--' + n, t[n]); });
        s.setProperty('color-scheme', k === 'night' ? 'dark' : 'light');
        s.setProperty('background-color', t.bg, 'important');
        ROOT.setAttribute('data-theme', k);
      }
      ROOT.setAttribute('data-gs', lsGet('gcolor', false) === true ? 'color' : 'plain');
    } catch (e) {}
  }
  function themeBtn() { return h('button', { class: 'pst-ib', text: '⚙️', title: '设置', onclick: themeDialog }); }
  function themeDialog() {
    var box = h('div', { style: 'display:flex;flex-direction:column;gap:10px;max-height:64vh;overflow-y:auto;overscroll-behavior:contain' });
    function draw() {
      var keepTop = box.scrollTop;
      box.innerHTML = '';
      var fol = followTheme();
      box.appendChild(h('button', { class: 'pst-pi sq' + (fol ? ' on' : ''), onclick: function () { lsSet('follow', !followTheme()); applyTheme(); draw(); } },
        [h('span', { class: 'ck', text: fol ? '✓' : '' }), h('span', { class: 'nm', text: '跟随酒馆美化' })]));
      var role = h('div', { class: 'pst-role', style: fol ? 'opacity:.4;pointer-events:none' : '' });
      [['night', '🌙 夜间'], ['day', '☀️ 日间']].forEach(function (t) {
        role.appendChild(h('button', { class: !fol && curTheme() === t[0] ? 'on' : '', text: t[1], onclick: function () { lsSet('theme', t[0]); applyTheme(); draw(); } }));
      });
      box.appendChild(role);
      var gc = lsGet('gcolor', false) === true;
      box.appendChild(h('button', { class: 'pst-pi sq' + (gc ? ' on' : ''), onclick: function () { lsSet('gcolor', !(lsGet('gcolor', false) === true)); applyTheme(); draw(); } },
        [h('span', { class: 'ck', text: gc ? '✓' : '' }), h('span', { class: 'nm', text: '分组用多种颜色区分（花哨）' })]));
      box.appendChild(h('div', { class: 'pst-pn', style: 'padding:0;margin-top:-4px', text: gc ? '现在每个分组一种颜色。' : '现在是简洁样式：所有分组同一种颜色，底色不透明。' }));
      var tg = tgOn();
      box.appendChild(h('button', { class: 'pst-pi sq' + (tg ? ' on' : ''), onclick: function () { lsSet('tg', !tgOn()); if (tgOn()) tgApply(true); else tgClear(); draw(); } },
        [h('span', { class: 'ck', text: tg ? '✓' : '' }), h('span', { class: 'nm', text: '在酒馆原生界面使用分组功能' })]));
      box.appendChild(h('div', { style: 'font-weight:700;margin-top:6px', text: '酒馆原生条目设置' }));
      var ne = tgNe();
      [['add', '启用「＋」增加新词条'], ['copy', '启用复制新词条'], ['del', '启用删除按钮'], ['unlink', '启用未连接词条的按钮'], ['pen', '小铅笔：就地展开编辑']].forEach(function (o) {
        box.appendChild(h('button', { class: 'pst-pi sq' + (ne[o[0]] ? ' on' : ''), onclick: function () { tgSetNe(o[0], !tgNe()[o[0]]); try { tgApply(true); } catch (e) {} draw(); } },
          [h('span', { class: 'ck', text: ne[o[0]] ? '✓' : '' }), h('span', { class: 'nm', text: o[1] })]));
      });
      box.appendChild(h('div', { class: 'pst-pn', style: 'padding:0', text: '设置后不用保存预设，直接返回' }));
      box.appendChild(h('div', { class: 'pst-pn', style: 'padding:0', text: fol ? '现在跟随酒馆当前的美化配色。如果酒馆美化让字看不清，把上面的勾去掉，就会换回默认配色。' : '现在用默认配色（不跟随酒馆美化），可以选夜间或日间。' }));
    }
    draw();
    dialog('设置', '', [{ text: '好', primary: true }], box);
  }

  /* =========================================================
     4. 样式
     ========================================================= */
  var CSS = '' +
  '#pst-root{--bg:#16161c;--card:#22222b;--card2:#2e2e3a;--tx:#e6e6ee;--dim:#9a9aae;--bd:#3a3a48;--bd2:#5a5a70;--ac:#a9a0e8;--on:#111;' +
  'position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483000;display:none;flex-direction:column;background:var(--bg);color:var(--tx);font-size:15px;line-height:1.4;-webkit-tap-highlight-color:transparent;' +
  'isolation:isolate;opacity:1;filter:none;backdrop-filter:none;-webkit-backdrop-filter:none;transform:none;zoom:1;overflow:hidden;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}' +
  '#pst-root.on{display:flex}#pst-root *{box-sizing:border-box}' +
  '#pst-root button,#pst-root input,#pst-root textarea{appearance:none;-webkit-appearance:none;border:0;margin:0;padding:0;outline:0;background:none;color:inherit;font:inherit;box-shadow:none;text-shadow:none;border-radius:0}' +
  '#pst-root button{cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}' +
  /* 隔离美化：输入框/文本框不吃美化的底图和颜色，保证 ∨ 和文字看得清 */
  '#pst-root input,#pst-root textarea{background-image:none !important;-webkit-text-fill-color:var(--tx) !important;text-shadow:none !important;opacity:1 !important}' +
  '#pst-root .pst-nm{background-color:var(--bg) !important;color:var(--tx) !important}' +
  '#pst-root .pst-in{background-color:var(--card) !important;color:var(--tx) !important}' +
  '#pst-root .pst-ta{background-color:var(--bg) !important;color:var(--tx) !important}' +
  '#pst-root .pst-v,#pst-root .pst-ejv{color:var(--tx) !important;background:transparent !important}' +
  '#pst-root .pst-v svg,#pst-root .pst-ejv svg{color:var(--tx) !important;opacity:1 !important}' +
  '.pst-view{display:flex;flex-direction:column;flex:1;min-height:0}' +
  '.pst-hdr{display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top)) 12px 10px;border-bottom:1px solid var(--bd)}' +
  '.pst-ttl{flex:1;min-width:0;font-size:17px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '#pst-root .pst-ib{width:38px;height:38px;border-radius:12px;border:1px solid var(--bd);background:var(--card)}' +
  '#pst-root .pst-ib:active,#pst-root .pst-pb:active{opacity:.7}' +
  '#pst-root .pst-ib.dis{opacity:.35;pointer-events:none}' +
  '#pst-root .pst-pb{height:38px;padding:0 14px;border-radius:12px;background:var(--ac);color:var(--on);font-weight:700;font-size:14px}' +
  '#pst-root .pst-pb.dis{opacity:.35;pointer-events:none}' +
  '#pst-root .pst-gb{height:38px;padding:0 14px;border-radius:12px;border:1px solid var(--bd);background:var(--card);font-size:14px}' +
  '.pst-body1{flex:1;min-height:0;overflow-y:auto;padding:12px 12px calc(16px + env(safe-area-inset-bottom));overscroll-behavior:contain}' +
  '.pst-sec{font-size:13px;color:var(--dim);margin:14px 4px 8px}' +
  /* 第一步 / 第二步 大标题 */
  '.pst-step{font-size:19px;font-weight:800;line-height:1.35;color:var(--ac);margin:20px 4px 10px;word-break:break-all}' +
  '.pst-step:first-child{margin-top:6px}' +
  '.pst-step small{display:block;font-size:13px;font-weight:500;color:var(--dim);margin-top:3px}' +
  '.pst-plist{display:flex;flex-direction:column;gap:14px;margin-bottom:8px}' +
  '#pst-root .pst-pi{display:flex;align-items:center;justify-content:flex-start;gap:12px;width:100%;min-height:58px;padding:14px 16px;margin:0;border-radius:10px;border:2px solid var(--bd2);background:var(--card);text-align:left}' +
  '#pst-root .pst-pi.on{border-color:var(--ac);background:var(--card2)}#pst-root .pst-pi.dis{opacity:.35;pointer-events:none}' +
  '.pst-pi .nm{flex:1;min-width:0;word-break:break-all;font-size:15px;font-weight:600}.pst-pi .ct{font-size:12px;color:var(--dim)}' +
  '.pst-pi .ck{width:22px;height:22px;border-radius:50%;border:2px solid var(--bd2);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:900;color:var(--on);flex:0 0 auto}' +
  '.pst-pi.on .ck{background:var(--ac);border-color:var(--ac)}.pst-pi.sq .ck{border-radius:7px}' +
  '.pst-tools{display:none;padding:8px 12px;border-bottom:1px solid var(--bd);gap:8px;align-items:center}.pst-tools.on{display:flex}' +
  '#pst-root .pst-in{flex:1;min-width:0;height:40px;padding:0 12px;border-radius:12px;background:var(--card);border:1px solid var(--bd)}' +
  '.pst-rp{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--dim)}' +
  '.pst-list{flex:1;min-height:0;overflow-y:auto;position:relative;padding:2px 0 calc(40px + env(safe-area-inset-bottom));overscroll-behavior:contain}' +
  /* 词条卡片：压扁版 */
  '.pst-card{margin:5px 10px;border-radius:12px;background:var(--card);border:1px solid var(--bd);border-left:3px solid var(--ac)}' +
  '.pst-card.off .pst-top,.pst-card.off .pst-body{opacity:.55}.pst-card.unused{border-left-color:var(--dim)}' +
  '.pst-bdrag{position:relative;z-index:6;transition:none !important}.pst-gh.pst-bdrag{box-shadow:0 10px 26px rgba(0,0,0,.5)}.pst-gh .pst-hd{margin-left:-2px}' +
  '.pst-card.drag{z-index:4;box-shadow:0 10px 26px rgba(0,0,0,.5);position:relative;background:var(--card2)}' +
  '.pst-card.flash,.pst-rc.flash{animation:pstflash 1.4s ease-out}@keyframes pstflash{0%{box-shadow:0 0 0 3px var(--ac)}100%{box-shadow:0 0 0 0 transparent}}' +
  '.pst-top{display:flex;align-items:center;gap:4px;padding:4px 5px 4px 0}' +
  '.pst-hd{width:26px;height:32px;touch-action:none;display:flex;align-items:center;justify-content:center;color:var(--dim);cursor:grab;flex:0 0 auto}' +
  '.pst-hd svg{width:11px;height:16px}' +
  '.pst-hd.nd{opacity:.25;cursor:default}' +
  '.pst-nw{position:relative;flex:1;min-width:0}' +
  '#pst-root .pst-nm{width:100%;height:32px;padding:0 32px 0 8px;border-radius:9px;background:var(--bg);border:1px solid var(--bd);font-weight:600;font-size:14px}' +
  '.pst-nm.lk{display:flex;align-items:center;color:var(--dim);overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding-right:8px}' +
  '#pst-root .pst-v{position:absolute;right:1px;top:1px;width:30px;height:30px;border-radius:8px;color:var(--tx)}' +
  '.pst-v svg{width:16px;height:16px;transition:transform .18s}.pst-card.open .pst-v svg{transform:rotate(90deg)}' +
  '#pst-root .pst-card .pst-ib{width:30px;height:30px;border-radius:9px;font-size:14px}' +
  '.pst-card .pst-ib svg{width:15px;height:15px}' +
  '#pst-root .pst-sw{width:38px;height:22px;border-radius:11px;background:var(--card2);border:1px solid var(--bd);position:relative}' +
  '.pst-sw::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--tx);opacity:.75;transition:left .15s}' +
  '#pst-root .pst-sw.on{background:var(--ac)}.pst-sw.on::after{left:18px;background:var(--on);opacity:1}' +
  '.pst-body{display:none;flex-direction:column;gap:8px;padding:0 8px 10px 10px}.pst-card.open .pst-body{display:flex}' +
  '#pst-root .pst-ta{display:block;width:100%;height:190px;resize:none;overflow-y:auto;padding:10px;border-radius:12px;background:var(--bg);border:1px solid var(--bd);font-size:14px;line-height:1.55}' +
  '.pst-role{display:flex;gap:6px}' +
  '#pst-root .pst-role button{flex:1;height:34px;border-radius:10px;border:1px solid var(--bd);background:var(--bg);font-size:13px;color:var(--dim)}' +
  '#pst-root .pst-role button.on{background:var(--ac);color:var(--on);border-color:var(--ac);font-weight:700}' +
  '.pst-lkn{padding:2px 4px 4px;font-size:13px;color:var(--dim)}' +
  '.pst-secH{margin:18px 14px 4px;font-size:13px;color:var(--dim)}' +
  '.pst-gh{display:flex;align-items:center;gap:8px;margin:14px 10px 6px;padding:6px 5px 6px 12px;min-height:44px;border-radius:12px;background:var(--card2);border:1.5px solid var(--ac);cursor:pointer;-webkit-user-select:none;user-select:none}' +
  '.pst-gh.none{border-color:var(--bd2);background:transparent;cursor:default;opacity:.85}' +
  '.pst-gh .gn{flex:1;min-width:0;font-weight:700;font-size:15px;word-break:break-all}.pst-gh .gc{font-size:12px;color:var(--dim)}' +
  '.pst-gh .gs{flex:0 0 auto;font-size:11px;font-weight:700;padding:2px 9px;border-radius:999px;background:var(--card);border:1px solid var(--bd2);color:var(--dim)}.pst-gh.col .gs{background:var(--ac);border-color:var(--ac);color:var(--on)}' +
  '.pst-gh .gv{display:flex;width:20px;flex:0 0 auto}.pst-gh .gv svg{width:16px;height:16px;transition:transform .18s}.pst-gh.col .gv svg{transform:rotate(-90deg)}' +
  '#pst-root .pst-gh .pst-ib{width:30px;height:30px;border-radius:9px}.pst-hsp{width:30px;height:30px;flex:0 0 auto}.pst-gh .pst-sw,.pst-gh .pst-hsp{margin-right:-4px}' +
  '#pst-root select{background-color:var(--card) !important;color:var(--tx) !important;-webkit-text-fill-color:var(--tx) !important;min-height:40px}' +
  '.pst-card.gz{display:none}' +
  '.pst-card.ing{margin-left:30px;position:relative;border-left:7px solid var(--gc,var(--ac));background:var(--card);background:color-mix(in srgb, var(--gc,var(--ac)) 9%, var(--card))}' +
  '.pst-card.ing::after{content:"";position:absolute;left:-19px;top:-7px;bottom:-7px;width:4px;border-radius:2px;background:var(--gc,var(--ac));opacity:.75;pointer-events:none}' +
  '.pst-list.hg .pst-card:not(.ing):not(.unused){border-left-color:var(--bd2)}' +
  '.pst-gh:not(.none){border-color:var(--gc,var(--ac));background:var(--card2);background:color-mix(in srgb, var(--gc,var(--ac)) 18%, var(--card2))}' +
  '.pst-gh:not(.none)::before{content:"";flex:0 0 7px;align-self:stretch;border-radius:4px;background:var(--gc,var(--ac));margin:2px 2px 2px -4px}' +
  '.pst-gh .gv{color:var(--gc,var(--tx))}' +
  /* 简洁样式：所有分组统一用主色，底色用实色卡片（不透明） */
  '#pst-root[data-gs="plain"] .pst-gh:not(.none),#pst-root[data-gs="plain"] .pst-card.ing{--gc:var(--ac) !important}' +
  '#pst-root[data-gs="plain"] .pst-gh:not(.none){background:var(--card2) !important;border-color:var(--bd2) !important}' +
  '#pst-root[data-gs="plain"] .pst-card.ing{background:var(--card) !important;border-left-width:4px}' +
  '#pst-root[data-gs="plain"] .pst-card.ing::after{opacity:.35}' +
  '.pst-rs{margin:18px 10px 6px;padding:10px;border:1.5px dashed var(--bd2);border-radius:14px}' +
  '.pst-rsh{font-size:13px;color:var(--dim);margin:2px 4px 10px;line-height:1.5}' +
  '#pst-root .pst-rsb{display:flex;width:100%;justify-content:flex-start;gap:10px;min-height:50px;padding:10px 14px;margin:0 0 6px;border-radius:12px;border:2px solid var(--ac);background:var(--card2);font-weight:700;font-size:15px}' +
  '#pst-root .pst-rsb .t{flex:1;text-align:left}' +
  '.pst-rsg{font-size:13px;font-weight:700;color:var(--ac);margin:14px 4px 6px}' +
  '.pst-rc{display:flex;align-items:center;gap:8px;margin:0 0 6px;padding:7px 6px 7px 10px;border-radius:12px;background:var(--card);border:1px solid var(--bd);border-left:3px solid var(--ac)}' +
  '.pst-rc.off .nm2{opacity:.55}.pst-rc .nm2{flex:1;min-width:0;font-size:14px;font-weight:600;word-break:break-all}' +
  '.pst-rc .sm2{display:block;font-size:11px;color:var(--dim);font-weight:400;margin-top:1px}' +
  '#pst-root .pst-rc .pst-ib{width:30px;height:30px;border-radius:9px}.pst-rc .pst-ib svg{width:15px;height:15px}' +
  '.pst-rse{padding:4px 6px;font-size:12px;color:var(--dim)}' +
  '.pst-sheet{position:absolute;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center;z-index:6}' +
  '.pst-pan{width:100%;max-width:560px;height:78%;background:var(--bg);border:1px solid var(--bd);border-bottom:0;border-radius:20px 20px 0 0;display:flex;flex-direction:column;overflow:hidden}' +
  '.pst-ph{display:flex;align-items:center;gap:8px;padding:12px 12px 8px}.pst-ph .pst-ttl{font-size:16px}' +
  '.pst-pl{flex:1;min-height:0;overflow-y:auto;padding:4px 12px calc(14px + env(safe-area-inset-bottom));overscroll-behavior:contain}' +
  '.pst-pn{padding:0 14px 8px;font-size:12px;color:var(--dim);line-height:1.5}' +
  /* 次体词条：一个框一个名字，整行宽 */
  '.pst-ei{display:block;width:100%;text-align:left;padding:11px 14px;margin:0 0 8px;border-radius:12px;border:1px solid var(--bd);background:var(--card);cursor:pointer;word-break:break-all;line-height:1.45;-webkit-user-select:none;user-select:none}' +
  '.pst-ei:active{background:var(--card2);border-color:var(--ac)}' +
  '.pst-ei.m0{opacity:.45}.pst-ei.em{opacity:.65}' +
  '.pst-ei .en{display:block;font-size:15px;font-weight:600}' +
  '.pst-ei .es{display:block;font-size:12px;color:var(--dim);margin-top:2px}' +
  '.pst-ejw{margin:0 0 10px;border-radius:12px;border:1.5px solid var(--bd2);background:var(--card);overflow:hidden}' +
  '.pst-ejw.on{border-color:var(--ac);background:var(--card2)}.pst-ejw.em .pst-ejt{opacity:.65}.pst-ejw.ind{margin-left:22px}' +
  '.pst-ejt{display:flex;align-items:center;gap:10px;padding:8px 6px 8px 12px;min-height:46px;cursor:pointer;-webkit-user-select:none;user-select:none}' +
  '.pst-ejt .ck{width:22px;height:22px;border-radius:7px;border:2px solid var(--bd);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:900;color:var(--on);flex:0 0 auto}' +
  '.pst-ejw.on .ck{background:var(--ac);border-color:var(--ac)}' +
  '.pst-ejt .en{flex:1;min-width:0;font-size:15px;font-weight:600;line-height:1.45;word-break:break-all}' +
  '#pst-root .pst-ejv{width:32px;height:32px;border-radius:8px;color:var(--tx)}' +
  '.pst-ejv svg{width:16px;height:16px;transition:transform .18s}.pst-ejw.open .pst-ejv svg{transform:rotate(90deg)}' +
  '.pst-ejb{display:none;flex-direction:column;gap:8px;padding:0 8px 10px 10px}.pst-ejw.open .pst-ejb{display:flex}' +
  '#pst-root .pst-ejb .pst-ta{height:170px}' +
  '.pst-cbar{display:flex;gap:8px;justify-content:flex-end;padding:10px 12px calc(10px + env(safe-area-inset-bottom));border-top:1px solid var(--bd);background:var(--bg)}' +
  '.pst-dlg{position:absolute;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:22px;z-index:8}' +
  '.pst-dc{width:100%;max-width:420px;background:var(--bg);border:1px solid var(--bd);border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:12px}' +
  '.pst-dc h3{font-size:17px;margin:0}.pst-dc .msg{font-size:14px;color:var(--dim);line-height:1.6;word-break:break-all}' +
  '.pst-dc .msg{white-space:pre-wrap;line-height:1.6}' +
  '.pst-dr{display:flex;gap:8px;justify-content:flex-end}' +
  '.pst-menu{position:absolute;z-index:7;min-width:150px;background:var(--bg);border:1px solid var(--bd);border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.45);padding:5px}' +
  '#pst-root .pst-menu button{display:flex;width:100%;justify-content:flex-start;padding:11px 12px;border-radius:10px;font-size:14px}#pst-root .pst-menu button.rd{color:#ff6b6b}' +
  '.pst-toast{position:absolute;left:50%;bottom:calc(70px + env(safe-area-inset-bottom));transform:translateX(-50%);background:var(--tx);color:var(--bg);padding:8px 14px;border-radius:12px;font-size:13px;z-index:9;max-width:82%;text-align:center;pointer-events:none}' +
  '.pst-err{padding:16px;color:#ff8a8a;font-size:14px;line-height:1.6;word-break:break-all}' +
  /* 预设页入口：两条长条，撑满整行 */
  '#pst-bar{box-sizing:border-box;width:100%;max-width:100%;flex:0 0 100%;align-self:stretch;margin:8px 0;display:flex;flex-direction:column;gap:6px}' +
  '#pst-bar .pst-ent,#pst-float .pst-fb{display:flex;align-items:center;gap:12px;cursor:pointer;color:var(--SmartThemeBodyColor);background:var(--SmartThemeBlurTintColor);border:1px solid var(--SmartThemeQuoteColor,#888);border-radius:14px;box-sizing:border-box}' +
  '#pst-bar .pst-ent{padding:7px 12px;width:100%;gap:10px;border-radius:12px}' +
  '#pst-bar .ic{font-size:18px;flex:0 0 auto}#pst-bar .tx{flex:1;min-width:0}' +
  '#pst-bar .tt{font-size:15px;font-weight:700;line-height:1.3}' +
  '#pst-bar .sm{font-size:11px;font-weight:400;opacity:.72;line-height:1.35;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '#pst-bar .arr{color:var(--SmartThemeQuoteColor);flex:0 0 auto}' +
  '#pst-float{position:fixed;left:10px;bottom:90px;z-index:99980;display:flex;flex-direction:column;gap:6px}' +
  '#pst-float .pst-fb{padding:9px 14px;font-size:14px;font-weight:700;box-shadow:0 2px 10px rgba(0,0,0,.4)}';

  /* =========================================================
     5. 界面骨架
     ========================================================= */
  var ROOT, STYLE, BAR, FLOAT, TICK = 0;
  var DB = null;               // {all, ok, map}
  var warmP = null;            // 启动后台预读
  var S = null;                // 当前编辑状态
  var UI = {};                 // 编辑页 DOM 引用
  var undoStack = [], redoStack = [];
  var SUBW = {};               // 次体预设的工作副本（里面改的内容先存这里）

  function setView(node) {
    closeLayers();
    var old = ROOT.querySelector('.pst-view'); if (old) old.remove();
    ROOT.insertBefore(node, ROOT.firstChild);
  }
  function closeLayers() { Array.prototype.forEach.call(ROOT.querySelectorAll('.pst-sheet,.pst-dlg,.pst-menu,.pst-full'), function (n) { n.remove(); }); }
  function toast(msg) {
    var t = h('div', { class: 'pst-toast', text: msg }); ROOT.appendChild(t);
    setTimeout(function () { t.remove(); }, 1900);
  }
  function dialog(title, msg, buttons, extra) {
    var kids = [h('h3', { text: title })];
    if (msg) kids.push(h('div', { class: 'msg', text: msg }));
    if (extra) kids.push(extra);
    var row = h('div', { class: 'pst-dr' });
    var d = h('div', { class: 'pst-dlg' }, [h('div', { class: 'pst-dc' }, kids.concat([row]))]);
    buttons.forEach(function (b) {
      row.appendChild(h('button', { class: b.primary ? 'pst-pb' : 'pst-gb', text: b.text, onclick: function () { if (b.fn && b.fn() === false) return; d.remove(); } }));
    });
    ROOT.appendChild(d);
    return d;
  }
  function openStitch() { applyTheme(); ROOT.classList.add('on'); showSetup(); }
  function shell(title) {
    var view = h('div', { class: 'pst-view' }), body = h('div', { class: 'pst-body1' });
    view.appendChild(h('div', { class: 'pst-hdr' }, [h('div', { class: 'pst-ttl', text: title }), themeBtn(), h('button', { class: 'pst-ib', html: SVG.close, onclick: closeApp })]));
    view.appendChild(body); setView(view); return body;
  }
  /* ---------- 酒馆当前预设编辑 ---------- */
  function currentPresetName() {
    var n = '';
    try { var c = stCtx(), pm = c && c.getPresetManager && c.getPresetManager('openai'); if (pm && pm.getSelectedPresetName) n = pm.getSelectedPresetName(); } catch (e) {}
    if (!n) { try { var sel = D.getElementById('settings_preset_openai'); if (sel && sel.selectedOptions && sel.selectedOptions[0]) n = sel.selectedOptions[0].textContent; } catch (e) {} }
    if (!n) { try { if (typeof getLoadedPresetName === 'function') n = getLoadedPresetName(); } catch (e) {} }
    return String(n || '').trim();
  }
  /* 酒馆里正在用的状态（含还没存盘的开关等改动）；读不到就用预设文件原样 */
  function overlayLive(raw) {
    try {
      var c = stCtx(), live = c && c.chatCompletionSettings;
      if (live && Array.isArray(live.prompts) && live.prompts.length && Array.isArray(live.prompt_order)) {
        raw.prompts = clone(live.prompts); raw.prompt_order = clone(live.prompt_order);
      }
    } catch (e) {}
    return raw;
  }
  async function openEdit() {
    applyTheme(); ROOT.classList.add('on'); S = null;
    var body = shell('✏️ 酒馆当前预设编辑');
    body.appendChild(h('div', { class: 'pst-sec', text: '正在读取酒馆当前选中的预设…' }));
    try {
      var name = currentPresetName();
      if (!name) throw new Error('没读到酒馆当前选中的预设名，请先在酒馆里选好一个预设');
      if (DB && DB.map[name]) loadPresets().then(function (d) { DB = d; }).catch(function () {});
      else DB = await loadPresets();
      if (!DB.map[name]) throw new Error('预设列表里找不到「' + name + '」，可能还没保存过。可以点右上角 ✕ 关闭，换一个预设再试');
      startEdit(name, [], 'edit', overlayLive(clone(DB.map[name])));
    } catch (e) {
      body.innerHTML = ''; body.appendChild(h('div', { class: 'pst-err', text: '读取失败：' + (e && e.message || e) }));
      body.appendChild(h('button', { class: 'pst-gb', text: '重试', onclick: openEdit }));
    }
  }
  function reloadEdit() {
    if (S && S.dirty) dialog('放弃改动？', '重新读取会丢掉现在没保存的改动。', [{ text: '取消' }, { text: '放弃并重新读取', primary: true, fn: function () { openEdit(); } }]);
    else openEdit();
  }
  function topMenu(btn) {
    closeLayers();
    var menu = h('div', { class: 'pst-menu' });
    menu.appendChild(h('button', { text: '另存为新预设', onclick: function () { menu.remove(); saveFlow(); } }));
    menu.appendChild(h('button', { text: '放弃改动，重新读取', onclick: function () { menu.remove(); reloadEdit(); } }));
    ROOT.appendChild(menu);
    var r = btn.getBoundingClientRect();
    menu.style.top = (r.bottom + 4) + 'px'; menu.style.right = Math.max(8, P.innerWidth - r.right) + 'px';
    setTimeout(function () {
      var off = function (e) { if (!menu.contains(e.target)) { menu.remove(); ROOT.removeEventListener('pointerdown', off, true); } };
      ROOT.addEventListener('pointerdown', off, true);
    }, 0);
  }
  function saveCurrent() {
    if (!S || S.mode !== 'edit') return;
    doSaveCurrent();
  }
  /* 写回一个已存在的预设。
     酒馆自带的 savePreset 默认会自己“切换/加载”一次预设；之前这里保存后又手动 selectPreset 一次，
     等于重载两次，酒馆助手就弹出两个“刷新预设正则和脚本”。现在 savePreset 只存不切换，
     如果这个预设正是酒馆当前在用的，才补一次（且只有一次）重载，让酒馆内存和文件一致。 */
  async function overwritePreset(name, preset, force) {
    var c = stCtx(), pm = null, mode = '', err = '';
    try { pm = c && c.getPresetManager && c.getPresetManager('openai'); } catch (e) {}
    var isCur = curLoadedName() === name;
    if (pm && typeof pm.savePreset === 'function') {
      try { await pm.savePreset(name, preset, false); mode = 'pm'; } catch (e) { err = String(e && e.message || e); }
    }
    if (!mode) { await savePreset(name, preset); mode = 'raw'; }
    if (mode === 'pm' && (isCur || force)) {
      try { var v = pm.findPreset(name); if (v != null && pm.selectPreset) { pm.selectPreset(v); dedupeToasts(); } } catch (e) {}
    }
    return { mode: mode, err: err, isCur: isCur };
  }
  /* 保险：保存后几秒内，如果顶部冒出文字完全一样的提示，只留第一个 */
  function dedupeToasts() {
    var t0 = Date.now(), iv2 = setInterval(function () {
      if (Date.now() - t0 > 7000) { clearInterval(iv2); return; }
      var seen = {};
      Array.prototype.forEach.call(D.querySelectorAll('#toast-container .toast'), function (el) {
        var k = String(el.textContent || '').replace(/\s+/g, ' ').trim(); if (!k) return;
        if (seen[k]) el.remove(); else seen[k] = 1;
      });
    }, 150);
  }
  /* 保存并同步后，核对酒馆内存里的词条顺序是不是和刚保存的一致 */
  function liveOrderMismatch(preset) {
    try {
      var c = stCtx(), live = c && c.chatCompletionSettings;
      if (!live || !Array.isArray(live.prompt_order) || !Array.isArray(preset.prompt_order)) return false;
      function pick(arr) { for (var i = 0; i < arr.length; i++) if (arr[i] && String(arr[i].character_id) === '100001' && Array.isArray(arr[i].order)) return arr[i].order; return null; }
      var want = pick(preset.prompt_order), got = pick(live.prompt_order);
      if (!want || !got) return false;
      function ids(a) { return a.map(function (o) { return o.identifier; }).join('|'); }
      return ids(want) !== ids(got);
    } catch (e) { return false; }
  }
  function tavernListMismatch(preset) {
    try {
      var nodes = D.querySelectorAll('#completion_prompt_manager_list [data-pm-identifier]');
      if (!nodes.length || !Array.isArray(preset.prompt_order)) return false;
      var dom = Array.prototype.map.call(nodes, function (e) { return e.getAttribute('data-pm-identifier'); });
      var po = null, i;
      for (i = 0; i < preset.prompt_order.length; i++) if (preset.prompt_order[i] && String(preset.prompt_order[i].character_id) === '100001' && Array.isArray(preset.prompt_order[i].order)) po = preset.prompt_order[i].order;
      if (!po) return false;
      var want = po.map(function (o) { return o.identifier; }), inDom = {}, inWant = {};
      dom.forEach(function (x) { inDom[x] = 1; }); want.forEach(function (x) { inWant[x] = 1; });
      var orig = {}; ((S && S.src && S.src.prompts) || []).forEach(function (p) { orig[p.identifier] = 1; });
      if (want.some(function (x) { return !orig[x] && !inDom[x]; })) return true;      /* 新增的词条在酒馆列表里还没出现 */
      return want.filter(function (x) { return inDom[x]; }).join('|') !== dom.filter(function (x) { return inWant[x]; }).join('|');
    } catch (e) { return false; }
  }
  /* ---------- 保存后核对：文件 / 酒馆内存 / 酒馆页面列表，三层各自是不是新顺序 ---------- */
  function orderIds(po) {
    if (!Array.isArray(po)) return null;
    var pick = null, i, id;
    ['100001', '100000'].forEach(function (want) {
      if (pick) return;
      for (i = 0; i < po.length; i++) if (po[i] && String(po[i].character_id) === want && Array.isArray(po[i].order)) { pick = po[i].order; return; }
    });
    if (!pick) for (i = 0; i < po.length; i++) if (po[i] && Array.isArray(po[i].order)) { pick = po[i].order; break; }
    return pick ? pick.map(function (o) { return o.identifier; }) : null;
  }
  /* true=和刚保存的一致；false=不一致；null=这一层读不到，无法判断 */
  function sameOrder(want, got, orig) {
    if (!want || !got) return null;
    var inGot = {}, inWant = {};
    got.forEach(function (x) { inGot[x] = 1; }); want.forEach(function (x) { inWant[x] = 1; });
    if (want.some(function (x) { return !orig[x] && !inGot[x]; })) return false;      /* 新增的词条这一层里还没有 */
    return want.filter(function (x) { return inGot[x]; }).join('|') === got.filter(function (x) { return inWant[x]; }).join('|');
  }
  async function verifySync(name, preset) {
    var orig = {}; ((S && S.src && S.src.prompts) || []).forEach(function (p) { orig[p.identifier] = 1; });
    var want = orderIds(preset.prompt_order), r = { file: null, live: null, dom: null };
    try { var after = await loadPresets(); DB = after; r.file = after.map[name] ? sameOrder(want, orderIds(after.map[name].prompt_order), orig) : false; } catch (e) {}
    try { var c = stCtx(), live = c && c.chatCompletionSettings; if (live) r.live = sameOrder(want, orderIds(live.prompt_order), orig); } catch (e) {}
    try {
      var nodes = D.querySelectorAll('#completion_prompt_manager_list [data-pm-identifier]');
      if (nodes.length) r.dom = sameOrder(want, Array.prototype.map.call(nodes, function (e) { return e.getAttribute('data-pm-identifier'); }), orig);
    } catch (e) {}
    r.bad = r.file === false || r.live === false || r.dom === false;
    return r;
  }
  function syncReport(r) {
    function t(v, okText, badText) { return v === true ? '✓ ' + okText : v === false ? '✗ ' + badText : '— 这个酒馆读不到，没法核对'; }
    return '文件（预设文件本身）：' + t(r.file, '已是新顺序', '不是新顺序，保存可能没写进去') + '\n' +
      '酒馆内存（酒馆正在用的）：' + t(r.live, '已是新顺序', '还是旧顺序') + '\n' +
      '酒馆页面列表（你看到的）：' + t(r.dom, '已是新顺序', '还是旧顺序');
  }
  var sleep = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  async function checkAndReport(name, preset) {
    await sleep(800);
    var r = await verifySync(name, preset);
    if (r.bad && r.file !== false) {
      /* 文件是对的、酒馆没跟上：再让酒馆重新加载一次这个预设 */
      try { var c = stCtx(), pm = c && c.getPresetManager && c.getPresetManager('openai'); var v = pm && pm.findPreset(name); if (v != null && pm.selectPreset) pm.selectPreset(v); } catch (e) {}
      await sleep(1000);
      r = await verifySync(name, preset);
    }
    if (!r.bad) { toast('已保存，酒馆里已同步 ✓'); return; }
    dialog('酒馆里的顺序没同步上', '已经保存到「' + name + '」，但核对结果是：\n\n' + syncReport(r) + '\n\n刷新页面后酒馆会按文件重新读取。如果刷新后仍然不对，请把这个窗口截图发给我。',
      [{ text: '稍后' }, { text: '刷新页面', primary: true, fn: function () { P.location.reload(); } }]);
  }
  async function doSaveCurrent() {
    var name = S.main;
    try {
      var preset = exportPreset();
      var res = await overwritePreset(name, preset, S.mode === 'edit');
      S.dirty = false; tgAfterSave(name, preset);
      if (res.mode === 'pm') { toast('已保存，正在核对酒馆里是否同步…'); checkAndReport(name, preset); }
      else dialog('保存成功', '已保存到「' + name + '」。这个版本的酒馆需要刷新页面，才会显示最新内容；不刷新的话，酒馆里还是旧内容，之后它自己保存时可能盖掉这次改动。' + (res.err ? '（酒馆自带同步没成功，原因：' + res.err + '）' : ''), [{ text: '稍后' }, { text: '刷新页面', primary: true, fn: function () { P.location.reload(); } }]);
    } catch (e) { dialog('保存失败', String(e && e.message || e), [{ text: '好', primary: true }]); }
  }
  function closeApp() {
    if (S && (S.dirty || subDirty())) {
      dialog('有改动还没保存', '现在退出会丢掉这些改动。', [{ text: '继续编辑' }, { text: '放弃并退出', primary: true, fn: function () { S = null; ROOT.classList.remove('on'); } }]);
      return;
    }
    S = null; ROOT.classList.remove('on');
  }


  /* ---------- 💡 缝预设小tips（个人经验也可能有不足之处） ----------
     文字来源（按这个顺序取第一个有的）：
       ① 下面 TIPS_URL 填了网址 → 每次打开都去读那个文本文件（作者改文件，所有人下次打开就看到新的）
       ② 脚本变量 tips（在 💡 窗口里点 ✏️ 修改并保存；导出脚本时会跟着一起导出，别人导入就看到）
       ③ 内置的默认文字 */
  var TIPS_URL = '';   /* 想让所有人“实时”看到最新 tips：把文本文件放到 GitHub/Gist 的 raw 地址填在这里（要能直接打开看到纯文字）。留空就不联网 */
  var TIPS_DEFAULT = [
      '核心:模型对于在预设中间位置的条目注意力低于在预设首段和尾段的注意力，所以一般把重要的条目放在首段和尾段。',
      '',
      '一句话总纲：缝一条条目 = 先认它是什么类型、限制谁，再缝到主体预设的同类型邻居旁；它依赖的变量 / 破限 / cot，主体预设里有就接顺，没有的话一般不强求（缝预设的高手就当我没说啊）。',
      '',
      '一、归类（核心动作，这条对所有预设都成立）',
      '- 看到喜欢的条目（例"肌肤饥渴"），先定性：什么类型、限制谁、对谁起作用。',
      '- 对 char 起作用的行为类 → 放进主体预设同类型条目下，跟同类做邻居。',
      '- 缝进去后看周围邻居：邻居是纯文本就写纯文本；邻居带 set 变量，再给新条目取名、补 set/adder，和同类保持一致。邻居没有变量一般不自己加。',
      '- 归类是默认位置；注意力是例外——重要条目可往头尾挪，但考虑适应同类逻辑也蛮好。',
      '二、变量',
      '- 当你缝入的条目用到变量时，用到的那几处标题要一致，有哪几处补哪几处：① 条目本身命名+set/adder；② 规则尾部"获取变量"条目（若存在）补同名标题；③ 首端变量条目（若有）补同名标题。',
      '- 首端变量的作用是清空变量条目字数、让词符计数准确。',
      '三、破限',
      '- 头部：常见顺序是 ① 变量 → ② 随机参数 → ③ 破限→ ④模型身份定义（如预设叫"未定"、定义"模型=作家未定"，常在第3）。这几样有些未必齐全。',
      '- 尾部：常见是 最尾=卡cot（"好的，开始创作"类，也就是引导模型输出这种类型）→ 倒数第2=破限（一般含防空回、防截断）。同样不一定都有，有些预设的破限只有头或者只有尾。',
      '- 原则：别按模板去套，先看清主体预设自己是怎么排的，照着它的实际结构对位，位置略有出入没关系。',
      '',
      '四、COT（思维链，有则对位）',
      '- 如果主体预设带 cot（作者要求模型输出时走的思考步骤），缝来的思考步骤类条目就缝到对应步骤位置。',
      '-可能的 cot结构：有些预设cot全在一个条目里，有些cot在多个条目里，看主体是哪种对应着把想要的思考步骤的条目可对应着类型缝进去就好，比如关于nsfw的思考步骤，缝到对应的地方。',
      '',
      '五、NSFW',
      '不是另起一摊，缝到主体预设里对应位置（同类行为条目旁 / 它自己的破限覆盖范围内），如果主体预设里没有nsfw相关条目，需要考虑模型注意力（中间低两边高原则）情况可以放在靠近中间位置。'
    ].join('\n');
  async function tipsVarGet() {
    try { if (typeof getVariables === 'function' && typeof getScriptId === 'function') { var v = await getVariables({ type: 'script', script_id: getScriptId() }); if (v && typeof v.tips === 'string' && v.tips.trim()) return v.tips; } } catch (e) {}
    var l = lsGet('tips_local', ''); return (typeof l === 'string' && l.trim()) ? l : '';
  }
  async function tipsSave(text) {
    lsSet('tips_local', text);
    try {
      if (typeof getVariables === 'function' && typeof replaceVariables === 'function' && typeof getScriptId === 'function') {
        var sid = getScriptId(), v = (await getVariables({ type: 'script', script_id: sid })) || {};
        v.tips = text; await replaceVariables(v, { type: 'script', script_id: sid }); return true;
      }
    } catch (e) {}
    return false;
  }
  async function tipsLoad() {
    if (TIPS_URL) {
      try {
        var r = await Promise.race([P.fetch(TIPS_URL + (TIPS_URL.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store' }), new Promise(function (_, no) { setTimeout(function () { no(new Error('timeout')); }, 4000); })]);
        if (r.ok) { var t = await r.text(); if (t.trim()) { lsSet('tips_remote', t); return { text: t, src: 'remote' }; } }
      } catch (e) {}
      var c = lsGet('tips_remote', ''); if (typeof c === 'string' && c.trim()) return { text: c, src: 'remote' };
    }
    var v = await tipsVarGet();
    return v ? { text: v, src: 'var' } : { text: TIPS_DEFAULT, src: 'default' };
  }
  async function openTutorial() {
    closeLayers();
    var TITLE = '💡 缝预设小tips（个人经验也可能有不足之处）';
    var cur = { text: TIPS_DEFAULT, src: 'default' };
    var body = h('div', { class: 'pst-body1' });
    var editBtn = h('button', { class: 'pst-ib', text: '✏️', title: '修改这份 tips', onclick: function () { showEdit(); } });
    var full = h('div', { class: 'pst-full', style: 'position:absolute;inset:0;z-index:7;display:flex;flex-direction:column;background:var(--bg)' }, [
      h('div', { class: 'pst-hdr' }, [h('div', { class: 'pst-ttl', text: TITLE, style: 'font-size:15px;white-space:normal;line-height:1.3' }), editBtn,
        h('button', { class: 'pst-ib', html: SVG.close, title: '关闭', onclick: function () { full.remove(); } })]), body]);
    ROOT.appendChild(full);
    body.appendChild(h('div', { class: 'pst-pn', text: '正在读取…' }));
    cur = await tipsLoad();
    if (!full.isConnected) return;
    showView();
    function showView() {
      body.innerHTML = '';
      editBtn.style.display = cur.src === 'remote' ? 'none' : '';
      var box = h('div', { style: 'display:flex;flex-direction:column;gap:6px;font-size:15px;line-height:1.7;word-break:break-all' });
      cur.text.split('\n').forEach(function (t) {
        if (!t.trim()) return;
        var m = t.match(/^(核心[:：]|一句话总纲[：:])([\s\S]*)$/);
        if (m) { box.appendChild(h('div', { style: 'color:var(--tx)' }, [h('span', { text: m[1], style: 'font-weight:800;color:var(--ac);font-size:16px' }), D.createTextNode(m[2])])); return; }
        if (/^[一二三四五六七八九十]、/.test(t)) { box.appendChild(h('div', { text: t, style: 'margin-top:10px;font-weight:800;color:var(--ac);font-size:16px' })); return; }
        box.appendChild(h('div', { text: t, style: 'color:var(--tx);opacity:.92;padding-left:2px' }));
      });
      body.appendChild(box);
    }
    function showEdit() {
      body.innerHTML = '';
      var ta = h('textarea', { class: 'pst-ta', style: 'height:56vh' }); ta.value = cur.text;
      body.appendChild(h('div', { class: 'pst-pn', style: 'padding:0 2px 8px', text: '直接改文字就行：以「一、」「二、」或「核心：」「一句话总纲：」开头的行会自动加粗上色，其余照原样显示。点保存后，把这个脚本导出给别人，对方导入就能看到你改好的内容。' }));
      body.appendChild(ta);
      body.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:10px;flex-wrap:wrap' }, [
        h('button', { class: 'pst-gb', text: '取消', onclick: showView }),
        h('button', { class: 'pst-gb', text: '恢复默认', onclick: function () {
          dialog('恢复默认文字？', '会丢掉你改过的内容，变回脚本自带的那份。', [{ text: '取消' }, { text: '恢复', primary: true, fn: async function () {
            await tipsSave(''); cur = { text: TIPS_DEFAULT, src: 'default' }; showView(); toast('已恢复默认');
          } }]);
        } }),
        h('button', { class: 'pst-gb', text: '复制全文', onclick: function () {
          var done = function () { toast('已复制'); };
          try { P.navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); D.execCommand('copy'); done(); }); } catch (e) { try { ta.select(); D.execCommand('copy'); done(); } catch (e2) {} }
        } }),
        h('button', { class: 'pst-pb', text: '保存', onclick: async function () {
          var v = ta.value.replace(/\s+$/, '');
          if (!v.trim()) { toast('内容不能为空；想变回默认请点「恢复默认」'); return; }
          var ok = await tipsSave(v); cur = { text: v, src: 'var' }; showView();
          toast(ok ? '已保存，导出脚本时会一起带上' : '已保存在本机；这个酒馆助手读不到脚本变量，导出时不会带上');
        } })]));
    }
  }

  /* ---------- 开始页：选主体 / 次体 ---------- */
  async function showSetup() {
    S = null; SUBW = {};
    var view = h('div', { class: 'pst-view' }), body = h('div', { class: 'pst-body1' });
    view.appendChild(h('div', { class: 'pst-hdr' }, [h('div', { class: 'pst-ttl', text: '🧵 预设缝合神器' }), h('button', { class: 'pst-ib', text: '🔄', title: '重新读取预设', onclick: function () { DB = null; showSetup(); } }), h('button', { class: 'pst-ib', text: '💡', title: '缝预设小tips（个人经验也可能有不足之处）', onclick: openTutorial }), themeBtn(), h('button', { class: 'pst-ib', html: SVG.close, onclick: closeApp })]));
    view.appendChild(body); setView(view);
    body.appendChild(h('div', { class: 'pst-sec', text: '正在读取酒馆里的预设…' }));
    if (!DB && warmP) { try { await warmP; } catch (e) {} }
    if (DB) { loadPresets().then(function (d) { DB = d; }).catch(function () {}); }   /* 先用缓存秒开，后台悄悄更新 */
    else try { DB = await loadPresets(); } catch (e) {
      body.innerHTML = ''; body.appendChild(h('div', { class: 'pst-err', text: '读取失败：' + (e && e.message || e) }));
      body.appendChild(h('button', { class: 'pst-gb', text: '重试', onclick: showSetup })); return;
    }
    if (DB.ok.length < 2) { body.innerHTML = ''; body.appendChild(h('div', { class: 'pst-err', text: '至少需要 2 个预设才能缝合（现在只读到 ' + DB.ok.length + ' 个）。' })); return; }
    var last = lsGet('sel', {}), sel = { main: DB.ok.indexOf(last.main) >= 0 ? last.main : null, subs: (last.subs || []).filter(function (n) { return DB.ok.indexOf(n) >= 0 && n !== last.main; }).slice(0, 6) };
    var startBtn = h('button', { class: 'pst-pb dis', text: '进入缝合' });
    var mainBox = h('div', { class: 'pst-plist' }), subBox = h('div', { class: 'pst-plist' });
    body.innerHTML = '';
    body.appendChild(h('div', { class: 'pst-step', html: '第一步：选中主体预设<small>（需要被修改和使用的）</small>' })); body.appendChild(mainBox);
    body.appendChild(h('div', { class: 'pst-step', html: '第二步：次体预设<small>（最多选 6 个预设，是可以缝合到主体预设上的预设）</small>' })); body.appendChild(subBox);
    body.appendChild(h('div', { style: 'margin-top:16px;display:flex' }, [startBtn]));
    body.appendChild(h('div', { class: 'pst-sec', text: '缝合完成后可保存到主体预设，也可另存为新预设。' }));
    function draw() {
      mainBox.innerHTML = ''; subBox.innerHTML = '';
      DB.ok.forEach(function (n) {
        var cnt = DB.map[n].prompts.length;
        mainBox.appendChild(h('button', { class: 'pst-pi' + (sel.main === n ? ' on' : ''), onclick: function () {
          sel.main = n; sel.subs = sel.subs.filter(function (x) { return x !== n; }); draw();
        } }, [h('span', { class: 'ck', text: sel.main === n ? '✓' : '' }), h('span', { class: 'nm', text: n }), h('span', { class: 'ct', text: cnt + ' 条' })]));
        var on = sel.subs.indexOf(n) >= 0;
        subBox.appendChild(h('button', { class: 'pst-pi sq' + (on ? ' on' : '') + (sel.main === n ? ' dis' : ''), onclick: function () {
          if (on) sel.subs = sel.subs.filter(function (x) { return x !== n; });
          else if (sel.subs.length >= 6) { toast('最多选 6 个次体预设'); return; }
          else sel.subs.push(n);
          draw();
        } }, [h('span', { class: 'ck', text: on ? '✓' : '' }), h('span', { class: 'nm', text: n }), h('span', { class: 'ct', text: cnt + ' 条' })]));
      });
      startBtn.className = 'pst-pb' + (sel.main && sel.subs.length ? '' : ' dis');
      startBtn.textContent = '进入缝合' + (sel.subs.length ? '（次体 ' + sel.subs.length + ' 个）' : '');
    }
    startBtn.onclick = function () { lsSet('sel', sel); startEdit(sel.main, sel.subs.slice(), 'stitch'); };
    draw();
  }

  /* ---------- 编辑页 ---------- */
  function startEdit(main, subs, mode, rawOverride) {
    var m = buildModel(rawOverride || DB.map[main]), edit = mode === 'edit';
    var rs = readRS(rawOverride || DB.map[main]); SUBW = {}; var grpRaw = rawOverride || DB.map[main];
    S = { main: main, subs: subs, src: m.src, tIdx: m.tIdx, used: m.used, unused: m.unused, seq: m.seq, open: {}, dirty: false, filter: '', rolePos: lsGet('rolepos', 'bottom'), mode: edit ? 'edit' : 'stitch', backedUp: false, groups: {}, hadGroups: false, groupsTouched: false, regex: rs.regex, scripts: rs.scripts, shape: rs.shape, rsTouched: false };
    readGroups(grpRaw);
    undoStack = []; redoStack = [];
    var view = h('div', { class: 'pst-view' });
    UI.undo = h('button', { class: 'pst-ib dis', html: SVG.undo, title: '撤销（一步）', onclick: undo });
    UI.redo = h('button', { class: 'pst-ib dis', html: SVG.redo, title: '恢复（重做一步）', onclick: redo });
    UI.list = h('div', { class: 'pst-list' });
    UI.rp = h('button', { class: 'pst-gb', style: 'height:34px;padding:0 10px;font-size:12px', text: '', onclick: function () {
      S.rolePos = S.rolePos === 'top' ? 'bottom' : 'top'; lsSet('rolepos', S.rolePos); render(); } });
    var hk = [
      h('button', { class: 'pst-ib', html: SVG.back, onclick: function () { if (S.mode === 'edit' || S.dirty || subDirty()) closeApp(); else showSetup(); } }),
      h('div', { class: 'pst-ttl', text: main }), UI.undo, UI.redo, themeBtn()];
    if (edit) { hk.push(h('button', { class: 'pst-ib', html: SVG.more, onclick: function (e) { topMenu(e.currentTarget); } })); hk.push(h('button', { class: 'pst-pb', text: '保存', onclick: saveCurrent })); }
    else hk.push(h('button', { class: 'pst-pb', text: '保存', onclick: saveChoice }));
    view.appendChild(h('div', { class: 'pst-hdr' }, hk));
    if (edit) view.appendChild(h('div', { class: 'pst-pn', style: 'padding:8px 14px 0', text: '✏️ 正在编辑酒馆当前选中的预设。点「保存」后，酒馆里这个预设的内容会同步更新（只同步内容，样式不同步）。' }));
    if (edit) view.appendChild(h('div', { class: 'pst-tools on', style: 'padding:6px 12px;justify-content:space-between' }, [
      h('div', { class: 'pst-rp', text: '共 ' + S.used.length + ' 条' + (S.unused.length ? '，另有 ' + S.unused.length + ' 条未使用' : '') }),
      h('div', { class: 'pst-rp' }, [h('span', { text: '角色栏在内容框' }), UI.rp])]));
    else view.appendChild(h('div', { class: 'pst-pn', style: 'padding:9px 14px;border-bottom:1px solid var(--bd);font-size:13px', text: '点击🧵按钮进行预设或者世界书去缝，正则脚本缝合在最底部。' }));
    view.appendChild(UI.list);
    setView(view); render();
  }
  function markDirty() { S.dirty = true; }
  /* ---------- 撤销 / 恢复（像 Word 一样一步一步来） ----------
     每做一个动作（删、移、增、复制、开关、改分组……）之前存一份“动作前”的完整快照；
     撤销 = 回到上一份快照（当前状态放进“恢复”栈），恢复 = 再走回去。
     改提示词内容/名字：从点进输入框到离开算“一次修改”，撤销时直接回到修改前的整段内容，不是一个字一个字退。 */
  function updateUndo() {
    if (UI.undo) UI.undo.className = 'pst-ib' + (undoStack.length ? '' : ' dis');
    if (UI.redo) UI.redo.className = 'pst-ib' + (redoStack.length ? '' : ' dis');
  }
  function pack(it) { return { p: it.p, en: it.en, seq: it.seq, meta: it.meta || null, g: it.g || null, used: it.used }; }
  function snapString() { return JSON.stringify({ used: S.used.map(pack), unused: S.unused.map(pack), regex: S.regex, scripts: S.scripts, groups: S.groups }); }
  function pushUndo(str) {
    var snap = str || snapString();
    if (undoStack.length && undoStack[undoStack.length - 1] === snap) return;     /* 同一个状态不重复记 */
    undoStack.push(snap); if (undoStack.length > 100) undoStack.shift();
    redoStack = []; updateUndo();
  }
  function restoreSnap(str) {
    var snap = JSON.parse(str), cur = {};
    S.used.concat(S.unused).forEach(function (it) { cur[it.p.identifier] = it; });
    function back(pk) {
      var o = cur[pk.p.identifier] || {};
      o.p = pk.p; o.en = pk.en; o.seq = pk.seq; o.meta = pk.meta; o.g = pk.g || null; if (pk.used !== undefined) o.used = pk.used;
      return o;
    }
    S.used = snap.used.map(back); S.unused = snap.unused.map(back);
    if (snap.groups) {
      var viewC = {}; Object.keys(S.groups || {}).forEach(function (k) { viewC[k] = !!S.groups[k].collapsed; });
      S.groups = snap.groups;
      Object.keys(S.groups).forEach(function (k) { if (k in viewC) S.groups[k].collapsed = viewC[k]; });   /* 折叠/展开只是看的方式，不跟着撤销 */
      S.groupsTouched = true;
    }
    if (snap.regex && JSON.stringify(snap.regex) !== JSON.stringify(S.regex)) { S.regex = snap.regex; S.rsTouched = true; }
    if (snap.scripts && JSON.stringify(snap.scripts) !== JSON.stringify(S.scripts)) { S.scripts = snap.scripts; S.rsTouched = true; }
    markDirty(); render(); updateUndo();
  }
  function undo() {
    endEditSession();
    if (!undoStack.length) return;
    redoStack.push(snapString());
    restoreSnap(undoStack.pop()); toast('已撤销一步');
  }
  function redo() {
    endEditSession();
    if (!redoStack.length) return;
    undoStack.push(snapString());
    restoreSnap(redoStack.pop()); toast('已恢复一步');
  }
  /* 输入框“一次修改”：获得焦点时记下修改前的样子，第一次真的改动时才记成一步 */
  var EDIT_SES = null;
  function bindEditSession(el) {
    el.addEventListener('focus', function () { EDIT_SES = { el: el, snap: snapString(), pushed: false }; });
    el.addEventListener('input', function () {
      if (!EDIT_SES || EDIT_SES.el !== el) EDIT_SES = { el: el, snap: null, pushed: false };
      if (!EDIT_SES.pushed) { EDIT_SES.pushed = true; if (EDIT_SES.snap) pushUndo(EDIT_SES.snap); }
    }, true);
    el.addEventListener('blur', function () { if (EDIT_SES && EDIT_SES.el === el) EDIT_SES = null; });
  }
  function endEditSession() { EDIT_SES = null; }
  function applyFilter() {
    var k = S.filter, shown = 0;
    Array.prototype.forEach.call(UI.list.querySelectorAll('.pst-card'), function (r) {
      var it = r.__it, hit = !k || (String(it.p.name || '').toLowerCase().indexOf(k) >= 0 || String(it.p.content || '').toLowerCase().indexOf(k) >= 0);
      r.style.display = hit ? '' : 'none'; if (hit) shown++;
      if (r.__gz !== undefined || r.classList.contains('gz')) r.classList.toggle('gz', !k && !!r.__gz);   /* 搜索时折叠的分组也要能搜到 */
    });
  }

  function alignEditorGroupSwitches() {
    if (!UI.list || !S || S.mode !== 'edit') return;
    var refs = UI.list.querySelectorAll('.pst-card:not(.unused) .pst-sw'), ref = null;
    for (var i = 0; i < refs.length; i++) { if (!refs[i].getClientRects || refs[i].getClientRects().length) { ref = refs[i]; break; } }
    if (!ref || !ref.getBoundingClientRect) return;
    var rr = ref.getBoundingClientRect(), target = rr.left + rr.width / 2, listRect = UI.list.getBoundingClientRect();
    var sx = UI.list.offsetWidth && listRect.width ? listRect.width / UI.list.offsetWidth : 1;
    Array.prototype.forEach.call(UI.list.querySelectorAll('.pst-gh .pst-sw'), function (sw) {
      sw.style.transform = 'none'; var r = sw.getBoundingClientRect(); sw.style.transform = 'translateX(' + ((target - (r.left + r.width / 2)) / sx + 3) + 'px)';
    });
  }
  function render() {
    var list = UI.list, keep = list.scrollTop;
    list.innerHTML = '';
    UI.rp.textContent = S.rolePos === 'top' ? '上方（点我切换）' : '下方（点我切换）';
    list.classList.toggle('hg', Object.keys(S.groups).length > 0);
    var prevG = null;
    S.used.forEach(function (it) {
      var g = gOf(it);
      if (g !== prevG) { list.appendChild(groupHeader(g, it)); prevG = g; }
      var row = card(it, false);
      if (g) { row.classList.add('ing'); row.style.setProperty('--gc', S.groups[g].color || PAL[0]); if (S.groups[g].collapsed) { row.classList.add('gz'); row.__gz = true; } }
      list.appendChild(row);
    });
    list.appendChild(rsSection());
    if (S.unused.length) {
      list.appendChild(h('div', { class: 'pst-secH', text: '未使用的词条（不会发给模型，可从这里放回列表）' }));
      S.unused.forEach(function (it) { list.appendChild(card(it, true)); });
    }
    list.scrollTop = keep; if (S.filter) applyFilter(); if (S.mode === 'edit') { alignEditorGroupSwitches(); if (P.requestAnimationFrame) P.requestAnimationFrame(alignEditorGroupSwitches); setTimeout(alignEditorGroupSwitches, 80); }
  }

  function card(it, unused) {
    var p = it.p, locked = !!p.marker, isOpen = !!S.open[p.identifier];
    var row = h('div', { class: 'pst-card' + (!unused && !(S.mode === 'edit' ? effectiveEnabled(it) : it.en) ? ' off' : '') + (unused ? ' unused' : '') + (isOpen && !locked ? ' open' : ''), 'data-id': p.identifier });
    row.__it = it;
    var hd = h('div', { class: 'pst-hd' + (unused ? ' nd' : ''), html: SVG.grip });
    if (!unused) bindDrag(hd, row);
    var nw = h('div', { class: 'pst-nw' });
    if (locked) nw.appendChild(h('div', { class: 'pst-nm lk', text: '✱ ' + (p.name || p.identifier) }));
    else {
      nw.appendChild(h('input', { class: 'pst-nm', value: p.name || '', placeholder: '（未命名词条）', oninput: function (e) { it.p.name = e.target.value; markDirty(); } }));
      nw.firstChild.value = p.name || ''; bindEditSession(nw.firstChild);
      nw.appendChild(h('button', { class: 'pst-v', html: SVG.chev, onclick: function () {
        S.open[p.identifier] = !S.open[p.identifier]; row.classList.toggle('open', !!S.open[p.identifier]); if (S.open[p.identifier]) buildBody(row, it);
      } }));
    }
    var top = h('div', { class: 'pst-top' }, [hd, nw]);
    if (!unused) {
      if (S.mode !== 'edit') top.appendChild(h('button', { class: 'pst-ib', text: '🧵', title: '从别的预设缝一条到这条下面', onclick: function () { openSheet(it); } }));
      top.appendChild(h('button', { class: 'pst-sw' + (it.en ? ' on' : ''), onclick: function (e) { pushUndo(); it.en = !it.en; e.currentTarget.classList.toggle('on', it.en); row.classList.toggle('off', !(S.mode === 'edit' ? effectiveEnabled(it) : it.en)); markDirty(); } }));
      top.appendChild(h('button', { class: 'pst-ib', html: SVG.plus, title: '在下面新增空词条', onclick: function () { addBlank(it); } }));
    }
    top.appendChild(h('button', { class: 'pst-ib', html: SVG.more, onclick: function (e) { openMenu(e.currentTarget, it, unused); } }));
    row.appendChild(top);
    var body = h('div', { class: 'pst-body' }); row.appendChild(body);
    if (locked) { /* 系统占位条目没有可编辑内容 */ }
    else if (isOpen) buildBody(row, it);
    return row;
  }
  function buildBody(row, it) {
    var body = row.querySelector('.pst-body'); if (body.firstChild) return;
    var p = it.p;
    var ta = h('textarea', { class: 'pst-ta', placeholder: '提示词内容（这里可以直接修改）', oninput: function (e) { it.p.content = e.target.value; markDirty(); } });
    ta.value = p.content || ''; bindEditSession(ta);
    var role = h('div', { class: 'pst-role' });
    ['system', 'user', 'assistant'].forEach(function (r) {
      var b = h('button', { text: r, class: (p.role || 'system') === r ? 'on' : '', onclick: function () {
        if ((it.p.role || 'system') !== r) pushUndo(); it.p.role = r; markDirty(); Array.prototype.forEach.call(role.children, function (x) { x.classList.toggle('on', x === b); }); } });
      role.appendChild(b);
    });
    if (S.rolePos === 'top') { body.appendChild(role); body.appendChild(ta); } else { body.appendChild(ta); body.appendChild(role); }
  }

  /* ---------- 增 / 复制 / 删 / 移动 ---------- */
  function flash(id) {
    var r = UI.list.querySelector('[data-id="' + id + '"]');
    if (r) { UI.list.scrollTop = Math.max(0, r.offsetTop - UI.list.clientHeight / 3); r.classList.add('flash'); }
  }
  /* ---------- 分组（我们自己的）：标题条下面、到下一个标题条之前的词条属于这个组 ----------
     分组信息存在预设的 extensions.stitch_groups，词条顺序永远以列表为准，所以不会再出现“词条跑到组最下面” */
  function gOf(it) { return it.g && S.groups[it.g] ? it.g : null; }
  function effectiveEnabled(it) { var gid = gOf(it); return !!it.en && (!gid || S.groups[gid].enabled !== false); }
  function readGroups(raw) {
    var ext = (raw && raw.extensions && typeof raw.extensions === 'object') ? raw.extensions : {};
    var list = Array.isArray(ext.stitch_groups) ? ext.stitch_groups : [], map = {};
    S.groups = {}; S.hadGroups = Array.isArray(ext.stitch_groups);
    list.forEach(function (g, gi) {
      if (!g || !g.id) return;
      S.groups[g.id] = { name: String(g.name || '分组'), collapsed: !!g.collapsed, color: g.color || PAL[gi % PAL.length], enabled: g.enabled !== false };
      (Array.isArray(g.ids) ? g.ids : []).forEach(function (id) { map[id] = g.id; });
    });
    Object.keys(S.groups).forEach(function (gid) {
      var ov = S && S.main ? tgOv(S.main, gid) : {};
      if (ov.n != null) S.groups[gid].name = String(ov.n);
      if (ov.c !== undefined) S.groups[gid].collapsed = !!ov.c;
      if (ov.e !== undefined) S.groups[gid].enabled = !!ov.e;
      (Array.isArray(ov.a) ? ov.a : []).forEach(function (x) { map[x] = gid; });
      (Array.isArray(ov.r) ? ov.r : []).forEach(function (x) { if (map[x] === gid) delete map[x]; });
    });
    S.used.forEach(function (it) { var id = it.p.identifier; it.g = map[id] || null; });
  }
  function writeGroups(out) {
    var order = [], ids = {};
    S.used.forEach(function (it) { var g = gOf(it); if (!g) return; if (!ids[g]) { ids[g] = []; order.push(g); } ids[g].push(it.p.identifier); });
    if (!order.length && !S.hadGroups) return;
    if (!out.extensions || typeof out.extensions !== 'object' || Array.isArray(out.extensions)) out.extensions = {};
    out.extensions.stitch_groups = order.map(function (g) { return { id: g, name: S.groups[g].name, collapsed: !!S.groups[g].collapsed, color: S.groups[g].color || PAL[0], enabled: S.groups[g].enabled !== false, ids: ids[g] }; });
  }
  function runItems(first) {
    var i = S.used.indexOf(first), g0 = gOf(first), out = [];
    for (; i >= 0 && i < S.used.length && gOf(S.used[i]) === g0; i++) out.push(S.used[i]);
    return out;
  }
  function askName(title, init, ok) {
    var inp = h('input', { class: 'pst-in', placeholder: '分组名', style: 'width:100%' });
    inp.value = init || '';
    dialog(title, '', [{ text: '取消' }, { text: '确定', primary: true, fn: function () { var v = inp.value.trim(); if (!v) { toast('名字不能为空'); return false; } ok(v); } }], inp);
    setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) {} }, 60);
  }
  /* 新建分组：从这条开始，到你选的那一条为止（含首尾），中间所有词条都归入新分组 */
  function newGroupFrom(it) {
    var start = S.used.indexOf(it); if (start < 0) return;
    var nameInp = h('input', { class: 'pst-in', placeholder: '分组名', style: 'width:100%' });
    nameInp.value = '新分组';
    var sel = h('select', { class: 'pst-in', style: 'width:100%' });
    S.used.slice(start).forEach(function (x, k) {
      var nm = cleanName(x.p.name) || cleanName(x.p.identifier) || '（未命名）';
      if (nm.length > 26) nm = nm.slice(0, 26) + '…';
      sel.appendChild(h('option', { value: String(k), text: (k === 0 ? '只这一条　' : '到　') + '第 ' + (start + k + 1) + ' 条：' + nm }));
    });
    var box = h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, [
      h('div', { class: 'pst-pn', style: 'padding:0', text: '分组从「' + (cleanName(it.p.name) || '这一条') + '」开始（第 ' + (start + 1) + ' 条）。名字：' }), nameInp,
      h('div', { class: 'pst-pn', style: 'padding:0', text: '到哪一条为止（含这一条）：' }), sel]);
    dialog('新建分组', '', [{ text: '取消' }, { text: '确定', primary: true, fn: function () {
      var name = nameInp.value.trim(); if (!name) { toast('名字不能为空'); return false; }
      var end = start + parseInt(sel.value, 10) || start;
      pushUndo(); var gid = uuid();
      var usedCol = {}; Object.keys(S.groups).forEach(function (k) { usedCol[S.groups[k].color] = 1; });
      var col = PAL.filter(function (c) { return !usedCol[c]; })[0] || PAL[Object.keys(S.groups).length % PAL.length];
      S.groups[gid] = { name: name, collapsed: false, color: col, enabled: true };
      for (var i = start; i <= end && i < S.used.length; i++) S.used[i].g = gid;
      S.groupsTouched = true; markDirty(); render(); flash(it.p.identifier);
      toast('已新建分组「' + name + '」，共 ' + (end - start + 1) + ' 条');
    } }], box);
    setTimeout(function () { try { nameInp.focus(); nameInp.select(); } catch (e) {} }, 60);
  }
  function moveRun(first, dir) {
    var runs = [], cur = null;
    S.used.forEach(function (it) { var g = gOf(it); if (!cur || cur.g !== g) { cur = { g: g, items: [] }; runs.push(cur); } cur.items.push(it); });
    var idx = -1; runs.forEach(function (r, i) { if (r.items[0] === first) idx = i; });
    var to = idx + dir; if (idx < 0 || to < 0 || to >= runs.length) { toast(dir < 0 ? '已经在最上面了' : '已经在最下面了'); return; }
    pushUndo(); var t = runs[idx]; runs[idx] = runs[to]; runs[to] = t;
    S.used = [].concat.apply([], runs.map(function (r) { return r.items; }));
    markDirty(); render(); flash(first.p.identifier);
  }
  function groupMenu(btn, gid, first) {
    closeLayers();
    var menu = h('div', { class: 'pst-menu' });
    function item(text, fn, cls) { menu.appendChild(h('button', { class: cls || '', text: text, onclick: function () { menu.remove(); fn(); } })); }
    item('重命名', function () { askName('重命名分组', S.groups[gid].name, function (v) { pushUndo(); S.groups[gid].name = v; S.groupsTouched = true; markDirty(); render(); }); });
    if (S.mode === 'edit') {
      item('启用分组（已开启子词条生效）', function () { pushUndo(); S.groups[gid].enabled = true; markDirty(); render(); });
      item('停用分组（保留子词条选择）', function () { pushUndo(); S.groups[gid].enabled = false; markDirty(); render(); });
    } else {
      item('整组开启', function () { pushUndo(); runItems(first).forEach(function (x) { x.en = true; }); markDirty(); render(); });
      item('整组关闭', function () { pushUndo(); runItems(first).forEach(function (x) { x.en = false; }); markDirty(); render(); });
    }
    item('整组上移', function () { moveRun(first, -1); });
    item('整组下移', function () { moveRun(first, 1); });
    item('解散分组（词条保留，变成未分组）', function () {
      pushUndo(); S.used.forEach(function (x) { if (x.g === gid) x.g = null; }); delete S.groups[gid];
      S.groupsTouched = true; markDirty(); render(); toast('已解散分组');
    }, 'rd');
    placeMenu(menu, btn);
  }
  function groupHeader(gid, first) {
    var g = gid ? S.groups[gid] : null, members = runItems(first), n = members.length;
    var el = h('div', { class: 'pst-gh' + (gid ? '' : ' none') + (g && g.collapsed ? ' col' : ''), 'data-g': gid || '' });
    if (g && g.color) el.style.setProperty('--gc', g.color);
    if (!gid) { el.appendChild(h('div', { class: 'gn', text: '未分组' })); el.appendChild(h('div', { class: 'gc', text: n + ' 条' })); return el; }
    var ghd = h('div', { class: 'pst-hd', html: SVG.grip, title: '按住拖动整个分组' });
    bindGroupDrag(ghd, el, gid); el.appendChild(ghd);
    el.appendChild(h('span', { class: 'gv', html: SVG.chev }));
    el.appendChild(h('div', { class: 'gn', text: g.name }));
    el.appendChild(h('div', { class: 'gc', text: n + ' 条' }));
    el.appendChild(h('div', { class: 'gs', text: g.collapsed ? '已折叠' : '已展开' }));
    if (S.mode === 'edit') {
      var gateOn = g.enabled !== false;
      el.appendChild(h('button', { class: 'pst-sw' + (gateOn ? ' on' : ''), title: gateOn ? '停用本组（保留子词条选择）' : '启用本组（仅已开启子词条生效）', 'aria-label': gateOn ? '停用本组' : '启用本组', onclick: function (e) {
        e.preventDefault(); e.stopPropagation(); pushUndo(); g.enabled = !gateOn; markDirty(); render();
      } }));
      el.appendChild(h('span', { class: 'pst-hsp', 'aria-hidden': 'true' }));
    }
    el.appendChild(h('button', { class: 'pst-ib', html: SVG.more, onclick: function (e) { e.stopPropagation(); groupMenu(e.currentTarget, gid, first); } }));
    el.addEventListener('click', function () { if (S.noClick && Date.now() < S.noClick) return; g.collapsed = !g.collapsed; S.groupsTouched = true; render(); });
    return el;
  }
  function addBlank(after) {
    pushUndo(); var np = newPrompt('', '', 'system');
    var it = { p: np, en: true, seq: S.seq++, meta: null, g: after.g || null };
    S.used.splice(S.used.indexOf(after) + 1, 0, it); S.open[np.identifier] = true; markDirty(); render(); flash(np.identifier);
  }
  function stitchMany(after, sps) {
    pushUndo();
    var at = S.used.indexOf(after) + 1, ids = [];
    sps.forEach(function (sp) {
      var np = newPrompt(sp.name, sp.content, sp.role || 'system');
      S.used.splice(at++, 0, { p: np, en: true, seq: S.seq++, meta: null, g: after.g || null });
      ids.push(np.identifier);
    });
    markDirty(); render();
    var first = UI.list.querySelector('[data-id="' + ids[0] + '"]');
    if (first) UI.list.scrollTop = Math.max(0, first.offsetTop - UI.list.clientHeight / 3);
    ids.forEach(function (id) { var r = UI.list.querySelector('[data-id="' + id + '"]'); if (r) r.classList.add('flash'); });
    toast('已缝入 ' + ids.length + ' 个词条');
  }
  function stitchIn(after, sp) {
    pushUndo(); var np = newPrompt(sp.name, sp.content, sp.role || 'system');
    var it = { p: np, en: true, seq: S.seq++, meta: null, g: after.g || null };
    S.used.splice(S.used.indexOf(after) + 1, 0, it); markDirty(); render(); flash(np.identifier);
    toast('已缝入：' + (cleanName(sp.name) || '（未命名）'));
  }
  function openMenu(btn, it, unused) {
    closeLayers();
    var menu = h('div', { class: 'pst-menu' });
    function item(text, fn, cls) { menu.appendChild(h('button', { class: cls || '', text: text, onclick: fn })); }
    var delBtn;
    function del() {
      if (!delBtn.__ask) { delBtn.__ask = 1; delBtn.textContent = '再点一次确认删除'; return; }
      pushUndo(); S.used = S.used.filter(function (x) { return x !== it; }); S.unused = S.unused.filter(function (x) { return x !== it; });
      markDirty(); menu.remove(); render(); toast('已删除');
    }
    if (!unused) {
      item('复制这条', function () {
        pushUndo(); var np = clone(it.p); np.identifier = uuid(); np.name = (np.name || '') + ' 副本';
        var n = { p: np, en: it.en, seq: S.seq++, meta: it.meta ? clone(it.meta) : null, g: it.g || null }; if (n.meta) n.meta.identifier = np.identifier;
        S.used.splice(S.used.indexOf(it) + 1, 0, n); markDirty(); menu.remove(); render(); flash(np.identifier);
      });
      item('从这条开始新建分组…（再选到哪条为止）', function () { menu.remove(); newGroupFrom(it); });
      if (gOf(it)) item('移出分组', function () { pushUndo(); it.g = null; S.groupsTouched = true; markDirty(); menu.remove(); render(); flash(it.p.identifier); });
      item('移到最前', function () { pushUndo(); it.g = S.used.length ? (S.used[0].g || null) : null; S.used = [it].concat(S.used.filter(function (x) { return x !== it; })); markDirty(); menu.remove(); render(); flash(it.p.identifier); });
      item('移到最后', function () { pushUndo(); var rest = S.used.filter(function (x) { return x !== it; }); it.g = rest.length ? (rest[rest.length - 1].g || null) : null; S.used = rest.concat([it]); markDirty(); menu.remove(); render(); flash(it.p.identifier); });
    } else {
      item('放回列表末尾', function () { pushUndo(); S.unused = S.unused.filter(function (x) { return x !== it; }); it.en = true; it.g = S.used.length ? (S.used[S.used.length - 1].g || null) : null; S.used.push(it); markDirty(); menu.remove(); render(); flash(it.p.identifier); });
    }
    item('删除', del, 'rd'); delBtn = menu.lastChild;
    ROOT.appendChild(menu);
    var r = btn.getBoundingClientRect(), mh = menu.offsetHeight, top = r.bottom + 4;
    if (top + mh > P.innerHeight - 10) top = Math.max(10, r.top - mh - 4);
    menu.style.top = top + 'px'; menu.style.right = Math.max(8, P.innerWidth - r.right) + 'px';
    setTimeout(function () {
      var off = function (e) { if (!menu.contains(e.target)) { menu.remove(); ROOT.removeEventListener('pointerdown', off, true); } };
      ROOT.addEventListener('pointerdown', off, true);
    }, 0);
  }

  /* ---------- 整块拖动（分组标题 + 组里所有词条一起走，组内顺序不变） ----------
     o.block：要一起移动的元素（第一个是标题）；o.units()：除了这块以外、可以互换位置的“单元”（每个单元是一组元素）；
     块只会落在单元和单元之间，所以永远不会插进别的分组中间。 */
  function scrollParentOf(el) {
    for (var n = el && el.parentElement; n && n !== D.body && n !== D.documentElement; n = n.parentElement) {
      var cs = P.getComputedStyle(n); if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 2) return n;
    }
    return D.scrollingElement || D.documentElement;
  }
  function pstBlockDrag(o) {
    /* 按下后手指真的移动了 6px 才开始拖（只是点一下什么都不做）；
       松手/取消/切走/6 秒没动静都会结束，保证不会卡在“拖动中”一直空转 */
    var e = o.e, block = o.block, sc = o.scroller, y0 = e.clientY, lastY = e.clientY, active = true, started = false, raf = 0, moved = false, lastMove = Date.now(), dirty = true, grab = 0;
    function vis(els) {
      var t = Infinity, b = -Infinity;
      els.forEach(function (el) { var r = el.getBoundingClientRect(); if (r.height > 0) { if (r.top < t) t = r.top; if (r.bottom > b) b = r.bottom; } });
      return t === Infinity ? null : { top: t, bottom: b };
    }
    function put(ref) { var par = block[0].parentNode; block.forEach(function (el) { par.insertBefore(el, ref); }); moved = true; }
    function begin() {
      started = true;
      try { if (o.handle && o.handle.setPointerCapture) o.handle.setPointerCapture(e.pointerId); } catch (x) {}
      grab = y0 - block[0].getBoundingClientRect().top;
      block.forEach(function (el) { el.classList.add('pst-bdrag'); });
      try { if (o.onStart) o.onStart(); } catch (x) {}
      raf = P.requestAnimationFrame(tick);
    }
    function layout() {
      block.forEach(function (el) { el.style.transform = ''; });
      var guard = 0, go = true;
      while (go && guard++ < 6) {
        go = false;
        var us = o.units(), pi = -1;
        for (var i = 0; i < us.length; i++) { if (us[i][0].compareDocumentPosition(block[0]) & 4) pi = i; else break; }
        var prev = us[pi], next = us[pi + 1], pr = prev && vis(prev), nr = next && vis(next);
        if (pr && lastY < (pr.top + pr.bottom) / 2) { put(prev[0]); go = true; }
        else if (nr && lastY > (nr.top + nr.bottom) / 2) { put(next[next.length - 1].nextSibling); go = true; }
      }
      var dy = (lastY - grab) - block[0].getBoundingClientRect().top;
      block.forEach(function (el) { el.style.transform = 'translateY(' + dy + 'px)'; });
    }
    function tick() {
      if (!active) return;
      if (Date.now() - lastMove > 6000) { end(); return; }
      if (sc) {
        var rc = sc.getBoundingClientRect(), top = Math.max(rc.top, 0), bot = Math.min(rc.bottom, P.innerHeight), z = 70, sp = 0;
        if (lastY < top + z) sp = -Math.ceil((top + z - lastY) / 4);
        else if (lastY > bot - z) sp = Math.ceil((lastY - (bot - z)) / 4);
        if (sp) { var st = sc.scrollTop; sc.scrollTop += sp; if (sc.scrollTop !== st) dirty = true; }
      }
      if (dirty) { dirty = false; try { layout(); } catch (x) {} }
      raf = P.requestAnimationFrame(tick);
    }
    function mv(ev) {
      if (ev.pointerId != null && e.pointerId != null && ev.pointerId !== e.pointerId) return;
      lastY = ev.clientY; lastMove = Date.now(); dirty = true;
      if (!started) { if (Math.abs(lastY - y0) < 6) return; begin(); }
      if (ev.cancelable) ev.preventDefault();
    }
    var EV = ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'mouseup'];
    function end() {
      if (!active) return; active = false; P.cancelAnimationFrame(raf);
      D.removeEventListener('pointermove', mv, true);
      EV.forEach(function (t) { D.removeEventListener(t, end, true); });
      P.removeEventListener('blur', end);
      block.forEach(function (el) { el.style.transform = ''; el.classList.remove('pst-bdrag'); });
      try { o.onEnd(moved, started); } catch (x) {}
    }
    D.addEventListener('pointermove', mv, { capture: true, passive: false });
    EV.forEach(function (t) { D.addEventListener(t, end, true); });
    P.addEventListener('blur', end);
  }
  /* 编辑页 / 缝合页：分组标题左边的把手 */
  function bindGroupDrag(hd, el, gid) {
    hd.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); });
    hd.addEventListener('pointerdown', function (e) {
      if (S.filter) { toast('搜索中不能拖动，先清空搜索'); return; }
      e.preventDefault(); e.stopPropagation();
      var list = UI.list, before = snapString(), beforeIds = S.used.map(function (i) { return i.p.identifier; }).join('|');
      var block = [el];
      for (var n = el.nextElementSibling; n && n.classList.contains('pst-card') && !n.classList.contains('unused') && n.__it && gOf(n.__it) === gid; n = n.nextElementSibling) block.push(n);
      pstBlockDrag({ e: e, handle: hd, block: block, scroller: list,
        units: function () {
          var us = [], cur = null, kids = list.children;
          for (var i = 0; i < kids.length; i++) {
            var k = kids[i];
            if (block.indexOf(k) >= 0) { cur = null; continue; }
            if (k.classList.contains('pst-gh')) { if (k.classList.contains('none')) { cur = null; continue; } cur = [k]; cur.g = k.getAttribute('data-g'); us.push(cur); continue; }
            if (k.classList.contains('pst-card') && !k.classList.contains('unused')) {
              var g = k.__it ? gOf(k.__it) : null;
              if (g && cur && cur.g === g) cur.push(k); else { cur = [k]; cur.g = null; us.push(cur); }
              continue;
            }
            break;      /* 正则区 / 未使用区：分组拖不过去 */
          }
          return us;
        },
        onEnd: function (mv, started) {
          if (!started) return;
          S.noClick = Date.now() + 400;
          var ids = Array.prototype.map.call(list.querySelectorAll('.pst-card:not(.unused)'), function (r) { return r.getAttribute('data-id'); }), map = {};
          S.used.forEach(function (it) { map[it.p.identifier] = it; });
          var nu = ids.map(function (id) { return map[id]; }).filter(Boolean);
          if (nu.length === S.used.length && ids.join('|') !== beforeIds) { S.used = nu; pushUndo(before); S.groupsTouched = true; markDirty(); }
          render();
        } });
    });
  }

  /* ---------- 拖动排序 ---------- */
  function bindDrag(hd, row) {
    hd.addEventListener('pointerdown', function (e) {
      if (S.filter) { toast('搜索中不能拖动，先清空搜索'); return; }
      e.preventDefault();
      try { hd.setPointerCapture(e.pointerId); } catch (x) {}
      var list = UI.list, before = snapString(), beforeIds = S.used.map(function (i) { return i.p.identifier; }).join('|');
      var beforeSig = S.used.map(function (i) { return i.p.identifier + ':' + (gOf(i) || ''); }).join('|');
      var lr = list.getBoundingClientRect(), lastY = e.clientY, active = true, raf = 0;
      var grab = (e.clientY - lr.top + list.scrollTop) - row.offsetTop;
      row.classList.add('drag');
      function isCard(n) { return n && n.classList && n.classList.contains('pst-card') && !n.classList.contains('unused'); }
      function isGh(n) { return n && n.classList && n.classList.contains('pst-gh'); }
      function isHid(n) { return n && n.classList && n.classList.contains('gz'); }
      function isRowEl(n) { return isCard(n) || isGh(n); }
      function layout() {
        row.style.transform = 'none';
        var y = lastY - list.getBoundingClientRect().top + list.scrollTop - grab, guard = 0, moved = true;
        while (moved && guard++ < 60) {
          moved = false; var c = lastY - list.getBoundingClientRect().top + list.scrollTop, pv = row.previousElementSibling, nx = row.nextElementSibling;   /* 按手指/鼠标所在位置判断落点，展开的高词条也不会被甩远 */
          while (isHid(pv)) pv = pv.previousElementSibling;          /* 折叠起来的组：当作一整块，越过它 */
          if (isRowEl(pv) && c < pv.offsetTop + pv.offsetHeight / 2) { list.insertBefore(row, pv); moved = true; }
          else if (isRowEl(nx) && c > nx.offsetTop + nx.offsetHeight / 2) {
            var after = nx.nextSibling;
            if (isGh(nx) && nx.classList.contains('col')) { after = nx.nextElementSibling; while (isHid(after)) after = after.nextElementSibling; }
            list.insertBefore(row, after); moved = true;
          }
        }
        row.style.transform = 'translateY(' + (y - row.offsetTop) + 'px)';
      }
      function tick() {
        if (!active) return;
        var rc = list.getBoundingClientRect(), zone = 70, sp = 0;
        if (lastY < rc.top + zone) sp = -Math.ceil((rc.top + zone - lastY) / 4);
        else if (lastY > rc.bottom - zone) sp = Math.ceil((lastY - (rc.bottom - zone)) / 4);
        if (sp) list.scrollTop += sp;
        layout(); raf = P.requestAnimationFrame(tick);
      }
      function move(ev) { lastY = ev.clientY; }
      function end() {
        if (!active) return; active = false; P.cancelAnimationFrame(raf);
        D.removeEventListener('pointermove', move, true); D.removeEventListener('pointerup', end, true); D.removeEventListener('pointercancel', end, true);
        D.removeEventListener('lostpointercapture', end, true);
        row.classList.remove('drag'); row.style.transform = '';
        var ids = Array.prototype.map.call(list.querySelectorAll('.pst-card:not(.unused)'), function (r) { return r.getAttribute('data-id'); }), map = {};
        S.used.forEach(function (it) { map[it.p.identifier] = it; });
        S.used = ids.map(function (id) { return map[id]; });
        /* 拖到哪个标题条下面，就属于哪个组；紧跟在折叠组后面的，算未分组 */
        var gcur = null;
        Array.prototype.forEach.call(list.children, function (el) {
          if (el.classList.contains('pst-gh')) gcur = el.getAttribute('data-g') || null;
          else if (isCard(el)) {
            var it2 = map[el.getAttribute('data-id')]; if (!it2) return;
            var pe = el.previousElementSibling;
            it2.g = (el === row && pe && pe.classList.contains('gz')) ? null : gcur;
          }
        });
        var afterSig = S.used.map(function (i) { return i.p.identifier + ':' + (gOf(i) || ''); }).join('|');
        if (ids.join('|') !== beforeIds || afterSig !== beforeSig) { if (afterSig !== beforeSig) S.groupsTouched = true; pushUndo(before); markDirty(); }
        if (Object.keys(S.groups).length) render();
      }
      D.addEventListener('pointermove', move, true); D.addEventListener('pointerup', end, true); D.addEventListener('pointercancel', end, true);
      tick();
    });
  }

  /* ---------- 缝：次体预设 → 词条（只显示词条名，点框即缝入） ---------- */
  function score(name, k) {
    if (!k) return 0;
    var n = cleanName(name).toLowerCase();
    if (n === k) return 4; if (n.indexOf(k) === 0) return 3; if (n.indexOf(k) >= 0) return 2; return 0;
  }
  /* ---------- 弹窗外壳（缝词条、缝正则脚本共用） ---------- */
  function mkSheet() {
    closeLayers();
    var pan = h('div', { class: 'pst-pan' }), sheet = h('div', { class: 'pst-sheet', onpointerdown: function (e) { if (e.target === sheet) sheet.remove(); } }, [pan]);
    ROOT.appendChild(sheet);
    function header(title, onBack, extra) {
      return h('div', { class: 'pst-ph' }, [onBack ? h('button', { class: 'pst-ib', html: SVG.back, onclick: onBack }) : null,
        h('div', { class: 'pst-ttl', text: title }), extra || null, h('button', { class: 'pst-ib', html: SVG.close, onclick: function () { sheet.remove(); } })]);
    }
    return { sheet: sheet, pan: pan, header: header };
  }
  function placeMenu(menu, btn) {
    ROOT.appendChild(menu);
    var r = btn.getBoundingClientRect(), mh = menu.offsetHeight, top = r.bottom + 4;
    if (top + mh > P.innerHeight - 10) top = Math.max(10, r.top - mh - 4);
    menu.style.top = top + 'px'; menu.style.right = Math.max(8, P.innerWidth - r.right) + 'px';
    setTimeout(function () {
      var off = function (e) { if (!menu.contains(e.target)) { menu.remove(); ROOT.removeEventListener('pointerdown', off, true); } };
      ROOT.addEventListener('pointerdown', off, true);
    }, 0);
  }

  /* ---------- 次体预设的工作副本：在弹窗里改的内容先放这里，点「保存」才写回次体预设 ---------- */
  function subWork(name) {
    if (!SUBW[name]) {
      var m = buildModel(DB.map[name]);
      /* buildModel 里的词条对象就是 m.src.prompts 里的对象，所以改词条 = 改 m.src，保存时直接用 m.src */
      SUBW[name] = { src: m.src, dirty: false,
        ents: m.used.concat(m.unused).map(function (x) { return x.p; }).filter(function (p) { return !p.marker && cleanName(p.name); }) };
    }
    return SUBW[name];
  }
  function subDirty() { for (var k in SUBW) if (SUBW[k].dirty) return true; return false; }
  function buildSubBody(w, p, sw, onEdit) {
    var body = w.querySelector('.pst-ejb'); if (body.firstChild) return;
    var ta = h('textarea', { class: 'pst-ta', placeholder: '提示词内容（这里可以直接修改）', oninput: function (e) { p.content = e.target.value; sw.dirty = true; onEdit(); } });
    ta.value = p.content || '';
    var role = h('div', { class: 'pst-role' });
    ['system', 'user', 'assistant'].forEach(function (r) {
      var b = h('button', { text: r, class: (p.role || 'system') === r ? 'on' : '', onclick: function () {
        p.role = r; sw.dirty = true; onEdit(); Array.prototype.forEach.call(role.children, function (x) { x.classList.toggle('on', x === b); }); } });
      role.appendChild(b);
    });
    if (S && S.rolePos === 'top') { body.appendChild(role); body.appendChild(ta); } else { body.appendChild(ta); body.appendChild(role); }
  }
  async function doSaveSub(name, sw, done) {
    try {
      var res = await overwritePreset(name, sw.src);
      sw.dirty = false; DB.map[name] = clone(sw.src);
      if (done) done();
      if (res.mode === 'pm') toast('已保存到次体预设「' + name + '」');
      else dialog('已保存，但酒馆还不知道它', '次体预设「' + name + '」已写入文件，但这个版本的酒馆要刷新页面才会显示最新内容。' + (res.err ? '（原因：' + res.err + '）' : ''), [{ text: '稍后' }, { text: '刷新页面', primary: true, fn: function () { P.location.reload(); } }]);
      loadPresets().then(function (d) { DB = d; }).catch(function () {});
    } catch (e) { dialog('保存失败', String(e && e.message || e), [{ text: '好', primary: true }]); }
  }


  /* ---------- 世界书：名字列表跟预设一起读（同一次请求），条目按需读取并缓存；点 🔄 才重新读 ---------- */
  var WB = null;   // {books:{书名:[条目]}, pend:{}, fail:{}}
  function wbState() { if (!WB) WB = { books: {}, pend: {}, fail: {} }; return WB; }
  async function wbNames(force) {
    if (force || !DB) { var d = await loadPresets(); DB = d; }
    var names = (DB && Array.isArray(DB.worlds)) ? DB.worlds.slice() : [];
    if (!names.length) { try { if (typeof getWorldbookNames === 'function') { var l = await getWorldbookNames(); if (Array.isArray(l)) names = l.slice(); } } catch (e) {} }
    return names.filter(function (n) { return typeof n === 'string' && n; });
  }
  function wbNorm(entries) {
    var arr = [];
    if (Array.isArray(entries)) arr = entries.slice();
    else if (entries && typeof entries === 'object') arr = Object.keys(entries).map(function (k) { return entries[k]; });
    var out = arr.filter(function (e) { return e && typeof e === 'object'; }).map(function (e, i) {
      var keys = Array.isArray(e.key) ? e.key : (e.strategy && Array.isArray(e.strategy.keys) ? e.strategy.keys : []);
      keys = keys.filter(function (k) { return typeof k === 'string' && k.trim(); });
      var nm = cleanName(e.comment || e.name) || cleanName(keys.join(', ')) || '（无标题条目）';
      var ord = typeof e.displayIndex === 'number' ? e.displayIndex : (typeof e.uid === 'number' ? e.uid : i);
      return { name: nm, content: String(e.content == null ? '' : e.content), on: !(e.disable === true || e.enabled === false), ord: ord, i: i };
    });
    out.sort(function (a, b) { return a.ord - b.ord || a.i - b.i; });
    return out;
  }
  function wbLoad(name) {
    var st = wbState();
    if (st.books[name]) return Promise.resolve(st.books[name]);
    if (st.pend[name]) return st.pend[name];
    var p = (async function () {
      var ents = null, err = '';
      try {
        var r = await P.fetch('/api/worldinfo/get', { method: 'POST', headers: await getHeaders(), body: JSON.stringify({ name: name }) });
        if (r.ok) { var j = await r.json(); ents = wbNorm(j && j.entries); } else err = '读取失败（' + r.status + '）';
      } catch (e) { err = String(e && e.message || e); }
      if (!ents) { try { if (typeof getWorldbook === 'function') ents = wbNorm(await getWorldbook(name)); } catch (e) { err = err || String(e && e.message || e); } }
      if (!ents) { st.fail[name] = err || '读不到这本世界书'; throw new Error(st.fail[name]); }
      delete st.fail[name]; st.books[name] = ents; return ents;
    })();
    st.pend[name] = p;
    var clear = function () { if (st.pend[name] === p) delete st.pend[name]; };
    p.then(clear, clear);
    return p;
  }
  /* 后台一次读 4 本，读完的就缓存下来 */
  function wbPrefetch(names, onTick) {
    var cur = WB, q = names.filter(function (n) { return !cur.books[n]; });
    function next() {
      if (WB !== cur) return;
      var n = q.shift(); if (!n) return;
      wbLoad(n).then(function () {}, function () {}).then(function () { onTick(); next(); });
    }
    for (var i = 0; i < 4; i++) next();
  }

  /* ---------- 缝：次体预设 / 世界书 → 词条（点框选中，点 ∨ 展开看内容/改内容） ---------- */
  function openSheet(anchor) {
    var ui = mkSheet(), pan = ui.pan, sheet = ui.sheet, header = ui.header;
    showLevel1();

    var WBW = {};   /* 世界书条目的工作副本：展开后改的内容只用于这次缝入，不会写回世界书 */
    function modeBtn(toMode) {
      return h('button', { class: 'pst-gb', style: 'height:34px;padding:0 10px;font-size:12px;white-space:nowrap', text: toMode === 'wb' ? '切换到去选择世界书' : '切换到去选择预设',
        onclick: function () { if (toMode === 'wb') wbLevel1(); else showLevel1(); } });
    }
    function wbLevel1(force) {
      pan.innerHTML = '';
      var st = wbState(), names = [];
      var list = h('div', { class: 'pst-pl' });
      var inp = h('input', { class: 'pst-in', placeholder: '输入世界书名或条目名关键词', style: 'width:auto', oninput: draw });
      var rf = h('button', { class: 'pst-ib', text: '🔄', title: '重新读取世界书', onclick: function () { WB = null; wbLevel1(true); } });
      var note = h('div', { class: 'pst-pn', style: 'padding-top:0' });
      pan.appendChild(header('从哪个世界书缝回来？', null, modeBtn('preset')));
      pan.appendChild(h('div', { style: 'display:flex;gap:8px;margin:0 12px 8px;flex:0 0 auto' }, [inp, rf]));
      pan.appendChild(note); pan.appendChild(list);
      list.appendChild(h('div', { class: 'pst-pn', text: '正在读取酒馆里的世界书…' }));
      wbNames(force).then(function (ns) {
        if (!list.isConnected) return;
        names = ns; draw();
        wbPrefetch(names, function () { if (list.isConnected) draw(); });
      }, function (e) {
        if (!list.isConnected) return;
        list.innerHTML = ''; list.appendChild(h('div', { class: 'pst-err', text: '读取失败：' + (e && e.message || e) }));
        list.appendChild(h('button', { class: 'pst-gb', text: '重试', onclick: function () { wbLevel1(true); } }));
      });
      function draw() {
        var k = inp.value.trim().toLowerCase(), keep = list.scrollTop;
        var rows = names.map(function (n, i) {
          var ents = st.books[n], s = 0;
          if (k) { if (n.toLowerCase().indexOf(k) >= 0) s = 2; else if (ents && ents.some(function (e) { return score(e.name, k) > 0; })) s = 1; }
          return { n: n, s: s, i: i, ents: ents };
        }).sort(function (a, b) { return b.s - a.s || a.i - b.i; });
        list.innerHTML = '';
        if (!rows.length) list.appendChild(h('div', { class: 'pst-pn', text: '酒馆里没有读到世界书' }));
        rows.forEach(function (r) {
          var sub = r.ents ? r.ents.length + ' 个条目' : (st.fail[r.n] ? '读取失败，点开重试' : '读取中…');
          if (k && r.s === 1) sub += ' · 里面有条目名含关键词';
          list.appendChild(h('div', { class: 'pst-ei' + (k && !r.s ? ' m0' : ''), role: 'button', onclick: function () { wbLevel2(r.n); } }, [
            h('span', { class: 'en', text: r.n }), h('span', { class: 'es', text: sub })]));
        });
        var done = names.filter(function (n) { return st.books[n] || st.fail[n]; }).length;
        note.textContent = names.length && done < names.length ? '已读取 ' + done + ' / ' + names.length + ' 本，后台继续读取（读完后可按条目名搜索，读过的下次直接用缓存）' : '';
        list.scrollTop = keep;
      }
    }
    async function wbLevel2(name) {
      pan.innerHTML = '';
      pan.appendChild(header(name, wbLevel1));
      var box = h('div', { class: 'pst-pl' }, [h('div', { class: 'pst-pn', text: '正在读取「' + name + '」…' })]);
      pan.appendChild(box);
      var ents;
      try { ents = await wbLoad(name); }
      catch (e) {
        if (!box.isConnected) return;
        box.innerHTML = ''; box.appendChild(h('div', { class: 'pst-err', text: '读取失败：' + (e && e.message || e) }));
        box.appendChild(h('button', { class: 'pst-gb', text: '重试', onclick: function () { wbLevel2(name); } })); return;
      }
      if (!box.isConnected) return;
      wbPick(name, ents);
    }
    function wbPick(name, ents) {
      var work = WBW[name] || (WBW[name] = ents.map(function (e) { return { name: e.name, content: e.content, role: 'system', on: e.on }; }));
      var anchorName = cleanName(anchor.p.name) || cleanName(anchor.p.identifier);
      var picked = {}, openI = {}, nosave = { dirty: false };
      pan.innerHTML = '';
      var list = h('div', { class: 'pst-pl' });
      var inp = h('input', { class: 'pst-in', placeholder: '搜条目名（只搜标题）', style: 'margin:0 12px 8px;flex:0 0 auto;width:auto', oninput: draw });
      var note = h('div', { class: 'pst-pn', text: '共 ' + work.length + ' 个条目，可单选也可多选。点右边的 ∨ 展开查看、修改内容（改动只用于这次缝入，不会改动世界书本身）。选好点「确定」，会按原来的顺序缝到「' + anchorName + '」下面。' });
      var okBtn = h('button', { class: 'pst-pb dis', text: '确定', onclick: confirmIt });
      var clrBtn = h('button', { class: 'pst-gb', text: '清空选择', onclick: function () { picked = {}; draw(); } });
      pan.appendChild(header(name, wbLevel1)); pan.appendChild(inp); pan.appendChild(note); pan.appendChild(list);
      pan.appendChild(h('div', { class: 'pst-cbar' }, [clrBtn, okBtn]));
      function count() { var n = 0; for (var k in picked) if (picked[k]) n++; return n; }
      function upd() { var n = count(); okBtn.textContent = n ? '确定缝入（' + n + ' 个）' : '确定'; okBtn.className = 'pst-pb' + (n ? '' : ' dis'); }
      function confirmIt() {
        var sel = work.filter(function (p, i) { return picked[i]; });
        if (!sel.length) return;
        sheet.remove(); stitchMany(anchor, sel);
      }
      function draw() {
        var k = inp.value.trim().toLowerCase(), keep = list.scrollTop, shown = 0;
        list.innerHTML = '';
        work.forEach(function (p, i) {
          var nm = p.name;
          if (k && nm.toLowerCase().indexOf(k) < 0) return;
          shown++;
          var empty = !String(p.content || '').trim();
          var w = h('div', { class: 'pst-ejw' + (picked[i] ? ' on' : '') + (empty ? ' em' : '') + (openI[i] ? ' open' : '') });
          var ck = h('span', { class: 'ck', text: picked[i] ? '✓' : '' });
          var top = h('div', { class: 'pst-ejt', role: 'button', onclick: function () {
            picked[i] = !picked[i]; w.classList.toggle('on', !!picked[i]); ck.textContent = picked[i] ? '✓' : ''; upd();
          } }, [ck, h('span', { class: 'en', text: nm + (p.on === false ? '（已禁用）' : '') }),
            h('button', { class: 'pst-ejv', html: SVG.chev, title: '展开查看/修改内容', onclick: function (e) {
              e.stopPropagation(); openI[i] = !openI[i]; w.classList.toggle('open', !!openI[i]);
              if (openI[i]) buildSubBody(w, p, nosave, function () {});
            } })]);
          w.appendChild(top); w.appendChild(h('div', { class: 'pst-ejb' }));
          if (openI[i]) buildSubBody(w, p, nosave, function () {});
          list.appendChild(w);
        });
        if (!shown) list.appendChild(h('div', { class: 'pst-pn', text: '没有名字里含「' + inp.value.trim() + '」的条目' }));
        list.scrollTop = keep; upd();
      }
      draw();
    }
    function showLevel1() {
      pan.innerHTML = '';
      var list = h('div', { class: 'pst-pl' });
      var inp = h('input', { class: 'pst-in', placeholder: '输入预设名或词条名关键词', style: 'margin:0 12px 8px;flex:0 0 auto;width:auto', oninput: draw });
      pan.appendChild(header('从哪个预设缝？', null, modeBtn('wb'))); pan.appendChild(inp); pan.appendChild(list);
      function draw() {
        var k = inp.value.trim().toLowerCase();
        var rows = S.subs.map(function (n, i) {
          var pr = DB.map[n].prompts, s = 0;
          if (k) { if (n.toLowerCase().indexOf(k) >= 0) s = 2; else if (pr.some(function (p) { return !p.marker && score(p.name, k) > 0; })) s = 1; }
          return { n: n, s: s, i: i, cnt: pr.filter(function (p) { return !p.marker; }).length };
        }).sort(function (a, b) { return b.s - a.s || a.i - b.i; });
        list.innerHTML = '';
        rows.forEach(function (r) {
          var dirty = SUBW[r.n] && SUBW[r.n].dirty;
          list.appendChild(h('div', { class: 'pst-ei' + (k && !r.s ? ' m0' : ''), role: 'button', onclick: function () { showLevel2(r.n); } }, [
            h('span', { class: 'en', text: r.n }), h('span', { class: 'es', text: r.cnt + ' 个词条' + (k && r.s === 1 ? ' · 里面有词条名含关键词' : '') + (dirty ? ' · 有未保存的修改' : '') })]));
        });
      }
      draw();
    }
    function showLevel2(name) {
      pan.innerHTML = '';
      var sw = subWork(name), ents = sw.ents;
      var anchorName = cleanName(anchor.p.name) || cleanName(anchor.p.identifier);
      var picked = {}, openI = {};
      var list = h('div', { class: 'pst-pl' });
      var inp = h('input', { class: 'pst-in', placeholder: '搜词条名（只搜标题）', style: 'margin:0 12px 8px;flex:0 0 auto;width:auto', oninput: draw, value: '' });
      var note = h('div', { class: 'pst-pn', text: '共 ' + ents.length + ' 个词条，可单选也可多选。点右边的 ∨ 展开查看、修改内容；改完点右上角「保存」才会写回「' + name + '」（不保存的话，这次缝入用的也是改后的内容）。选好点「确定」，会按原来的顺序缝到「' + anchorName + '」下面。' });
      var saveBtn = h('button', { class: 'pst-pb dis', text: '保存', onclick: function () {
        if (!sw.dirty) return;
        dialog('保存对「' + name + '」的修改？', '会把你改过的词条内容写回这个次体预设，覆盖它原来的内容。', [{ text: '取消' }, { text: '保存', primary: true, fn: function () { doSaveSub(name, sw, refreshSave); } }]);
      } });
      function refreshSave() { saveBtn.className = 'pst-pb' + (sw.dirty ? '' : ' dis'); }
      var okBtn = h('button', { class: 'pst-pb dis', text: '确定', onclick: confirmIt });
      var clrBtn = h('button', { class: 'pst-gb', text: '清空选择', onclick: function () { picked = {}; draw(); } });
      var bar = h('div', { class: 'pst-cbar' }, [clrBtn, okBtn]);
      pan.appendChild(header(name, showLevel1, saveBtn)); pan.appendChild(inp); pan.appendChild(note); pan.appendChild(list); pan.appendChild(bar);
      refreshSave();
      function count() { var n = 0; for (var k in picked) if (picked[k]) n++; return n; }
      function upd() { var n = count(); okBtn.textContent = n ? '确定缝入（' + n + ' 个）' : '确定'; okBtn.className = 'pst-pb' + (n ? '' : ' dis'); }
      function confirmIt() {
        var sel = ents.filter(function (p, i) { return picked[i]; });
        if (!sel.length) return;
        sheet.remove(); stitchMany(anchor, sel);
      }
      function draw() {
        var k = inp.value.trim().toLowerCase(), keep = list.scrollTop;
        list.innerHTML = '';
        var shown = 0;
        ents.forEach(function (p, i) {
          var nm = cleanName(p.name);
          if (k && nm.toLowerCase().indexOf(k) < 0) return;
          shown++;
          var empty = !String(p.content || '').trim();
          var w = h('div', { class: 'pst-ejw' + (picked[i] ? ' on' : '') + (empty ? ' em' : '') + (openI[i] ? ' open' : '') });
          var ck = h('span', { class: 'ck', text: picked[i] ? '✓' : '' });
          var top = h('div', { class: 'pst-ejt', role: 'button', onclick: function () {
            picked[i] = !picked[i]; w.classList.toggle('on', !!picked[i]); ck.textContent = picked[i] ? '✓' : ''; upd();
          } }, [ck, h('span', { class: 'en', text: nm }),
            h('button', { class: 'pst-ejv', html: SVG.chev, title: '展开查看/修改内容', onclick: function (e) {
              e.stopPropagation(); openI[i] = !openI[i]; w.classList.toggle('open', !!openI[i]);
              if (openI[i]) buildSubBody(w, p, sw, refreshSave);
            } })]);
          w.appendChild(top); w.appendChild(h('div', { class: 'pst-ejb' }));
          if (openI[i]) buildSubBody(w, p, sw, refreshSave);
          list.appendChild(w);
        });
        if (!shown) list.appendChild(h('div', { class: 'pst-pn', text: '没有名字里含「' + inp.value.trim() + '」的词条' }));
        list.scrollTop = keep; upd();
      }
      draw();
    }
  }

  /* ---------- 主界面最下面：「正则和脚本」分区（在已启用词条之后、未使用词条之前） ---------- */
  function rsSection() {
    var box = h('div', { class: 'pst-rs' });
    box.appendChild(h('div', { class: 'pst-rsh', text: '正则和脚本（主体预设自带的，缝进来的也放在这里）' }));
    if (S.mode !== 'edit') box.appendChild(h('button', { class: 'pst-rsb', onclick: openRsSheet }, [h('span', { text: '🧵' }), h('span', { class: 't', text: '缝合正则和脚本' }), h('span', { text: '→' })]));
    box.appendChild(h('div', { class: 'pst-rsg', text: '正则（' + S.regex.length + '）' }));
    if (!S.regex.length) box.appendChild(h('div', { class: 'pst-rse', text: '主体预设没有自带的正则' }));
    S.regex.forEach(function (r) { box.appendChild(rsCard('regex', r)); });
    box.appendChild(h('div', { class: 'pst-rsg', text: '脚本（' + S.scripts.length + '）' }));
    if (!S.scripts.length) box.appendChild(h('div', { class: 'pst-rse', text: '主体预设没有自带的脚本' }));
    S.scripts.forEach(function (x) { box.appendChild(rsCard('script', x)); });
    return box;
  }
  function rsCard(kind, o) {
    var folder = kind === 'script' && o.type === 'folder';
    var on = kind === 'regex' ? rxOn(o) : o.enabled !== false;
    var nm = h('div', { class: 'nm2', text: (folder ? '📁 ' : '') + (kind === 'regex' ? rxName(o) : scName(o)) });
    if (folder) nm.appendChild(h('span', { class: 'sm2', text: '文件夹 · ' + (Array.isArray(o.scripts) ? o.scripts.length : 0) + ' 个脚本' }));
    var row = h('div', { class: 'pst-rc' + (on ? '' : ' off'), 'data-id': o.id || '' });
    row.appendChild(nm);
    row.appendChild(h('button', { class: 'pst-sw' + (on ? ' on' : ''), onclick: function (e) {
      on = !on; if (kind === 'regex') rxSet(o, on); else o.enabled = on;
      e.currentTarget.classList.toggle('on', on); row.classList.toggle('off', !on); S.rsTouched = true; markDirty();
    } }));
    row.appendChild(h('button', { class: 'pst-ib', html: SVG.more, onclick: function (e) { rsMenu(e.currentTarget, kind, o); } }));
    return row;
  }
  function rsMenu(btn, kind, o) {
    closeLayers();
    var menu = h('div', { class: 'pst-menu' }), del = h('button', { class: 'rd', text: '删除' });
    del.addEventListener('click', function () {
      if (!del.__ask) { del.__ask = 1; del.textContent = '再点一次确认删除'; return; }
      pushUndo();
      var arr = kind === 'regex' ? S.regex : S.scripts, i = arr.indexOf(o); if (i >= 0) arr.splice(i, 1);
      S.rsTouched = true; markDirty(); menu.remove(); render(); toast('已删除');
    });
    menu.appendChild(del); placeMenu(menu, btn);
  }
  function stitchRs(kind, objs) {
    if (!objs.length) return;
    pushUndo();
    var arr = kind === 'regex' ? S.regex : S.scripts;
    objs.forEach(function (o) { arr.push(o); });
    S.rsTouched = true; markDirty(); render();
    var first = null;
    objs.forEach(function (o) { var r = UI.list.querySelector('[data-id="' + o.id + '"]'); if (r) { r.classList.add('flash'); if (!first) first = r; } });
    if (first) UI.list.scrollTop = Math.max(0, first.offsetTop - UI.list.clientHeight / 3);
    toast('已缝入 ' + objs.length + ' 个' + (kind === 'regex' ? '正则' : '脚本'));
  }
  /* 弹窗：次体预设 → 正则 / 脚本 → 选中的复制一份到主体预设 */
  function openRsSheet() {
    var ui = mkSheet(), pan = ui.pan, sheet = ui.sheet, header = ui.header;
    level1();
    function level1() {
      pan.innerHTML = '';
      pan.appendChild(header('从哪个预设缝正则和脚本？'));
      pan.appendChild(h('div', { class: 'pst-pn', text: '先选次体预设，再选正则或脚本。选中的会复制一份，放进主体预设的「正则和脚本」区，次体预设本身不会被改动。' }));
      var list = h('div', { class: 'pst-pl' }); pan.appendChild(list);
      S.subs.forEach(function (n) {
        var rs = readRS(DB.map[n]);
        list.appendChild(h('div', { class: 'pst-ei', role: 'button', onclick: function () { level2(n); } }, [
          h('span', { class: 'en', text: n }), h('span', { class: 'es', text: '正则 ' + rs.regex.length + ' 条 · 脚本 ' + rs.scripts.length + ' 个' })]));
      });
    }
    function level2(name) {
      var rs = readRS(DB.map[name]);
      pan.innerHTML = '';
      pan.appendChild(header(name, level1));
      pan.appendChild(h('div', { class: 'pst-pn', text: '想缝哪一种？' }));
      var list = h('div', { class: 'pst-pl' }); pan.appendChild(list);
      [['regex', '正则', rs.regex.length + ' 条'], ['script', '脚本', rs.scripts.length + ' 个']].forEach(function (t) {
        list.appendChild(h('div', { class: 'pst-ei', role: 'button', onclick: function () {
          if (t[0] === 'regex' ? !rs.regex.length : !rs.scripts.length) { toast('「' + name + '」没有' + t[1]); return; }
          level3(name, t[0], rs);
        } }, [h('span', { class: 'en', text: t[1] }), h('span', { class: 'es', text: t[2] })]));
      });
    }
    function level3(name, kind, rs) {
      var rows = [];
      if (kind === 'regex') rs.regex.forEach(function (r) { rows.push({ o: r, label: rxName(r) }); });
      else rs.scripts.forEach(function (x) {
        var f = x.type === 'folder', pi = rows.length, kids = Array.isArray(x.scripts) ? x.scripts : [];
        rows.push({ o: x, label: (f ? '📁 ' : '') + scName(x) + (f ? '（' + kids.length + ' 个）' : '') });
        if (f) kids.forEach(function (c) { rows.push({ o: c, label: scName(c), ind: true, parent: pi }); });
      });
      var picked = {};
      pan.innerHTML = '';
      var list = h('div', { class: 'pst-pl' });
      var inp = h('input', { class: 'pst-in', placeholder: '搜名字', style: 'margin:0 12px 8px;flex:0 0 auto;width:auto', oninput: draw });
      var okBtn = h('button', { class: 'pst-pb dis', text: '确定', onclick: confirmIt });
      var clrBtn = h('button', { class: 'pst-gb', text: '清空选择', onclick: function () { picked = {}; draw(); } });
      pan.appendChild(header(name + ' · ' + (kind === 'regex' ? '正则' : '脚本'), function () { level2(name); }));
      pan.appendChild(inp);
      pan.appendChild(h('div', { class: 'pst-pn', text: '可单选也可多选，选好点「确定」。' + (kind === 'script' ? '选文件夹会连里面的脚本一起复制；单独选文件夹里的脚本，会放到主体的脚本区最外层。' : '') }));
      pan.appendChild(list); pan.appendChild(h('div', { class: 'pst-cbar' }, [clrBtn, okBtn]));
      function count() { var n = 0; for (var k in picked) if (picked[k]) n++; return n; }
      function upd() { var n = count(); okBtn.textContent = n ? '确定缝入（' + n + ' 个）' : '确定'; okBtn.className = 'pst-pb' + (n ? '' : ' dis'); }
      function confirmIt() {
        var out = [];
        rows.forEach(function (r, i) {
          if (!picked[i]) return;
          if (r.ind && picked[r.parent]) return;      /* 文件夹整个选了，里面的就不重复复制 */
          out.push(rsNewIds(clone(r.o)));
        });
        if (!out.length) return;
        sheet.remove(); stitchRs(kind, out);
      }
      function draw() {
        var k = inp.value.trim().toLowerCase(), keep = list.scrollTop, shown = 0;
        list.innerHTML = '';
        rows.forEach(function (r, i) {
          if (k && r.label.toLowerCase().indexOf(k) < 0) return;
          shown++;
          var w = h('div', { class: 'pst-ejw' + (picked[i] ? ' on' : '') + (r.ind ? ' ind' : '') });
          var ck = h('span', { class: 'ck', text: picked[i] ? '✓' : '' });
          w.appendChild(h('div', { class: 'pst-ejt', role: 'button', onclick: function () {
            picked[i] = !picked[i]; w.classList.toggle('on', !!picked[i]); ck.textContent = picked[i] ? '✓' : ''; upd();
          } }, [ck, h('span', { class: 'en', text: r.label })]));
          list.appendChild(w);
        });
        if (!shown) list.appendChild(h('div', { class: 'pst-pn', text: '没有名字里含「' + inp.value.trim() + '」的项' }));
        list.scrollTop = keep; upd();
      }
      draw();
    }
  }

  /* ---------- 同步进酒馆自己的预设列表（不用刷新） ---------- */
  function curLoadedName() {
    var n = '';
    try { var c = stCtx(), pm = c && c.getPresetManager && c.getPresetManager('openai'); if (pm && pm.getSelectedPresetName) n = pm.getSelectedPresetName(); } catch (e) {}
    if (!n) { try { var sel = D.getElementById('settings_preset_openai'); if (sel && sel.selectedOptions && sel.selectedOptions[0]) n = sel.selectedOptions[0].textContent; } catch (e) {} }
    return String(n || '').trim();
  }
  async function inTavernList(name, pm) {
    /* 酒馆内存里的预设列表：预设快捷删除窗口读的就是这份 */
    try { if (typeof getPresetNames === 'function') { var l = await getPresetNames(); if (l && l.indexOf(name) >= 0) return true; } } catch (e) {}
    try { if (pm && pm.getAllPresets) { var l2 = pm.getAllPresets(); if (l2 && l2.indexOf(name) >= 0) return true; } } catch (e) {}
    try { if (pm && pm.findPreset) { var v = pm.findPreset(name); if (v != null && v !== false) return true; } } catch (e) {}
    try { var sel = D.getElementById('settings_preset_openai'); if (sel) { var o = sel.options, i; for (i = 0; i < o.length; i++) if (String(o[i].textContent).trim() === name) return true; } } catch (e) {}
    return false;
  }
  /* 先走酒馆自带的保存（会同步更新列表和下拉）；没成功再退一步直接写文件 */
  async function saveNew(name, preset) {
    var c = stCtx(), pm = null, before = curLoadedName(), err = '';
    try { pm = c && c.getPresetManager && c.getPresetManager('openai'); } catch (e) { err = '拿不到酒馆的预设管理器：' + (e && e.message || e); }
    if (!pm) err = err || '这个版本的酒馆没有开放预设管理器';
    else if (typeof pm.savePreset !== 'function') err = '预设管理器里没有 savePreset';
    else {
      try { await pm.savePreset(name, preset, false); } catch (e) { err = String(e && e.message || e); }
      if (await inTavernList(name, pm)) {
        /* 不自动切换：如果下拉框显示成了新预设，只悄悄把显示改回原来的。
           不能调用酒馆的“选择预设”，那会重新加载当前预设，弹出“请刷新聊天，正则才会生效” */
        try {
          var sel = D.getElementById('settings_preset_openai');
          if (sel && before && sel.selectedOptions && sel.selectedOptions[0] && String(sel.selectedOptions[0].textContent).trim() !== before) {
            for (var i = 0; i < sel.options.length; i++) if (String(sel.options[i].textContent).trim() === before) { sel.selectedIndex = i; break; }
          }
        } catch (e) {}
        return { mode: 'pm', name: name };
      }
      err = err || '酒馆自带的保存执行了，但列表里没出现';
    }
    var saved = await savePreset(name, preset);
    return { mode: 'raw', name: saved, err: err };
  }

  /* ---------- 缝合结果保存方式 ---------- */
  function saveChoice() {
    if (!S || S.mode !== 'stitch') return;
    dialog('保存缝合结果', '选择保存位置。直接保存会覆盖主体预设「' + S.main + '」。', [
      { text: '取消' },
      { text: '另存为新预设', fn: function () { setTimeout(saveFlow, 0); } },
      { text: '直接保存', primary: true, fn: function () {
        dialog('确认覆盖主体预设？', '将以缝合后的内容覆盖「' + S.main + '」，预设名称保持不变。建议确认主体预设确实要更新后再继续。', [
          { text: '取消' },
          { text: '确认覆盖', primary: true, fn: function () { saveIntoMain(); } }
        ]);
      } }
    ]);
  }
  async function saveIntoMain() {
    var name = S.main;
    try {
      var preset = exportPreset();
      var res = await overwritePreset(name, preset, false);
      S.dirty = false; tgAfterSave(name, preset);
      loadPresets().then(function (d) { DB = d; }).catch(function () {});
      if (res.mode === 'pm') { toast('已保存到主体预设「' + name + '」，正在核对同步…'); checkAndReport(name, preset); }
      else dialog('已保存到主体预设', '已写入「' + name + '」。这个版本的酒馆可能需要刷新页面才能显示最新内容；刷新前酒馆里仍可能是旧内容。' + (res.err ? '（酒馆自带同步没成功，原因：' + res.err + '）' : ''), [{ text: '稍后' }, { text: '刷新页面', primary: true, fn: function () { P.location.reload(); } }]);
    } catch (e) { dialog('保存失败', String(e && e.message || e), [{ text: '好', primary: true }]); }
  }

  /* ---------- 另存为新预设 ---------- */
  function saveFlow() {
    var def = (S.main + (S.mode === 'edit' ? '-副本' : '-缝合')).replace(/[\\/:*?"<>|]/g, '');
    var inp = h('input', { class: 'pst-in', value: def, style: 'flex:none;width:100%' });
    inp.value = def;
    dialog('另存为新预设', '会保存到酒馆的预设列表里，原来的「' + S.main + '」不会被改动。', [
      { text: '取消' },
      { text: '保存', primary: true, fn: function () { doSave(inp.value); } }
    ], inp);
  }
  async function doSave(raw) {
    var name = String(raw || '').replace(/[\\/:*?"<>|]/g, '').trim();
    if (!name) { toast('名字不能为空'); return; }
    try {
      var cur = await loadPresets();
      if (cur.all.indexOf(name) >= 0) { dialog('名字已存在', '「' + name + '」已经有一个预设了。为了不覆盖它，请换个名字再保存。', [{ text: '好', primary: true, fn: function () { setTimeout(saveFlow, 0); } }]); return; }
      var res = await saveNew(name, exportPreset());
      loadPresets().then(function (d) { DB = d; }).catch(function () {});
      if (S.mode !== 'edit') S.dirty = false;
      if (res.mode === 'pm') toast('已另存为「' + res.name + '」，已出现在酒馆预设列表里（没有自动切换）');
      else dialog('已保存，但酒馆还不知道它', '预设已另存为「' + res.name + '」，文件是好的。酒馆自带的同步没成功（原因：' + (res.err || '未知') + '），所以它要刷新页面后才会出现在酒馆预设列表里。把这行原因截图发给我，我可以继续修。', [{ text: '稍后' }, { text: '刷新页面', primary: true, fn: function () { P.location.reload(); } }]);
    } catch (e) { dialog('保存失败', String(e && e.message || e), [{ text: '好', primary: true }]); }
  }

  /* =========================================================
     6. 入口：预设页的长条 + 兜底悬浮按钮
     ========================================================= */
  function entry(ic, title, sub, fn) {
    return h('div', { class: 'pst-ent', role: 'button', onclick: fn }, [
      h('span', { class: 'ic', text: ic }),
      h('div', { class: 'tx' }, [h('div', { class: 'tt', text: title }), h('div', { class: 'sm', text: sub })]),
      h('span', { class: 'arr', text: '→' })]);
  }
  function injectBar() {
    if (D.getElementById('pst-bar')) return true;
    var a = D.getElementById('completion_prompt_manager');
    if (!a || !a.parentNode) return false;
    BAR = h('div', { id: 'pst-bar' }, [
      entry('✏️', '酒馆当前预设编辑 · ' + VER, '预设内容与酒馆同步：这里改、保存，酒馆就跟着变', openEdit),
      entry('🧵', '预设缝合入口 · ' + VER, '缝合预设的地方：把其他预设的词条缝进主体预设', openStitch)]);
    a.parentNode.insertBefore(BAR, a); return true;
  }
  /* ---------- 酒馆自己的预设页：分组标题 = 一条和普通词条一样的“行” ----------
     做法（为了不闪、不乱跳）：
     1. 分组标题是一个独立的 <li>，插在这组第一条词条的前面；样子直接复制一条酒馆自己的词条行，所以大小/字体/开关都一样。
     2. 折叠：不去改每条词条，而是写一份“按词条 id”的样式表，酒馆重画列表时样式还在，所以不会先露出再收起。
     3. 酒馆一重画列表，我们在同一个微任务里立刻把标题补回去（浏览器还没来得及画），所以看不到闪。
     4. 总开关 / 折叠 / 改名先存在本机；编辑入口打开时会合并这些状态，保存时一起写进预设文件。 */
  var TG = { ob: null, obNode: null, style: null, css: '', busy: false, openEd: {}, fb: {}, docBound: null };
  var SVG_V120 = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9 L12 15 L18 9"/></svg>';
  function tgOn() { return lsGet('tg', true) !== false; }
  /* 酒馆原生条目设置：勾选哪些功能（默认全开） */
  function tgNe() { var o = lsGet('ne', null), d = { add: true, copy: true, del: true, unlink: true, pen: true }; if (o && typeof o === 'object') for (var k in d) if (typeof o[k] === 'boolean') d[k] = o[k]; return d; }
  function tgNeItems(ne) { var a = []; if (ne.add) a.push('add'); if (ne.copy) a.push('copy'); if (ne.del) a.push('del'); if (ne.unlink) a.push('unlink'); return a; }
  function tgSetNe(k, v) { var o = tgNe(); o[k] = v; lsSet('ne', o); }
  function tgStore() { var s = lsGet('gstate', null); return (s && typeof s === 'object' && !Array.isArray(s)) ? s : {}; }
  function tgOv(name, gid) { var s = tgStore(); return (s[name] && s[name][gid]) || {}; }
  function tgSetOv(name, gid, patch) { var s = tgStore(); if (!s[name]) s[name] = {}; var o = s[name][gid] || {}; for (var k in patch) o[k] = patch[k]; s[name][gid] = o; lsSet('gstate', s); }
  function tgDropOv(name) { var s = tgStore(); if (s[name]) { delete s[name]; lsSet('gstate', s); } }
  function tgPreset(name) {
    try { var c = stCtx(), pm = c && c.getPresetManager && c.getPresetManager('openai'); if (pm && pm.getCompletionPresetByName) { var pr = pm.getCompletionPresetByName(name); if (pr) return pr; } } catch (e) {}
    return (DB && DB.map && DB.map[name]) || null;
  }
  /* 某个预设当前生效的分组：预设文件里的 + 本机还没保存进文件的改动（折叠/总开关/改名） */
  function tgGroupsOf(name) {
    var pr = name ? tgPreset(name) : null, gs = pr && pr.extensions && Array.isArray(pr.extensions.stitch_groups) ? pr.extensions.stitch_groups : [];
    return gs.filter(function (g) { return g && g.id; }).map(function (g) {
      var ov = tgOv(name, g.id);
      var ids = Array.isArray(g.ids) ? g.ids.slice() : [];
      (Array.isArray(ov.a) ? ov.a : []).forEach(function (x) { if (ids.indexOf(x) < 0) ids.push(x); });
      if (Array.isArray(ov.r) && ov.r.length) ids = ids.filter(function (x) { return ov.r.indexOf(x) < 0; });
      return { id: g.id, name: ov.n != null ? ov.n : String(g.name || '分组'), collapsed: ov.c !== undefined ? !!ov.c : !!g.collapsed, enabled: ov.e !== undefined ? !!ov.e : g.enabled !== false, ids: ids };
    });
  }
  /* 我们的编辑入口保存成功后：让酒馆内存里的分组跟刚保存的一致，并清掉本机暂存的状态 */
  function tgAfterSave(name, preset) {
    try {
      var live = tgPreset(name);
      if (live && live !== preset && preset && preset.extensions && Array.isArray(preset.extensions.stitch_groups)) {
        if (!live.extensions || typeof live.extensions !== 'object' || Array.isArray(live.extensions)) live.extensions = {};
        live.extensions.stitch_groups = clone(preset.extensions.stitch_groups);
      }
      tgDropOv(name);
      setTimeout(function () { tgApply(true); }, 300);
    } catch (e) {}
  }
  function tgCSS(css) {
    if (!TG.style || !TG.style.isConnected) { TG.style = h('style', { id: 'pst-tg-style' }); D.head.appendChild(TG.style); TG.css = ''; }
    if (css !== TG.css) { TG.style.textContent = css; TG.css = css; }
  }
  var TG_BASE_CSS =
    '#pst-det{margin:8px 0 6px;border:1px solid var(--SmartThemeBorderColor,#666);border-radius:6px;overflow:hidden}' +
    '#pst-det .pst-det-h{display:flex;align-items:center;gap:8px;padding:8px 12px;cursor:pointer;-webkit-user-select:none;user-select:none}' +
    '#pst-det .pst-det-t{font-weight:700}#pst-det .pst-det-n{opacity:.65;font-size:.9em}' +
    '#pst-det .pst-det-v{margin-left:auto;display:inline-flex;width:26px;height:26px;align-items:center;justify-content:center;transition:transform .15s}#pst-det.open .pst-det-v{transform:rotate(180deg)}' +
    '#pst-det .pst-det-i{display:flex;align-items:center;gap:8px;padding:6px 12px;border-top:1px solid var(--SmartThemeBorderColor,#666)}' +
    '#pst-det .pst-det-nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#pst-det .pst-det-r{flex:0 0 auto;margin:0;padding:4px 12px;white-space:nowrap}' +
    '#completion_prompt_manager_list li[data-pst-ghdr]{display:flex !important;flex-direction:row !important;flex-wrap:nowrap !important;align-items:center !important;justify-content:flex-start !important;gap:6px !important;width:100% !important;max-width:100%;height:auto !important;min-height:0 !important;box-sizing:border-box !important;padding:3px 10px !important;margin-left:0 !important;cursor:pointer;-webkit-user-select:none;user-select:none;list-style:none}' +
    'li[data-pst-ghdr] .pst-gchev{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;flex:0 0 auto;transition:transform .15s}' +
    'li[data-pst-ghdr] .pst-gname{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}' +
    'li[data-pst-ghdr] .pst-gcount{flex:0 0 auto;opacity:.65;font-size:.9em;white-space:nowrap}' +
    'li[data-pst-ghdr] .pst-gtog{margin-left:auto;flex:0 0 auto;cursor:pointer}' +
    'li[data-pst-ghdr].pst-goff .pst-gname{opacity:.5}' +
    'li[data-pst-ghdr] .pst-gdrag{position:static !important;float:none !important;display:inline-flex !important;align-items:center;justify-content:center;flex:0 0 auto !important;order:-1;touch-action:none;cursor:grab;transform:none !important;margin-right:2px}' +
    '#completion_prompt_manager_list li.pst-bdrag{position:relative;z-index:6;transition:none !important}#completion_prompt_manager_list li[data-pst-ghdr].pst-bdrag{box-shadow:0 10px 26px rgba(0,0,0,.5)}' +
    '.pst-edit-pen{cursor:pointer}' +
    '.pst-act-btn{cursor:pointer}.pst-act-btn.pst-confirm{color:#e05555 !important}' +
    '.pst-more-btn{cursor:pointer;display:inline-flex;align-items:center;justify-content:center;line-height:1;min-width:1.4em;height:1.4em}' +
    '#completion_prompt_manager_list li.pst-edp{list-style:none;display:flex !important;flex-direction:column !important;flex-wrap:nowrap !important;align-items:stretch !important;justify-content:flex-start !important;gap:8px;margin:2px 0 8px !important;padding:0 !important;box-sizing:border-box !important;width:100% !important;height:auto !important;border:none !important;background:transparent !important}' +
    'li.pst-edp>*{width:100% !important;max-width:100% !important;box-sizing:border-box !important;flex:0 0 auto !important}' +
    'li.pst-edp textarea{min-height:340px !important;height:340px;resize:vertical;line-height:1.55;font-size:14px;margin:0}' +
    'li.pst-edp .pst-edrow{display:flex !important;flex-direction:row !important;flex-wrap:nowrap;gap:8px;align-items:flex-end;padding:0 2px 4px}' +
    'li.pst-edp .pst-edrow.wrap{flex-wrap:wrap}' +
    'li.pst-edp .pst-edf{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1 1 0}' +
    'li.pst-edp .pst-edf>span{font-size:12px;opacity:.7}' +
    'li.pst-edp select,li.pst-edp input[type=text],li.pst-edp input[type=number],li.pst-edp button.text_pole{width:100% !important;margin:0;min-height:38px;box-sizing:border-box}' +
    'li.pst-edp .pst-chips{display:flex;flex-wrap:wrap;gap:6px}' +
    'li.pst-edp .pst-chip{padding:5px 11px;border-radius:999px;border:1px solid var(--SmartThemeBorderColor,#666);cursor:pointer;font-size:13px;opacity:.7}' +
    'li.pst-edp .pst-chip.on{opacity:1;background:var(--SmartThemeQuoteColor,#9a9ac8);color:#111;border-color:transparent;font-weight:700}' +
    'li.pst-edp .pst-edbtn{padding:7px 14px;border-radius:8px;border:1px solid var(--SmartThemeBorderColor,#666);background:transparent;color:inherit;cursor:pointer;font-size:14px}';
  function tgEsc(id) { return String(id).replace(/["\\]/g, '\\$&'); }
  function tgClearAll() {
    try { Array.prototype.forEach.call(D.querySelectorAll('li[data-pst-ghdr],li[data-pst-edpanel],#pst-det'), function (e) { e.remove(); }); } catch (e) {}
    if (TG.style && TG.style.isConnected) { TG.style.textContent = ''; TG.css = ''; }
  }
  var tgClear = tgClearAll;
  function tgRowEnabled(row) { return !row.classList.contains('completion_prompt_manager_prompt_disabled'); }

  /* ---- 生成时：总开关关着的分组，里面的词条临时按“关闭”处理，生成完立刻还原（子词条自己的开关状态不变） ---- */
  function tgApplyGenerationGate(settings, groups) {
    if (!settings || !Array.isArray(settings.prompt_order) || !Array.isArray(groups)) return [];
    var disabled = Object.create(null), saved = [];
    groups.forEach(function (group) {
      if (!group || group.enabled !== false || !Array.isArray(group.ids)) return;
      group.ids.forEach(function (id) { disabled[id] = true; });
    });
    settings.prompt_order.forEach(function (scope) {
      (scope && Array.isArray(scope.order) ? scope.order : []).forEach(function (entry) {
        if (entry && disabled[entry.identifier] && entry.enabled !== false) {
          saved.push({ entry: entry, enabled: entry.enabled });
          entry.enabled = false;
        }
      });
    });
    return saved;
  }
  function tgRestoreGenerationGate(saved) {
    (Array.isArray(saved) ? saved : []).forEach(function (item) {
      if (item && item.entry && item.entry.enabled === false) item.entry.enabled = item.enabled;
    });
  }
  function tgInstallGenerationGate() {
    if (TG.eventSource) return;
    var ctx = stCtx(), source = ctx && ctx.eventSource, types = ctx && ctx.event_types;
    if (!source || !source.on || !types || !types.GENERATION_STARTED || !types.GENERATION_ENDED) return;
    TG.eventSource = source; TG.eventTypes = types;
    TG.onGenerationStart = function () {
      tgRestoreGenerationGate(TG.generationSaved);
      var current = stCtx();
      TG.generationSaved = tgApplyGenerationGate(current && current.chatCompletionSettings, tgGroupsOf(curLoadedName()));
    };
    TG.onGenerationEnd = function () { tgRestoreGenerationGate(TG.generationSaved); TG.generationSaved = null; };
    source.on(types.GENERATION_STARTED, TG.onGenerationStart);
    source.on(types.GENERATION_ENDED, TG.onGenerationEnd);
    if (types.GENERATION_STOPPED) source.on(types.GENERATION_STOPPED, TG.onGenerationEnd);
  }

  /* ---- 分组标题行：只复制一条词条行的“外框”（边框/底色），里面按我们的排版重摆：[箭头][组名][条数] ……[总开关] ---- */
  function tgMakeHeader(tpl, g, n) {
    var li;
    if (tpl) {
      li = tpl.cloneNode(false);
      Array.prototype.slice.call(li.attributes).forEach(function (at) { if (at.name.indexOf('data-pm') === 0 || at.name === 'id') li.removeAttribute(at.name); });
      ['completion_prompt_manager_prompt_draggable', 'completion_prompt_manager_prompt_disabled', 'ui-sortable-handle', 'ui-sortable-helper', 'ui-sortable-placeholder'].forEach(function (c) { li.classList.remove(c); });
      li.removeAttribute('style');
    } else {
      li = h('li', { class: 'completion_prompt_manager_prompt', style: 'border:1px solid var(--SmartThemeBorderColor,#666);border-radius:10px;margin:4px 0' });
    }
    li.setAttribute('data-pst-ghdr', '1'); li.setAttribute('data-pst-g', g.id);
    if (!g.enabled) li.classList.add('pst-goff');
    /* 最左边的“三”把手：照抄酒馆词条行自己的把手（同字体同大小），按住拖动整个分组 */
    var src = tpl && tpl.querySelector ? tpl.querySelector('.drag-handle') : null;
    var grip = h('span', { class: 'pst-gdrag', text: (src && String(src.textContent || '').trim()) || '☰' });
    try { if (src) { var cs = P.getComputedStyle(src); ['fontSize', 'fontFamily', 'fontWeight', 'color', 'opacity', 'lineHeight'].forEach(function (k) { grip.style[k] = cs[k]; }); } } catch (e) {} grip.setAttribute('title', '按住拖动整个分组'); grip.setAttribute('data-pst-gdrag', '1');
    grip.addEventListener('pointerdown', function (e) { tgGroupDrag(e, li, g.id); });
    li.appendChild(grip);
    var chev = h('span', { class: 'pst-gchev', html: SVG_V120, title: g.collapsed ? '点击展开' : '点击收起' });
    chev.style.transform = g.collapsed ? 'none' : 'rotate(180deg)';      /* 收起=V，展开=∧（都是 90° 开角） */
    li.appendChild(chev);
    li.appendChild(h('span', { class: 'pst-gname', text: g.name }));
    li.appendChild(h('span', { class: 'pst-gcount', text: n + ' 条' }));
    li.appendChild(h('span', { class: 'pst-gtog fa-solid prompt-manager-toggle-action ' + (g.enabled ? 'fa-toggle-on' : 'fa-toggle-off'), 'data-pst-gtoggle': '1',
      title: g.enabled ? '总开关：开（点击停用整组，子词条各自的开关不变）' : '总开关：关（整组不生效；点击启用）' }));
    li.__pstSig = [g.id, g.name, g.collapsed, g.enabled, n].join('|');
    return li;
  }

  /* ---- 词条行的铅笔 → 在这条下面直接展开编辑框（不再跳进新页面） ---- */
  var TG_TRIG = [['normal', '正常'], ['continue', '续写'], ['impersonate', 'AI帮答'], ['swipe', '备选回复'], ['regenerate', '重新生成'], ['quiet', '静默']];
  function tgFindIn(arr, id) { if (Array.isArray(arr)) for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].identifier === id) return arr[i]; return null; }
  function tgLivePrompt(id) {
    var o = null;
    try { var c = stCtx(); o = tgFindIn(c && c.chatCompletionSettings && c.chatCompletionSettings.prompts, id); } catch (e) {}
    if (o) { TG.fb[id] = false; return o; }
    try { var pr = tgPreset(curLoadedName()); o = tgFindIn(pr && pr.prompts, id); } catch (e) {}
    if (o) TG.fb[id] = true;    /* 退一步：直接改预设对象，要点「保存到预设」才会生效 */
    return o;
  }
  function tgTouch() { try { var c = stCtx(); if (c && typeof c.saveSettingsDebounced === 'function') c.saveSettingsDebounced(); } catch (e) {} }
  function tgToast(m) { try { if (P.toastr && P.toastr.info) { P.toastr.info(m); return; } } catch (e) {} }
  /* 弹出式选择列表（样子仿手机原生的单选/多选列表）；点列表外面关闭 */
  function tgOpenPicker(opts, selected, multi, onPick) {
    var cur = selected.slice();
    var ov = h('div', { class: 'pst-pick', style: 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:2147483001;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:0 3%;box-sizing:border-box' });
    var card = h('div', { style: 'width:100%;max-width:520px;font-family:system-ui,-apple-system,"Roboto",sans-serif;background:#424242;color:#fff;border-radius:6px;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,.5)' });
    function draw() {
      card.innerHTML = '';
      opts.forEach(function (o, i) {
        var on = cur.indexOf(o[0]) >= 0, rad = multi ? '6px' : '50%';
        var mark = h('span', { style: 'width:26px;height:26px;border-radius:' + rad + ';border:2px solid ' + (on ? '#7ad0c4' : '#bbb') + ';display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;box-sizing:border-box', html: on ? '<span style="width:14px;height:14px;border-radius:' + (multi ? '3px' : '50%') + ';background:#7ad0c4"></span>' : '' });
        var row = h('div', { style: 'display:flex;align-items:center;justify-content:space-between;padding:20px;font-size:19px;cursor:pointer;' + (i ? 'border-top:1px solid #565656' : '') }, [h('span', { text: o[1] }), mark]);
        row.addEventListener('click', function () {
          var k = cur.indexOf(o[0]);
          if (multi) { if (k >= 0) cur.splice(k, 1); else cur.push(o[0]); onPick(cur.slice()); draw(); }
          else { cur = [o[0]]; onPick(cur.slice()); ov.remove(); }
        });
        card.appendChild(row);
      });
    }
    draw(); ov.appendChild(card);
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.remove(); });
    (D.documentElement || D.body).appendChild(ov);
  }
  function tgMakePanel(id, row) {
    var p = tgLivePrompt(id); if (!p || p.marker) return null;
    function field(label, ctl) { return h('div', { class: 'pst-edf' }, [h('span', { text: label }), ctl]); }
    function sel(opts, cur, fn) {
      var s = h('select', { class: 'text_pole' });
      opts.forEach(function (o) { var op = h('option', { value: o[0], text: o[1] }); if (String(o[0]) === String(cur)) op.selected = true; s.appendChild(op); });
      s.addEventListener('change', function () { fn(s.value); tgTouch(); });
      return s;
    }
    var li = h('li', { class: 'pst-edp', 'data-pst-edpanel': id, 'data-swipe-ignore': 'true' });
    li.__p = p;
    /* 框里的点按/滑动/按键不往外传：酒馆不会当成“点了面板外面”把预设面板收起、也不会当成左右滑动手势切回聊天 */
    ['touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click', 'dblclick', 'keydown', 'keyup', 'keypress', 'contextmenu'].forEach(function (t) {
      li.addEventListener(t, function (ev) { ev.stopPropagation(); }, false);
    });
    /* 记住正在输入的位置：万一酒馆重画了列表，换回同一个框并把光标放回原处 */
    li.addEventListener('focusin', function (ev) { TG.edFocus = { id: id, el: ev.target }; });
    li.addEventListener('focusout', function (ev) {
      var t = ev.target;
      setTimeout(function () { if (TG.edFocus && TG.edFocus.el === t && t.isConnected && D.activeElement !== t) TG.edFocus = null; }, 0);
    });
    var ta = h('textarea', { class: 'text_pole', placeholder: '提示词内容（这里可以直接修改）' }); ta.value = p.content || '';
    ta.addEventListener('input', function () { p.content = ta.value; tgTouch(); });
    var depth = h('input', { type: 'number', class: 'text_pole', min: '0' }); depth.value = p.injection_depth != null ? p.injection_depth : 4;
    depth.addEventListener('input', function () { p.injection_depth = parseInt(depth.value, 10) || 0; tgTouch(); });
    var order = h('input', { type: 'number', class: 'text_pole', min: '0' }); order.value = p.injection_order != null ? p.injection_order : 100;
    order.addEventListener('input', function () { p.injection_order = parseInt(order.value, 10) || 0; tgTouch(); });
    var depthF = field('深度', depth), orderF = field('顺序', order);
    var depthRow = h('div', { class: 'pst-edrow' }, [depthF, orderF]);
    function showDepth() { depthRow.style.setProperty('display', Number(p.injection_position) === 1 ? 'flex' : 'none', 'important'); }
    var roleS = field('身份', sel([['system', '系统'], ['user', '用户'], ['assistant', '助手']], p.role || 'system', function (v) { p.role = v; }));
    var posS = field('位置', sel([['0', '相对'], ['1', '聊天中']], Number(p.injection_position) === 1 ? '1' : '0', function (v) { p.injection_position = parseInt(v, 10); showDepth(); }));
    /* 触发器：点开弹出一个列表（和“位置”那种弹出列表一样），可多选；什么都不选 = 所有类型都触发 */
    var trigBtn = h('button', { type: 'button', class: 'text_pole', style: 'text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' });
    function trigSum() { var t = Array.isArray(p.injection_trigger) ? p.injection_trigger : []; trigBtn.textContent = (t.length ? TG_TRIG.filter(function (x) { return t.indexOf(x[0]) >= 0; }).map(function (x) { return x[1]; }).join('、') : '全部类型') + ' ▾'; }
    /* 手机上：用真正的 <select multiple> 盖在按钮上（透明），点开就是系统原生的多选弹窗——
       和“身份/位置”的弹窗同一个样子、同一种字体、同样居中。电脑上鼠标点开仍用自制列表。 */
    var trigWrap = h('div', { style: 'position:relative;width:100%' }, [trigBtn]);
    var coarse = false; try { coarse = !!(P.matchMedia && P.matchMedia('(pointer:coarse)').matches); } catch (e) {}
    if (coarse) {
      var msel = h('select', { multiple: 'multiple', 'aria-label': '触发器', style: 'position:absolute;left:0;top:0;width:100%;height:100%;opacity:0;margin:0;padding:0;border:0;cursor:pointer;font-size:16px' });
      var syncSel = function () { var t = Array.isArray(p.injection_trigger) ? p.injection_trigger : []; Array.prototype.forEach.call(msel.options, function (op) { op.selected = t.indexOf(op.value) >= 0; }); };
      TG_TRIG.forEach(function (o) { msel.appendChild(h('option', { value: o[0], text: o[1] })); });
      syncSel();
      msel.addEventListener('change', function () {
        p.injection_trigger = Array.prototype.filter.call(msel.options, function (op) { return op.selected; }).map(function (op) { return op.value; });
        trigSum(); tgTouch();
      });
      trigWrap.appendChild(msel);
    } else {
      trigBtn.addEventListener('click', function () {
        tgOpenPicker(TG_TRIG, Array.isArray(p.injection_trigger) ? p.injection_trigger : [], true, function (v) { p.injection_trigger = v; trigSum(); tgTouch(); });
      });
    }
    trigSum(); showDepth();
    li.appendChild(ta);
    li.appendChild(h('div', { class: 'pst-edrow' }, [roleS, posS, field('触发器', trigWrap)]));
    li.appendChild(depthRow);
    return li;
  }
  /* ---- 词条行的「⋯」菜单：＋新增空词条 / 复制 / 删除（点两次）/ 移到最底部并停用 ----
     原来红色的“断开链接”按钮被收进菜单里（第 4 个）。所有改动先改酒馆内存里的词条和顺序，页面上同步改那一行，
     酒馆下次自己重画列表时读到的也是同一份数据。 */
  function tgLive() { var c = stCtx(); return c && c.chatCompletionSettings ? c.chatCompletionSettings : null; }
  function tgOrderArrays(all) {
    var live = tgLive(), out = [];
    if (!live || !Array.isArray(live.prompt_order)) return out;
    live.prompt_order.forEach(function (po) {
      if (!po || !Array.isArray(po.order)) return;
      var cid = String(po.character_id);
      if (all || cid === '100000' || cid === '100001') out.push(po.order);
    });
    if (!out.length && !all) live.prompt_order.forEach(function (po) { if (po && Array.isArray(po.order) && !out.length) out.push(po.order); });
    return out;
  }
  function tgIdx(arr, id) { for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].identifier === id) return i; return -1; }
  function tgGroupOfId(id) { var gs = tgGroupsOf(curLoadedName()); for (var i = 0; i < gs.length; i++) if (gs[i].ids.indexOf(id) >= 0) return gs[i].id; return null; }
  function tgOvIds(gid, id, add) {
    var name = curLoadedName(), o = tgOv(name, gid);
    var a = (Array.isArray(o.a) ? o.a : []).filter(function (x) { return x !== id; }), r = (Array.isArray(o.r) ? o.r : []).filter(function (x) { return x !== id; });
    if (add) a.push(id); else r.push(id);
    tgSetOv(name, gid, { a: a, r: r });
  }
  function tgRowSetEnabled(row, on) {
    row.classList.toggle('completion_prompt_manager_prompt_disabled', !on);
    var t = row.querySelector('.prompt-manager-toggle-action');
    if (t) { t.classList.remove('fa-toggle-on', 'fa-toggle-off'); t.classList.add(on ? 'fa-toggle-on' : 'fa-toggle-off'); }
  }
  function tgFlashRow(row) {
    try { row.scrollIntoView({ block: 'nearest' }); row.style.outline = '2px solid var(--SmartThemeQuoteColor,#9a9ac8)'; setTimeout(function () { row.style.outline = ''; }, 1400); } catch (e) {}
  }
  function tgOpAdd(row, dup) {
    var list = row.parentNode, id = row.getAttribute('data-pm-identifier'), live = tgLive(), src = tgFindIn(live && live.prompts, id);
    if (!live || !Array.isArray(live.prompts) || !src) { tgToast('读不到这条词条的数据'); return; }
    if (dup && (src.marker || src.system_prompt)) { tgToast('系统自带的条目不能复制'); return; }
    var nid = uuid(), np;
    if (dup) { np = clone(src); np.identifier = nid; np.name = (src.name || '') + ' 副本'; }
    else { np = newPrompt('新词条', '', 'system'); np.identifier = nid; }
    var en = false, done = false;
    tgOrderArrays().forEach(function (arr) {
      var i = tgIdx(arr, id); if (i < 0) return;
      en = dup ? arr[i].enabled !== false : false;
      arr.splice(i + 1, 0, { identifier: nid, enabled: en }); done = true;
    });
    if (!done) { tgToast('没在提示词顺序里找到这条'); return; }
    live.prompts.push(np);
    var gid = tgGroupOfId(id); if (gid) tgOvIds(gid, nid, true);
    var nr = row.cloneNode(true);
    nr.setAttribute('data-pm-identifier', nid); nr.setAttribute('data-pst-clone', '1');
    ['ui-sortable-helper', 'ui-sortable-placeholder'].forEach(function (c) { nr.classList.remove(c); });
    nr.style.outline = '';
    var nameA = nr.querySelector('.prompt-manager-inspect-action');
    if (nameA) nameA.textContent = np.name;
    var nameE = nr.querySelector('[data-pm-name]'); if (nameE) nameE.setAttribute('data-pm-name', np.name);
    var tk = nr.querySelector('[class*="token"]'); if (tk && !dup) { tk.textContent = '-'; tk.setAttribute('data-pm-tokens', '0'); }
    tgRowSetEnabled(nr, en);
    var anchor = row; if (row.nextElementSibling && row.nextElementSibling.hasAttribute('data-pst-edpanel')) anchor = row.nextElementSibling;
    list.insertBefore(nr, anchor.nextSibling);
    tgTouch(); tgApply(); tgFlashRow(nr);
  }
  function tgOpDelete(row) {
    var list = row.parentNode, id = row.getAttribute('data-pm-identifier'), live = tgLive(), src = tgFindIn(live && live.prompts, id);
    if (!live || !src) { tgToast('读不到这条词条的数据'); return; }
    if (src.marker || src.system_prompt) { tgToast('系统自带的条目不能删除'); return; }
    tgOrderArrays(true).forEach(function (arr) { for (var i = arr.length - 1; i >= 0; i--) if (arr[i] && arr[i].identifier === id) arr.splice(i, 1); });
    for (var k = live.prompts.length - 1; k >= 0; k--) if (live.prompts[k] && live.prompts[k].identifier === id) live.prompts.splice(k, 1);
    var gid = tgGroupOfId(id); if (gid) tgOvIds(gid, id, false);
    var pn = row.nextElementSibling; if (pn && pn.hasAttribute('data-pst-edpanel')) pn.remove();
    delete TG.openEd[id]; row.remove();
    tgTouch(); tgApply();
  }
  /* ---- 未连接🔗：从提示词顺序里拿掉（和酒馆自带的“断开连接”一样，词条本身保留），
       在列表下面的「未连接🔗」框里列出来；点「恢复」放回预设最后一条后面 ---- */
  function tgOpToBottom(row) {
    var list = row.parentNode, id = row.getAttribute('data-pm-identifier'), found = false;
    tgOrderArrays().forEach(function (arr) {
      for (var i = arr.length - 1; i >= 0; i--) if (arr[i] && arr[i].identifier === id) { arr.splice(i, 1); found = true; }
    });
    if (!found) { tgToast('没在提示词顺序里找到这条'); return; }
    var gid = tgGroupOfId(id); if (gid) tgOvIds(gid, id, false);
    if (!TG.detRows) TG.detRows = {};
    var pn = row.nextElementSibling; if (pn && pn.hasAttribute('data-pst-edpanel')) pn.remove();
    delete TG.openEd[id];
    row.remove(); row.style.outline = ''; TG.detRows[id] = row;
    tgTouch(); tgApply(true);
    tgToast('已断开连接，在列表下面的「未连接🔗」里可以恢复');
  }
  function tgDetIds(list) {
    var live = tgLive(); if (!live || !Array.isArray(live.prompts)) return [];
    var inList = {}, inOrder = {};
    Array.prototype.forEach.call(list.querySelectorAll('li[data-pm-identifier]'), function (r) { inList[r.getAttribute('data-pm-identifier')] = 1; });
    var arrs = tgOrderArrays(); (arrs[0] || []).forEach(function (o) { if (o) inOrder[o.identifier] = 1; });
    return live.prompts.filter(function (p) { return p && p.identifier && !inList[p.identifier] && !inOrder[p.identifier]; });
  }
  function tgRestore(id) {
    var list = D.getElementById('completion_prompt_manager_list'), live = tgLive(), p = tgFindIn(live && live.prompts, id);
    if (!list || !p) { tgToast('读不到这条词条的数据'); return; }
    var arrs = tgOrderArrays(); if (!arrs.length) { tgToast('读不到提示词顺序'); return; }
    arrs.forEach(function (arr) { if (tgIdx(arr, id) < 0) arr.push({ identifier: id, enabled: false }); });
    var row = TG.detRows && TG.detRows[id];
    if (!row) {
      var tpl = null, rs = list.querySelectorAll('li[data-pm-identifier]');
      for (var i = 0; i < rs.length; i++) { var lp = tgFindIn(live.prompts, rs[i].getAttribute('data-pm-identifier')); if (lp && !lp.marker) { tpl = rs[i]; break; } }
      tpl = tpl || rs[0];
      if (!tpl) { tgTouch(); tgToast('已恢复，重新打开预设页就能看到'); return; }
      row = tpl.cloneNode(true);
      row.setAttribute('data-pm-identifier', id); row.setAttribute('data-pst-clone', '1');
      ['ui-sortable-helper', 'ui-sortable-placeholder'].forEach(function (c) { row.classList.remove(c); });
      var nameA = row.querySelector('.prompt-manager-inspect-action'); if (nameA) nameA.textContent = p.name || id;
      var nameE = row.querySelector('[data-pm-name]'); if (nameE) nameE.setAttribute('data-pm-name', p.name || id);
      var tk = row.querySelector('[class*="token"]'); if (tk) { tk.textContent = '-'; tk.setAttribute('data-pm-tokens', '0'); }
    }
    if (TG.detRows) delete TG.detRows[id];
    tgRowSetEnabled(row, false); row.style.outline = '';
    var lis = list.querySelectorAll('li'), lastLi = lis[lis.length - 1];
    list.insertBefore(row, lastLi ? lastLi.nextSibling : null);
    tgTouch(); tgApply(true); tgFlashRow(row);
  }
  /* 列表下面的「未连接🔗」框：标题行最右边的 V 展开/收起，展开后每条后面有「恢复」 */
  function tgDetSync(list) {
    var old = D.getElementById('pst-det');
    var items = tgOn() ? tgDetIds(list) : [];
    if (!items.length) { if (old) old.remove(); return; }
    var open = lsGet('detopen', false) === true;
    var sig = (open ? 1 : 0) + '|' + items.map(function (p) { return p.identifier + ':' + (p.name || ''); }).join('|');
    if (old && old.__sig === sig && old.previousElementSibling === list) return;
    if (old) old.remove();
    var box = h('div', { id: 'pst-det', class: open ? 'open' : '' });
    var head = h('div', { class: 'pst-det-h', role: 'button' }, [
      h('span', { class: 'pst-det-t', text: '未连接🔗' }), h('span', { class: 'pst-det-n', text: items.length + ' 条' }),
      h('span', { class: 'pst-det-v', html: SVG_V120 })]);
    head.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); lsSet('detopen', !(lsGet('detopen', false) === true)); tgDetSync(list); });
    box.appendChild(head);
    if (open) items.forEach(function (p) {
      var rb = h('button', { type: 'button', class: 'pst-det-r menu_button', text: '恢复', title: '放回预设最后一条后面' });
      rb.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); tgRestore(p.identifier); });
      box.appendChild(h('div', { class: 'pst-det-i' }, [h('span', { class: 'pst-det-nm', text: cleanName(p.name) || p.identifier }), rb]));
    });
    box.__sig = sig;
    list.parentNode.insertBefore(box, list.nextSibling);
  }
  /* 小窗口放在酒馆自己的列表里面（不是挂在页面最外层）——否则酒馆会当成“点了面板外面”，把整个设置面板收起来跳回聊天界面 */
  function tgMenuClose() {
    var m = TG.menu; TG.menu = null;
    if (TG.menuOff) { D.removeEventListener('click', TG.menuOff, true); TG.menuOff = null; }
    if (m && m.card) { m.card.style.display = 'none'; setTimeout(function () { try { m.card.remove(); } catch (e) {} }, 0); }
  }
  /* 先让“小窗口收起”这一帧画出来，再去做真正的修改，这样点下去马上有反应 */
  function tgLater(fn) { (P.requestAnimationFrame || setTimeout)(function () { setTimeout(fn, 0); }); }
  function tgMenuPlace() {
    var m = TG.menu; if (!m) return;
    var btn = (m.row && m.row.isConnected) ? m.row.querySelector('.pst-more-btn') : null;
    if (!btn || !m.card.isConnected) { tgMenuClose(); return; }
    var list = m.list, lr = list.getBoundingClientRect(), r = btn.getBoundingClientRect();
    var w = m.card.offsetWidth || 110, hh = m.card.offsetHeight || 32;
    var left = r.right - lr.left + list.scrollLeft - w, top = r.bottom - lr.top + list.scrollTop + 4;
    if (r.bottom + hh + 8 > (P.innerHeight || 700)) top = r.top - lr.top + list.scrollTop - hh - 4;
    left = Math.max(0, Math.min(left, Math.max(0, list.clientWidth - w)));
    m.card.style.left = left + 'px'; m.card.style.top = top + 'px';
  }
  var TG_ACT_TITLE = { add: '在下面新增一条空词条', copy: '在下面复制这条', del: '删除（点两次）', unlink: '断开连接（移到下面的「未连接🔗」区）' };
  function tgMakeRowBtn(sig, its, dcls, full) {
    var nb;
    if (sig === 'menu') nb = h('span', { class: 'pst-xbtn pst-more-btn fa-solid fa-sliders', title: '更多操作' });
    else {
      var x = its[0], cls = { add: 'fa-solid fa-plus', copy: 'fa-solid fa-copy', del: 'fa-solid fa-trash-can caution', unlink: dcls || 'fa-solid fa-link-slash caution' }[x];
      nb = h('span', { class: 'pst-xbtn pst-act-btn ' + cls, title: TG_ACT_TITLE[x] });
      nb.setAttribute('data-pst-act', x);
    }
    nb.setAttribute('data-pst-mode', full); nb.setAttribute('data-pst-items', its.join(',')); nb.setAttribute('data-pst-dcls', dcls || '');
    return nb;
  }
  function tgOpenMenu(btn) {
    var row = btn.closest('li[data-pm-identifier]'); if (!row) return;
    var list = row.parentNode;
    if (TG.menu && TG.menu.row === row) { tgMenuClose(); return; }
    tgMenuClose();
    var id = row.getAttribute('data-pm-identifier'), live = tgLive(), src = tgFindIn(live && live.prompts, id);
    var locked = !src || src.marker || src.system_prompt;
    try { if (P.getComputedStyle(list).position === 'static') list.style.position = 'relative'; } catch (e) {}
    var card = h('div', { class: 'pst-menucard', style: 'position:absolute;z-index:50;display:flex;gap:6px;padding:5px;border-radius:10px;background:var(--SmartThemeBlurTintColor,#222);border:1px solid var(--SmartThemeBorderColor,#666);box-shadow:0 4px 14px rgba(0,0,0,.5)' });
    function mk(icon, title, fn) {
      var b = h('div', { class: 'menu_button interactable', title: title }, [h('i', { class: icon })]);
      b.style.cssText = 'width:30px !important;height:30px !important;min-width:0 !important;min-height:0 !important;margin:0 !important;padding:0 !important;display:flex !important;align-items:center;justify-content:center;font-size:16px !important;line-height:1 !important;box-sizing:border-box;cursor:pointer;border-radius:7px';
      b.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); fn(b); });
      card.appendChild(b); return b;
    }
    (btn.getAttribute('data-pst-items') || 'add,copy,del,unlink').split(',').forEach(function (it) {
      if (it === 'add') mk('fa-solid fa-plus', TG_ACT_TITLE.add, function () { tgMenuClose(); tgLater(function () { tgOpAdd(row, false); }); });
      else if (it === 'copy' && !locked) mk('fa-solid fa-copy', TG_ACT_TITLE.copy, function () { tgMenuClose(); tgLater(function () { tgOpAdd(row, true); }); });
      else if (it === 'del' && !locked) mk('fa-solid fa-trash-can', TG_ACT_TITLE.del, function (b) {
        if (!b.__ask) {
          b.__ask = 1; b.style.background = '#b03a3a'; b.firstChild.className = 'fa-solid fa-check'; b.title = '再点一次确认删除';
          setTimeout(function () { if (b.isConnected) { b.__ask = 0; b.style.background = ''; b.firstChild.className = 'fa-solid fa-trash-can'; b.title = TG_ACT_TITLE.del; } }, 3500);
          return;
        }
        tgMenuClose(); tgLater(function () { tgOpDelete(row); });
      });
      else if (it === 'unlink') mk(btn.getAttribute('data-pst-dcls') || 'fa-solid fa-link-slash caution', TG_ACT_TITLE.unlink, function () { tgMenuClose(); tgLater(function () { tgOpToBottom(row); }); });
    });
    list.appendChild(card);
    TG.menu = { card: card, row: row, list: list };
    TG.menuOff = function (e) { var t = e.target; if (!t || !t.closest) return; if (t.closest('.pst-menucard') || t.closest('.pst-more-btn')) return; tgMenuClose(); };
    D.addEventListener('click', TG.menuOff, true);
    tgMenuPlace();
  }
  /* ---- 酒馆原生列表：拖动整个分组 ---- */
  function tgCommitOrder(list) {
    var domIds = Array.prototype.map.call(list.querySelectorAll('li[data-pm-identifier]'), function (r) { return r.getAttribute('data-pm-identifier'); });
    var ok = false;
    /* 首选：调用酒馆自己拖动排序后用的那段逻辑（和你拖一条词条完全一样的保存方式） */
    try {
      var $j = P.jQuery || P.$;
      if ($j && $j.fn && $j.fn.sortable && $j(list).data('ui-sortable')) {
        $j(list).sortable('option', 'items', '> li[data-pm-identifier]');
        var fn = $j(list).sortable('option', 'update');
        if (typeof fn === 'function') { fn.call(list, $j.Event('sortupdate'), { item: $j(list.querySelector('li[data-pm-identifier]')), sender: null }); ok = true; }
      }
    } catch (e) { ok = false; }
    /* 核对酒馆内存；没跟上就直接改内存里的顺序再存一次 */
    try {
      var c = stCtx(), live = c && c.chatCompletionSettings, inDom = {};
      domIds.forEach(function (x) { inDom[x] = 1; });
      if (live && Array.isArray(live.prompt_order)) {
        var good = sameOrder(domIds, orderIds(live.prompt_order), inDom);
        if (!ok || good === false) {
          live.prompt_order.forEach(function (po) {
            if (!po || !Array.isArray(po.order)) return;
            var cid = String(po.character_id); if (cid !== '100000' && cid !== '100001' && ok) return;
            var by = {}; po.order.forEach(function (x) { if (x) by[x.identifier] = x; });
            var nu = domIds.filter(function (x) { return by[x]; }).map(function (x) { return by[x]; });
            po.order.forEach(function (x) { if (x && !inDom[x.identifier]) nu.push(x); });
            po.order.splice.apply(po.order, [0, po.order.length].concat(nu));
          });
          tgTouch();
        }
      }
    } catch (e) {}
  }
  /* 分组标题的“三”和词条行的“三”左边对齐：量一下两者位置差，挪过去 */
  function tgAlignGrips(list) {
    try {
      var ref = null, hs = list.querySelectorAll('li[data-pm-identifier] .drag-handle'), i;
      for (i = 0; i < hs.length; i++) { var rr = hs[i].getBoundingClientRect(); if (rr.width) { ref = rr; break; } }
      Array.prototype.forEach.call(list.querySelectorAll('li[data-pst-ghdr]'), function (li) {
        var gp = li.querySelector('.pst-gdrag'); if (!gp) return;
        if (!ref) return;
        var d = ref.left - gp.getBoundingClientRect().left;
        if (Math.abs(d) > 0.5) { var cur = parseFloat(P.getComputedStyle(li).paddingLeft) || 0; li.style.setProperty('padding-left', Math.max(0, cur + d) + 'px', 'important'); }
      });
    } catch (e) {}
  }
  function tgGroupDrag(e, hdr, gid) {
    var list = D.getElementById('completion_prompt_manager_list');
    if (!list || hdr.parentNode !== list) return;
    e.preventDefault(); e.stopPropagation();
    var gmap = {};
    tgGroupsOf(curLoadedName()).forEach(function (g) { g.ids.forEach(function (id) { gmap[id] = g.id; }); });
    function rid(el) { return el.getAttribute('data-pm-identifier'); }
    function isRow(el) { return el.tagName === 'LI' && el.hasAttribute('data-pm-identifier'); }
    function isPan(el) { return el.hasAttribute('data-pst-edpanel'); }
    function isHdr(el) { return el.hasAttribute('data-pst-ghdr'); }
    function ids() { return Array.prototype.map.call(list.querySelectorAll('li[data-pm-identifier]'), rid).join('|'); }
    var block = [hdr];
    for (var n = hdr.nextElementSibling; n; n = n.nextElementSibling) { if ((isRow(n) && gmap[rid(n)] === gid) || isPan(n)) block.push(n); else break; }
    var before = ids();
    pstBlockDrag({ onStart: function () { TG.dragging = Date.now(); }, e: e, handle: e.currentTarget, block: block, scroller: scrollParentOf(list),
      units: function () {
        var us = [], cur = null;
        Array.prototype.forEach.call(list.children, function (el) {
          if (block.indexOf(el) >= 0) { cur = null; return; }
          if (isHdr(el)) { cur = [el]; cur.g = el.getAttribute('data-pst-g'); us.push(cur); return; }
          if (isPan(el)) { if (cur) cur.push(el); return; }
          if (isRow(el)) { var g = gmap[rid(el)] || null; if (g && cur && cur.g === g) cur.push(el); else { cur = [el]; cur.g = null; us.push(cur); } return; }
          cur = null;
        });
        return us;
      },
      onEnd: function (mv, started) {
        TG.dragging = 0;
        if (!started) return;
        TG.noClick = Date.now() + 400;
        try { if (ids() !== before) tgCommitOrder(list); } catch (x) {}
        tgApply(true);
      } });
  }
  function tgOnClick(e) {
    var el = e.target; if (!el || !el.closest) return;
    if (el.closest('.pst-pick')) return;
    var list = D.getElementById('completion_prompt_manager_list');
    if (!list) return;
    if (list.contains(el) && (el.closest('[data-pst-gdrag]') || (TG.noClick && Date.now() < TG.noClick && el.closest('li[data-pst-ghdr]')))) { e.stopPropagation(); e.preventDefault(); return; }
    if (!list.contains(el)) return;
    /* 0) 新建/复制出来的行：酒馆没给它绑开关，这里接管 */
    var ctg = el.closest('li[data-pst-clone] .prompt-manager-toggle-action');
    if (ctg && !el.closest('li[data-pst-ghdr]')) {
      var crow = ctg.closest('li[data-pm-identifier]'), cid = crow && crow.getAttribute('data-pm-identifier'), on;
      e.stopPropagation(); e.stopImmediatePropagation(); e.preventDefault();
      tgOrderArrays(true).forEach(function (arr) { var i = tgIdx(arr, cid); if (i >= 0) { arr[i].enabled = !(arr[i].enabled !== false); on = arr[i].enabled; } });
      if (on !== undefined) { tgRowSetEnabled(crow, on); tgTouch(); }
      return;
    }
    /* 0.5) 「⋯」菜单 */
    var act = el.closest('.pst-act-btn');
    if (act && !el.closest('li[data-pst-ghdr]') && !el.closest('li[data-pst-edpanel]')) {
      e.stopPropagation(); e.stopImmediatePropagation(); e.preventDefault();
      var arow = act.closest('li[data-pm-identifier]'), a1 = act.getAttribute('data-pst-act');
      if (!arow) return;
      if (a1 === 'add') tgOpAdd(arow, false);
      else if (a1 === 'copy') tgOpAdd(arow, true);
      else if (a1 === 'unlink') tgOpToBottom(arow);
      else if (a1 === 'del') {
        if (!act.__ask) {
          act.__ask = 1; act.classList.remove('fa-trash-can'); act.classList.add('fa-check', 'pst-confirm'); act.title = '再点一次确认删除';
          setTimeout(function () { if (act.isConnected) { act.__ask = 0; act.classList.remove('fa-check', 'pst-confirm'); act.classList.add('fa-trash-can'); act.title = TG_ACT_TITLE.del; } }, 3500);
        } else tgOpDelete(arow);
      }
      return;
    }
    var more = el.closest('.pst-more-btn');
    if (more && !el.closest('li[data-pst-ghdr]') && !el.closest('li[data-pst-edpanel]')) { e.stopPropagation(); e.stopImmediatePropagation(); e.preventDefault(); tgOpenMenu(more); return; }
    /* 1) 铅笔：展开/收起这一条的编辑框 */
    var pen = el.closest('.pst-edit-pen, .prompt-manager-edit-action, [class*="edit-action"]');
    if (pen && !el.closest('li[data-pst-edpanel]') && !el.closest('li[data-pst-ghdr]')) {
      var row = pen.closest('li[data-pm-identifier]');
      if (!tgNe().pen && !(row && row.hasAttribute('data-pst-clone'))) return;      /* 设置里关了“小铅笔就地编辑”：交还给酒馆 */
      if (row && row.parentNode === list) {
        var id = row.getAttribute('data-pm-identifier'), lp = tgLivePrompt(id);
        if (lp && !lp.marker) { e.stopPropagation(); e.stopImmediatePropagation(); e.preventDefault(); var was = !!TG.openEd[id]; TG.openEd = {}; if (!was) TG.openEd[id] = true; tgApply(true); }
        else if (!lp) tgToast('没找到这条词条的数据，暂时用酒馆自带的编辑页');
      }
      return;
    }
    /* 2) 分组标题行 */
    var li = el.closest('li[data-pst-ghdr]'); if (!li || li.parentNode !== list) return;
    e.stopPropagation(); e.stopImmediatePropagation(); e.preventDefault();
    var gid = li.getAttribute('data-pst-g'), name = curLoadedName(); if (!gid || !name) return;
    var g = tgGroupsOf(name).filter(function (x) { return x.id === gid; })[0]; if (!g) return;
    if (el.closest('[data-pst-gtoggle]')) tgSetOv(name, gid, { e: !g.enabled });
    else tgSetOv(name, gid, { c: !g.collapsed });
    tgApply(true);
  }
  function tgBind() {
    if (TG.docBound) return;
    TG.docBound = tgOnClick; D.addEventListener('click', tgOnClick, true);
  }
  /* 主函数：每次都是“对一遍账”，一切正常就什么都不改（所以不会闪） */
  function tgApply(force) {
    if (TG.dragging && Date.now() - TG.dragging < 15000) return;
    TG.dragging = 0;
    if (TG.busy) return; TG.busy = true;
    try {
      var list = D.getElementById('completion_prompt_manager_list');
      if (!list) return;
      var name = curLoadedName();
      var gs = (tgOn() && name) ? tgGroupsOf(name) : [];
      var rows = Array.prototype.slice.call(list.querySelectorAll('li[data-pm-identifier]'));
      if (!rows.length) { tgClearAll(); return; }
      tgBind();
      var info = {}, gOf = {}, css = [TG_BASE_CSS];
      gs.forEach(function (g) {
        info[g.id] = g;
        g.ids.forEach(function (id) {
          gOf[id] = g.id;
          var sel = '#completion_prompt_manager_list li[data-pm-identifier="' + tgEsc(id) + '"]';
          if (g.collapsed) { css.push(sel + '{display:none !important}'); css.push('#completion_prompt_manager_list li[data-pst-edpanel="' + tgEsc(id) + '"]{display:none !important}'); }
          else {
            css.push(sel + '{box-shadow:inset 4px 0 0 rgba(150,150,150,.5)}');
            if (!g.enabled) css.push(sel + '{opacity:.5;filter:grayscale(1)}');
          }
        });
      });
      tgCSS(css.join('\n'));
      var changed = false;
      var ne = tgNe(), baseItems = tgNeItems(ne), baseSig = baseItems.join(',') || 'none', penSig = ne.pen ? 'pen' : 'nopen';
      if (!ne.pen) TG.openEd = {};
      var liveMap = null;
      function lpOf(id) {
        if (!liveMap) { liveMap = {}; try { var c0 = stCtx(), arr0 = c0 && c0.chatCompletionSettings && c0.chatCompletionSettings.prompts; if (Array.isArray(arr0)) arr0.forEach(function (x) { if (x && x.identifier) liveMap[x.identifier] = x; }); } catch (e) {} }
        return liveMap[id] || tgLivePrompt(id);
      }
      rows.forEach(function (r) {
        var id = r.getAttribute('data-pm-identifier');
        /* 红色“断开链接”按钮 → 按设置变成「⋯」/ 单个按钮 / 保持酒馆原样 */
        if (r.__pstBase !== baseSig) {
          r.__pstBase = baseSig;
          var lp = lpOf(id), locked = !lp || lp.marker || lp.system_prompt;
          var its = locked ? baseItems.filter(function (x) { return x === 'add' || x === 'unlink'; }) : baseItems;
          var sig = its.length === 0 ? 'none' : (its.length === 1 ? 'one' : 'menu'), full = sig + '|' + its.join(',');
          var cur = r.querySelector('.pst-xbtn');
          if (!(cur && cur.getAttribute('data-pst-mode') === full)) {
            var host = null, orig = null, dcls = '';
            if (cur) { host = cur; orig = cur.__orig || null; dcls = cur.getAttribute('data-pst-dcls') || ''; }
            else { host = r.querySelector('.prompt-manager-detach-action, [class*="detach-action"]'); if (host) { orig = host; dcls = String(host.className).replace(/prompt-manager-detach-action/g, '').replace(/\s+/g, ' ').trim(); } }
            if (host) {
              if (sig === 'none') { if (cur) { if (orig) host.parentNode.replaceChild(orig, host); else host.remove(); } }
              else { var nb = tgMakeRowBtn(sig, its, dcls, full); nb.__orig = orig; host.parentNode.replaceChild(nb, host); }
            }
          }
        }
        /* 小铅笔：开着就换成“就地展开”，关了就还原成酒馆原来的 */
        if (r.__pstPen !== penSig) {
          r.__pstPen = penSig;
          var xp = r.querySelector('.pst-edit-pen'), pen = r.querySelector('.prompt-manager-edit-action');
          if (ne.pen) {
            if (pen) {
              var lp2 = lpOf(id);
              if (lp2 && !lp2.marker) { var np = pen.cloneNode(true); np.classList.remove('prompt-manager-edit-action'); np.classList.add('pst-edit-pen'); np.setAttribute('title', '展开/收起编辑框'); np.__orig = pen; pen.parentNode.replaceChild(np, pen); }
              else if (!lp2) r.__pstPen = null;
            }
          } else if (xp && xp.__orig) xp.parentNode.replaceChild(xp.__orig, xp);
        }
      });
      /* ---- 分组标题行 ---- */
      var runs = [], prev, cur = null;
      rows.forEach(function (r) {
        var g = gOf[r.getAttribute('data-pm-identifier')] || null;
        if (!g) { cur = null; prev = null; return; }
        if (!cur || g !== prev) { cur = { g: g, first: r, n: 0 }; runs.push(cur); prev = g; }
        cur.n++;
      });
      var have = Array.prototype.slice.call(list.querySelectorAll('li[data-pst-ghdr]'));
      var tpl = rows[0];
      var struct = have.length === runs.length && runs.every(function (r, i) { return have[i].parentNode === list && r.first.previousElementSibling === have[i]; });
      if (!struct) {
        have.forEach(function (e) { e.remove(); });
        runs.forEach(function (r) { list.insertBefore(tgMakeHeader(tpl, info[r.g], r.n), r.first); });
        changed = true;
        tgAlignGrips(list);
      } else {
        /* 位置都对，只把内容变了的那几个标题就地换掉（比如条数变了），不整体重建 */
        var redone = false;
        runs.forEach(function (r, i) {
          var g = info[r.g];
          if (have[i].__pstSig !== [g.id, g.name, g.collapsed, g.enabled, r.n].join('|')) { list.replaceChild(tgMakeHeader(tpl, g, r.n), have[i]); redone = true; }
        });
        if (redone) { changed = true; tgAlignGrips(list); }
      }
      /* ---- 展开着的词条编辑框 ---- */
      var wantRows = rows.filter(function (r) { return TG.openEd[r.getAttribute('data-pm-identifier')]; });
      var haveP = Array.prototype.slice.call(list.querySelectorAll('li[data-pst-edpanel]'));
      var intactP = haveP.length === wantRows.length && wantRows.every(function (r, i) { return r.nextElementSibling === haveP[i] && haveP[i].getAttribute('data-pst-edpanel') === r.getAttribute('data-pm-identifier'); });
      if (!intactP) {
        var fx = TG.edFocus, fEl = fx && fx.el, fSel = null;
        try { if (fEl && fEl.value != null) fSel = { s: fEl.selectionStart, e: fEl.selectionEnd, top: fEl.scrollTop }; } catch (e) {}
        if (!TG.edCache) TG.edCache = {};
        haveP.forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); });
        wantRows.forEach(function (r) {
          var rid = r.getAttribute('data-pm-identifier'), c = TG.edCache[rid];
          var pn = (c && c.__p && c.__p === tgLivePrompt(rid)) ? c : tgMakePanel(rid, r);      /* 同一条词条：沿用原来的框，输入内容和光标都不丢 */
          if (pn) { TG.edCache[rid] = pn; list.insertBefore(pn, r.nextSibling); } else delete TG.openEd[rid];
        });
        Object.keys(TG.edCache).forEach(function (k) { if (!TG.openEd[k]) delete TG.edCache[k]; });
        if (fEl && fEl.isConnected && D.activeElement !== fEl) {
          try { fEl.focus({ preventScroll: true }); if (fSel && fEl.setSelectionRange) { fEl.setSelectionRange(fSel.s, fSel.e); fEl.scrollTop = fSel.top; } } catch (e) {}
        }
        changed = true;
      }
      /* 保险：告诉酒馆的拖动排序“只有真正的词条才算”，这样我们加的行不会混进排序结果里 */
      if (changed) { try { var $j = P.jQuery || P.$; if ($j && $j.fn && $j.fn.sortable && $j(list).data('ui-sortable')) { $j(list).sortable('option', 'items', '> li[data-pm-identifier]'); } } catch (e) {} }
      try { tgDetSync(list); } catch (e) {}
    } catch (e) {
    } finally {
      TG.busy = false;
      try { if (TG.ob) TG.ob.takeRecords(); } catch (e) {}
    }
  }
  function tgWatch() {
    var a = D.getElementById('completion_prompt_manager');
    if (a && TG.obNode !== a) {
      try { if (TG.ob) TG.ob.disconnect(); TG.ob = new P.MutationObserver(function () { if (TG.pend) return; TG.pend = true; (P.requestAnimationFrame || setTimeout)(function () { TG.pend = false; tgApply(); }); }); TG.ob.observe(a, { childList: true, subtree: true }); TG.obNode = a; } catch (e) {}
    }
    tgApply();
  }
  function ensureEntry() {
    tgInstallGenerationGate(); tgWatch();
    var got = injectBar();
    if (got && FLOAT) { FLOAT.remove(); FLOAT = null; }
    if (!got && !FLOAT && TICK > 4) {
      FLOAT = h('div', { id: 'pst-float' }, [h('div', { class: 'pst-fb', text: '✏️ 预设编辑', onclick: openEdit }), h('div', { class: 'pst-fb', text: '🧵 预设缝合', onclick: openStitch })]);
      D.body.appendChild(FLOAT);
    }
    TICK++;
  }

  STYLE = h('style', { id: 'pst-style', text: CSS }); D.head.appendChild(STYLE);
  ROOT = h('div', { id: 'pst-root', style: 'position:fixed!important;left:0!important;top:0!important;right:0!important;bottom:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;transform:none!important;z-index:2147483000!important;background-color:#16161c' });
  /* 挂在最外层（html）而不是 body：不受 body 上的缩放、变形、滤镜等美化影响 */
  (D.documentElement || D.body).appendChild(ROOT);
  var iv = setInterval(ensureEntry, 1500); ensureEntry();
  setTimeout(function () { warmP = loadPresets().then(function (d) { DB = d; return d; }).catch(function () { warmP = null; }); }, 2500);
  P.__pstCleanup = function () {
    clearInterval(iv); try { tgMenuClose(); } catch (e) {} if (TG.docBound) { D.removeEventListener('click', TG.docBound, true); TG.docBound = null; } tgRestoreGenerationGate(TG.generationSaved); if (TG.eventSource && TG.eventTypes) { var rm = TG.eventSource.off || TG.eventSource.removeListener; if (rm) { rm.call(TG.eventSource, TG.eventTypes.GENERATION_STARTED, TG.onGenerationStart); rm.call(TG.eventSource, TG.eventTypes.GENERATION_ENDED, TG.onGenerationEnd); if (TG.eventTypes.GENERATION_STOPPED) rm.call(TG.eventSource, TG.eventTypes.GENERATION_STOPPED, TG.onGenerationEnd); } TG.eventSource = null; }
    try { if (TG.ob) TG.ob.disconnect(); tgClearAll(); } catch (e) {}
    [TG.style, ROOT, STYLE, BAR, FLOAT, D.getElementById('pst-bar'), D.getElementById('pst-float')].forEach(function (n) { if (n && n.remove) n.remove(); });
  };
  P.addEventListener('pagehide', P.__pstCleanup);
}

function pstStop() {
  try { if (window.__pstCleanup) window.__pstCleanup(); } catch (e) { console.warn('[缝缝器] 关闭时出错', e); }
  window.__pstCleanup = null;
  ['pst-root', 'pst-style', 'pst-bar', 'pst-float', 'pst-det'].forEach(function (id) { const n = document.getElementById(id); if (n) n.remove(); });
}

function pstCtx() { try { return window.SillyTavern && SillyTavern.getContext ? SillyTavern.getContext() : null; } catch (e) { return null; } }

function pstSettings() {
  const ctx = pstCtx();
  const store = ctx && ctx.extensionSettings;
  if (!store) return Object.assign({}, PST_DEFAULTS);
  if (!store[PST_EXT] || typeof store[PST_EXT] !== 'object') store[PST_EXT] = Object.assign({}, PST_DEFAULTS);
  for (const k in PST_DEFAULTS) if (!(k in store[PST_EXT])) store[PST_EXT][k] = PST_DEFAULTS[k];
  return store[PST_EXT];
}

function pstSave() { const ctx = pstCtx(); try { if (ctx && ctx.saveSettingsDebounced) ctx.saveSettingsDebounced(); } catch (e) {} }

function pstSetEnabled(on) {
  const st = pstSettings();
  st.enabled = !!on;
  pstSave();
  if (on) { try { pstStart(); } catch (e) { console.error('[缝缝器] 启动失败', e); } }
  else pstStop();
  const s = document.getElementById('pst_ext_state');
  if (s) s.textContent = on ? '已启用' : '已停用';
}

/* ---------- 更新：用酒馆自己装扩展/更新扩展的接口 ---------- */
const PST_DIR = (function () {
  try { const m = String(import.meta.url).match(/\/scripts\/extensions\/third-party\/([^/]+)\//); return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; }
})();
let PST_MANIFEST = null;
async function pstManifest() {
  if (PST_MANIFEST) return PST_MANIFEST;
  try { const r = await fetch(new URL('manifest.json', import.meta.url).href + '?t=' + Date.now(), { cache: 'no-store' }); PST_MANIFEST = await r.json(); } catch (e) { PST_MANIFEST = {}; }
  return PST_MANIFEST;
}
function pstHeaders() { const ctx = pstCtx(); try { if (ctx && ctx.getRequestHeaders) return ctx.getRequestHeaders(); } catch (e) {} return { 'Content-Type': 'application/json' }; }
let PST_GLOBAL = null;   /* 扩展装在“当前用户”还是“所有用户”下：两种都试，记住能用的那种 */
async function pstApi(path) {
  if (!PST_DIR) throw new Error('找不到扩展所在的文件夹');
  const tries = PST_GLOBAL === null ? [false, true] : [PST_GLOBAL];
  let lastErr = null;
  for (const g of tries) {
    try {
      const r = await fetch(path, { method: 'POST', headers: pstHeaders(), body: JSON.stringify({ extensionName: PST_DIR, global: g }) });
      if (r.ok) { PST_GLOBAL = g; return await r.json(); }
      lastErr = new Error((await r.text().catch(function () { return ''; })) || ('HTTP ' + r.status));
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('请求失败');
}
let PST_REMOTE = '';
async function pstRepoUrl(info) {
  const m = await pstManifest();
  const clean = function (u) { u = String(u || '').trim().replace(/\.git$/, ''); return /^https?:\/\//.test(u) && u.indexOf('你的用户名') < 0 ? u : ''; };
  return clean(m.homePage) || clean(info && info.remoteUrl) || clean(PST_REMOTE);
}
function pstToast(kind, msg) { try { if (window.toastr && toastr[kind]) { toastr[kind](msg, '缝缝器'); return; } } catch (e) {} console.log('[缝缝器]', msg); }
function pstStatus(html) { const el = document.getElementById('pst_upd_status'); if (el) el.innerHTML = html; }
function pstEsc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

async function pstCheck(quiet) {
  const m = await pstManifest();
  if (!quiet) pstStatus('正在检测更新…');
  try {
    const info = await pstApi('/api/extensions/version');
    if (info && info.remoteUrl) PST_REMOTE = info.remoteUrl;
    const cur = 'v' + (m.version || '?') + (info.currentCommitHash ? '（' + String(info.currentCommitHash).slice(0, 7) + '）' : '');
    if (info.isUpToDate) { pstStatus('当前版本 ' + pstEsc(cur) + ' · <b>已是最新</b>'); if (!quiet) pstToast('success', '已经是最新版本'); }
    else { pstStatus('当前版本 ' + pstEsc(cur) + ' · <b style="color:var(--warning,#e6a23c)">有新版本</b>，点「更新」安装'); if (!quiet) pstToast('info', '发现新版本'); }
    return info;
  } catch (e) {
    pstStatus('检测失败：' + pstEsc(e && e.message ? e.message : e));
    if (!quiet) await pstFail(e, null);
    return null;
  }
}
async function pstUpdate(quiet) {
  pstStatus('正在更新…');
  const btn = document.getElementById('pst_upd_go'); if (btn) btn.disabled = true;
  try {
    const r = await pstApi('/api/extensions/update');
    if (r && r.isUpToDate) { pstStatus('已经是最新版本，不需要更新'); if (!quiet) pstToast('success', '已经是最新版本'); return true; }
    PST_MANIFEST = null;
    pstStatus('<b>更新成功</b>' + (r && r.shortCommitHash ? '（' + pstEsc(r.shortCommitHash) + '）' : '') + '，刷新页面后生效。 <button type="button" class="menu_button" id="pst_upd_reload" style="display:inline-flex;margin:4px 0">立即刷新</button>');
    const rb = document.getElementById('pst_upd_reload'); if (rb) rb.addEventListener('click', function () { location.reload(); });
    pstToast('success', '缝缝器已更新，刷新页面后生效');
    return true;
  } catch (e) {
    pstStatus('更新失败：' + pstEsc(e && e.message ? e.message : e));
    await pstFail(e, null);
    return false;
  } finally { if (btn) btn.disabled = false; }
}
/* 更新不成功：给出可以复制的扩展链接，删掉扩展后用这个链接重新安装 */
async function pstFail(err, info) {
  const box = document.getElementById('pst_upd_fail'); if (!box) return;
  const url = await pstRepoUrl(info);
  box.style.display = '';
  box.innerHTML =
    '<div style="margin-bottom:4px">自动更新没成功。可以这样手动更新：<br>① 扩展面板 → 管理扩展 → 找到「缝缝器」→ 删除；<br>② 扩展 → 安装扩展 → 粘贴下面的链接 → 安装。</div>' +
    (url
      ? '<div class="pst-link-row"><input type="text" readonly class="text_pole" id="pst_upd_link" value="' + pstEsc(url) + '"><button type="button" class="menu_button" id="pst_upd_copy">复制链接</button></div>'
      : '<div>（作者还没在 manifest.json 的 homePage 里填写扩展链接）</div>');
  const cp = document.getElementById('pst_upd_copy');
  if (cp) cp.addEventListener('click', async function () {
    const inp = document.getElementById('pst_upd_link'); let ok = false;
    try { await navigator.clipboard.writeText(inp.value); ok = true; } catch (e) {}
    if (!ok) { try { inp.focus(); inp.select(); inp.setSelectionRange(0, 99999); ok = document.execCommand('copy'); } catch (e) {} }
    pstToast(ok ? 'success' : 'warning', ok ? '链接已复制' : '复制失败，请长按输入框手动复制');
  });
}
/* 读 GitHub 上最新一次提交（作者上传新文件 = 一次新提交），拿到它的编号和说明，用来判断“这一版是否已点过不再提示” */
async function pstLatestRemote(info) {
  const url = await pstRepoUrl(info);
  const m = url.match(/github\.com\/([^/]+)\/([^/#?]+)/);
  if (!m) return null;
  try {
    const br = info && info.currentBranchName ? '&sha=' + encodeURIComponent(info.currentBranchName) : '';
    const r = await fetch('https://api.github.com/repos/' + m[1] + '/' + m[2] + '/commits?per_page=1' + br, { cache: 'no-store' });
    if (!r.ok) return null;
    const a = await r.json(); const c = Array.isArray(a) ? a[0] : null;
    if (!c || !c.sha) return null;
    return { sha: c.sha, msg: String((c.commit && c.commit.message) || '').trim(), date: (c.commit && c.commit.committer && c.commit.committer.date) || '' };
  } catch (e) { return null; }
}
/* 更新提示弹窗 */
function pstPopup(title, html, buttons) {
  if (!document.getElementById('pst_pop_css')) {
    const cs = document.createElement('style'); cs.id = 'pst_pop_css';
    cs.textContent =
      '#pst_upd_pop{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.5)}' +
      '#pst_upd_pop .pst-pop-card{width:100%;max-width:420px;max-height:80vh;overflow:auto;box-sizing:border-box;padding:18px 18px 14px;border-radius:14px;' +
        'background:var(--SmartThemeBlurTintColor,#1f1f26);color:var(--SmartThemeBodyColor,#eee);border:1px solid var(--SmartThemeBorderColor,#555);box-shadow:0 12px 40px rgba(0,0,0,.5);backdrop-filter:blur(var(--SmartThemeBlurStrength,10px))}' +
      '#pst_upd_pop .pst-pop-t{font-weight:700;font-size:1.1em;margin-bottom:10px}' +
      '#pst_upd_pop .pst-pop-b{line-height:1.6;font-size:.95em}' +
      '#pst_upd_pop .pst-pop-notes{margin-top:10px;padding:8px 10px;border-radius:8px;border:1px solid var(--SmartThemeBorderColor,#555);font-size:.9em;opacity:.9;white-space:normal}' +
      '#pst_upd_pop .pst-pop-btns{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:14px}' +
      '#pst_upd_pop .pst-pop-btns .menu_button{margin:0;padding:6px 14px;width:auto;flex:0 0 auto}' +
      '#pst_upd_pop .pst-pop-primary{font-weight:700;border-color:var(--SmartThemeQuoteColor,#9ab)}';
    document.head.appendChild(cs);
  }
  const old = document.getElementById('pst_upd_pop'); if (old) old.remove();
  const ov = document.createElement('div');
  ov.id = 'pst_upd_pop';
  ov.innerHTML = '<div class="pst-pop-card"><div class="pst-pop-t"></div><div class="pst-pop-b"></div><div class="pst-pop-btns"></div></div>';
  ov.querySelector('.pst-pop-t').textContent = title;
  ov.querySelector('.pst-pop-b').innerHTML = html;
  const row = ov.querySelector('.pst-pop-btns');
  buttons.forEach(function (b) {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'menu_button' + (b.primary ? ' pst-pop-primary' : ''); el.textContent = b.text;
    el.addEventListener('click', function (e) { e.stopPropagation(); ov.remove(); try { if (b.onClick) b.onClick(); } catch (x) {} });
    row.appendChild(el);
  });
  ['mousedown', 'touchstart', 'click'].forEach(function (t) { ov.addEventListener(t, function (e) { e.stopPropagation(); }); });
  document.body.appendChild(ov);
}
async function pstAutoUpdate() {
  const st = pstSettings();
  if (!st.autoUpdate && !st.notify) return;
  const info = await pstCheck(true);
  if (!info || info.isUpToDate !== false) return;
  const remote = await pstLatestRemote(info);
  const key = (remote && remote.sha) || ('local:' + (info.currentCommitHash || ''));
  const notes = remote && remote.msg && !/^(add|update|create|upload) files? via upload$/i.test(remote.msg) && !/^(update|create|add) [\w.-]+$/i.test(remote.msg)
    ? '<div class="pst-pop-notes">' + pstEsc(remote.msg).replace(/\n/g, '<br>') + '</div>' : '';
  const skip = function () { pstSettings().skipSha = key; pstSave(); pstToast('info', '这一版不再提示；以后作者再发新版还会提醒。'); };
  if (st.autoUpdate) {
    const ok = await pstUpdate(true);
    if (!ok || !st.notify || st.skipSha === key) return;
    pstPopup('🧵 缝缝器已更新到新版本', '新版本已经装好，刷新页面后生效。' + notes, [
      { text: '立即刷新', primary: true, onClick: function () { location.reload(); } },
      { text: '稍后', onClick: function () {} },
      { text: '不再提示', onClick: skip }]);
  } else {
    if (!st.notify || st.skipSha === key) return;
    pstPopup('🧵 缝缝器有新版本', '作者发布了新版本，要现在更新吗？' + notes, [
      { text: '立即更新', primary: true, onClick: async function () { if (await pstUpdate(false)) pstPopup('🧵 更新完成', '刷新页面后生效。', [{ text: '立即刷新', primary: true, onClick: function () { location.reload(); } }, { text: '稍后' }]); } },
      { text: '以后再说', onClick: function () {} },
      { text: '不再提示', onClick: skip }]);
  }
}

/* 扩展面板里的设置区：启用开关 + 自动更新 + 检测更新 / 更新 */
function pstAddPanel() {
  if (document.getElementById('pst_ext_settings')) return true;
  const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
  if (!host) return false;
  const st = pstSettings(), on = !!st.enabled;
  const wrap = document.createElement('div');
  wrap.id = 'pst_ext_settings';
  wrap.className = 'pst-ext-settings';
  wrap.innerHTML =
    '<div class="inline-drawer">' +
      '<div class="inline-drawer-toggle inline-drawer-header">' +
        '<b>🧵 缝缝器</b>' +
        '<div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>' +
      '</div>' +
      '<div class="inline-drawer-content">' +
        '<label class="checkbox_label" for="pst_ext_enabled">' +
          '<input type="checkbox" id="pst_ext_enabled"' + (on ? ' checked' : '') + '>' +
          '<span>启用缝缝器</span>' +
        '</label>' +
        '<div class="pst-ext-note">当前状态：<span id="pst_ext_state">' + (on ? '已启用' : '已停用') + '</span>。' +
        '取消勾选会立刻关掉：预设页的两个入口、原生列表里的分组/⋯ 菜单/未连接框都会收起，酒馆恢复原样；重新勾选立刻恢复，不用刷新页面。</div>' +
        '<hr class="sysHR">' +
        '<label class="checkbox_label" for="pst_ext_auto">' +
          '<input type="checkbox" id="pst_ext_auto"' + (st.autoUpdate ? ' checked' : '') + '>' +
          '<span>自动更新（打开酒馆时自动检测，有新版就装上）</span>' +
        '</label>' +
        '<label class="checkbox_label" for="pst_ext_notify">' +
          '<input type="checkbox" id="pst_ext_notify"' + (st.notify ? ' checked' : '') + '>' +
          '<span>有新版本时弹窗提醒</span>' +
        '</label>' +
        '<div class="pst-upd-btns">' +
          '<button type="button" class="menu_button" id="pst_upd_check">检测更新</button>' +
          '<button type="button" class="menu_button" id="pst_upd_go">更新</button>' +
        '</div>' +
        '<div class="pst-ext-note" id="pst_upd_status"></div>' +
        '<div class="pst-ext-note pst-upd-fail" id="pst_upd_fail" style="display:none"></div>' +
      '</div>' +
    '</div>';
  host.appendChild(wrap);
  wrap.querySelector('#pst_ext_enabled').addEventListener('change', function () { pstSetEnabled(this.checked); });
  wrap.querySelector('#pst_ext_notify').addEventListener('change', function () { pstSettings().notify = this.checked; if (this.checked) pstSettings().skipSha = ''; pstSave(); });
  wrap.querySelector('#pst_ext_auto').addEventListener('change', function () { pstSettings().autoUpdate = this.checked; pstSave(); if (this.checked) pstAutoUpdate(); });
  wrap.querySelector('#pst_upd_check').addEventListener('click', function () { const f = document.getElementById('pst_upd_fail'); if (f) f.style.display = 'none'; pstCheck(false); });
  wrap.querySelector('#pst_upd_go').addEventListener('click', function () { const f = document.getElementById('pst_upd_fail'); if (f) f.style.display = 'none'; pstUpdate(false); });
  pstManifest().then(function (m) { const el = document.getElementById('pst_upd_status'); if (el && !el.innerHTML) el.textContent = '当前版本 v' + (m.version || '?'); });
  return true;
}

function pstInit() {
  let tries = 0;
  (function tryPanel() { if (pstAddPanel() === false && tries++ < 40) setTimeout(tryPanel, 500); })();
  if (pstSettings().enabled) { try { pstStart(); } catch (e) { console.error('[缝缝器] 启动失败', e); } }
  setTimeout(function () { pstAutoUpdate().catch(function () {}); }, 6000);
}

if (typeof jQuery === 'function') jQuery(pstInit);
else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pstInit);
else pstInit();
