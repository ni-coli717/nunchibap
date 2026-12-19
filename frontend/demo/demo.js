'use strict';
// 눈치밥 시연 웹 (발표 중 150초) · v3
// 글 설명보다 등장인물의 행동으로: 사람형 캐릭터 · 말풍선 · 이동 · 프린터 · 교실 TV.
// PART 01 · 사용 흐름: 가운데 폰 하나. PART 02 · 시스템 내부: 왼쪽 장면 + 오른쪽 앱이 같은 상태를 쓴다.
// 숫자(대기 · 추천 · 인원)는 모두 school.js 계산에서 나온다. 추천 시간을 정해 두지 않는다.
// 진행: 단계마다 '장면 시작 상태 + 앞 단계들'로 상태를 다시 만든다 → 이전 · 처음부터가 안전하다.
(function () {
const N = window.NBS, $ = id => document.getElementById(id), clone = o => JSON.parse(JSON.stringify(o));
const KW = { f: '여유', m: '보통', b: '혼잡' }, lv = k => `<span class="lv k-${k}">${KW[k]}</span>`;
const T = N.TEAM, MEM = T.members, US = T.id, NAME = id => MEM.find(x => x.id === id).name;
const ABSENT = 'sa', LATE = 'yn';                     // 참석 변동: 오수아 · 지각(잠듦): 이예니
const EMBED = /\/component\//.test(location.pathname), FRAMED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
if (EMBED && FRAMED) try { window.parent.postMessage({ isStreamlitMessage: true, apiVersion: 1, type: 'streamlit:componentReady' }, '*'); } catch (e) { /* 무시 */ }

// ------------------------------------------------------------------ 계산 (모두 school.js)
const Q = m => N.queue(m), row = (m, t) => Q(m).find(r => r.time === t), us = m => N.group(m, US);
const recs = (m, want, from) => N.recommend(m, US, want, from);
const tvBest = (m, now) => Q(m).filter(r => N.mins(r.time) >= N.mins(now) && N.mins(r.time) <= N.mins(N.SCHOOL.recommendUntil))
  .sort((a, b) => a.wait - b.wait || N.mins(a.time) - N.mins(b.time))[0];
const slotOf = c => N.hm(Math.min(N.mins('12:35'), Math.floor(N.mins(c) / 5) * 5));
const P1REC = () => recs(N.initial(), '12:10', '12:10')[0];
const LATE_GO = () => tvBest(N.initial(), '12:10').time;

// ------------------------------------------------------------------ 그림
function person(yellow, sc = 1) {
  const w = Math.round(44 * sc), h = Math.round(66 * sc);
  return `<svg width="${w}" height="${h}" viewBox="0 0 44 66" aria-hidden="true"><circle cx="22" cy="15" r="10" fill="#fff" stroke="#111" stroke-width="2.5"/><path d="M12 14 Q11 4 22 4 Q33 4 32 14 Q28 8 22 9 Q16 8 12 14Z" fill="#111"/><circle cx="18.5" cy="17" r="1.5" fill="#111"/><circle cx="25.5" cy="17" r="1.5" fill="#111"/><rect x="11" y="28" width="22" height="22" fill="${yellow ? '#FFE14D' : '#B9B9B9'}" stroke="#111" stroke-width="2.5"/><path d="M11 31 L5 43 M33 31 L39 43" stroke="#111" stroke-width="2.5" fill="none"/><path d="M17 50 V64 M27 50 V64" stroke="#111" stroke-width="3"/></svg>`;
}
const sleeper = () => `<svg width="170" height="96" viewBox="0 0 170 96" aria-hidden="true"><rect x="2" y="50" width="166" height="44" fill="#B9B9B9" stroke="#111" stroke-width="3"/><rect x="52" y="26" width="84" height="26" fill="#FFE14D" stroke="#111" stroke-width="2.5"/><circle cx="36" cy="34" r="17" fill="#fff" stroke="#111" stroke-width="2.5"/><path d="M20 30 Q24 16 38 17 Q50 19 52 32 Q44 24 36 25 Q26 25 20 30Z" fill="#111"/></svg>`;
const icons = (n, yellow) => Array.from({ length: Math.max(0, n) }, () => person(yellow, .36)).join('');

// ------------------------------------------------------------------ 장면과 단계
const SCENES = ['사용 흐름', '팀원 변동', '시간 변경', '추천 갱신', '지각과 교실 TV', '하교 후 기록'];
const base = (part, ui) => ({ m: N.initial(), ui: { part, screen: 'home', clock: '07:10', sel: null, sheet: false, fb: {}, ...ui } });
const START = [
  () => base(1, { intro: true }),
  () => base(2, { screen: 'team', clock: '07:10', say: 0 }),
  () => base(2, { screen: 'time', clock: '07:12', sel: T.usual, ph: 'print' }),
  () => { const s = base(2, { screen: 'next', clock: '07:20', k: -1 }); s.m = N.move(s.m, US, P1REC().time); return s; },
  () => base(2, { screen: 'tv', clock: '12:05', ph: 0 }),
  () => base(2, { screen: 'feedback', clock: '16:35', fb: {}, went: LATE_GO() }),
];
const set = (s, ui) => ({ ...s, ui: { ...s.ui, ...ui } });
const absent = (s, on) => ({ ...s, m: N.setAbsent(s.m, ABSENT, on) });
const STEPS = [
  // PART 01 · 사용 흐름
  { sc: 0, hint: null, cap: '', apply: s => s },
  { sc: 0, hint: 'toTeam', cap: '', apply: s => set(s, { intro: false, legend: true }) },
  { sc: 0, hint: 'tg-sa', cap: '', apply: s => set(s, { legend: false, screen: 'team' }) },
  { sc: 0, hint: 'tg-sa', cap: '', apply: s => absent(s, true) },
  { sc: 0, hint: 'toTime', cap: '', apply: s => absent(s, false) },
  { sc: 0, hint: 't-12:10', cap: '', apply: s => set(s, { screen: 'time', sel: T.usual }) },
  { sc: 0, hint: 'rec', cap: '', apply: s => set(s, { sel: '12:10' }) },
  { sc: 0, hint: 'r-top', cap: '', apply: s => set(s, { sheet: true, want: '12:10', from: '12:10' }) },
  { sc: 0, hint: 'toFb', cap: '', apply: s => ({ m: N.move(s.m, US, P1REC().time), ui: { ...s.ui, screen: 'confirm', sheet: false, sel: null, tvon: true } }) },
  { sc: 0, hint: 'send', cap: '', apply: s => set(s, { tvon: false, screen: 'feedback', clock: '16:35', fb: { time: us(s.m).slot, wait: '0~3분' } }) },
  { sc: 0, hint: 'toP2', cap: '', apply: s => set(s, { screen: 'done' }) },
  // PART 02 · 1 오수아의 불참과 재참석
  { sc: 1, hint: 'tg-sa', cap: '오수아의 불참과 재참석', apply: s => s },
  { sc: 1, hint: 'tg-sa', cap: '오수아의 불참과 재참석', apply: s => set(absent(s, true), { say: 1 }) },
  { sc: 1, hint: null, cap: '오수아의 불참과 재참석', apply: s => set(absent(s, false), { say: 2 }) },
  // PART 02 · 2 프린터 → 혼잡 → 대안 추천
  { sc: 2, hint: 't-12:10', cap: '이예니가 프린터를 써야 하는 날', apply: s => s },
  { sc: 2, hint: 'rec', cap: '12:10에 가면?', apply: s => set(s, { sel: '12:10', ph: 'queue' }) },
  { sc: 2, hint: 'r-top', cap: '덜 붐비는 시간과 비교', apply: s => set(s, { sheet: true, want: '12:10', from: '12:10', ph: 'cmp' }) },
  { sc: 2, hint: null, cap: '팀 5명이 시간을 옮김', apply: s => ({ m: N.move(s.m, US, recs(s.m, '12:10', '12:10')[0].time), ui: { ...s.ui, screen: 'confirm', sheet: false, sel: null, ph: 'moved' } }) },
  // PART 02 · 3 추천 갱신
  { sc: 3, hint: 'go3', cap: '다른 팀들도 추천을 받으면?', apply: s => s },
  { sc: 3, hint: null, cap: '다른 팀들도 추천을 받으면?', apply: s => s3Run(s).at(-1)[1], frames: s => s3Run(s) },
  // PART 02 · 4 지각과 교실 TV (다른 날)
  { sc: 4, hint: null, cap: '다른 날, 12:05', apply: s => s },
  { sc: 4, hint: null, cap: '다른 날, 12:10', apply: s => s4Find(s).at(-1)[1], frames: s => s4Find(s) },
  { sc: 4, hint: null, cap: '교실 TV를 보고 출발', apply: s => s4Go(s).at(-1)[1], frames: s => s4Go(s) },
  // PART 02 · 5 하교 후 기록
  { sc: 5, hint: 'fbt-went', cap: '하교 후 기록', apply: s => s },
  { sc: 5, hint: 'fbw-0~3분', cap: '하교 후 기록', apply: s => set(s, { fb: { time: s.ui.went } }) },
  { sc: 5, hint: 'send', cap: '하교 후 기록', apply: s => set(s, { fb: { time: s.ui.went, wait: '0~3분' } }) },
  { sc: 5, hint: null, cap: '하교 후 기록', apply: s => set(s, { fb: { ...s.ui.fb, sent: true }, screen: 'done5' }) },
  { sc: 5, hint: null, cap: '', apply: s => set(s, { end: true }) },
];
function s3Run(s0) {
  const fr = []; let s = clone(s0);
  N.VIRTUAL.others.forEach((o, k) => {
    const r = N.recommend(s.m, o.id, o.slot, o.slot)[0];
    s = set(s, { k, mover: o.id, moverTo: o.slot, lastRec: r.time }); fr.push([k ? 850 : 250, s]);
    s = { m: N.move(s.m, o.id, r.time), ui: { ...s.ui, moverTo: r.time } }; fr.push([60, s]);
  });
  s = set(s, { mover: null, k: N.VIRTUAL.others.length - 1, finished: true }); fr.push([950, s]);
  return fr;
}
function s4Find(s0) {
  const st = (c, ph, walk) => set(s0, { clock: c, ph, walk });
  return [[300, st('12:06', 1, 'in')], [650, st('12:07', 1, 'in')], [650, st('12:08', 1, 'wake')], [650, st('12:09', 1, 'wake')], [650, st('12:10', 2)]];
}
function s4Go(s0) {
  const b = tvBest(s0.m, '12:10'), fr = []; let c = N.mins('12:10');
  while (c < N.mins(b.time)) { c += 1; fr.push([240, set(s0, { clock: N.hm(c), ph: 2 })]); }
  fr.push([300, set(s0, { clock: b.time, ph: 3 })]);
  return fr;
}
const sceneFirst = sc => STEPS.findIndex(x => x.sc === sc);
function stateAt(n) { const sc = STEPS[n].sc; let s = START[sc](); for (let j = sceneFirst(sc); j <= n; j++) s = STEPS[j].apply(s); return s; }

// ------------------------------------------------------------------ 폰 화면 (앱 디자인 유지 · 시연 전용)
const top = (t, r) => `<div class="ph-top"><b>${t}</b><span>${r}</span></div>`;
const KB = { f: '#fff', m: 'var(--stripe)', b: '#111' };
function slotList(m) {
  return `<div class="tl">${Q(m).filter(r => N.allowed(T.grade, r.time)).map(r => { const pad = r.kind === 'm' ? ';background:#fff;padding:0 4px' : '';
    return `<div style="display:flex;justify-content:space-between;align-items:center;height:44px;padding:0 14px;border-bottom:2px solid #111;background:${KB[r.kind]};color:${r.kind === 'b' ? '#fff' : '#111'};font-weight:900"><span class="mono" style="font-size:17px${pad}">${r.time}</span><span style="font-size:15px${pad}">${KW[r.kind]}</span></div>`; }).join('')}</div>`;
}
function phone(s) {
  const u = s.ui, m = s.m, g = us(m), r = row(m, g.slot);
  switch (u.screen) {
    case 'home': return top('눈치밥', u.clock) + `<div class="ph-body"><div class="postit"><div class="k">방문 예정</div><div class="t">${g.slot}</div></div>${slotList(m)}
      <div class="btns"><button class="btn" data-h="toTeam">팀</button><button class="btn pri" data-h="toTime">시간 바꾸기</button></div></div>`;
    case 'team': {
      const off = new Set(m.absent);
      return top(T.name, u.clock) + `<div class="ph-body"><div class="ph-h">참석 인원 <span class="mono">${g.size}</span>명</div><div>${MEM.map(x => `<div class="mem${off.has(x.id) ? ' off' : ''}"><span class="nm">${x.name}</span><button class="tg" style="background:${off.has(x.id) ? 'var(--yellow)' : '#fff'}" data-h="tg-${x.id}">${off.has(x.id) ? '불참' : '참석'}</button></div>`).join('')}</div>
      ${u.part === 1 ? '<div class="btns" style="grid-template-columns:1fr"><button class="btn pri" data-h="toTime">방문 시간</button></div>' : ''}</div>`;
    }
    case 'time': {
      const sel = u.sel, sr = sel && row(m, sel);
      let html = top('방문 시간', u.clock) + `<div class="ph-body" style="gap:10px"><div class="tl">${Q(m).slice(0, 6).map(x => {
        const ok = N.allowed(T.grade, x.time), on = x.time === sel;
        return `<button data-h="t-${x.time}" ${ok ? '' : 'disabled'} style="${on ? 'box-shadow:inset 0 0 0 4px #111' : ''}"><span class="t">${x.time}</span><span class="w">${ok ? `약 ${x.wait}분` : '입장 전'}</span>${ok ? lv(x.kind) : '<span></span>'}</button>`; }).join('')}</div>`;
      if (sel && sel !== g.slot && sr && sr.kind !== 'f' && !u.sheet) html += `<div class="warn"><b>${sel}은 ${KW[sr.kind]}해요</b><br>약 ${sr.wait}분 기다려요</div><button class="btn y" data-h="rec">덜 붐비는 시간 추천</button>`;
      if (u.sheet) { const rs = recs(m, u.want, u.from).slice(0, 3);
        html += `<div class="sheet">${rs.map((x, k) => `<button class="rec${k ? '' : ' top'}" data-h="${k ? 'r-' + x.time : 'r-top'}"><span class="t">${x.time}</span><small>약 ${x.wait}분</small><b>${k ? '' : '추천'}</b></button>`).join('')}</div>`; }
      return html + '</div>';
    }
    case 'confirm': return top('방문 시간 확정', u.clock) + `<div class="ph-body"><div class="postit" style="transform:none;text-align:center;margin-top:24px"><div class="k">추천 시간</div><div class="t" style="font-size:56px">${g.slot}</div><div class="s">약 ${r.wait}분 대기</div></div>
      ${u.part === 1 ? '<div class="btns" style="grid-template-columns:1fr"><button class="btn" data-h="toFb">하교 후 기록 ▸</button></div>' : ''}</div>`;
    case 'feedback': case 'done5': {
      const f = u.fb || {}, times = ['12:05', '12:10', '12:15', '12:20', '12:25'], waits = ['0~3분', '3~5분', '5~10분', '10분 이상'];
      const plan = u.part === 1 ? g.slot : T.usual;
      if (u.screen === 'done5') return top('하교 후 기록', u.clock) + `<div class="ph-body"><div class="done"><div class="stamp" style="width:170px;height:170px;margin:0"><span class="t" style="font-size:40px">완료</span></div><div class="ph-h">기록 완료</div></div></div>`;
      return top('하교 후 기록', u.clock) + `<div class="ph-body" style="gap:12px"><div class="row2"><span>방문 예정</span><b>${plan}</b></div>
        <div class="fq"><span>실제 방문 시간</span><div class="chips">${times.map(t => `<button class="mono${f.time === t ? ' sel' : ''}" data-h="${t === u.went ? 'fbt-went' : 'fbt-' + t}">${t}</button>`).join('')}</div></div>
        <div class="fq"><span>실제 대기시간</span><div class="chips">${waits.map(w => `<button class="${f.wait === w ? 'sel' : ''}" data-h="fbw-${w}">${w}</button>`).join('')}</div></div>
        <div class="btns" style="grid-template-columns:1fr"><button class="btn pri" data-h="send">보내기</button></div></div>`;
    }
    case 'done': return top('눈치밥', u.clock) + `<div class="ph-body"><div class="done"><div class="ph-h">기록 완료</div><button class="btn pri" style="width:240px;margin-top:14px" data-h="toP2">시스템 내부 보기 ▸</button></div></div>`;
    case 'next': {
      const O = N.VIRTUAL.others, k = Math.max(0, u.k), o = O[k];
      let shown;
      if (u.k < 0 || (u.mover === o.id && u.moverTo === o.slot)) shown = N.recommend(m, o.id, o.slot, o.slot)[0];
      else { const og = N.group(m, o.id); shown = { time: og.slot, wait: row(m, og.slot).wait }; }
      return top('다음 팀의 앱', u.clock) + `<div class="ph-body"><div class="ph-h">${o.name} ${o.size}명</div>
        <div class="postit" style="transform:none"><div class="k">추천</div><div class="t">${shown.time}</div><div class="s">약 ${shown.wait}분</div></div>
        ${u.k < 0 ? '<div class="btns" style="grid-template-columns:1fr"><button class="btn" data-h="go3">다른 팀들도 추천 받기 ▸</button></div>' : ''}</div>`;
    }
    case 'tv': return tvHTML(tvBest(m, '12:10').time, u.clock, (u.ph ?? 0) >= 2);
  }
  return '';
}
function tvHTML(t, clock, show) {
  return `<div class="tv" style="justify-content:center;text-align:center"><div class="tv-top"><b>교실 TV 급식 안내</b><span class="mono">${clock}</span></div>
    <div class="rec2" style="flex-direction:column;justify-content:center;padding:12px 0;opacity:${show ? 1 : .15};transition:opacity .4s"><span>추천 방문 시간</span><b style="font-size:54px">${t}</b></div></div>`;
}

// ------------------------------------------------------------------ 왼쪽 장면 (배경 + 인물 + 말풍선)
// 배경은 바뀔 때만 다시 그리고, 인물은 같은 요소를 옮겨서 걸어가게 한다.
function spec(s, sc) {
  const u = s.ui, m = s.m, A = [], B = [];
  const P = (id, x, y, opt = {}) => A.push({ id, x, y, html: opt.html || `${person(opt.y, opt.sc || 1)}${opt.noname ? '' : `<span>${opt.name ?? NAME(id)}</span>`}`, cls: (opt.small ? 'sm ' : '') + (opt.gone ? 'gone' : '') });
  if (sc === 0) {
    MEM.forEach((x, i) => P(x.id, 651 + (i - 2) * 170, 250, { y: x.id === LATE, sc: 1.5 }));
    return { bg: `<div class="banner" style="top:430px">평소 ${T.usual}에 만나서 급식실로 이동</div>`, A, B };
  }
  if (sc === 1) {
    const off = new Set(m.absent), here = MEM.filter(x => !off.has(x.id)), n = here.length, w = n * 130 + 40, left = 430 - w / 2;
    here.forEach((x, i) => P(x.id, left + 85 + i * 130, 300, { y: x.id === ABSENT }));
    MEM.filter(x => off.has(x.id)).forEach(x => P(x.id, left + w + 90, 300, { y: true }));
    const say = ['오늘 밥 안 먹음 ㅇㅇ', '아 그냥 먹을래', '같이 가자 ㅋㅋ'][u.say ?? 0], sx = A.find(a => a.id === ABSENT).x;
    B.push({ x: Math.min(760, Math.max(100, sx)), y: 160, text: say });
    return { bg: `<div class="box" style="left:${left}px;top:200px;width:${w}px;height:200px"></div>
      <div class="sum${off.size ? ' y' : ''}" style="top:450px">팀 ${us(m).size}명 / 전체 ${N.total(m)}명</div>`, A, B };
  }
  if (sc === 2) {
    const ph = u.ph;
    if (ph === 'print') {
      P(LATE, 190, 330, { y: true }); B.push({ x: 250, y: 240, text: '나 출력하고 가야 돼!' });
      return { bg: `<div class="printer" style="left:420px;top:190px"><div class="in"></div><div class="body"></div><div class="out"><i></i><i></i><i></i></div></div><div class="plabel" style="left:530px;top:430px">12:05 출력</div>`, A, B };
    }
    if (ph === 'queue') {
      const r = row(m, '12:10'), dots = [...Array(r.carryIn).fill('c'), ...Array(r.arr).fill('a')], c1 = dots.filter((_, k) => k % 2 === 0), c2 = dots.filter((_, k) => k % 2);
      const col = d => d.map(k => `<i class="qd ${k}"></i>`).join('');
      return { bg: `<div class="plabel mono" style="left:430px;top:16px;font-size:28px">12:10</div>
        <div class="counter" style="left:220px;top:70px"></div><div class="counter" style="left:470px;top:70px"></div>
        <div class="plabel" style="left:430px;top:76px;font-size:15px">배식대 2줄</div>
        <div class="qcol" style="left:220px;top:116px">${col(c1)}</div><div class="qcol" style="left:470px;top:116px">${col(c2)}</div>
        <div style="position:absolute;left:0;right:0;top:430px;display:flex;justify-content:center;gap:28px;font-size:19px;font-weight:900"><span><i class="qd c" style="display:inline-block;vertical-align:-1px"></i> 앞에서 남은 줄 ${r.carryIn}명</span><span><i class="qd a" style="display:inline-block;vertical-align:-1px"></i> 새로 도착 ${r.arr}명</span></div>
        <div class="plabel" style="left:430px;top:476px;font-size:24px">약 ${r.wait}분 대기</div>`, A, B };
    }
    const moved = ph === 'moved', list = recs(m, '12:10', '12:10'), top1 = moved ? us(m).slot : list[0].time;
    const w10 = moved ? row(m, '12:10').wait : list.find(x => x.time === '12:10').wait, wTop = moved ? row(m, top1).wait : list[0].wait;
    const X = { o: 120, b: 430, y: 740 };
    MEM.forEach((x, k) => P(x.id, (moved ? X.y : X.o) - 64 + k * 32, 360, { y: true, sc: .55, noname: true, small: true }));
    return { bg: `<div class="cmp w" style="left:${X.o - 100}px;top:100px"><b>${T.usual}</b><span>${moved ? `${row(m, T.usual).wait}분 대기` : '원래 시간'}</span></div>
      <div class="cmp k-b" style="left:${X.b - 100}px;top:100px"><b>12:10</b><span>${w10}분 대기</span></div>
      <div class="cmp y" style="left:${X.y - 100}px;top:100px"><b>${top1}</b><span>${wTop}분 대기</span></div>
      ${moved ? `<div class="delta2" style="left:${X.o}px;top:290px">−5</div><div class="delta2" style="left:${X.y}px;top:290px">+5</div><div class="plabel" style="left:430px;top:450px;font-size:19px">${T.usual}에서 빼고 ${top1}에 더함</div>` : ''}`, A, B };
  }
  if (sc === 3) {
    const q = Q(m);
    const box = (t, x) => { const r = q.find(z => z.time === t), mv = m.groups.filter(g => g.slot === t && g.slot !== g.home), inSize = mv.reduce((a, g) => a + g.size, 0);
      return `<div class="slotbox" style="left:${x}px;top:16px;width:250px;height:400px"><b>${t}</b><div class="ic">${icons(Math.round((r.arr - inSize) / 5), false)}${icons(mv.length, true)}</div><div class="k">${KW[r.kind]} ${r.wait}분</div></div>`; };
    const k = Math.max(0, u.k), o = N.VIRTUAL.others[k];
    const nextRec = u.k < 0 ? N.recommend(m, 'o1', '12:10', '12:10')[0].time : u.finished ? N.recommend(m, o.id, '12:10', '12:10')[0].time : u.lastRec;
    if (u.mover) { const X = { '12:10': 155, '12:20': 430, '12:25': 705 }; P('mv', X[u.moverTo] ?? 430, u.moverTo === '12:10' ? 330 : 260, { y: true, sc: .8, name: o.name }); }
    return { bg: box('12:10', 30) + box('12:20', 305) + box('12:25', 580) + `<div class="banner" style="top:450px">다음 팀 추천: ${nextRec}</div>`, A, B };
  }
  if (sc === 4) {
    const ph = u.ph ?? 0, walk = u.walk, now = slotOf(u.clock), r = row(m, now);
    const dots = Array(Math.min(r.line, 140)).fill('<i class="qd a"></i>').join('');
    const friends = MEM.filter(x => x.id !== LATE), desk = [170, 260];
    if (ph === 0) {
      P(LATE, desk[0], desk[1], { html: sleeper() }); B.push({ x: desk[0] + 20, y: 200, text: 'Zzz…' });
      friends.forEach((x, k) => P(x.id, 400 + (k % 2) * 76, 200 + Math.floor(k / 2) * 110));
      B.push({ x: 438, y: 140, text: '예니 어디 갔어?' });
    } else if (ph === 1) {
      if (walk === 'wake') P(LATE, desk[0] - 60, 270, { y: true }); else P(LATE, desk[0], desk[1], { html: sleeper() });
      friends.forEach((x, k) => P(x.id, 210 + (k % 2) * 80, 190 + Math.floor(k / 2) * 110));
      if (walk === 'wake') B.push({ x: 250, y: 130, text: '야 일어나. 밥 먹으러 가자!' });
    } else if (ph === 2) {
      MEM.forEach((x, k) => P(x.id, 90 + (k % 3) * 95, 190 + Math.floor(k / 3) * 115, { y: x.id === LATE }));
      if (u.clock === '12:10') B.push({ x: 180, y: 130, text: `TV 보니까 ${tvBest(m, '12:10').time}에 가자` });
    } else {
      MEM.forEach((x, k) => P(x.id, 600 + (k % 3) * 80, 330 + Math.floor(k / 3) * 100, { y: x.id === LATE }));
    }
    return { bg: `<div class="room2" style="left:20px;top:40px;width:330px;height:420px"><b>2학년 3반 교실</b></div>
      <div style="position:absolute;left:350px;top:150px;width:170px;height:200px;border-top:3px dashed #B9B9B9;border-bottom:3px dashed #B9B9B9"><b style="position:absolute;left:8px;top:6px;font-size:14px;color:#555">복도</b></div>
      <div class="room2" style="left:520px;top:10px;width:320px;height:560px"><b>급식실</b><div class="counter" style="left:20px;top:40px;width:120px"></div><div class="counter" style="left:170px;top:40px;width:120px"></div>
      <div class="qcol" style="left:24px;top:84px;width:280px;gap:3px">${dots}</div></div>
      <div class="plabel" style="left:680px;top:530px;font-size:18px">약 ${r.wait}분 대기</div>`, A, B };
  }
  if (sc === 5) {
    const f = u.fb || {};
    const rowh = (lab, val, on, y) => `<div class="fbrow${on ? ' on' : ' empty'}" style="top:${y}px"><span>${lab}</span><b>${val}</b></div>`;
    return { bg: rowh('실제 방문 시간', f.time || '—', !!f.time, 60) + rowh('실제 대기시간', f.wait || '—', !!f.wait, 160) + rowh('피드백 제출', f.sent ? '기록 완료' : '—', !!f.sent, 260) +
      (f.sent ? `<div class="plabel" style="left:430px;top:380px;font-size:20px">예정 ${T.usual}, 실제 ${f.time}의 차이가 기록으로 쌓임</div>` : ''), A, B };
  }
  return null;
}
let vizSc = null;
function viz(s, sc) {
  const V = $('viz'), on = s.ui.part === 2 || s.ui.intro;
  if (!on) { if (vizSc !== null) { V.innerHTML = ''; vizSc = null; } return; }
  const sp = spec(s, sc); if (!sp) return;
  if (vizSc !== sc) { V.innerHTML = `<div class="vbox"><div class="stage-x" id="bg"></div><div class="stage-x" id="acts"></div><div class="stage-x" id="bubs"></div></div>`; vizSc = sc; }
  const bg = $('bg'); if (bg.dataset.h !== sp.bg) { bg.innerHTML = sp.bg; bg.dataset.h = sp.bg; }
  const L = $('acts'), keep = new Set(sp.A.map(a => 'a-' + a.id));
  L.querySelectorAll('.act').forEach(el => { if (!keep.has(el.id)) el.remove(); });
  sp.A.forEach(a => {
    let el = $('a-' + a.id); const fresh = !el;
    if (fresh) { el = document.createElement('div'); el.id = 'a-' + a.id; el.style.transition = 'none'; L.appendChild(el); }
    el.className = 'act ' + a.cls; if (el.dataset.h !== a.html) { el.innerHTML = a.html; el.dataset.h = a.html; }
    el.style.left = a.x + 'px'; el.style.top = a.y + 'px';
    if (fresh) { void el.offsetWidth; el.style.transition = ''; }
  });
  const Bl = $('bubs'), html = sp.B.map(b => `<div class="bub" style="left:${b.x}px;top:${b.y}px">${b.text}</div>`).join('');
  if (Bl.dataset.h !== html) { Bl.innerHTML = html; Bl.dataset.h = html; }
}

// ------------------------------------------------------------------ 진행
let i = 0, cur = null, playing = null;
function render(s, n, opts = {}) {
  const st = STEPS[n], sc = st.sc, app = $('app'), u = s.ui;
  app.classList.toggle('p2', u.part === 2); app.classList.toggle('p1', u.part === 1);
  app.classList.toggle('intro', !!u.intro); app.classList.toggle('showlegend', !!u.legend); app.classList.toggle('tvon', !!u.tvon);
  $('part').textContent = u.part === 2 ? 'PART 02 · 시스템 내부' : 'PART 01 · 사용 흐름'; $('part').className = u.part === 2 ? 'p2' : '';
  $('scene').textContent = SCENES[sc];
  const ck = $('clock'); if (ck.textContent !== u.clock) { const had = ck.textContent !== ''; ck.textContent = u.clock; if (had) { ck.classList.remove('tick'); void ck.offsetWidth; ck.classList.add('tick'); } }
  $('device').classList.toggle('tv', u.screen === 'tv');
  const html = phone(s), scr = $('screen'), changed = scr.dataset.key !== u.screen;
  scr.dataset.key = u.screen;
  cur = s;
  if (changed && !opts.noFade) { scr.classList.add('fade'); setTimeout(() => { if (cur !== s) return; scr.innerHTML = html; mark(n); scr.classList.remove('fade'); }, 160); }
  else { scr.classList.remove('fade'); scr.innerHTML = html; mark(n); }
  if (u.tvon) $('tv2').innerHTML = `<div class="tvset"><b>교실 TV 급식 안내</b><div class="rb"><span>추천 방문 시간</span><em>${us(s.m).slot}</em></div></div><div class="tvstand"></div>`;
  const h = $('cap-h'); if (h.textContent !== st.cap) { h.textContent = st.cap; const cap = $('cap'); cap.classList.remove('swap'); void cap.offsetWidth; cap.classList.add('swap'); }
  viz(s, sc);
  document.querySelectorAll('#dots button').forEach((b, k) => { b.className = k === sc ? 'on' : k < sc ? 'done' : ''; });
  $('stepno').textContent = `${n + 1} / ${STEPS.length}`;
  const end = document.querySelector('.endc');
  if (u.end && !end) app.insertAdjacentHTML('beforeend', `<div class="endc"><img src="qr.svg" alt="nunchibap.streamlit.app QR"><p>이 추천은<br>어떻게 계산될까?<br><b>nunchibap.streamlit.app</b></p></div>`);
  else if (!u.end && end) end.remove();
}
function mark(n) { const h = STEPS[n].hint; if (!h || playing) return; const el = $('screen').querySelector(`[data-h="${h}"]`); if (el) el.classList.add('hint'); }
function stop() { if (playing) { playing.cancel = true; playing = null; } }
function go(n, forward) {
  n = Math.max(0, Math.min(STEPS.length - 1, n)); stop();
  const st = STEPS[n];
  if (forward && n === i + 1 && st.frames) {
    const prev = stateAt(i), fr = st.frames(prev), run = { cancel: false }; i = n;
    render(prev, n, { noFade: true }); playing = run;
    (async () => { for (const [ms, s] of fr) { await new Promise(r => setTimeout(r, ms)); if (run.cancel) return; render(s, n, { noFade: true }); }
      if (!run.cancel) { playing = null; render(stateAt(n), n, { noFade: true }); } })();
    return;
  }
  i = n; render(stateAt(n), n);
}
function next() { if (playing) { stop(); render(stateAt(i), i, { noFade: true }); return; } if (i < STEPS.length - 1) go(i + 1, true); }
function prev() { stop(); go(Math.max(0, i - 1), false); }
const jump = sc => go(sceneFirst(sc), false);
function reset() { stop(); $('setup').hidden = true; go(0, false); }

$('screen').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b || playing) return; if (b.dataset.h === STEPS[i].hint) next(); });
$('next').onclick = next; $('prev').onclick = prev;
function key(e) {
  if (e.altKey || e.ctrlKey || e.metaKey) return false;
  const k = e.key;
  if (k === 'ArrowRight' || k === 'PageDown' || k === ' ') { next(); return true; }
  if (k === 'ArrowLeft' || k === 'PageUp') { prev(); return true; }
  if (/^[1-6]$/.test(k)) { jump(+k - 1); return true; }
  if (k === 'r' || k === 'R') { reset(); return true; }
  if (k === 's' || k === 'S') { $('setup').hidden = !$('setup').hidden; return true; }
  if (k === 'Escape') { $('setup').hidden = true; return true; }
  return false;
}
window.addEventListener('keydown', e => { if (key(e)) e.preventDefault(); });
if (EMBED && FRAMED) try { window.parent.addEventListener('keydown', e => { if (key(e)) e.preventDefault(); }); } catch (e) { /* 무시 */ }
$('setup').addEventListener('click', e => { const a = e.target.closest('[data-act]')?.dataset.act, j = e.target.closest('[data-j]')?.dataset.j; if (a === 'reset') reset(); if (j != null) { $('setup').hidden = true; jump(+j); } });
$('dots').innerHTML = SCENES.map((n, k) => `<li><button data-j="${k}" title="${n}">${k + 1}. ${n}</button></li>`).join('');
$('dots').addEventListener('click', e => { const j = e.target.closest('[data-j]')?.dataset.j; if (j != null) jump(+j); });
document.querySelector('#setup .jump').innerHTML = SCENES.map((n, k) => `<button data-j="${k}">${k + 1}. ${n}</button>`).join('');
function fit() { const s = Math.min(innerWidth / 1366, innerHeight / 768); $('app').style.transform = `translate(-50%,-50%) scale(${s})`; }
addEventListener('resize', fit); fit();
go(0, false);
window.__demo = { get step() { return i; }, get scene() { return STEPS[i].sc; }, get hint() { return STEPS[i].hint; }, get playing() { return !!playing; }, get state() { return cur; }, steps: STEPS.length, stateAt, total: s => N.total(s.m) };
})();
