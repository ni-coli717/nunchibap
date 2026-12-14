'use strict';
// 눈치밥 시연 웹 (발표 3분)
// PART 01 · 사용 흐름: 가운데 폰 하나로 학생이 쓰는 순서만 보여 준다.
// PART 02 · 시스템 안쪽: 폰이 오른쪽으로 가고, 왼쪽에 같은 데이터로 움직이는 시각화가 붙는다.
// 모든 숫자는 school.js 의 같은 계산(학년별 유입 → 대기행렬 → 추천)에서 나온다. 하드코딩한 추천 시간 없음.
// 진행: 단계(step)마다 상태를 '장면 시작 상태 + 앞 단계들'로 다시 계산한다 → 이전으로 가도 중복 반영이 없다.
(function () {
const N = window.NBS, $ = id => document.getElementById(id), clone = o => JSON.parse(JSON.stringify(o));
const KW = { f: '여유', m: '보통', b: '혼잡' }, lv = k => `<span class="lv k-${k}">${KW[k]}</span>`;
const SH = n => n.slice(1);                     // 이예니 → 예니 (아바타 글자)
const T = N.TEAM, MEM = T.members, US = T.id;
const EMBED = /\/component\//.test(location.pathname), FRAMED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
if (EMBED && FRAMED) try { window.parent.postMessage({ isStreamlitMessage: true, apiVersion: 1, type: 'streamlit:componentReady' }, '*'); } catch (e) { /* 무시 */ }

// ------------------------------------------------------------------ 계산 도우미 (모두 school.js)
const Q = m => N.queue(m), row = (m, t) => Q(m).find(r => r.time === t), us = m => N.group(m, US);
const top3 = (m, want, from) => N.recommend(m, US, want, from).slice(0, 3);
const tvBest = (m, now) => {       // 교실 TV: 지금 이후 ~ 12:25 중 대기가 가장 짧은 칸 (예정 인원 그대로)
  const q = Q(m).filter(r => N.mins(r.time) >= N.mins(now) && N.mins(r.time) <= N.mins(N.SCHOOL.recommendUntil));
  return q.slice().sort((a, b) => a.wait - b.wait || N.mins(a.time) - N.mins(b.time))[0];
};
const slotOf = clock => N.hm(Math.min(N.mins('12:35'), Math.floor(N.mins(clock) / 5) * 5));

// ------------------------------------------------------------------ 장면과 단계
const SCENES = ['사용 흐름', '팀원 참석', '시간 변경', '추천 갱신', '점심 예외', '하교 후 기록'];
const base = (part, ui) => ({ m: N.initial(), ui: { part, screen: 'home', clock: '07:10', sel: null, sheet: false, fb: {}, ...ui } });
const P1REC = () => top3(N.initial(), '12:10', '12:10')[0];
const s4Go = () => tvBest(N.initial(), '12:10').time;    // 장면 4에서 TV를 보고 출발한 시각
const START = [
  () => base(1, { screen: 'home', clock: '07:10' }),
  () => base(2, { screen: 'team', clock: '07:10' }),
  () => base(2, { screen: 'time', clock: '07:12', sel: T.usual }),
  () => { const s = base(2, { screen: 'next', clock: '07:20', k: -1 }); s.m = N.move(s.m, US, P1REC().time); return s; },
  () => base(2, { screen: 'tv', clock: '12:05', ph: 0 }),
  () => base(2, { screen: 'feedback', clock: '16:35', fb: {}, went: s4Go() }),
];
const set = (s, ui) => ({ ...s, ui: { ...s.ui, ...ui } });

const STEPS = [
  // ---- PART 01 (가운데 폰 · 쓰는 순서만)
  { sc: 0, hint: 'toTeam', cap: s => ['07:10 · 등교 전', '오늘 언제 먹으러 갈까?', `앱을 열면 시간대별 <b>예상 대기</b>와 우리 팀 방문 예정이 보임`], apply: s => s },
  { sc: 0, hint: 'toTime', cap: s => ['팀', `${T.name} ${MEM.length}명`, '팀 단위로 같이 감 · 대표 한 명이 정함'], apply: s => set(s, { screen: 'team' }) },
  { sc: 0, hint: 't-12:10', cap: s => ['방문 시간', '평소엔 12:05', '시간마다 예상 대기 · 2학년은 12:05부터 입장'], apply: s => set(s, { screen: 'time', sel: T.usual }) },
  { sc: 0, hint: 'rec', cap: s => ['방문 시간', `12:10은 ${KW[row(s.m, '12:10').kind]}`, `예상 대기 약 <b>${row(s.m, '12:10').wait}분</b>`], apply: s => set(s, { sel: '12:10' }) },
  { sc: 0, hint: 'r-top', cap: s => ['추천', '덜 붐비는 시간 추천', '우리 팀이 옮겨 갔을 때의 대기까지 계산'], apply: s => set(s, { sheet: true, want: '12:10', from: '12:10' }) },
  { sc: 0, hint: 'toFb', cap: s => ['확정', `${us(s.m).slot} 확정`, `예상 대기 약 <b>${row(s.m, us(s.m).slot).wait}분</b> · 아침에 한 번이면 끝`], apply: s => ({ m: N.move(s.m, US, P1REC().time), ui: { ...s.ui, screen: 'confirm', sheet: false } }) },
  { sc: 0, hint: 'send', cap: s => ['16:35 · 하교 후', '실제로 어땠는지 기록', '휴대폰 돌려받은 뒤 30초'], apply: s => set(s, { screen: 'feedback', clock: '16:35', fb: { time: us(s.m).slot, wait: '0~3분' } }) },
  { sc: 0, hint: 'toP2', cap: s => ['PART 01 끝', '학생이 하는 일은 여기까지', '이제 이 선택들이 학교 전체에 어떻게 반영되는지'], apply: s => set(s, { screen: 'done' }) },

  // ---- PART 02 · 1 팀원 참석
  { sc: 1, hint: 'tg-jy', cap: s => ['PART 02 · 07:10', '이재영: “나 오늘 급식 안 먹을래”', '팀원 한 명의 선택이 학교 전체 예정 인원에 바로 반영'], apply: s => s },
  { sc: 1, hint: 'tg-jy', cap: s => ['PART 02 · 07:11', '이재영 불참 → 팀 4명', `12:05 예정 <b>${row(s.m, T.usual).arr}명</b> · 오늘 전체 <b>${N.total(s.m)}명</b> · 그런데 이재영: “아 그냥 먹을래”`], apply: s => ({ ...s, m: N.setAbsent(s.m, 'jy', true) }) },
  { sc: 1, hint: null, cap: s => ['PART 02 · 07:12', '다시 참석 → 5명', `12:05 예정 <b>${row(s.m, T.usual).arr}명</b> · 오늘 전체 <b>${N.total(s.m)}명</b>`], apply: s => ({ ...s, m: N.setAbsent(s.m, 'jy', false) }) },

  // ---- PART 02 · 2 시간 변경
  { sc: 2, hint: 't-12:10', cap: s => ['PART 02 · 07:12', '오늘은 프린터 때문에 12:05에 못 감', '평소보다 늦게 가야 함 · 12:00은 2학년 입장 전이라 고를 수 없음'], apply: s => s },
  { sc: 2, hint: 'rec', cap: s => { const r = row(s.m, '12:10'); return ['PART 02 · 07:13', `12:10 → ${KW[r.kind]} · 대기 약 ${r.wait}분`, `1학년 급식 시작 · 앞 칸에서 넘어온 줄 <b>${r.carryIn}명</b> + 이 칸 도착 <b>${r.arr}명</b>`]; }, apply: s => set(s, { sel: '12:10' }) },
  { sc: 2, hint: 'r-top', cap: s => { const r = top3(s.m, '12:10', '12:10')[0]; return ['PART 02 · 07:13', `추천 ${r.time} · 대기 약 ${r.wait}분`, '우리 팀 5명이 그 칸으로 옮겨 갔다고 놓고 다시 계산한 값']; }, apply: s => set(s, { sheet: true, want: '12:10', from: '12:10' }) },
  { sc: 2, hint: null, cap: s => ['PART 02 · 07:14', `12:05 → ${us(s.m).slot} 확정`, `원래 칸에서 5명 빼고 새 칸에 5명 더함 · 오늘 전체 <b>${N.total(s.m)}명</b> 그대로`], apply: s => ({ m: N.move(s.m, US, top3(s.m, '12:10', '12:10')[0].time), ui: { ...s.ui, screen: 'confirm', sheet: false, sel: null } }) },

  // ---- PART 02 · 3 추천 갱신
  { sc: 3, hint: 'go3', cap: s => ['PART 02 · 07:20', '다른 팀들도 추천을 받으면?', '모두에게 같은 시간을 추천하면 그 칸이 다시 막힘'], apply: s => s },
  { sc: 3, hint: null, cap: s => s3Cap(), apply: s => s3Run(s).at(-1)[1], frames: s => s3Run(s) },

  // ---- PART 02 · 4 점심 예외 (다른 날)
  { sc: 4, hint: null, cap: s => ['PART 02 · 다른 날 12:05', '12:05에 모이기로 했는데 오수아가 안 옴', '점심시간엔 휴대폰이 없음 · 교실엔 TV가 있음'], apply: s => s },
  { sc: 4, hint: null, cap: s => { const b = tvBest(s.m, '12:10'), r = row(s.m, '12:10'); return ['PART 02 · 12:10', '찾느라 5분 → 1학년 급식 시작', `지금 가면 대기 약 <b>${r.wait}분</b> · 교실 TV: 덜 붐비는 시간 <b>${b.time}</b>`]; }, apply: s => s4Find(s).at(-1)[1], frames: s => s4Find(s) },
  { sc: 4, hint: null, cap: s => { const b = tvBest(s.m, '12:10'); return [`PART 02 · ${b.time}`, `교실에서 기다렸다가 ${b.time}에 출발`, `대기 약 <b>${b.wait}분</b> · 예정 시간과 달라도 불이익 없음`]; }, apply: s => s4Go2(s).at(-1)[1], frames: s => s4Go2(s) },

  // ---- PART 02 · 5 하교 후 기록
  { sc: 5, hint: 'fbt-went', cap: s => ['PART 02 · 16:35', '실제로 몇 시에 갔지?', `예정 ${T.usual} · 오늘은 오수아를 찾느라 늦음`], apply: s => s },
  { sc: 5, hint: 'fbw-0~3분', cap: s => ['PART 02 · 16:35', '얼마나 기다렸지?', '줄 선 시간을 4칸 중 하나로'], apply: s => set(s, { fb: { time: s.ui.went } }) },
  { sc: 5, hint: 'send', cap: s => ['PART 02 · 16:36', '보내기', '이예니가 팀 대표로 한 번만'], apply: s => set(s, { fb: { time: s.ui.went, wait: '0~3분' } }) },
  { sc: 5, hint: null, cap: s => ['PART 02 · 16:36', '예정과 실제의 차이가 데이터로 쌓임', '한 번의 기록으로 바로 바뀌지 않음 · 쌓이면 시간대별 예측을 보정'], apply: s => set(s, { fb: { ...s.ui.fb, sent: true }, screen: 'done5' }) },
  { sc: 5, hint: null, cap: s => ['끝', '이 추천은 어떻게 계산될까?', '다음 슬라이드'], apply: s => set(s, { end: true }) },
];
function s3Run(s0) {     // 다른 팀 8팀이 12:10에서 차례로 추천받은 시간으로 이동
  const fr = []; let s = clone(s0);
  N.VIRTUAL.others.forEach((o, k) => {
    const r = N.recommend(s.m, o.id, o.slot, o.slot)[0];
    s = set(s, { k, mover: o.id, moverTo: o.slot, lastRec: r.time }); fr.push([k ? 900 : 250, s]);
    s = { m: N.move(s.m, o.id, r.time), ui: { ...s.ui, moverTo: r.time } }; fr.push([80, s]);
  });
  s = set(s, { mover: null, k: N.VIRTUAL.others.length - 1, finished: true }); fr.push([1000, s]);
  return fr;
}
function s3Cap() {
  const st = START[3](), fr = s3Run(st), first = fr[0][1].ui.lastRec, end = fr.at(-1)[1];
  const flip = N.VIRTUAL.others.findIndex((o, k) => fr[k * 2][1].ui.lastRec !== first);
  const w0 = row(st.m, '12:10').wait, w1 = row(end.m, '12:10').wait;
  return ['PART 02 · 07:21', flip > 0 ? `${flip}팀이 ${first}로 가자, 다음 팀부터 ${fr[flip * 2][1].ui.lastRec} 추천` : '팀마다 다시 계산', `12:10 대기 <b>${w0}분 → ${w1}분</b> · 오늘 전체 <b>${N.total(end.m)}명</b> 그대로`];
}
function s4Find(s0) {    // 12:05 → 12:10: 진성·유건이 오수아를 찾아 데려온다
  const st = (c, walk, ph = 1) => set(s0, { clock: c, ph, walk });
  return [[300, st('12:06', 'out')], [700, st('12:07', 'out')], [700, st('12:08', 'found')], [700, st('12:09', 'back')], [700, st('12:10', 'back', 2)]];
}
function s4Go2(s0) {     // 12:10 → TV 추천 시각까지 교실에서 기다렸다가 출발
  const b = tvBest(s0.m, '12:10'), fr = []; let c = N.mins('12:10');
  while (c < N.mins(b.time)) { c += 1; fr.push([260, set(s0, { clock: N.hm(c), ph: 2 })]); }
  fr.push([300, set(s0, { clock: b.time, ph: 3 })]);
  return fr;
}
const sceneFirst = sc => STEPS.findIndex(x => x.sc === sc);
function stateAt(n) { const sc = STEPS[n].sc; let s = START[sc](); for (let j = sceneFirst(sc); j <= n; j++) s = STEPS[j].apply(s); return s; }

// ------------------------------------------------------------------ 폰 화면 (앱과 같은 모양 · 시연 전용)
function strip(m, mine, from) {
  const q = Q(m).filter(r => N.mins(r.time) <= N.mins(N.SCHOOL.recommendUntil) && (!from || N.mins(r.time) >= N.mins(from)));
  return `<div class="strip" style="grid-template-columns:repeat(${q.length},1fr)">${q.map(r => {
    const off = N.mins(r.time) < N.mins(N.SCHOOL.grades[T.grade].start);
    return off ? `<div class="k-x"><em>${r.time.slice(3)}</em>입장 전</div>` : `<div class="k-${r.kind}${r.time === mine ? ' mine' : ''}"><em>${r.time.slice(3)}</em>${r.wait}분</div>`; }).join('')}</div>`;
}
const top = (t, r) => `<div class="ph-top"><b>${t}</b><span>${r}</span></div>`;
function phone(s) {
  const u = s.ui, m = s.m, g = us(m), r = row(m, g.slot);
  switch (u.screen) {
    case 'home': return top('눈치밥', `12.17 수 · ${u.clock}`) + `<div class="ph-body"><div><div class="ph-s">오늘 점심 · 제육볶음</div><div class="ph-h">오늘 언제 먹으러 갈까?</div></div>
      <div class="postit"><div class="k">${T.name} · ${g.size}명</div><div class="t">${g.slot}</div><div class="s">예상 대기 약 ${r.wait}분 · ${KW[r.kind]}</div></div>
      <div class="ph-s">시간대별 예상 대기 (2학년)</div>${strip(m, g.slot)}
      <div class="btns"><button class="btn" data-h="toTeam">팀</button><button class="btn pri" data-h="toTime">시간 바꾸기</button></div></div>`;
    case 'team': {
      const off = new Set(m.absent);
      return top(T.name, `${T.grade}-${T.cls} · ${u.clock}`) + `<div class="ph-body"><div class="ph-h">오늘 같이 먹는 사람 <span class="mono">${g.size}</span>명</div><div>${MEM.map(x => `<div class="mem${off.has(x.id) ? ' off' : ''}"><span class="av${off.has(x.id) ? ' off' : ''}">${SH(x.name)[0]}</span><span class="nm">${x.name}${x.lead ? '<small>대표</small>' : ''}</span><button class="tg" data-h="tg-${x.id}">${off.has(x.id) ? '불참' : '참석'}</button></div>`).join('')}</div>
      <div class="ph-s">방문 예정 <b class="mono">${g.slot}</b> · 불참하면 그 칸 예정 인원에서 빠짐</div>
      ${u.part === 1 ? '<div class="btns" style="grid-template-columns:1fr"><button class="btn pri" data-h="toTime">방문 시간</button></div>' : ''}</div>`;
    }
    case 'time': {
      const q = Q(m).slice(0, 6), sel = u.sel, sr = sel && row(m, sel);
      let html = top('방문 시간', `${T.grade}학년 · ${u.clock}`) + `<div class="ph-body" style="gap:10px"><div class="tl">${q.map(x => {
        const ok = N.allowed(T.grade, x.time);
        return `<button data-h="t-${x.time}" ${ok ? '' : 'disabled'} class="${x.time === sel ? 'sel' : ''}"><span class="t">${x.time}${x.time === T.usual ? '<small>평소</small>' : ''}</span><span class="w">${ok ? `대기 약 ${x.wait}분` : '2학년 입장 전'}</span>${ok ? lv(x.kind) : '<span></span>'}</button>`; }).join('')}</div>`;
      if (sel && sel !== g.slot && sr && sr.kind !== 'f' && !u.sheet) html += `<div class="warn"><b>${sel} · ${KW[sr.kind]}</b> 예상 대기 약 ${sr.wait}분${sel === N.SCHOOL.grades[1].start ? ' · 1학년 급식 시작' : ''}</div><button class="btn y" data-h="rec">덜 붐비는 시간 추천</button>`;
      if (u.sheet) { const rs = top3(m, u.want, u.from), cur = row(m, u.want);
        html += `<div class="sheet"><div class="ph-s"><b>${T.name} ${g.size}명</b>이 같이 갈 수 있는 시간 · ${u.from} 이후</div>${rs.map((x, k) => `<button class="rec${k ? '' : ' top'}" data-h="${k ? 'r-' + x.time : 'r-top'}"><span class="t">${x.time}</span><small>대기 약 ${x.wait}분 · ${KW[x.kind]}</small><b>${cur.wait - x.wait > 0 ? (cur.wait - x.wait) + '분 덜' : ''}</b></button>`).join('')}</div>`; }
      return html + '</div>';
    }
    case 'confirm': return top('방문 시간', u.clock) + `<div class="ph-body"><div class="stamp"><span class="t">${g.slot}</span><span>${T.name} ${g.size}명</span></div><div class="ph-s" style="text-align:center">예상 대기 약 ${r.wait}분 · 교실 TV에도 같은 예측</div>
      ${u.part === 1 ? '<div class="btns" style="grid-template-columns:1fr"><button class="btn" data-h="toFb">하교 후 기록 ▸</button></div>' : ''}</div>`;
    case 'feedback': case 'done5': {
      const f = u.fb || {}, times = ['12:05', '12:10', '12:15', '12:20', '12:25'], waits = ['0~3분', '3~5분', '5~10분', '10분 이상'];
      const plan = u.part === 1 ? g.slot : T.usual;
      if (u.screen === 'done5') return top('오늘의 급식 기록', u.clock) + `<div class="ph-body"><div class="done"><div class="stamp" style="width:170px;height:170px;margin:0"><span class="t" style="font-size:40px">완료</span><span>기록 1건</span></div><div class="ph-h">고마워요</div><div class="ph-s">예정 ${plan} · 실제 ${f.time} · ${f.wait}</div></div></div>`;
      return top('오늘의 급식 기록', u.clock) + `<div class="ph-body" style="gap:12px"><div class="row2"><span>방문 예정</span><b>${plan}</b></div>
        <div class="fq"><span>실제로 간 시간</span><div class="chips">${times.map(t => `<button class="mono${f.time === t ? ' sel' : ''}" data-h="${t === u.went ? 'fbt-went' : 'fbt-' + t}">${t}</button>`).join('')}</div></div>
        <div class="fq"><span>줄 선 시간</span><div class="chips">${waits.map(w => `<button class="${f.wait === w ? 'sel' : ''}" data-h="fbw-${w}">${w}</button>`).join('')}</div></div>
        <div class="btns" style="grid-template-columns:1fr"><button class="btn pri" data-h="send">보내기</button></div></div>`;
    }
    case 'done': return top('눈치밥', u.clock) + `<div class="ph-body"><div class="done"><div class="ph-h">기록 완료</div><div class="ph-s">아침에 한 번 · 하교 후에 한 번</div><button class="btn pri" style="width:240px;margin-top:14px" data-h="toP2">시스템 안쪽 보기 ▸</button></div></div>`;
    case 'next': {   // 장면 3: '다음 팀'의 앱 화면
      const O = N.VIRTUAL.others, k = Math.max(0, u.k), o = O[k];
      let label, shown;
      if (u.k < 0) { label = '지금 추천'; shown = N.recommend(m, o.id, o.slot, o.slot)[0]; }
      else if (u.mover === o.id && u.moverTo === o.slot) { label = '추천'; shown = N.recommend(m, o.id, o.slot, o.slot)[0]; }
      else { const og = N.group(m, o.id); label = u.finished ? '마지막 팀 · 이동 완료' : '추천 받아 이동'; shown = { time: og.slot, wait: row(m, og.slot).wait }; }
      return top('다음 팀의 앱', u.clock) + `<div class="ph-body"><div><div class="ph-s">12:10을 고른 팀 · ${k + 1} / ${O.length}</div><div class="ph-h">${o.name} · ${o.size}명</div></div>
        <div class="postit"><div class="k">${label}</div><div class="t">${shown.time}</div><div class="s">예상 대기 약 ${shown.wait}분</div></div>
        <div class="ph-s">12:10 이후 예상 대기 (지금 예정 인원 기준)</div>${strip(m, null, '12:10')}
        ${u.k < 0 ? '<div class="btns" style="grid-template-columns:1fr"><button class="btn y" data-h="go3">다른 팀들도 추천 받기 ▸</button></div>' : '<div class="ph-s" style="margin-top:auto">앞 팀이 옮기면 다음 팀은 바뀐 인원으로 다시 계산</div>'}</div>`;
    }
    case 'tv': {
      const now = slotOf(u.clock), q = Q(m).filter(x => N.mins(x.time) >= N.mins(now) && N.mins(x.time) <= N.mins(N.SCHOOL.recommendUntil)), b = tvBest(m, now) || row(m, now), cur = row(m, now);
      return `<div class="tv"><div class="tv-top"><b>눈치밥 · 2학년 3반 TV</b><span class="mono">${u.clock}</span></div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:15px"><span>지금 가면 대기 약 <b class="mono" style="font-size:20px">${cur.wait}분</b></span>${lv(cur.kind)}</div>
        ${q.length ? `<div class="strip" style="grid-template-columns:repeat(${q.length},1fr)">${q.map(x => `<div class="k-${x.kind}"><em>${x.time}</em>${x.wait}분</div>`).join('')}</div>` : ''}
        <div class="rec2"><span>덜 붐비는 시간</span><b>${b.time}</b><span>약 ${b.wait}분</span></div><small>아침 예정 인원 기준 예상 · 현장 측정 아님 · TV에서 예약 변경 없음</small></div>`;
    }
  }
  return '';
}

// ------------------------------------------------------------------ 왼쪽 시각화
let vizKind = null, prevQ = null;
const CH = { w: 772, h: 380, px: 1.9 }, X = k => CH.w * (k + .5) / N.SLOTS.length;
function viz(s, sc, fresh) {
  const kind = sc === 1 ? 'crew' : sc === 2 || sc === 3 ? 'chart' : sc === 4 ? 'map' : sc === 5 ? 'rec' : null, V = $('viz');
  if (kind !== vizKind || fresh) { V.innerHTML = kind ? `<div class="vbox">${build(kind)}</div>` : ''; vizKind = kind; prevQ = null; }
  if (kind === 'crew') drawCrew(s); if (kind === 'chart') drawChart(s, sc); if (kind === 'map') drawMap(s); if (kind === 'rec') drawRec(s);
}
function build(kind) {
  if (kind === 'crew') return `<div class="crew"><div class="ring"><b>${T.name} · 평소 ${T.usual}</b></div>${MEM.map(x => `<div class="pp" id="pp-${x.id}"><span class="av">${SH(x.name)}</span><span>${x.name}</span></div>`).join('')}</div>
    <div class="bigs"><div class="big"><span>오늘 팀 인원</span><b id="b1"></b><small>이예니가 앱에서 바꿈</small></div><div class="big"><span>12:05 예정 인원 (학교 전체)</span><b id="b2"></b><small>그 칸에 올 2·3학년 합</small></div><div class="big"><span>오늘 급식 예정 (학교 전체)</span><b id="b3"></b><small>재학생 ${Object.values(N.SCHOOL.grades).reduce((a, g) => a + g.students, 0)}명 중</small></div></div>`;
  if (kind === 'chart') return `<div class="legend"><span><i style="background:#111"></i>3학년</span><span><i style="background:var(--stripe)"></i>2학년</span><span><i style="background:#fff"></i>1학년</span><span><i style="border-color:#B42318;background:repeating-linear-gradient(0deg,#fff 0,#fff 3px,rgba(180,35,24,.5) 3px,rgba(180,35,24,.5) 5px)"></i>앞 칸에서 넘어온 줄</span><span class="tot">오늘 급식 예정 <b id="tot"></b>명</span></div>
    <div class="chart" id="chart"><div class="capl" style="bottom:${N.capacity() * CH.px}px"><span>5분 배식 능력 ${N.capacity()}명 (2줄)</span></div><div class="ax"></div>
    ${N.SLOTS.map((t, k) => `<div class="col" id="col-${k}" style="left:${X(k)}px"><div class="seg g3"></div><div class="seg g2"></div><div class="seg g1"></div><div class="seg carry"></div></div><div class="wlab" id="wl-${k}" style="left:${X(k)}px"></div><div class="xlab" style="left:${X(k)}px">${t}</div>`).join('')}
    ${[3, 2, 1].map(g => `<div class="gate g${g}" style="left:${X(N.SLOTS.indexOf(N.SCHOOL.grades[g].start))}px">${g}학년 입장</div>`).join('')}
    <div class="gate" style="left:${X(N.SLOTS.indexOf(N.SCHOOL.recommendUntil))}px">추천 마감</div></div>`;
  if (kind === 'map') return `<div class="room" style="left:24px;top:40px;width:260px;height:300px"><b>2학년 3반 교실</b></div>
    <div class="hall" style="left:284px;top:150px;width:236px;height:90px"><b>복도</b></div>
    <div class="room" style="left:520px;top:20px;width:312px;height:500px"><b>급식실 · 배식대 2줄</b><div class="lineq" id="lq" style="left:18px;top:44px"></div></div>
    <div id="walk"></div><div id="bub"></div>`;
  if (kind === 'rec') return `<div class="flow5"><div class="card5" id="c1"><b>① 학생 기록</b><p>예정 시간 · 실제로 간 시간 · 줄 선 시간</p><div id="c1v"></div></div><div class="arr5">→</div>
    <div class="card5 wait" id="c2"><b>② 방문 기록에 저장</b><p>예정과 실제의 차이를 날마다 쌓음</p></div><div class="arr5">→</div>
    <div class="card5 wait" id="c3"><b>③ 다음 예측에 사용</b><p>쌓이면 학년·메뉴·요일별 도착 분포와 배식 속도를 다시 맞춤 · 한 건으로 바로 바뀌지 않음</p></div></div>
    <div class="tbl5" id="tbl"></div><div class="note5">지금 시연의 예측값은 실측 전 가상 값 · 실제 도입 땐 첫 기록들로 교체</div>`;
  return '';
}
function drawCrew(s) {
  const off = new Set(s.m.absent), g = us(s.m);
  MEM.forEach((x, k) => { const el = $('pp-' + x.id); if (!el) return; const out = off.has(x.id);
    el.style.left = (out ? 690 : 170 + k * 84) + 'px'; el.style.top = (out ? 110 : 70) + 'px'; el.classList.toggle('off', out); });
  setBig('b1', g.size); setBig('b2', row(s.m, T.usual).arr); setBig('b3', N.total(s.m));
}
function setBig(id, v) { const el = $(id); if (!el) return; if (el.textContent !== String(v)) { const had = el.textContent !== ''; el.textContent = v; if (had) { el.classList.remove('chg'); void el.offsetWidth; el.classList.add('chg'); } } }
function drawChart(s, sc) {
  const q = Q(s.m), chart = $('chart'); if (!chart) return;
  $('tot').textContent = N.total(s.m);
  q.forEach((r, k) => {
    const col = $('col-' + k), [s3, s2, s1, sc_] = col.children;
    s3.style.height = r.byGrade[3] * CH.px + 'px'; s2.style.height = r.byGrade[2] * CH.px + 'px'; s1.style.height = r.byGrade[1] * CH.px + 'px'; sc_.style.height = r.carryIn * CH.px + 'px';
    const wl = $('wl-' + k); wl.style.bottom = (r.line * CH.px + 6) + 'px'; wl.innerHTML = `${r.wait}분${lv(r.kind)}`;
    if (prevQ && prevQ[k].arr !== r.arr) { const d = r.arr - prevQ[k].arr, el = document.createElement('div'); el.className = 'delta'; el.textContent = (d > 0 ? '+' : '') + d + '명'; el.style.left = X(k) + 'px'; el.style.top = (CH.h - r.line * CH.px - 128) + 'px'; chart.appendChild(el); setTimeout(() => el.remove(), 1900); }
  });
  prevQ = q;
  const toks = [], g = us(s.m);
  toks.push({ id: 'tok-us', cls: 'us', slot: g.slot, html: `${T.name} ${g.size}` });
  if (s.ui.sel && s.ui.sel !== g.slot && sc === 2) toks.push({ id: 'tok-ghost', cls: 'us ghost', slot: s.ui.sel, html: `${g.size}명 옮기면?` });
  if (s.ui.mover) { const o = N.VIRTUAL.others.find(x => x.id === s.ui.mover); toks.push({ id: 'tok-mv', cls: 'other', slot: s.ui.moverTo, html: `${o.name} ${o.size}` }); }
  const keep = new Set(toks.map(t => t.id));
  chart.querySelectorAll('.tok').forEach(el => { if (!keep.has(el.id)) el.remove(); });
  toks.forEach(t => {
    let el = $(t.id); const k = N.SLOTS.indexOf(t.slot), r = q[k], fresh = !el;
    if (fresh) { el = document.createElement('div'); el.id = t.id; el.style.transition = 'none'; chart.appendChild(el); }
    el.className = 'tok ' + t.cls; el.innerHTML = t.html;
    el.style.left = X(k) + 'px'; el.style.top = (CH.h - r.line * CH.px - 92) + 'px';
    if (fresh) { void el.offsetWidth; el.style.transition = ''; }
  });
}
function drawMap(s) {
  const u = s.ui, now = slotOf(u.clock), r = row(s.m, now), lq = $('lq'); if (!lq) return;
  const line = r.line, by = r.byGrade, dots = [], share = g => Math.round(line * by[g] / Math.max(1, r.arr));
  [[3, share(3)], [2, share(2)], [1, Math.max(0, line - share(3) - share(2))]].forEach(([g, n]) => { for (let k = 0; k < n; k++) dots.push(g); });
  const half = Math.ceil(dots.length / 2);
  lq.innerHTML = `<div class="qn">${now} 줄 약 ${line}명 · 대기 약 ${r.wait}분</div><div style="display:flex;gap:18px;margin-top:8px">${[dots.slice(0, half), dots.slice(half)].map(d => `<div class="q" style="width:126px">${d.map(g => `<i class="dot g${g}"></i>`).join('')}</div>`).join('')}</div>`;
  const W = $('walk'), room = k => [74 + (k % 3) * 64, 140 + Math.floor(k / 3) * 74], ph = u.ph ?? 0, walk = u.walk, pos = {};
  MEM.forEach((x, k) => {
    let p = room(k), gone = false;
    if (x.id === 'sa') { p = [470, 196]; gone = ph === 0 || (ph === 1 && walk === 'out'); }
    if (ph === 1 && walk === 'out' && (x.id === 'jj' || x.id === 'yg')) p = [350 + (x.id === 'yg' ? 56 : 0), 196];
    if (ph === 1 && walk === 'found' && ['jj', 'yg', 'sa'].includes(x.id)) p = [{ jj: 400, yg: 456, sa: 470 }[x.id] - (x.id === 'sa' ? 0 : 60), 196];
    if (ph >= 2 && x.id === 'sa') p = room(k);
    if (ph === 3) p = [640 + (k % 3) * 58, 360 + Math.floor(k / 3) * 64];
    pos[x.id] = { p, gone };
  });
  MEM.forEach(x => { let el = $('w-' + x.id); if (!el) { el = document.createElement('div'); el.id = 'w-' + x.id; el.className = 'walker'; el.innerHTML = `<span class="av">${SH(x.name)[0]}</span>${x.name.slice(1)}`; W.appendChild(el); }
    el.style.left = pos[x.id].p[0] + 'px'; el.style.top = pos[x.id].p[1] + 'px'; el.classList.toggle('gone', pos[x.id].gone); });
  const msg = ph === 0 ? ['오수아 어디 갔지?', 60, 270] : ph === 1 && walk === 'found' ? ['찾았다!', 380, 130] : ph === 2 ? ['TV 보니까 조금 있다 가자', 40, 270] : ph === 3 ? ['줄 짧다', 690, 240] : null;
  $('bub').innerHTML = msg ? `<div class="bubble" style="left:${msg[1]}px;top:${msg[2]}px">${msg[0]}</div>` : '';
}
function drawRec(s) {
  const f = s.ui.fb || {}, sent = !!f.sent, c1 = $('c1'); if (!c1) return;
  $('c1v').innerHTML = `<div class="kv"><span>예정</span><em>${T.usual}</em></div><div class="kv"><span>실제</span><em>${f.time || '—'}</em></div><div class="kv"><span>줄 선 시간</span><em>${f.wait || '—'}</em></div>`;
  c1.classList.toggle('on', !!f.time && !sent); $('c2').classList.toggle('wait', !sent); $('c2').classList.toggle('on', sent); $('c3').classList.toggle('wait', !sent);
  const diff = f.time ? N.mins(f.time) - N.mins(T.usual) : 0;
  $('tbl').innerHTML = `<div class="r h"><span>날짜</span><span>팀</span><span>예정</span><span>실제</span><span>줄 선 시간</span></div>` +
    (sent ? `<div class="r new"><span>오늘</span><span>${T.name} ${us(s.m).size}명</span><em>${T.usual}</em><em>${f.time} (+${diff}분)</em><em>${f.wait}</em></div>` : '') +
    `<div class="r empty"><span>내일부터</span><span style="grid-column:span 4">매일 하교 후 기록이 한 줄씩 쌓임</span></div>`;
}

// ------------------------------------------------------------------ 진행
let i = 0, cur = null, playing = null, lastSc = -1;
function render(s, n, opts = {}) {
  const st = STEPS[n], sc = st.sc;
  $('app').classList.toggle('p2', s.ui.part === 2);
  $('part').textContent = s.ui.part === 2 ? 'PART 02 · 시스템 안쪽' : 'PART 01 · 사용 흐름'; $('part').className = s.ui.part === 2 ? 'p2' : '';
  $('scene').textContent = SCENES[sc];
  const ck = $('clock'); if (ck.textContent !== s.ui.clock) { const had = ck.textContent !== ''; ck.textContent = s.ui.clock; if (had) { ck.classList.remove('tick'); void ck.offsetWidth; ck.classList.add('tick'); } }
  $('device').classList.toggle('tv', s.ui.screen === 'tv');
  const html = phone(s), scr = $('screen'), changed = scr.dataset.key !== s.ui.screen;
  scr.dataset.key = s.ui.screen;
  if (changed && !opts.noFade) { scr.classList.add('fade'); setTimeout(() => { if (cur !== s) return; scr.innerHTML = html; mark(n); scr.classList.remove('fade'); }, 160); }
  else { scr.classList.remove('fade'); scr.innerHTML = html; mark(n); }
  if (!opts.keepCap) { const [k, h, p] = st.cap(s), cap = $('cap'); $('cap-k').textContent = k; $('cap-h').textContent = h; $('cap-p').innerHTML = p; cap.classList.remove('swap'); void cap.offsetWidth; cap.classList.add('swap'); }
  viz(s, sc, sc !== lastSc || opts.fresh); lastSc = sc;
  document.querySelectorAll('#dots button').forEach((b, k) => { b.className = k === sc ? 'on' : k < sc ? 'done' : ''; });
  $('stepno').textContent = `${n + 1} / ${STEPS.length}`;
  const end = document.querySelector('.endc');
  if (s.ui.end && !end) $('app').insertAdjacentHTML('beforeend', `<div class="endc"><img src="qr.svg" alt="nunchibap.streamlit.app QR"><p>이 추천은<br>어떻게 계산될까?<small>눈치밥 · 마송고등학교 · 다음 슬라이드에서</small><b>nunchibap.streamlit.app</b></p></div>`);
  else if (!s.ui.end && end) end.remove();
  cur = s;
}
function mark(n) { const h = STEPS[n].hint; if (!h || playing) return; const el = $('screen').querySelector(`[data-h="${h}"]`); if (el) el.classList.add('hint'); }
function stop() { if (playing) { playing.cancel = true; playing = null; } }
function go(n, forward) {
  n = Math.max(0, Math.min(STEPS.length - 1, n)); stop();
  const st = STEPS[n], fresh = !forward;
  if (forward && n === i + 1 && st.frames) {
    const prev = stateAt(i), fr = st.frames(prev), run = { cancel: false }; i = n;
    render(prev, n, { fresh, noFade: true }); playing = run;
    (async () => { for (const [ms, s] of fr) { await new Promise(r => setTimeout(r, ms)); if (run.cancel) return; render(s, n, { keepCap: true, noFade: true }); }
      if (!run.cancel) { playing = null; render(stateAt(n), n, { noFade: true }); } })();
    return;
  }
  i = n; render(stateAt(n), n, { fresh });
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
function fit() { const s = Math.min(innerWidth / 1366, innerHeight / 768); $('app').style.transform = `scale(${s})`; }
addEventListener('resize', fit); fit();
go(0, false);
window.__demo = { get step() { return i; }, get scene() { return STEPS[i].sc; }, get hint() { return STEPS[i].hint; }, get playing() { return !!playing; }, get state() { return cur; }, steps: STEPS.length, stateAt, total: s => N.total(s.m) };
})();
