/* Offline Latin parser and table builder for Liber Vocabulorum.
   Reads the data files of William Whitaker's Words (dictionary DICTLINE and
   endings INFLECTS) and matches a word form against every stem + ending pair.
   Runs as a Web Worker in the app; also loadable in Node for testing.
   Written for old Safari (iOS 12): no optional chaining or other newer syntax. */
var W = (function () {
  'use strict';
  var ENTRIES = [], DICT = {}, INFE = {}, INFP = {};
  var FREQ = 'ABCDEFIMNX', CASES = ['NOM', 'GEN', 'DAT', 'ACC', 'ABL', 'VOC', 'LOC'];
  var CASE_N = { NOM: 'nominative', GEN: 'genitive', DAT: 'dative', ACC: 'accusative', ABL: 'ablative', VOC: 'vocative', LOC: 'locative' };
  var NUM_N = { S: 'singular', P: 'plural' };
  var GEN_N = { M: 'masculine', F: 'feminine', N: 'neuter', C: 'masculine or feminine' };
  var TENSE_N = { PRES: 'present', IMPF: 'imperfect', FUT: 'future', PERF: 'perfect', PLUP: 'pluperfect', FUTP: 'future perfect' };
  var MOOD_N = { IND: 'indicative', SUB: 'subjunctive', IMP: 'imperative', INF: 'infinitive', PPL: 'participle' };
  var VOICE_N = { ACTIVE: 'active', PASSIVE: 'passive' };
  var PERS_N = { 1: '1st person', 2: '2nd person', 3: '3rd person' };
  var POS_N = { N: 'noun', PRON: 'pronoun', PACK: 'pronoun', ADJ: 'adjective', NUM: 'numeral', ADV: 'adverb', V: 'verb', PREP: 'preposition', CONJ: 'conjunction', INTERJ: 'interjection' };
  var ORD = ['', '1st', '2nd', '3rd', '4th', '5th'];
  var NPART = { N: 4, PRON: 3, PACK: 3, ADJ: 3, NUM: 4, ADV: 1, V: 3, PREP: 1, CONJ: 0, INTERJ: 0, X: 0, VPAR: 3, SUPINE: 0, TACKON: 0, PREFIX: 0, SUFFIX: 0 };
  var SUM = { PRES: ['sum', 'es', 'est', 'sumus', 'estis', 'sunt'], IMPF: ['eram', 'eras', 'erat', 'eramus', 'eratis', 'erant'], FUT: ['ero', 'eris', 'erit', 'erimus', 'eritis', 'erunt'],
    SPRES: ['sim', 'sis', 'sit', 'simus', 'sitis', 'sint'], SIMPF: ['essem', 'esses', 'esset', 'essemus', 'essetis', 'essent'] };

  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/j/g, 'i').replace(/v/g, 'u').replace(/[^a-z]/g, ''); }
  function fr(c) { var i = FREQ.indexOf(c); return i < 0 ? 9 : i; }

  function addEntry(e) {
    var idx = ENTRIES.length; ENTRIES.push(e);
    for (var k = 0; k < 4; k++) {
      var s = e.ns[k];
      if (s === null) continue;
      (DICT[s] || (DICT[s] = [])).push([idx, k + 1]);
    }
  }

  function loadDict(text) {
    var lines = text.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i];
      if (L.length < 80) continue;
      var raw = [L.substr(0, 19).trim(), L.substr(19, 19).trim(), L.substr(38, 19).trim(), L.substr(57, 19).trim()];
      var rest = L.substr(76), re = /\S+/g, t = [], m;
      while ((m = re.exec(rest)) && t.length < 12) t.push({ v: m[0], end: re.lastIndex });
      if (!t.length) continue;
      var pos = t[0].v, np = NPART[pos];
      if (np === undefined || pos === 'TACKON' || pos === 'PREFIX' || pos === 'SUFFIX') continue;
      var p = t.slice(1, 1 + np).map(function (x) { return x.v; });
      var tr = t.slice(1 + np, 6 + np);
      if (tr.length < 5) continue;
      var e = { raw: raw, pos: pos, which: 0, vr: 0, g: '', kind: '', freq: tr[3].v, age: tr[0].v, mean: rest.slice(tr[4].end).trim() };
      if (pos === 'N') { e.which = +p[0]; e.vr = +p[1]; e.g = p[2]; e.kind = p[3]; }
      else if (pos === 'PRON' || pos === 'PACK' || pos === 'V') { e.which = +p[0]; e.vr = +p[1]; e.kind = p[2]; }
      else if (pos === 'ADJ') { e.which = +p[0]; e.vr = +p[1]; e.kind = p[2]; }
      else if (pos === 'NUM') { e.which = +p[0]; e.vr = +p[1]; e.kind = p[2]; }
      else if (pos === 'ADV') { e.kind = p[0]; }
      else if (pos === 'PREP') { e.kind = p[0]; }
      if (e.mean.charAt(0) === '|' && ENTRIES.length) { var pv = ENTRIES[ENTRIES.length - 1]; pv.mean += ' ' + e.mean.replace(/^\|+/, ''); continue; }
      e.ns = raw.map(function (s) { return s && s !== 'zzz' ? norm(s) : null; });
      addEntry(e);
    }
  }

  function loadInflects(text) {
    var lines = text.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i].split('--')[0].trim();
      if (!L) continue;
      var t = L.split(/\s+/), pos = t[0], f = { pos: pos }, j = 1;
      function nx() { return t[j++]; }
      if (pos === 'N' || pos === 'PRON' || pos === 'PACK' || pos === 'SUPINE') { f.which = +nx(); f.vr = +nx(); f.cs = nx(); f.n = nx(); f.g = nx(); }
      else if (pos === 'ADJ') { f.which = +nx(); f.vr = +nx(); f.cs = nx(); f.n = nx(); f.g = nx(); f.co = nx(); }
      else if (pos === 'NUM') { f.which = +nx(); f.vr = +nx(); f.cs = nx(); f.n = nx(); f.g = nx(); f.sort = nx(); }
      else if (pos === 'V') { f.which = +nx(); f.vr = +nx(); f.tense = nx(); f.voice = nx(); f.mood = nx(); f.p = +nx(); f.n = nx(); }
      else if (pos === 'VPAR') { f.which = +nx(); f.vr = +nx(); f.cs = nx(); f.n = nx(); f.g = nx(); f.tense = nx(); f.voice = nx(); f.mood = nx(); }
      else if (pos === 'ADV') { f.co = nx(); }
      else if (pos === 'PREP') { f.cs = nx(); }
      else if (pos === 'CONJ' || pos === 'INTERJ') { }
      else continue;
      f.key = +nx(); var size = +nx();
      f.end = size > 0 ? nx() : '';
      f.age = nx() || 'X'; f.freq = nx() || 'A';
      f.ne = norm(f.end);
      if (isNaN(f.key)) continue;
      (INFE[f.ne] || (INFE[f.ne] = [])).push(f);
      (INFP[pos] || (INFP[pos] = [])).push(f);
    }
  }

  var UNIQ = {};
  function loadUniques(text) {
    var L = text.split(/\r?\n/);
    for (var i = 0; i + 2 < L.length; i += 3) {
      var w = L[i].trim(), t = L[i + 1].trim().split(/\s+/), pos = t[0], f = { pos: pos, freq: 'A', age: 'X' }, j = 1;
      if (!w) { i -= 2; continue; }
      if (pos === 'V') { f.which = +t[j++]; f.vr = +t[j++]; f.tense = t[j++]; f.voice = t[j++]; f.mood = t[j++]; f.p = +t[j++]; f.n = t[j++]; }
      else if (pos === 'N' || pos === 'PRON' || pos === 'ADJ' || pos === 'NUM') { f.which = +t[j++]; f.vr = +t[j++]; f.cs = t[j++]; f.n = t[j++]; f.g = t[j++]; if (pos === 'ADJ') f.co = t[j++]; }
      else continue;
      (UNIQ[norm(w)] || (UNIQ[norm(w)] = [])).push({ inf: f, mean: L[i + 2].trim() });
    }
  }
  function uniqueEntry(u) {
    var ws = function (t) { return (t.toLowerCase().split(';').slice(0, 2).join(' ').match(/[a-z]{3,}/g) || []); };
    var words = ws(u.mean), bestE = null, bs = -1e9;
    for (var i = 0; i < ENTRIES.length; i++) {
      var e = ENTRIES[i];
      if (e.pos !== u.inf.pos || e.which !== u.inf.which || (e.vr !== u.inf.vr && e.vr !== 0)) continue;
      var m = ws(e.mean), sc = 0;
      for (var k = 0; k < words.length; k++) if (m.indexOf(words[k]) >= 0) sc++;
      sc = sc * 10 - (m.length - sc) * 2 - fr(e.freq);
      if (sc > bs) { bs = sc; bestE = e; }
    }
    return bestE;
  }
  function init(dict, inflects, uniques) {
    if (uniques) loadUniques(uniques);
    loadDict(dict);
    loadInflects(inflects);
    /* esse itself is built into the original program rather than its dictionary */
    var esse = { raw: ['s', '', 'fu', 'fut'], pos: 'V', which: 5, vr: 1, g: '', kind: 'TO_BE', freq: 'A', age: 'X', mean: 'be; exist; (also used to form perfect passive tenses)' };
    esse.ns = ['s', '', 'fu', 'fut'];
    addEntry(esse);
    return ENTRIES.length;
  }

  function posOk(inf, e) {
    if (inf.pos === e.pos) return true;
    if ((inf.pos === 'VPAR' || inf.pos === 'SUPINE') && e.pos === 'V') return true;
    if (inf.pos === 'PRON' && e.pos === 'PACK') return true;
    return false;
  }
  function classOk(inf, e) {
    if (inf.which === undefined) return true;
    if (inf.pos === 'SUPINE') return true;
    if (inf.which !== 0 && inf.which !== e.which) return false;
    if (inf.vr !== 0 && e.vr !== 0 && inf.vr !== e.vr) return false;
    return true;
  }
  function genderOk(ig, eg) {
    if (!ig || ig === 'X' || !eg || eg === 'X') return true;
    if (ig === eg) return true;
    if (ig === 'C' && (eg === 'M' || eg === 'F')) return true;
    if (eg === 'C' && (ig === 'M' || ig === 'F')) return true;
    return false;
  }
  function compatible(inf, e) {
    if (!posOk(inf, e) || !classOk(inf, e)) return false;
    if (e.pos === 'N' && !genderOk(inf.g, e.g)) return false;
    if (e.pos === 'PREP' && inf.cs !== e.kind) return false;
    if (e.pos === 'N' && inf.cs === 'LOC' && e.kind !== 'L') return false;
    if (e.pos === 'V' && e.kind === 'DEP' && inf.pos === 'V' && inf.voice === 'ACTIVE' && inf.mood !== 'INF') return false;
    if (e.pos === 'V' && e.kind === 'DEP' && inf.pos === 'V' && inf.voice === 'ACTIVE' && inf.mood === 'INF' && inf.tense === 'PRES') return false;
    if (e.pos === 'V' && e.kind === 'IMPERS' && inf.pos === 'V' && inf.p && inf.p !== 3) return false;
    return true;
  }

  function stemOf(e, k) { var s = e.raw[k - 1]; return (!s || s === 'zzz') && !(e.kind === 'TO_BE' && k === 2) ? null : s; }

  /* ---------- analysis ---------- */
  function analyse(w) {
    var out = [];
    for (var i = 0; i <= Math.min(7, w.length); i++) {
      var end = w.slice(w.length - i), stem = w.slice(0, w.length - i);
      var infs = INFE[end], ents = DICT[stem];
      if (!infs || !ents) continue;
      for (var a = 0; a < infs.length; a++) {
        var inf = infs[a];
        for (var b = 0; b < ents.length; b++) {
          if (ents[b][1] !== inf.key) continue;
          var e = ENTRIES[ents[b][0]];
          if (compatible(inf, e)) out.push({ e: e, inf: inf });
        }
      }
    }
    return out;
  }

  function conjTag(e) {
    if (e.kind === 'DEP' || e.kind === 'SEMIDEP') return null;
    if (e.which === 1) return 'conj1';
    if (e.which === 2) return 'conj2';
    if (e.which === 3 && e.vr === 4) return 'conj4';
    if (e.which === 3 && e.ns[0] && /i$/.test(e.ns[0]) && e.ns[0] !== e.ns[1]) return 'conj3io';
    if (e.which === 3 && (e.vr === 1)) return 'conj3';
    return 'irreg';
  }
  function groupOf(e) {
    if (e.pos === 'N') return e.which >= 1 && e.which <= 5 ? ORD[e.which] + ' declension' : '';
    if (e.pos === 'V') {
      var c = conjTag(e) || (e.which === 1 ? 'conj1' : e.which === 2 ? 'conj2' : e.which === 3 && e.vr === 4 ? 'conj4' : e.which === 3 ? 'conj3' : 'irreg');
      var g = { conj1: '1st conjugation', conj2: '2nd conjugation', conj3: '3rd conjugation', conj3io: '3rd -io conjugation', conj4: '4th conjugation', irreg: 'irregular' }[c];
      return g + (e.kind === 'DEP' ? ', deponent' : e.kind === 'SEMIDEP' ? ', semi-deponent' : '');
    }
    if (e.pos === 'ADJ') return e.which === 1 ? '1st/2nd declension' : e.which === 3 ? '3rd declension' : '';
    return '';
  }

  function describe(inf, e) {
    var d = [], tags = [];
    var pos = inf.pos;
    if (pos === 'V') {
      if (inf.mood === 'INF') d.push(TENSE_N[inf.tense] + ' ' + VOICE_N[inf.voice] + ' infinitive');
      else d.push(TENSE_N[inf.tense] + ' ' + VOICE_N[inf.voice] + ' ' + MOOD_N[inf.mood] + ', ' + PERS_N[inf.p] + ' ' + NUM_N[inf.n]);
      tags.push({ PRES: 'pres', IMPF: 'impf', FUT: 'fut', PERF: 'perf', PLUP: 'plup', FUTP: 'futp' }[inf.tense]);
      tags.push({ IND: 'ind', SUB: 'subj', IMP: 'imp', INF: 'inf' }[inf.mood]);
      tags.push(inf.voice === 'PASSIVE' ? (e.kind === 'DEP' ? 'dep' : 'pass') : 'act');
      var ct = conjTag(e); if (ct) tags.push(ct);
    } else if (pos === 'VPAR') {
      d.push(TENSE_N[inf.tense] + ' ' + VOICE_N[inf.voice] + ' participle, ' + CASE_N[inf.cs] + ' ' + NUM_N[inf.n] + (inf.g && inf.g !== 'X' ? ' ' + GEN_N[inf.g] : ''));
      tags.push('ptc', inf.cs.toLowerCase());
    } else if (pos === 'SUPINE') {
      d.push('supine, ' + CASE_N[inf.cs]); tags.push('sup');
    } else if (inf.cs && CASE_N[inf.cs]) {
      var g = pos === 'N' ? '' : inf.g && inf.g !== 'X' ? ' ' + GEN_N[inf.g] : '';
      d.push(CASE_N[inf.cs] + ' ' + (NUM_N[inf.n] || '') + g);
      if (inf.co === 'COMP') { d[0] = 'comparative, ' + d[0]; tags.push('comp'); }
      if (inf.co === 'SUPER') { d[0] = 'superlative, ' + d[0]; tags.push('supl'); }
      tags.push(inf.cs === 'NOM' ? 'nom' : inf.cs.toLowerCase());
      if (pos === 'N' && e.which >= 1 && e.which <= 5) tags.push('decl' + e.which);
      if (pos === 'ADJ' && e.which === 1) tags.push('decl1', 'decl2');
      if (pos === 'ADJ' && e.which === 3) tags.push('decl3');
      if (pos === 'PRON' || pos === 'PACK') tags.push('pron');
    } else if (pos === 'ADV') {
      d.push(inf.co === 'COMP' ? 'comparative adverb' : inf.co === 'SUPER' ? 'superlative adverb' : 'adverb'); tags.push('adv');
      if (inf.co === 'COMP') tags.push('comp'); if (inf.co === 'SUPER') tags.push('supl');
    } else if (pos === 'PREP') { d.push('preposition with the ' + CASE_N[e.kind]); tags.push('prep'); }
    else d.push(POS_N[pos] || '');
    if (tags.indexOf('abl') < 0 && pos === 'PREP' && e.kind === 'ABL') tags.push('abl');
    if (pos === 'PREP' && e.kind === 'ACC') tags.push('acc');
    return { text: d.join(''), tags: tags.filter(function (x, i, a) { return x && a.indexOf(x) === i; }) };
  }

  /* ---------- generating forms ---------- */
  function best(e, pos, crit) {
    var list = INFP[pos] || [], bestF = null, bestS = 1e9;
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (!compatible(f, e)) continue;
      var ok = true;
      for (var k in crit) {
        if (k === 'g') { var fg = f.g, wg = crit.g; if (!(fg === wg || fg === 'X' || (fg === 'C' && (wg === 'M' || wg === 'F')) || (wg === 'C' && (fg === 'M' || fg === 'F')))) { ok = false; break; } }
        else if (f[k] !== crit[k]) { ok = false; break; }
      }
      if (!ok) continue;
      var st = stemOf(e, f.key);
      if (st === null) continue;
      var score = (f.which === e.which ? 0 : 10) + (f.vr === e.vr ? 0 : 5) + fr(f.freq) * 20 + (f.age === 'X' ? 0 : 3) + (f.g === crit.g ? 0 : 1);
      if (score < bestS) { bestS = score; bestF = f; }
    }
    return bestF ? stemOf(e, bestF.key) + bestF.end : null;
  }
  function vform(e, tense, voice, mood, p, n) { return best(e, 'V', { tense: tense, voice: voice, mood: mood, p: p, n: n }); }
  function ppl(e, tense, voice, cs, n, g) { return best(e, 'VPAR', { tense: tense, voice: voice, cs: cs, n: n, g: g }); }

  function dictForm(e) {
    var gl = { M: 'm.', F: 'f.', N: 'n.', C: 'm./f.' };
    if (e.pos === 'N') {
      var nom = best(e, 'N', { cs: 'NOM', n: 'S' }) || best(e, 'N', { cs: 'NOM', n: 'P' });
      var gen = best(e, 'N', { cs: 'GEN', n: 'S' }) || best(e, 'N', { cs: 'GEN', n: 'P' });
      return { lemma: nom || e.raw[0], pp: [nom, gen].filter(Boolean).join(', ') + (gl[e.g] ? ' ' + gl[e.g] : '') };
    }
    if ((e.pos === 'PRON' || e.pos === 'PACK') && e.ns[0] === 'qu' && e.ns[1] === 'cu') {
      return e.kind === 'INTERR' ? { lemma: 'quis', pp: 'quis, quid' } : e.kind === 'INDEF' ? { lemma: 'quis', pp: 'quis, qua, quid' } : { lemma: 'qui', pp: 'qui, quae, quod' };
    }
    if (e.pos === 'ADJ' || e.pos === 'PRON' || e.pos === 'PACK' || e.pos === 'NUM') {
      var P = e.pos === 'PACK' ? 'PRON' : e.pos, c = { cs: 'NOM', n: 'S' };
      if (P === 'ADJ') c.co = 'POS';
      var ms = ['M', 'F', 'N'].map(function (g) { var x = {}; for (var k in c) x[k] = c[k]; x.g = g; return best(e, P, x); });
      var uniq = ms.filter(function (x, i) { return x && ms.indexOf(x) === i; });
      if (!uniq.length) { var any = best(e, P, { cs: 'NOM', n: 'S' }); uniq = any ? [any] : [e.raw[0]]; }
      if (P === 'ADJ' && uniq.length === 1) { var g2 = best(e, P, { cs: 'GEN', n: 'S', co: 'POS', g: 'M' }); if (g2 && g2 !== uniq[0]) uniq.push('gen. ' + g2); }
      return { lemma: uniq[0], pp: uniq.join(', ') };
    }
    if (e.pos === 'V') {
      var dep = e.kind === 'DEP' || e.kind === 'SEMIDEP';
      var vo = dep ? 'PASSIVE' : 'ACTIVE';
      var p1 = vform(e, 'PRES', vo, 'IND', 1, 'S') || (e.kind === 'IMPERS' ? vform(e, 'PRES', vo, 'IND', 3, 'S') : null);
      var inf = vform(e, 'PRES', vo, 'INF', 0, 'X');
      var pf = dep ? (ppl(e, 'PERF', 'PASSIVE', 'NOM', 'S', 'M') ? ppl(e, 'PERF', 'PASSIVE', 'NOM', 'S', 'M') + ' sum' : null) : (vform(e, 'PERF', 'ACTIVE', 'IND', 1, 'S') || (e.kind === 'IMPERS' ? vform(e, 'PERF', 'ACTIVE', 'IND', 3, 'S') : null));
      var sup = dep ? null : best(e, 'SUPINE', { cs: 'ACC' }) || ppl(e, 'FUT', 'ACTIVE', 'NOM', 'S', 'M');
      if (e.kind === 'TO_BE') sup = 'futurus';
      return { lemma: p1 || inf || e.raw[0], pp: [p1, inf, pf, sup].filter(Boolean).join(', ') };
    }
    return { lemma: e.raw[0], pp: e.raw[0] };
  }

  function di(s) { return typeof s === 'string' ? s.replace(/j/g, 'i').replace(/J/g, 'I') : s; }
  function gloss(m) {
    var parts = String(m).replace(/\[.*?\]/g, '').split(';').map(function (s) { return s.trim(); }).filter(Boolean);
    var g = parts.slice(0, 2).join('; ');
    return g.length > 80 ? g.slice(0, 77) + '…' : g;
  }

  function lookup(word) {
    var w = norm(word), enc = '';
    var res = analyse(w);
    (UNIQ[w] || []).forEach(function (u) { var e = uniqueEntry(u); if (e) res.unshift({ e: e, inf: u.inf }); });
    if (!res.length) {
      var m = /^(.+?)(que|ne|ue)$/.exec(w);
      if (m) { res = analyse(m[1]); enc = m[2] === 'ue' ? 've' : m[2]; }
    }
    res.sort(function (a, b) { return fr(a.e.freq) - fr(b.e.freq) || fr(a.inf.freq) - fr(b.inf.freq) || (a.e.age === 'X' ? 0 : 1) - (b.e.age === 'X' ? 0 : 1); });
    var groups = [], byE = [];
    for (var i = 0; i < res.length; i++) {
      var r = res[i], gi = byE.indexOf(r.e);
      if (fr(r.inf.freq) > 3) continue;
      if (gi < 0) { byE.push(r.e); groups.push({ e: r.e, p: [] }); gi = groups.length - 1; }
      var d = describe(r.inf, r.e);
      if (!groups[gi].p.some(function (x) { return x.text === d.text; })) groups[gi].p.push(d);
    }
    return groups.slice(0, 6).map(function (g) {
      var df = dictForm(g.e), e = g.e;
      return {
        ref: ENTRIES.indexOf(e), sig: e.raw.join('|') + '|' + e.pos + '|' + e.which + '|' + e.vr,
        lemma: di(df.lemma), pp: di(df.pp), pos: POS_N[e.pos] || 'other', group: groupOf(e),
        gender: e.pos === 'N' ? ({ M: 'm', F: 'f', N: 'n', C: 'm/f' }[e.g] || '') : '',
        gloss: gloss(e.mean), mean: e.mean, enclitic: enc,
        parses: g.p.slice(0, 8)
      };
    });
  }

  /* ---------- full tables ---------- */
  var PN = [[1, 'S'], [2, 'S'], [3, 'S'], [1, 'P'], [2, 'P'], [3, 'P']];
  var PCOLS = ['1st sg', '2nd sg', '3rd sg', '1st pl', '2nd pl', '3rd pl'];
  function dash(x) { return x || '—'; }
  function verbTables(e) {
    var dep = e.kind === 'DEP' || e.kind === 'SEMIDEP', T = [];
    var vs = dep ? ['PASSIVE'] : ['ACTIVE', 'PASSIVE'];
    if (e.kind === 'TO_BE' || e.which === 5 || e.which === 6 && e.vr === 2) vs = ['ACTIVE'];
    var pps = ppl(e, 'PERF', 'PASSIVE', 'NOM', 'S', 'M'), ppp = ppl(e, 'PERF', 'PASSIVE', 'NOM', 'P', 'M');
    vs.forEach(function (vo) {
      var name = dep ? 'Indicative (deponent: passive forms, active meaning)' : 'Indicative ' + vo.toLowerCase();
      T.push({ name: name, cols: PCOLS, rows: ['PRES', 'IMPF', 'FUT', 'PERF', 'PLUP', 'FUTP'].map(function (t) {
        return { label: TENSE_N[t][0].toUpperCase() + TENSE_N[t].slice(1), cells: PN.map(function (pn, i) {
          if (vo === 'PASSIVE' && (t === 'PERF' || t === 'PLUP' || t === 'FUTP')) { var pt = i < 3 ? pps : ppp; return pt ? pt + ' ' + SUM[t === 'PERF' ? 'PRES' : t === 'PLUP' ? 'IMPF' : 'FUT'][i] : '—'; }
          return dash(vform(e, t, vo, 'IND', pn[0], pn[1]));
        }) };
      }) });
    });
    vs.forEach(function (vo) {
      T.push({ name: 'Subjunctive ' + (dep ? '(deponent)' : vo.toLowerCase()), cols: PCOLS, rows: ['PRES', 'IMPF', 'PERF', 'PLUP'].map(function (t) {
        return { label: TENSE_N[t][0].toUpperCase() + TENSE_N[t].slice(1), cells: PN.map(function (pn, i) {
          if (vo === 'PASSIVE' && (t === 'PERF' || t === 'PLUP')) { var pt = i < 3 ? pps : ppp; return pt ? pt + ' ' + SUM[t === 'PERF' ? 'SPRES' : 'SIMPF'][i] : '—'; }
          return dash(vform(e, t, vo, 'SUB', pn[0], pn[1]));
        }) };
      }) });
    });
    var iv = dep ? 'PASSIVE' : 'ACTIVE';
    T.push({ name: 'Imperatives', cols: ['Singular', 'Plural'], rows: [{ label: 'Present', cells: [dash(vform(e, 'PRES', iv, 'IMP', 2, 'S')), dash(vform(e, 'PRES', iv, 'IMP', 2, 'P'))] }] });
    var fap = ppl(e, 'FUT', 'ACTIVE', 'NOM', 'S', 'M');
    T.push({ name: 'Infinitives', cols: dep ? ['Form'] : ['Active', 'Passive'], rows: dep ? [
      { label: 'Present', cells: [dash(vform(e, 'PRES', 'PASSIVE', 'INF', 0, 'X'))] },
      { label: 'Perfect', cells: [pps ? pps + ' esse' : '—'] },
      { label: 'Future', cells: [fap ? fap + ' esse' : '—'] }] : [
      { label: 'Present', cells: [dash(vform(e, 'PRES', 'ACTIVE', 'INF', 0, 'X')), dash(vform(e, 'PRES', 'PASSIVE', 'INF', 0, 'X'))] },
      { label: 'Perfect', cells: [dash(vform(e, 'PERF', 'ACTIVE', 'INF', 0, 'X')), pps ? pps + ' esse' : '—'] },
      { label: 'Future', cells: [fap ? fap + ' esse' : '—', '—'] }] });
    T.push({ name: 'Participles', cols: ['Form'], rows: [
      { label: 'Present active', cells: [dash(ppl(e, 'PRES', 'ACTIVE', 'NOM', 'S', 'X') || ppl(e, 'PRES', 'ACTIVE', 'NOM', 'S', 'C'))] },
      { label: 'Perfect passive', cells: [dash(pps)] },
      { label: 'Future active', cells: [dash(fap)] },
      { label: 'Gerundive', cells: [dash(ppl(e, 'FUT', 'PASSIVE', 'NOM', 'S', 'M'))] }] });
    return T;
  }
  function caseTable(e, P, name, extra) {
    var cases = CASES.filter(function (c) { return c !== 'LOC' || e.kind === 'L' && best(e, P, mix({ cs: 'LOC', n: 'S' }, extra)); });
    return { name: name, cols: ['Singular', 'Plural'], rows: cases.map(function (c) {
      return { label: CASE_N[c][0].toUpperCase() + CASE_N[c].slice(1), cells: ['S', 'P'].map(function (n) { return dash(best(e, P, mix({ cs: c, n: n }, extra))); }) };
    }) };
  }
  function mix(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b || {}) o[k] = b[k]; return o; }
  function genderTable(e, P, name, extra) {
    var cols = ['Masc. sg', 'Fem. sg', 'Neut. sg', 'Masc. pl', 'Fem. pl', 'Neut. pl'];
    var slots = [['S', 'M'], ['S', 'F'], ['S', 'N'], ['P', 'M'], ['P', 'F'], ['P', 'N']];
    return { name: name, cols: cols, rows: CASES.slice(0, 6).map(function (c) {
      return { label: CASE_N[c][0].toUpperCase() + CASE_N[c].slice(1), cells: slots.map(function (s) { return dash(best(e, P, mix({ cs: c, n: s[0], g: s[1] }, extra))); }) };
    }) };
  }
  function tables(ref) {
    var e = ENTRIES[ref];
    if (!e) return [];
    var t0 = tablesRaw(e);
    return t0.map(function (t) { return { name: t.name, cols: t.cols, rows: t.rows.map(function (r) { return { label: r.label, cells: r.cells.map(di) }; }) }; });
  }
  function tablesRaw(e) {
    if (e.pos === 'V') return verbTables(e);
    if (e.pos === 'N') return [caseTable(e, 'N', 'Declension', { g: e.g })];
    if (e.pos === 'ADJ') {
      var t = [genderTable(e, 'ADJ', 'Positive', { co: 'POS' })];
      if (stemOf(e, 3)) t.push(genderTable(e, 'ADJ', 'Comparative', { co: 'COMP' }));
      if (stemOf(e, 4)) t.push(genderTable(e, 'ADJ', 'Superlative', { co: 'SUPER' }));
      return t;
    }
    if (e.pos === 'PRON' || e.pos === 'PACK' || e.pos === 'NUM') {
      var P = e.pos === 'NUM' ? 'NUM' : 'PRON', g = genderTable(e, P, 'Declension', {});
      var flat = g.rows.every(function (r) { return r.cells[0] === r.cells[1] && r.cells[1] === r.cells[2]; });
      return [flat ? caseTable(e, P, 'Declension', {}) : g];
    }
    return [];
  }
  function findRef(sig, lemma, pos) {
    if (sig) for (var i = 0; i < ENTRIES.length; i++) { var e = ENTRIES[i]; if (e.raw.join('|') + '|' + e.pos + '|' + e.which + '|' + e.vr === sig) return i; }
    var c = lookup(lemma).filter(function (x) { return !pos || x.pos === pos; });
    return c.length ? c[0].ref : -1;
  }

  return { init: init, lookup: lookup, tables: tables, findRef: findRef, norm: norm };
})();

if (typeof module !== 'undefined') module.exports = W;
else if (typeof self !== 'undefined' && typeof importScripts === 'function') {
  var ready = (function () {
    function get(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.text(); }); }
    return Promise.all([get('data/DICTLINE.GEN'), get('data/DICTLINE.SUP'), get('data/INFLECTS.LAT'), get('data/UNIQUES.LAT')]).then(function (t) {
      var n = W.init(t[0] + '\n' + t[1], t[2], t[3]);
      self.postMessage({ type: 'ready', entries: n });
    }).catch(function (e) { self.postMessage({ type: 'error', message: String(e && e.message || e) }); });
  })();
  self.onmessage = function (ev) {
    var m = ev.data;
    ready.then(function () {
      var out;
      try {
        if (m.op === 'lookup') out = W.lookup(m.word);
        else if (m.op === 'tables') { var r = m.ref >= 0 ? m.ref : W.findRef(m.sig, m.lemma, m.pos); out = { ref: r, tables: W.tables(r) }; }
      } catch (e) { self.postMessage({ id: m.id, error: String(e && e.message || e) }); return; }
      self.postMessage({ id: m.id, result: out });
    });
  };
}
