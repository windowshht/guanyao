/* 观爻 · 干支与节气推算（以北京时间 UTC+8 为准；年柱立春换，月柱按精确交节时刻换） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GY_GANZHI = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var STEM_ELEMENT = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  var BRANCH_ELEMENT = {
    子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
    午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水'
  };
  var SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  var KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  var CHONG = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  var SIX_GODS = [
    ['青龙', '朱雀', '勾陈', '腾蛇', '白虎', '玄武'],
    ['朱雀', '勾陈', '腾蛇', '白虎', '玄武', '青龙'],
    ['勾陈', '腾蛇', '白虎', '玄武', '青龙', '朱雀'],
    ['腾蛇', '白虎', '玄武', '青龙', '朱雀', '勾陈'],
    ['白虎', '玄武', '青龙', '朱雀', '勾陈', '腾蛇'],
    ['玄武', '青龙', '朱雀', '勾陈', '腾蛇', '白虎']
  ];
  var RAD = Math.PI / 180;

  function mod(a, n) { return ((a % n) + n) % n; }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function gzName(idx) { return STEMS[mod(idx, 10)] + BRANCHES[mod(idx, 12)]; }
  function branchIndexOf(b) { return BRANCHES.indexOf(b); }
  function stemIndexOf(s) { return STEMS.indexOf(s); }
  function elementOfBranch(b) { return BRANCH_ELEMENT[b] || ''; }
  function elementOfStem(s) { return STEM_ELEMENT[s] || ''; }

  /* 输入北京时间字段，返回儒略日 */
  function julianDay(y, m, d, h, mi) {
    var utc = Date.UTC(y, m - 1, d, h - 8, mi || 0);
    return utc / 86400000 + 2440587.5;
  }

  /* 太阳视黄经（Meeus《Astronomical Algorithms》第 25 章低精度式，约 0.01°；对应交节时刻约 ±15 分钟） */
  function solarLongitude(jd) {
    var T = (jd - 2451545.0) / 36525.0;
    var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    var M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    var Mr = M * RAD;
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mr)
      + (0.019993 - 0.000101 * T) * Math.sin(2 * Mr)
      + 0.000289 * Math.sin(3 * Mr);
    var omega = 125.04 - 1934.136 * T;
    return mod(L0 + C - 0.00569 - 0.00478 * Math.sin(omega * RAD), 360);
  }

  /* 求指定年份内太阳到达目标黄经的儒略日；近似日期仅作起点，结果越界即报错而非静默算错 */
  function termJD(year, targetLon, approxMonth, approxDay) {
    var start = julianDay(year, approxMonth, approxDay, 12, 0);
    var jd = start;
    for (var i = 0; i < 12; i++) {
      var diff = mod(targetLon - solarLongitude(jd) + 180, 360) - 180;
      jd += diff / 0.9856474;
      if (Math.abs(diff) < 1e-8) break;
    }
    if (Math.abs(jd - start) > 3) throw new Error('solar term out of range: ' + year + '/' + targetLon);
    return jd;
  }

  /* 十二「节」：月建交界，太阳视黄经与近似公历日期 */
  var TERMS = [
    { lon: 285, month: 1, day: 6, branch: '丑' },
    { lon: 315, month: 2, day: 4, branch: '寅' },
    { lon: 345, month: 3, day: 5, branch: '卯' },
    { lon: 15, month: 4, day: 5, branch: '辰' },
    { lon: 45, month: 5, day: 6, branch: '巳' },
    { lon: 75, month: 6, day: 6, branch: '午' },
    { lon: 105, month: 7, day: 7, branch: '未' },
    { lon: 135, month: 8, day: 8, branch: '申' },
    { lon: 165, month: 9, day: 8, branch: '酉' },
    { lon: 195, month: 10, day: 8, branch: '戌' },
    { lon: 225, month: 11, day: 7, branch: '亥' },
    { lon: 255, month: 12, day: 7, branch: '子' }
  ];

  function yearTerms(year) {
    return TERMS.map(function (t) {
      return { jd: termJD(year, t.lon, t.month, t.day), branch: t.branch, lon: t.lon };
    }).sort(function (a, b) { return a.jd - b.jd; });
  }

  function parseInputValue(v) {
    if (typeof v !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(v.trim());
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3], h = +m[4], mi = +m[5];
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
    var check = new Date(Date.UTC(y, mo - 1, d, 12, 0));
    if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
    return { y: y, m: mo, d: d, h: h, mi: mi };
  }

  function formatInputValue(p) {
    return p.y + '-' + pad2(p.m) + '-' + pad2(p.d) + 'T' + pad2(p.h) + ':' + pad2(p.mi);
  }

  function beijingNowParts() {
    var now = new Date(Date.now() + 8 * 3600000);
    return {
      y: now.getUTCFullYear(), m: now.getUTCMonth() + 1, d: now.getUTCDate(),
      h: now.getUTCHours(), mi: now.getUTCMinutes()
    };
  }

  function beijingNowValue() { return formatInputValue(beijingNowParts()); }

  /* 六十甲子序号：以 2026-10-28（北京时间）乙亥日（序号 11）为校验锚点 */
  var DAY_ANCHOR = Math.floor(Date.UTC(2026, 9, 28) / 86400000);
  var DAY_ANCHOR_IDX = 11;

  function xunKong(dayIdx) {
    var head = Math.floor(dayIdx / 10) * 10;
    return [BRANCHES[mod(head + 10, 12)], BRANCHES[mod(head + 11, 12)]];
  }

  /* 甲乙起青龙，丙丁起朱雀，戊起勾陈，己起腾蛇，庚辛起白虎，壬癸起玄武 */
  var DAY_GOD_START = [0, 0, 1, 1, 2, 3, 4, 4, 5, 5];
  function sixGodsForDay(dayStem) {
    var si = stemIndexOf(dayStem);
    return SIX_GODS[si < 0 ? 0 : DAY_GOD_START[si]];
  }

  function relation(fromEl, toEl) {
    if (!fromEl || !toEl) return '无';
    if (fromEl === toEl) return '比和';
    if (SHENG[fromEl] === toEl) return '生';
    if (KE[fromEl] === toEl) return '克';
    return '无';
  }

  function relationText(rel) {
    return { 生: '生', 克: '克', 比和: '比和', 无: '无直接生克' }[rel] || '无直接生克';
  }

  function wangShuai(branch, monthBranch) {
    var e = BRANCH_ELEMENT[branch], m = BRANCH_ELEMENT[monthBranch];
    if (!e || !m) return { wang: '休', score: 2 };
    if (e === m) return { wang: '旺', score: 4 };
    if (SHENG[m] === e) return { wang: '相', score: 3 };
    if (SHENG[e] === m) return { wang: '休', score: 2 };
    if (KE[e] === m) return { wang: '囚', score: 1 };
    return { wang: '死', score: 0 };
  }

  function calculate(value) {
    var p = parseInputValue(value);
    if (!p) return null;
    var jd = julianDay(p.y, p.m, p.d, p.h, p.mi);
    var lichun = termJD(p.y, 315, 2, 4);
    var ganzhiYear = p.y;
    if (jd < lichun) ganzhiYear = p.y - 1;

    /* 月建按公历年的节气序列判定：1 月小寒至立春间属上一干支年，但节气已是当年，需并入前一年末的大雪 */
    var terms = yearTerms(p.y - 1).concat(yearTerms(p.y));
    var monthBranch = '子';
    for (var i = 0; i < terms.length; i++) {
      if (terms[i].jd <= jd) monthBranch = terms[i].branch;
    }
    var yearIdx = mod(ganzhiYear - 4, 60);
    var yearStemIdx = mod(yearIdx, 10);
    var monthBranchIdx = branchIndexOf(monthBranch);
    /* 寅月为一年首月（序号 0），月干按五虎遁 */
    var monthOffset = mod(monthBranchIdx - 2, 12);
    var monthStemIdx = mod(yearStemIdx * 2 + 2 + monthOffset, 10);
    var monthIdx = mod(monthStemIdx - monthBranchIdx, 60);
    /* 正统干支组合需天干地支奇偶一致，直接按 (stem-branch) 求模 60 可能偏差，改用循环匹配 */
    for (var c = 0; c < 60; c++) {
      if (mod(c, 10) === monthStemIdx && mod(c, 12) === monthBranchIdx) { monthIdx = c; break; }
    }

    var lateZi = p.h >= 23;
    var dayNumber = Math.floor(Date.UTC(p.y, p.m - 1, p.d + (lateZi ? 1 : 0), 12, 0) / 86400000);
    var dayIdx = mod(DAY_ANCHOR_IDX + (dayNumber - DAY_ANCHOR), 60);
    var dayStemIdx = mod(dayIdx, 10);
    var dayBranchIdx = mod(dayIdx, 12);

    var hourBranchIdx = mod(Math.floor((p.h + 1) / 2), 12);
    var hourStemIdx = mod(dayStemIdx * 2 + hourBranchIdx, 10);
    var hourIdx = 0;
    for (var k = 0; k < 60; k++) {
      if (mod(k, 10) === hourStemIdx && mod(k, 12) === hourBranchIdx) { hourIdx = k; break; }
    }

    return {
      input: formatInputValue(p),
      parts: p,
      jd: jd,
      year: STEMS[yearStemIdx] + BRANCHES[mod(yearIdx, 12)],
      month: gzName(monthIdx),
      day: gzName(dayIdx),
      hour: gzName(hourIdx),
      yearIdx: yearIdx, monthIdx: monthIdx, dayIdx: dayIdx, hourIdx: hourIdx,
      yearStem: STEMS[yearStemIdx], monthBranch: monthBranch,
      dayStem: STEMS[dayStemIdx], dayBranch: BRANCHES[dayBranchIdx],
      xunKong: xunKong(dayIdx),
      sixGods: sixGodsForDay(STEMS[dayStemIdx]),
      lateZi: lateZi
    };
  }

  return {
    STEMS: STEMS, BRANCHES: BRANCHES, SHENG: SHENG, KE: KE, CHONG: CHONG,
    STEM_ELEMENT: STEM_ELEMENT, BRANCH_ELEMENT: BRANCH_ELEMENT,
    mod: mod, pad2: pad2, gzName: gzName, julianDay: julianDay, solarLongitude: solarLongitude,
    termJD: termJD, parseInputValue: parseInputValue, formatInputValue: formatInputValue,
    beijingNowParts: beijingNowParts, beijingNowValue: beijingNowValue,
    xunKong: xunKong, sixGodsForDay: sixGodsForDay, relation: relation,
    relationText: relationText, wangShuai: wangShuai, calculate: calculate
  };
});
