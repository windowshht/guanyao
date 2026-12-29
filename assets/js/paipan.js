/* 观爻 · 六爻排盘引擎 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data.js'), require('./ganzhi.js'));
  else root.GY_PAIPAN = factory(root.GY_DATA, root.GY_GANZHI);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (DATA, GZ) {
  'use strict';

  var TRI = DATA.trigrams;
  var GUA = DATA.gua;
  var PALACES = DATA.palaces;
  var SHENG = GZ.SHENG, KE = GZ.KE, CHONG = GZ.CHONG;
  var POS = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];

  var CATEGORIES = {
    wealth: { label: '求财与收入', kin: '妻财', hint: '妻财为钱与物，子孙为财源，兄弟为分夺。' },
    career: { label: '事业与工作', kin: '官鬼', hint: '官鬼为职位与约束，父母为文书资质。' },
    love: { label: '感情与婚姻', kin: 'GENDER', hint: '男问以妻财为对方，女问以官鬼为对方。' },
    health: { label: '健康与身体', kin: '子孙', hint: '子孙为福神与生机，兼看世爻与官鬼。' },
    study: { label: '学业与考试', kin: '父母', hint: '父母为文书、试卷与凭据，子孙为发挥。' },
    home: { label: '家宅与家庭', kin: '父母', hint: '父母为宅舍与长辈，世应为居者与外缘。' },
    travel: { label: '出行与搬迁', kin: '世爻', hint: '以世爻为自己，父母为行程与行李。' },
    legal: { label: '官非与纠纷', kin: '官鬼', hint: '官鬼为讼事与裁断，兄弟为争夺。' },
    lost: { label: '失物与寻人', kin: '妻财', hint: '妻财为财物，父母为线索与消息。' },
    contract: { label: '文书与合同', kin: '父母', hint: '父母为契约与条款，妻财为价款。' },
    children: { label: '子女与晚辈', kin: '子孙', hint: '子孙为子女、晚辈与成果。' },
    parents: { label: '长辈与父母', kin: '父母', hint: '父母为长辈与庇护，兼看伏神。' },
    other: { label: '其他事项', kin: '世爻', hint: '未定类别时，先从世爻与动爻看起。' }
  };

  function mod(a, n) { return ((a % n) + n) % n; }
  function sixKin(selfEl, targetEl) {
    if (selfEl === targetEl) return '兄弟';
    if (SHENG[selfEl] === targetEl) return '子孙';
    if (SHENG[targetEl] === selfEl) return '父母';
    if (KE[selfEl] === targetEl) return '妻财';
    if (KE[targetEl] === selfEl) return '官鬼';
    return '';
  }
  function flipBits(bits) {
    return bits.split('').map(function (c) { return c === '1' ? '0' : '1'; }).join('');
  }
  function reverseBits(bits) { return bits.split('').reverse().join(''); }
  function guaByBits(bits) {
    for (var i = 0; i < GUA.length; i++) if (GUA[i].bits === bits) return GUA[i];
    return null;
  }
  function trigramByBits(bits) {
    for (var k in TRI) if (TRI[k].bits === bits) return TRI[k];
    return null;
  }
  function bitsFromValues(values) {
    return values.map(function (v) { return (v === 7 || v === 9) ? '1' : '0'; }).join('');
  }
  function changedBits(values) {
    return values.map(function (v) {
      if (v === 9) return '0';
      if (v === 6) return '1';
      return (v === 7 || v === 9) ? '1' : '0';
    }).join('');
  }
  function isMoving(v) { return v === 6 || v === 9; }
  function valueToYang(v) { return v === 7 || v === 9; }

  function naJiaOf(gua, pos) {
    /* pos: 1..6，自下而上 */
    var tri = pos <= 3 ? TRI[gua.lowerKey] : TRI[gua.upperKey];
    return tri.inner.concat(tri.outer)[pos - 1];
  }
  function parseGZ(s) { return { stem: s.charAt(0), branch: s.charAt(1) }; }

  function lineDetails(gua, pos, gz) {
    var nj = parseGZ(naJiaOf(gua, pos));
    var el = GZ.BRANCH_ELEMENT[nj.branch];
    var ws = GZ.wangShuai(nj.branch, gz.monthBranch);
    var kong = gz.xunKong.indexOf(nj.branch) >= 0;
    var yuePo = CHONG[gz.monthBranch] === nj.branch;
    var riChong = CHONG[gz.dayBranch] === nj.branch;
    return {
      pos: pos, name: POS[pos - 1], naJia: nj.stem + nj.branch,
      stem: nj.stem, branch: nj.branch, element: el,
      kin: sixKin(gua.element, el),
      shi: gua.shi === pos, ying: gua.ying === pos,
      god: gz.sixGods[pos - 1], wang: ws.wang, wangScore: ws.score,
      kong: kong, yuePo: yuePo, riChong: riChong
    };
  }

  function relationSentence(a, b) {
    var r = GZ.relation(a, b);
    return r === '生' ? a + '生' + b : r === '克' ? a + '克' + b : r === '比和' ? a + '与' + b + '比和' : a + '与' + b + '无直接生克';
  }

  function pickUseGod(category, gender) {
    var c = CATEGORIES[category] || CATEGORIES.other;
    var kin = c.kin === 'GENDER' ? (gender === 'female' ? '官鬼' : '妻财') : c.kin;
    return { kin: kin, label: c.label, hint: c.hint };
  }

  /* 用神两现：本站默认取法，逐级比较（低优先级叠加也不越过动爻）
     顺序：舍静取动 → 取临世应 → 不空不破 → 离世应近 → 爻位靠下
     注：同六亲必同五行，故两现旺衰恒相同，不能用来分主次。
     两现并非只留一个，其余作参考用神；古法对空破之爻另有取法，详见「取用神」页 */
  var USE_TIER_NAMES = ['舍静取动', '取临世应', '舍空破取不空不破', '取离世应较近', '同分取爻位靠下者'];
  function useRank(l, shi, ying) {
    return [
      l.moving ? 1 : 0,
      (l.shi || l.ying) ? 1 : 0,
      (!l.kong && !l.yuePo) ? 1 : 0,
      -Math.min(Math.abs(l.pos - shi), Math.abs(l.pos - ying)),
      -l.pos
    ];
  }
  function compareRank(a, b) {
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  }
  function pickUseLine(lines, kin, shi, ying) {
    var cands = lines.filter(function (l) { return l.kin === kin; });
    if (cands.length <= 1) return { line: cands[0] || null, count: cands.length, others: [], reason: '' };
    var ranked = cands.slice().sort(function (a, b) {
      return compareRank(useRank(b, shi, ying), useRank(a, shi, ying));
    });
    var best = ranked[0], second = ranked[1];
    var ra = useRank(best, shi, ying), rb = useRank(second, shi, ying);
    var reason = USE_TIER_NAMES[USE_TIER_NAMES.length - 1];
    for (var i = 0; i < ra.length; i++) {
      if (ra[i] !== rb[i]) { reason = USE_TIER_NAMES[i]; break; }
    }
    return { line: best, count: cands.length, others: ranked.slice(1), reason: reason };
  }

  function build(values, time, category, gender) {
    if (!Array.isArray(values) || values.length !== 6) return null;
    var gz = GZ.calculate(time);
    if (!gz) return null;

    var benBits = bitsFromValues(values);
    var bianStr = changedBits(values);
    var hasMoving = values.some(isMoving);
    var ben = guaByBits(benBits);
    if (!ben) return null;
    var bian = hasMoving ? guaByBits(bianStr) : null;

    /* 互卦：2-3-4 为下互，3-4-5 为上互 */
    var huBits = benBits.slice(1, 4) + benBits.slice(2, 5);
    var hu = guaByBits(huBits);
    var cuo = guaByBits(flipBits(benBits));
    var zong = guaByBits(reverseBits(benBits));

    var lines = values.map(function (v, i) {
      var pos = i + 1;
      var d = lineDetails(ben, pos, gz);
      d.value = v;
      d.yang = valueToYang(v);
      d.moving = isMoving(v);
      d.changeMark = v === 9 ? '○' : v === 6 ? '×' : '';
      d.valueLabel = { 6: '老阴 · 6', 7: '少阳 · 7', 8: '少阴 · 8', 9: '老阳 · 9' }[v];
      if (d.moving && bian) {
        var bd = lineDetails(bian, pos, gz);
        /* 变爻六亲仍以本卦宫五行为「我」，不随变卦宫五行切换 */
        bd.kin = sixKin(ben.element, bd.element);
        d.bian = bd;
        /* 「回头生/克」指变爻回过头来生/克发动之爻，方向为 变爻 → 本爻 */
        d.bianRelation = GZ.relation(bd.element, d.element);
        d.bianText = {
          生: '回头生',
          克: '回头克',
          比和: '化比和',
          无: (function () {
            var forward = GZ.relation(d.element, bd.element);
            return forward === '生' ? '化泄气' : forward === '克' ? '化出受克' : '化出无直接生克';
          })()
        }[d.bianRelation];
      }
      return d;
    });

    /* 本宫首卦：用于寻伏神 */
    var palace = PALACES.filter(function (p) { return p.key === ben.palaceKey; })[0];
    var firstGua = palace ? guaByBits(GUA.filter(function (g) { return g.name === palace.gua[0]; })[0].bits) : ben;
    var firstLines = [1, 2, 3, 4, 5, 6].map(function (pos) { return lineDetails(firstGua, pos, gz); });

    var use = pickUseGod(category, gender);
    var useLine = null, useFu = null, useCount = 0, useOthers = [], useReason = '';
    if (use.kin === '世爻') {
      useLine = lines[ben.shi - 1];
      useCount = 1;
    } else {
      var picked = pickUseLine(lines, use.kin, ben.shi, ben.ying);
      useLine = picked.line;
      useCount = picked.count;
      useOthers = picked.others;
      useReason = picked.reason;
      if (!useLine) {
        var fl = firstLines.filter(function (l) { return l.kin === use.kin; })[0];
        if (fl) {
          useFu = { pos: fl.pos, naJia: fl.naJia, element: fl.element, kin: fl.kin, fly: lines[fl.pos - 1] };
          lines[fl.pos - 1].fuShen = useFu;
        }
      }
    }

    function relVerb(r) {
      return { 生: '生用神', 克: '克用神', 比和: '与用神比和', 无: '与用神无直接生克' }[r] || '与用神无直接生克';
    }

    var observations = [];
    if (useLine) {
      var flags = ['月令' + useLine.wang];
      if (useLine.kong) flags.push('旬空');
      if (useLine.yuePo) flags.push('月破');
      if (useLine.riChong) flags.push('日冲');
      if (useLine.moving) flags.push('发动');
      var mEl = GZ.BRANCH_ELEMENT[gz.monthBranch], dEl = GZ.BRANCH_ELEMENT[gz.dayBranch];
      var mRel = GZ.relation(mEl, useLine.element), dRel = GZ.relation(dEl, useLine.element);
      var extra = '';
      if (useCount > 1) {
        var refs = useOthers.map(function (l) {
          var more = [];
          if (l.moving) more.push('发动');
          if (l.shi) more.push('临世');
          if (l.ying) more.push('临应');
          if (l.kong) more.push('旬空');
          if (l.yuePo) more.push('月破');
          return l.name + '（' + l.naJia + ' ' + l.element + (more.length ? '，' + more.join('、') : '') + '）';
        }).join('、');
        extra = '用神' + useCount + '现，按本站默认顺序（' + useReason + '）取' + useLine.name +
          '为主用神，' + refs + '作参考；若一空一破或一动一空，古法多主张兼看，不宜只凭自动取舍下结论。';
      }
      observations.push({
        title: '先看用神',
        text: '以' + use.kin + '为用，落在' + useLine.name + '（' + useLine.naJia + ' ' + useLine.element + '）：' + flags.join('、') + '。月建' + gz.monthBranch + mEl + relVerb(mRel) + '，日辰' + gz.dayBranch + dEl + relVerb(dRel) + '。' + extra
      });
    } else if (useFu) {
      observations.push({
        title: '用神伏藏',
        text: use.kin + '不上卦，伏在' + useFu.fly.name + '（' + useFu.fly.naJia + ' ' + useFu.fly.element + '）之下，为' + useFu.naJia + ' ' + useFu.element + '。飞神' + relationSentence(useFu.fly.element, useFu.element) + '，伏神月令' + GZ.wangShuai(useFu.naJia.charAt(1), gz.monthBranch).wang + '。'
      });
    }

    var movingLines = lines.filter(function (l) { return l.moving; });
    if (movingLines.length) {
      var parts = movingLines.map(function (l) {
        var base = l.name + '（' + l.kin + ' ' + l.naJia + '）发动';
        if (useLine && l.pos === useLine.pos) {
          return base + '，用神自发动，' + l.bianText + '（化' + l.bian.kin + ' ' + l.bian.naJia + '）';
        }
        var useEl = useLine ? useLine.element : (useFu ? useFu.element : null);
        var toUse = useEl ? GZ.relation(l.element, useEl) : '无';
        var eff = useLine ? relVerb(toUse) : (
          toUse === '生' ? '生伏神' : toUse === '克' ? '克伏神' : toUse === '比和' ? '与伏神比和' : '与伏神无直接生克');
        return base + '，' + eff + '，' + l.bianText + '（化' + l.bian.kin + ' ' + l.bian.naJia + '）';
      });
      observations.push({ title: '再看动爻', text: parts.join('；') + '。' });
    } else {
      observations.push({ title: '六爻皆静', text: '本卦无老阳老阴，六爻皆静，不另起变卦。静爻以月建日辰定旺衰，再看世应与用神的位置关系。' });
    }

    var shiLine = lines[ben.shi - 1], yingLine = lines[ben.ying - 1];
    var syRel = GZ.relation(shiLine.element, yingLine.element);
    var syChong = CHONG[shiLine.branch] === yingLine.branch;
    observations.push({
      title: '最后看世应',
      text: '世在' + shiLine.name + '（' + shiLine.kin + ' ' + shiLine.naJia + '），应在' + yingLine.name + '（' + yingLine.kin + ' ' + yingLine.naJia + '），世' + GZ.relationText(syRel) + '应' + (syChong ? '，且世应相冲' : '') + '。'
    });

    return {
      values: values.slice(), time: time, category: category, gender: gender || '',
      gz: gz, ben: ben, bian: bian, hu: hu, cuo: cuo, zong: zong,
      lines: lines, use: use, useLine: useLine, useFu: useFu,
      useCount: useCount, useOthers: useOthers, useReason: useReason,
      movingCount: movingLines.length, observations: observations,
      palace: palace, firstGua: firstGua
    };
  }

  function encodeParams(r) {
    var raw = r.values.join('') + '|' + r.time + '|' + (r.category || 'other') + '|' + (r.gender || '');
    try { return btoa(unescape(encodeURIComponent(raw))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
    catch (e) { return ''; }
  }
  function decodeParams(s) {
    try {
      var b64 = s.replace(/-/g, '+').replace(/_/g, '/');
      var raw = decodeURIComponent(escape(atob(b64)));
      var p = raw.split('|');
      if (p.length < 4 || !/^[6789]{6}$/.test(p[0])) return null;
      return { values: p[0].split('').map(Number), time: p[1], category: p[2], gender: p[3] };
    } catch (e) { return null; }
  }

  return {
    CATEGORIES: CATEGORIES, POS: POS,
    sixKin: sixKin, flipBits: flipBits, reverseBits: reverseBits, guaByBits: guaByBits,
    bitsFromValues: bitsFromValues, changedBits: changedBits, isMoving: isMoving,
    valueToYang: valueToYang, lineDetails: lineDetails, relationSentence: relationSentence,
    pickUseGod: pickUseGod, pickUseLine: pickUseLine, useRank: useRank,
    build: build, encodeParams: encodeParams, decodeParams: decodeParams
  };
});
