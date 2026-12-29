/* 观爻 · 起卦与排盘交互（全部在浏览器本地完成） */
(function () {
  'use strict';
  var P = window.GY_PAIPAN, GZ = window.GY_GANZHI, DATA = window.GY_DATA;
  var root = document.querySelector('[data-liuyao-tool]');
  if (!root || !P || !GZ || !DATA) return;

  var HISTORY_KEY = 'guanyao.history.v1';
  var MAX_HISTORY = 10;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var state = { lines: [], category: 'wealth', gender: '', time: GZ.beijingNowValue(), question: '', busy: false, result: null };

  var el = {
    category: root.querySelector('[name="category"]'),
    time: root.querySelector('[name="time"]'),
    gender: root.querySelector('[name="gender"]'),
    genderField: root.querySelector('[data-gender-field]'),
    hint: root.querySelector('[data-category-hint]'),
    question: root.querySelector('[name="question"]'),
    status: root.querySelector('[data-status]'),
    slots: root.querySelector('[data-slots]'),
    castFirst: root.querySelector('[data-action="cast-first"]'),
    castAll: root.querySelector('[data-action="cast-all"]'),
    undo: root.querySelector('[data-action="undo"]'),
    reset: root.querySelector('[data-action="reset"]'),
    manual: root.querySelector('[data-manual]'),
    manualSelects: root.querySelectorAll('[data-manual-value]'),
    manualSubmit: root.querySelector('[data-action="manual"]'),
    result: root.querySelector('[data-result]'),
    historySection: document.querySelector('[data-history]'),
    historyList: document.querySelector('[data-history-list]'),
    historyClear: document.querySelector('[data-action="clear-history"]'),
    toast: document.querySelector('[data-toast]')
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function randomByte() {
    if (window.crypto && window.crypto.getRandomValues) {
      var a = new Uint32Array(1);
      window.crypto.getRandomValues(a);
      return a[0] % 2;
    }
    return Math.random() < 0.5 ? 0 : 1;
  }
  function tossCoins() {
    var backs = [randomByte(), randomByte(), randomByte()];
    return { backs: backs, value: 6 + backs.reduce(function (s, x) { return s + x; }, 0) };
  }
  function timeText(v) {
    var p = GZ.parseInputValue(v);
    return p ? p.y + '-' + GZ.pad2(p.m) + '-' + GZ.pad2(p.d) + ' ' + GZ.pad2(p.h) + ':' + GZ.pad2(p.mi) : v;
  }
  function guaLink(g) {
    return g ? '<a href="gua/' + esc(g.file) + '">' + esc(g.full) + '</a>' : '—';
  }
  function glyph(yang, moving) {
    return '<span class="line-glyph ' + (yang ? 'line-glyph--yang' : 'line-glyph--yin') + (moving ? ' line-glyph--moving' : '') + '" aria-hidden="true"><i></i><i></i></span>';
  }

  function setStatus(msg, ready) {
    if (!el.status) return;
    el.status.textContent = msg;
    el.status.classList.toggle('is-ready', !!ready);
  }
  function updateButtons() {
    var n = state.lines.length;
    if (el.castFirst) el.castFirst.disabled = state.busy || n >= 6;
    if (el.castAll) el.castAll.disabled = state.busy || n >= 6;
    if (el.undo) el.undo.disabled = state.busy || n === 0;
    if (el.reset) el.reset.disabled = state.busy || n === 0;
  }
  function updateCategoryUi() {
    var c = P.CATEGORIES[el.category.value] || P.CATEGORIES.other;
    if (el.hint) el.hint.textContent = c.hint;
    if (el.genderField) el.genderField.hidden = el.category.value !== 'love';
    if (el.gender) el.gender.disabled = el.category.value !== 'love';
  }
  function readForm() {
    state.category = el.category.value;
    state.gender = el.gender.value;
    state.time = el.time.value || GZ.beijingNowValue();
    state.question = el.question.value.trim();
    updateCategoryUi();
  }
  function renderSlots(tossing) {
    if (!el.slots) return;
    var html = '';
    for (var i = 5; i >= 0; i--) {
      var pos = i + 1;
      var item = state.lines[i];
      var label = P.POS[i];
      if (!item) {
        html += '<div class="slot slot--empty"><span class="slot__pos">' + label + '</span><span class="slot__coins">' +
          (tossing && i === state.lines.length ? '<span class="coin is-tossing">?</span><span class="coin is-tossing">?</span><span class="coin is-tossing">?</span>' : '· · ·') +
          '</span><span class="slot__value">待摇</span></div>';
      } else {
        var coins = item.backs.map(function (b) { return '<span class="coin ' + (b ? 'is-head' : '') + '">' + (b ? '背' : '字') + '</span>'; }).join('');
        html += '<div class="slot"><span class="slot__pos">' + label + '</span><span class="slot__coins">' + coins +
          glyph(item.value === 7 || item.value === 9, item.value === 6 || item.value === 9) +
          '</span><span class="slot__value' + (item.value === 6 || item.value === 9 ? ' is-moving' : '') + '">' + item.valueLabel + (item.value === 6 || item.value === 9 ? ' · 动' : '') + '</span></div>';
      }
    }
    el.slots.innerHTML = html;
  }
  function finishCast() {
    readForm();
    var values = state.lines.map(function (x) { return x.value; });
    state.result = P.build(values, state.time, state.category, state.gender);
    renderResult();
    setStatus(state.result ? '六爻已成，盘面如下。可复制、分享或保存到本机。' : '排盘未成功，请检查起卦时间与爻值。', !!state.result);
    updateButtons();
  }
  function pushLine(item) {
    state.lines.push(item);
    renderSlots(false);
    setStatus('已得' + P.POS[state.lines.length - 1] + '：' + item.valueLabel + (item.moving ? '（动爻）' : '') + '。', false);
    updateButtons();
  }
  async function tossOnce() {
    if (state.busy || state.lines.length >= 6) return;
    state.busy = true;
    updateButtons();
    renderSlots(true);
    if (!reduced) await sleep(420);
    var t = tossCoins();
    state.busy = false;
    pushLine({
      value: t.value, backs: t.backs, moving: t.value === 6 || t.value === 9,
      valueLabel: { 6: '老阴 · 6', 7: '少阳 · 7', 8: '少阴 · 8', 9: '老阳 · 9' }[t.value]
    });
    if (state.lines.length === 6) finishCast();
  }
  async function autoToss() {
    if (state.busy) return;
    state.busy = true;
    updateButtons();
    while (state.lines.length < 6) {
      renderSlots(true);
      if (!reduced) await sleep(240);
      var t = tossCoins();
      state.lines.push({
        value: t.value, backs: t.backs, moving: t.value === 6 || t.value === 9,
        valueLabel: { 6: '老阴 · 6', 7: '少阳 · 7', 8: '少阴 · 8', 9: '老阳 · 9' }[t.value]
      });
      renderSlots(false);
      setStatus('摇到' + P.POS[state.lines.length - 1] + '…', false);
      if (!reduced) await sleep(90);
    }
    state.busy = false;
    finishCast();
  }
  function undo() {
    if (state.busy || !state.lines.length) return;
    state.lines.pop();
    state.result = null;
    if (el.result) el.result.innerHTML = '';
    renderSlots(false);
    setStatus('已撤销上一爻，当前 ' + state.lines.length + ' / 6 爻。', false);
    updateButtons();
  }
  function reset() {
    if (state.busy) return;
    state.lines = [];
    state.result = null;
    if (el.result) el.result.innerHTML = '';
    renderSlots(false);
    setStatus('还没有开始。把问题收成一句话，再点「摇第一爻」。', false);
    updateButtons();
  }

  function resultHtml(r) {
    var g = r.gz;
    var html = '';
    html += '<div class="result__head"><div class="result__title">' + guaLink(r.ben) +
      (r.bian ? ' → ' + guaLink(r.bian) : ' <span class="muted">（六爻皆静）</span>') + '</div>' +
      '<div class="result__gz">' + esc(g.year) + '年 ' + esc(g.month) + '月 ' + esc(g.day) + '日 ' + esc(g.hour) + '时 · 旬空 ' + esc(g.xunKong.join('')) + (g.lateZi ? ' · 晚子时' : '') + '</div></div>';
    html += '<div class="result__meta">' +
      '<span class="pill pill--primary">' + esc(r.ben.palace) + '宫 · ' + esc(r.ben.element) + '</span>' +
      '<span class="pill">' + esc(r.use.label) + '：用神 ' + esc(r.use.kin) + '</span>' +
      (r.useCount > 1 ? '<span class="pill">用神两现 · ' + r.useCount + ' 现</span>' : '') +
      '<span class="pill pill--blue">动爻 ' + r.movingCount + ' 个</span>' +
      (r.ben.chong ? '<span class="pill">六冲卦</span>' : r.ben.he ? '<span class="pill">六合卦</span>' : '') +
      (r.hu ? '<span class="pill">互卦 ' + esc(r.hu.full) + '</span>' : '') +
      (r.cuo ? '<span class="pill">错卦 ' + esc(r.cuo.full) + '</span>' : '') +
      (r.zong ? '<span class="pill">综卦 ' + esc(r.zong.full) + '</span>' : '') +
      '</div>';

    html += '<div class="result__grid"><div class="table-scroll"><table class="data-table"><caption>六神 · 本卦 · 世应 · 纳甲六亲 · 动变（上爻到初爻）</caption>' +
      '<thead><tr><th>六神</th><th>爻位</th><th>本卦</th><th>世应 / 标记</th><th>纳甲</th><th>六亲</th><th>动变</th></tr></thead><tbody>';
    for (var i = 5; i >= 0; i--) {
      var l = r.lines[i];
      var tags = '';
      if (l.shi) tags += '<span class="tag tag--shi">世</span>';
      if (l.ying) tags += '<span class="tag tag--ying">应</span>';
      if (r.useLine && r.useLine.pos === l.pos) tags += '<span class="tag tag--use">' + (r.useCount > 1 ? '主用神' : '用神') + '</span>';
      if (r.useOthers && r.useOthers.some(function (u) { return u.pos === l.pos; })) tags += '<span class="tag tag--use">参考用神</span>';
      if (l.fuShen) tags += '<span class="tag tag--fu">伏 ' + esc(l.fuShen.kin) + ' ' + esc(l.fuShen.naJia) + '</span>';
      if (l.kong) tags += '<span class="tag tag--kong">旬空</span>';
      if (l.yuePo) tags += '<span class="tag tag--po">月破</span>';
      if (l.riChong && !l.yuePo) tags += '<span class="tag tag--po">日冲</span>';
      var bian = l.moving && l.bian ? esc(l.bian.kin) + ' ' + esc(l.bian.naJia) + ' ' + esc(l.bian.element) + ' · ' + esc(l.bianText) : '—';
      html += '<tr><td>' + esc(l.god) + '</td><td>' + esc(l.name) + '</td><td>' + glyph(l.yang, l.moving) + '</td>' +
        '<td>' + (tags || '·') + '</td><td><strong>' + esc(l.naJia) + '</strong> ' + esc(l.element) + '</td>' +
        '<td>' + esc(l.kin) + ' <small class="muted">' + esc(l.wang) + '</small></td><td>' + bian + '</td></tr>';
    }
    html += '</tbody></table></div><div class="observations">';
    r.observations.forEach(function (o) {
      html += '<div class="observation"><h4>' + esc(o.title) + '</h4><p>' + esc(o.text) + '</p></div>';
    });
    html += '</div></div>';
    html += '<div class="result__tools">' +
      '<button class="btn btn--secondary btn--small" type="button" data-result-action="copy">复制盘面</button>' +
      '<button class="btn btn--secondary btn--small" type="button" data-result-action="share">复制分享链接</button>' +
      '<button class="btn btn--primary btn--small" type="button" data-result-action="save">保存到本机</button>' +
      '<button class="btn btn--ghost btn--small" type="button" data-result-action="print">打印</button>' +
      '</div><p class="result__note">盘面只提供关系与提示，不替你下「成」或「不成」的判词。分享链接只包含爻值、时间和类别，不含所问之事。</p>';
    return html;
  }
  function renderResult() {
    if (el.result) el.result.innerHTML = state.result ? '<div class="result">' + resultHtml(state.result) + '</div>' : '';
  }

  function toast(msg) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add('is-show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.toast.classList.remove('is-show'); }, 2200);
  }
  function plainText(r) {
    var g = r.gz;
    var out = ['观爻 · 六爻排盘', r.ben.full + (r.bian ? ' → ' + r.bian.full : '（六爻皆静）'),
      g.year + '年 ' + g.month + '月 ' + g.day + '日 ' + g.hour + '时 · 旬空 ' + g.xunKong.join(''),
      '用神：' + r.use.kin + '（' + r.use.label + '）' + (r.useLine ? ' · 主用神在' + r.useLine.name : '') + (r.useCount > 1 ? ' · 用神' + r.useCount + '现' : '')];
    r.lines.slice().reverse().forEach(function (l) {
      var mark = l.shi ? '世' : l.ying ? '应' : '·';
      if (r.useLine && r.useLine.pos === l.pos) mark += r.useCount > 1 ? '·主用神' : '·用神';
      else if (r.useOthers && r.useOthers.some(function (u) { return u.pos === l.pos; })) mark += '·参考用神';
      out.push([l.god, l.name, l.yang ? '阳' : '阴', mark, l.naJia + l.element, l.kin, l.moving ? '动 → ' + (l.bian ? l.bian.kin + ' ' + l.bian.naJia + ' ' + l.bianText : '') : ''].join(' | '));
    });
    r.observations.forEach(function (o) { out.push('【' + o.title + '】' + o.text); });
    return out.join('\n');
  }
  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, function () { fallbackCopy(text, okMsg); });
    } else fallbackCopy(text, okMsg);
  }
  function fallbackCopy(text, okMsg) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(okMsg); } catch (e) { toast('复制失败，请手动选择'); }
    document.body.removeChild(ta);
  }
  function validRecord(rec) {
    return !!rec && typeof rec === 'object'
      && Array.isArray(rec.values) && rec.values.length === 6
      && rec.values.every(function (v) { return v === 6 || v === 7 || v === 8 || v === 9; })
      && !!GZ.parseInputValue(rec.time)
      && !!P.CATEGORIES[rec.category];
  }
  function readHistory() {
    try {
      var a = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
      return Array.isArray(a) ? a.filter(validRecord) : [];
    } catch (e) { return []; }
  }
  function writeHistory(a) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(a)); } catch (e) { toast('本机存储不可用'); }
  }
  function saveCurrent() {
    if (!state.result) return;
    var r = state.result;
    var a = readHistory();
    a.unshift({ values: r.values, time: r.time, category: r.category, gender: r.gender, question: state.question, ben: r.ben.full, bian: r.bian ? r.bian.full : '静', saved: Date.now() });
    a = a.slice(0, MAX_HISTORY);
    writeHistory(a);
    renderHistory();
    toast('已保存到这台设备');
  }
  function renderHistory() {
    if (!el.historySection || !el.historyList) return;
    var a = readHistory();
    el.historySection.hidden = a.length === 0;
    el.historyList.innerHTML = a.map(function (item, idx) {
      return '<div class="history-item"><div><strong>' + esc(item.ben) + (item.bian !== '静' ? ' → ' + esc(item.bian) : '') + '</strong> ' +
        '<span class="history-item__meta">' + esc(timeText(item.time)) + ' · ' + esc(item.question || P.CATEGORIES[item.category].label) + '</span></div>' +
        '<div class="btn-row" style="margin:0"><button class="btn btn--ghost btn--small" type="button" data-history-load="' + idx + '">载入</button>' +
        '<button class="btn btn--ghost btn--small" type="button" data-history-del="' + idx + '">删除</button></div></div>';
    }).join('');
  }
  function loadRecord(rec) {
    state.lines = rec.values.map(function (v) {
      return { value: v, backs: [0, 0, 0], moving: v === 6 || v === 9, valueLabel: { 6: '老阴 · 6', 7: '少阳 · 7', 8: '少阴 · 8', 9: '老阳 · 9' }[v] };
    });
    readForm();
    if (rec.category) el.category.value = rec.category;
    if (rec.time) el.time.value = rec.time;
    if (rec.gender) el.gender.value = rec.gender;
    if (rec.question) el.question.value = rec.question;
    renderSlots(false);
    finishCast();
    root.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }
  function shareUrl() {
    if (!state.result) return '';
    var code = P.encodeParams(state.result);
    var base = (location.origin && location.origin !== 'null')
      ? location.origin + location.pathname
      : location.href.split('?')[0].split('#')[0];
    return base + '?p=' + encodeURIComponent(code);
  }
  function loadFromUrl() {
    var m = /[?&]p=([^&]+)/.exec(location.search);
    if (!m) return false;
    var d = P.decodeParams(decodeURIComponent(m[1]));
    if (!d) return false;
    loadRecord(d);
    return true;
  }

  function handleAction(e) {
    var btn = e.target.closest('button[data-action], button[data-result-action]');
    if (!btn) return;
    var act = btn.getAttribute('data-action') || btn.getAttribute('data-result-action');
    if (act === 'now') { el.time.value = GZ.beijingNowValue(); toast('已设为当前北京时间'); }
    else if (act === 'cast-first') tossOnce();
    else if (act === 'cast-all') autoToss();
    else if (act === 'undo') undo();
    else if (act === 'reset') reset();
    else if (act === 'manual') {
      readForm();
      var vals = Array.prototype.map.call(el.manualSelects, function (s) { return Number(s.value); });
      state.lines = vals.map(function (v) {
        return { value: v, backs: [0, 0, 0], moving: v === 6 || v === 9, valueLabel: { 6: '老阴 · 6', 7: '少阳 · 7', 8: '少阴 · 8', 9: '老阳 · 9' }[v] };
      });
      renderSlots(false);
      finishCast();
    } else if (act === 'copy') copyText(plainText(state.result), '盘面已复制');
    else if (act === 'share') copyText(shareUrl(), '分享链接已复制（不含所问之事）');
    else if (act === 'save') saveCurrent();
    else if (act === 'print') window.print();
    else if (act === 'clear-history') {
      writeHistory([]); renderHistory(); toast('本机记录已清空');
    }
  }
  function handleHistory(e) {
    var load = e.target.closest('[data-history-load]');
    if (load) {
      var a = readHistory();
      var rec = a[Number(load.getAttribute('data-history-load'))];
      if (rec) loadRecord(rec);
      return;
    }
    var del = e.target.closest('[data-history-del]');
    if (del) {
      var b = readHistory();
      b.splice(Number(del.getAttribute('data-history-del')), 1);
      writeHistory(b); renderHistory();
    }
  }

  function init() {
    if (el.time) el.time.value = GZ.beijingNowValue();
    if (el.category) el.category.addEventListener('change', updateCategoryUi);
    if (el.time) el.time.addEventListener('change', function () {
      if (!GZ.parseInputValue(el.time.value)) toast('时间格式不正确');
    });
    root.addEventListener('click', handleAction);
    if (el.historySection) el.historySection.addEventListener('click', handleHistory);
    updateCategoryUi();
    renderSlots(false);
    setStatus('还没有开始。把问题收成一句话，再点「摇第一爻」。', false);
    updateButtons();
    renderHistory();
    if (!loadFromUrl()) renderResult();
  }
  init();
})();
