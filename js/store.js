/* 岁时记 · Copyright Monagwd · PolyForm Noncommercial License 1.0.0 · 不可商用 */
/* 岁时记 · 本地数据层
 *
 * 页面原本跟一个服务器说话（/api/shared-calendar/...）。这个文件在浏览器里接住这些请求：
 * 农历、二十四节气、节日在本地算，计划、便签、纪念日存在 localStorage，照片存在 IndexedDB。
 * 所以不用服务器，直接打开 index.html（或放到任何静态网站上）就能用；数据只在这台设备的这个浏览器里。
 *
 * 农历月表和节气表在 js/lunar-data.js（用 lunar_python 离线生成，见 tools/gen_lunar_data.py）。
 */
(function () {
  'use strict';
  var API = '/api/shared-calendar';
  var KEY = 'suishi-data';
  var DATA = window.SUISHI_LUNAR;

  // ---------- 日期小工具（都按本地时间的 YYYY-MM-DD） ----------
  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
  function diff(a, b) { return Math.round((parse(a) - parse(b)) / 864e5); }
  function todayIso() { return iso(new Date()); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  // ---------- 农历 ----------
  var MONTH_NAMES = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
  var DAY_NAMES = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十', '十一', '十二', '十三', '十四', '十五',
    '十六', '十七', '十八', '十九', '二十', '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
  var LUNAR_FESTIVALS = [[1, 1, '春节', 'fest'], [1, 15, '元宵节', 'fest'], [5, 5, '端午节', 'fest'], [7, 7, '七夕', 'love'],
    [8, 15, '中秋节', 'fest'], [9, 9, '重阳节', 'fest'], [12, 8, '腊八节', 'fest']];
  var SOLAR_FESTIVALS = [[1, 1, '元旦', 'fest'], [2, 14, '情人节', 'love'], [3, 14, '白色情人节', 'love'], [5, 1, '劳动节', 'fest'],
    [5, 20, '520', 'love'], [10, 1, '国庆节', 'fest'], [10, 31, '万圣节', 'fest'], [12, 24, '平安夜', 'fest'], [12, 25, '圣诞节', 'fest']];

  // MONTHS: [开始日, 农历年(正月初一所在的公历年), 月, 是否闰月]
  var MONTHS = [], year = +DATA.months[0][0].slice(0, 4);
  DATA.months.forEach(function (m) {
    if (m[1] === 1 && !m[2] && MONTHS.length) year += 1;
    MONTHS.push([m[0], year, m[1], !!m[2]]);
  });
  var FIRST = MONTHS[0][0], LAST = DATA.range[1];

  function lunarOf(s) {
    if (s < FIRST || s > LAST) return null;
    var lo = 0, hi = MONTHS.length - 1;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (MONTHS[mid][0] <= s) lo = mid; else hi = mid - 1; }
    if (lo + 1 >= MONTHS.length) return null;
    var m = MONTHS[lo];
    return { year: m[1], month: m[2], day: diff(s, m[0]) + 1, leap: m[3] };
  }
  function lunarLabel(s) {
    var l = lunarOf(s); if (!l) return '';
    return l.day === 1 ? (l.leap ? '闰' : '') + MONTH_NAMES[l.month - 1] + '月' : DAY_NAMES[l.day - 1];
  }
  function lunarText(s) {
    var l = lunarOf(s); if (!l) return '';
    return (l.leap ? '闰' : '') + MONTH_NAMES[l.month - 1] + '月' + DAY_NAMES[l.day - 1];
  }
  function lunarToSolar(ly, month, day) {
    for (var i = 0; i < MONTHS.length - 1; i++) {
      var m = MONTHS[i];
      if (m[1] === ly && m[2] === month && !m[3]) return addDays(m[0], Math.min(day, diff(MONTHS[i + 1][0], m[0])) - 1);
    }
    return null;
  }
  function solar(y, m, d) {
    var t = new Date(y, m - 1, d);
    if (t.getMonth() === m - 1) return iso(t);
    return m === 2 && d === 29 ? y + '-02-28' : null;
  }

  // ---------- 存储 ----------
  function load() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) {}
    return Object.assign({ events: [], notes: [], days: [], together_start: '' }, raw || {});
  }
  var DB = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (_) { alert('存储空间满了，有些内容没存上。'); } }

  function title(row) {
    if (row.kind === 'birthday' && row.who === 'her') return '我的生日';
    if (row.kind === 'birthday' && row.who === 'his') return 'TA 的生日';
    return row.title;
  }
  function specialDays(start, end) {
    var found = {};
    function add(day, t, kind, note) { if (day && start <= day && day <= end) (found[day] = found[day] || []).push({ title: t, kind: kind, note: note || '' }); }
    var y0 = +start.slice(0, 4) - 1, y1 = +end.slice(0, 4);
    DB.days.forEach(function (row) {
      for (var y = y0; y <= y1; y++) {
        if (row.calendar === 'lunar') add(lunarToSolar(y, +row.month, +row.day), title(row), row.kind, '农历');
        else add(solar(y, +row.month, +row.day), title(row), row.kind);
      }
    });
    var ts = DB.together_start;
    for (var d = start; d <= end; d = addDays(d, 1)) {
      if (ts) {
        var n = diff(d, ts);
        if (n > 0 && (n % 100 === 0 || n === 520 || n === 1314)) add(d, '在一起第 ' + n + ' 天', 'us');
        if (d.slice(5) === ts.slice(5) && d.slice(0, 4) > ts.slice(0, 4)) add(d, '在一起 ' + (+d.slice(0, 4) - +ts.slice(0, 4)) + ' 周年', 'us');
      }
      if (DATA.terms[d]) add(d, DATA.terms[d], 'term', '二十四节气');
    }
    for (var y = y0; y <= y1; y++) {
      LUNAR_FESTIVALS.forEach(function (f) { add(lunarToSolar(y, f[0], f[1]), f[2], f[3], '农历'); });
      var ny = lunarToSolar(y + 1, 1, 1); if (ny) add(addDays(ny, -1), '除夕', 'fest', '农历');
      SOLAR_FESTIVALS.forEach(function (f) { add(solar(y, f[0], f[1]), f[2], f[3]); });
    }
    var order = { birthday: 0, anniversary: 1, custom: 2, us: 3, love: 4, fest: 5, term: 6 };
    Object.keys(found).forEach(function (k) { found[k].sort(function (a, b) { return (order[a.kind] ?? 9) - (order[b.kind] ?? 9); }); });
    return found;
  }
  function localDay(s) { return iso(new Date(s)); }
  function monthPayload(ym) {
    var start = ym + '-01', end = iso(new Date(+ym.slice(0, 4), +ym.slice(5), 0)), lunar = {};
    for (var d = start; d <= end; d = addDays(d, 1)) lunar[d] = lunarLabel(d);
    return {
      month: ym, special: specialDays(start, end), lunar: lunar,
      events: DB.events.filter(function (e) { return localDay(e.starts_at) <= end && localDay(e.ends_at) >= start; }),
      notes: DB.notes.filter(function (n) { return n.day.slice(0, 7) === ym; })
    };
  }
  function overview() {
    var now = todayIso(), sp = specialDays(now, addDays(now, 60)), upcoming = [];
    Object.keys(sp).sort().forEach(function (k) {
      if (k === now) return;
      sp[k].forEach(function (it) { upcoming.push(Object.assign({ day: k, in_days: diff(k, now) }, it)); });
    });
    var ts = DB.together_start;
    return { today: now, lunar: lunarText(now), together_days: ts ? diff(now, ts) : 0, together_start: ts,
      today_special: sp[now] || [], upcoming: upcoming.slice(0, 8), days: DB.days };
  }

  // ---------- 照片：IndexedDB，打开时先全部读出来做成 blob 地址 ----------
  var URLS = {};
  function idb() {
    return new Promise(function (ok, no) {
      var r = indexedDB.open('suishi-photos', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('photos'); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
  }
  function tx(mode, fn) { return idb().then(function (db) { return new Promise(function (ok, no) { var t = db.transaction('photos', mode), st = t.objectStore('photos'), out = fn(st); t.oncomplete = function () { ok(out && out.result); }; t.onerror = function () { no(t.error); }; }); }); }
  var ready = new Promise(function (ok) {
    try {
      idb().then(function (db) {
        var st = db.transaction('photos').objectStore('photos'), c = st.openCursor();
        c.onsuccess = function () { var cur = c.result; if (cur) { URLS[cur.key] = URL.createObjectURL(cur.value); cur.continue(); } else ok(); };
        c.onerror = function () { ok(); };
      }).catch(function () { ok(); });
    } catch (_) { ok(); }
  });
  function shrink(file) {   // 长边缩到 1600，存 JPEG，省地方
    return new Promise(function (ok) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob(function (b) { ok(b || file); }, 'image/jpeg', .86);
      };
      img.onerror = function () { URL.revokeObjectURL(u); ok(file); };
      img.src = u;
    });
  }
  window.__assetUrl = function (id) { return URLS[id] || ''; };
  window.__stkBase = 'stickers/';

  // ---------- 接住页面的请求 ----------
  function reply(body, status) { return Promise.resolve(new Response(JSON.stringify(body), { status: status || 200, headers: { 'Content-Type': 'application/json' } })); }
  function bad(msg, status) { return reply({ detail: msg }, status || 422); }
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, opts) {
    var url = String(input && input.url || input), i = url.indexOf(API);
    if (i < 0) return realFetch(input, opts);
    opts = opts || {};
    var method = (opts.method || 'GET').toUpperCase(), rest = url.slice(i + API.length), body = null;
    try { body = typeof opts.body === 'string' ? JSON.parse(opts.body) : null; } catch (_) {}
    return ready.then(function () { return route(method, rest, body, opts); });
  };
  function route(method, p, b, opts) {
    var now = new Date().toISOString(), m, row;
    if (method === 'GET' && p.indexOf('?month=') === 0) return reply(monthPayload(decodeURIComponent(p.slice(7))));
    if (method === 'GET' && p === '/suishi') return reply(overview());
    if (method === 'POST' && p === '/settings') { DB.together_start = /^\d{4}-\d{2}-\d{2}$/.test(b.together_start || '') ? b.together_start : ''; save(); return reply({ together_start: DB.together_start }); }
    if (method === 'POST' && p === '/days') {
      if (b.calendar === 'solar' && !solar(2028, b.month, b.day)) return bad('这个日期不存在。');
      row = { id: uid(), title: (b.title || '').trim().slice(0, 24) || (b.kind === 'birthday' ? '生日' : '纪念日'), kind: b.kind, who: b.who || '', calendar: b.calendar, month: b.month, day: b.day, created_at: now };
      if (row.kind === 'birthday' && row.who) DB.days = DB.days.filter(function (d) { return !(d.kind === 'birthday' && d.who === row.who); });
      DB.days.push(row); save(); return reply(row, 201);
    }
    if (method === 'DELETE' && (m = p.match(/^\/days\/(.+)$/))) { DB.days = DB.days.filter(function (d) { return d.id !== decodeURIComponent(m[1]); }); save(); return reply({ ok: true }); }
    if (method === 'POST' && p === '/events') {
      var s = new Date(b.starts_at), e = b.ends_at ? new Date(b.ends_at) : new Date(+s + 36e5);
      row = { id: uid(), title: String(b.title || '').slice(0, 80), starts_at: s.toISOString(), ends_at: e.toISOString(), precision: b.precision || 'time', event_type: b.event_type || 'plan', author: 'user', created_at: now };
      DB.events.push(row); save(); return reply(row, 201);
    }
    if (method === 'DELETE' && (m = p.match(/^\/events\/(.+)$/))) { DB.events = DB.events.filter(function (e) { return e.id !== decodeURIComponent(m[1]); }); save(); return reply({ ok: true }); }
    if (method === 'POST' && p === '/notes') {
      row = { id: uid(), day: b.day, event_id: null, author: 'user', content: String(b.content || '').slice(0, 2000), sticker: b.sticker || '✦', image_name: b.image_name || null,
        position_x: b.position_x == null ? .08 : b.position_x, position_y: b.position_y == null ? .12 : b.position_y, created_at: now, updated_at: now };
      DB.notes.push(row); save(); return reply(row, 201);
    }
    if ((m = p.match(/^\/notes\/(.+)$/))) {
      var id = decodeURIComponent(m[1]); row = DB.notes.filter(function (n) { return n.id === id; })[0];
      if (!row) return bad('便签不存在。', 404);
      if (method === 'PATCH') { ['content', 'sticker', 'position_x', 'position_y'].forEach(function (k) { if (b[k] != null) row[k] = b[k]; }); row.updated_at = now; save(); return reply(row); }
      if (method === 'DELETE') {
        DB.notes = DB.notes.filter(function (n) { return n.id !== id; }); save();
        if (row.image_name && !DB.notes.some(function (n) { return n.image_name === row.image_name; })) tx('readwrite', function (st) { return st.delete(row.image_name); }).catch(function () {});
        return reply({ ok: true });
      }
    }
    if (method === 'POST' && p === '/assets') {
      var file = opts.body && opts.body.get && opts.body.get('file');
      if (!file) return bad('没有照片。');
      return shrink(file).then(function (blob) {
        var aid = uid();
        return tx('readwrite', function (st) { return st.put(blob, aid); }).then(function () { URLS[aid] = URL.createObjectURL(blob); return reply({ asset_id: aid, url: URLS[aid] }, 201); });
      }).catch(function () { return bad('照片没存上，换一张试试。', 500); });
    }
    return bad('不认识的请求：' + method + ' ' + p, 404);
  }
})();
