/* 缝缝器（预设缝合神器）· SillyTavern 扩展版
   不需要酒馆助手。装好后在「扩展」面板里找到「缝缝器」，勾选/取消「启用缝缝器」即可开关；
   同一处还有「自动更新」「检测更新」「更新」，更新失败会给出可复制的扩展链接。
   开启后，预设页「提示词」上方会多出「酒馆当前预设编辑」「预设缝合入口」两条入口；
   原生预设列表里的分组、⋯ 菜单、未连接🔗 等功能也随之生效。 */

const PST_EXT = 'fengfengqi';
const PST_DEFAULTS = { enabled: true, autoUpdate: true };

function pstStart() {
  'use strict';

  var P = window.parent, D = P.document;
  if (P.__pstCleanup) { try { P.__pstCleanup(); } catch (e) {} }

  /* =========================================================
     0. 小工具
     ========================================================= */
  var VER = 'v2.30';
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
    undo: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7 L4 12 L9 17"/><path d="M4 12h10a6 6 0 0 1 0 12"  transform="translate(0,-5)"/></svg>',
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
  '.pst-menu{position:absolute;z-index:7;min-width:150px;background:var(--bg);border:1px solid var(--b
