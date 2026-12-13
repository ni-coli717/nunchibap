'use strict';
// 눈치밥 시연 웹 · 진행 담당. (코넥트 시연 웹과 같은 방식)
// 화면은 실제 앱(frontend/student · frontend/admin)을 그대로 띄우고, Streamlit 서버가 하던 일(상태 보내기·저장 응답)만 여기서 대신한다.
// 숫자는 지어내지 않는다: 혼잡·대기·추천·보정 값은 앱과 같은 계산(nb-core.js)으로, AI 값은 data.js(python demo_data.py)에서 가져온다.
//
// 진행 방식
// - 위쪽 띠: 흐름(입력 → 처리 → 출력, 다시 보정). 지금 장면 칸이 노랗게 표시된다.
// - 안내 카드: 눌러야 할 곳 옆에 뜬다. 움직이는 동안은 '보고 있는 것'을 말하고, 끝나면 다음에 누를 곳을 가리킨다.
// - 장면 안의 움직임만 자동으로 흐르고, 다음 장면은 반드시 클릭(카드 단추 또는 → 키)으로만 넘어간다.
(function () {
const D = window.DEMO, $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const pad = n => (n < 10 ? '0' : '') + n;
const [Y, M, DD] = D.day.split('-').map(Number), [NY, NM, ND] = D.next.split('-').map(Number);
const DAY = new Date(Y, M - 1, DD), NEXT = new Date(NY, NM - 1, ND);
// 시연 시각은 발표 노트북의 현지 시각 기준(앱도 현지 시각으로 그린다)
const T = hm => new Date(Y, M - 1, DD, +hm.slice(0, 2), +hm.slice(3)).getTime();
const hhmm = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const KW = { f: '여유', m: '보통', b: '꽉 참', y: '내 예약' };
const lv = (k, txt) => `<span class="lv ${k}">${esc(txt || KW[k])}</span>`;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// 배포본(Streamlit 컴포넌트 · ?demo=1) 안에서 도는지
const EMBED = /\/component\//.test(location.pathname);
const FRAMED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
if (EMBED && FRAMED) try { window.parent.postMessage({ isStreamlitMessage: true, apiVersion: 1, type: 'streamlit:componentReady' }, '*'); } catch (e) { /* 무시 */ }
const wait = ms => new Promise(r => setTimeout(r, ms));
const APP_BASE = name => new URL(EMBED ? `../nb_bridge.nunchibap_${name}/` : `../${name}/`, location.href).href;

// ------------------------------------------------------------------ 속도 (S 설정 · 기본 '느리게')
const SPEEDS = { slow: 1, normal: .7, fast: .45 };
let speedKey = 'slow'; try { speedKey = localStorage.getItem('nunchibap.demo.speed') || 'slow'; } catch (e) { /* 무시 */ }
if (!SPEEDS[speedKey]) speedKey = 'slow';
const dur = ms => reduced() ? Math.min(ms, 200) : ms * SPEEDS[speedKey];

// ------------------------------------------------------------------ 상태 (서버 data/state.json 대신 · 이 탭 메모리에만)
let i = 0, now = T('07:10'), runId = 0, started = false, rev = 1;
let S = clone(D.state);
const frames = { student: $('app-student'), admin: $('app-admin') }, ready = { student: false, admin: false };
const W = n => frames[n].contentWindow, doc = n => { try { return W(n).document; } catch (e) { return null; } };
const CANCEL = Symbol('cancel');
const alive = id => { if (id !== runId) throw CANCEL; };
const pause = async (ms, id) => { await wait(dur(ms)); alive(id); };

// 앱과 같은 계산을 바깥에서도 쓴다(카드·설명 판의 숫자). 저장은 하지 않는다.
function calc(state, ai) { NB.setPersist(() => {}); NB.hydrate(state); NB.setAI(ai || null); return NB; }
const aiFor = ms => ms < T(S.settings.deadline) ? D.ai : D.ai_next;

// 실제 앱에 보내는 자료 (nb_bridge.mount 가 보내던 것과 같은 모양)
function send(n, ack) {
  if (!ready[n]) return;
  try { W(n).__demo?.setNow(now); } catch (e) { /* 무시 */ }
  W(n).postMessage({ type: 'streamlit:render', args: { state: clone(S), rev, view: n, ai: aiFor(now), ack: ack || null } }, '*');
}
function push() { rev++; S._rev = rev; send('student'); send('admin'); }
// 화면에서 바뀐 묶음(patch)을 서버처럼 합친다 (nb_bridge.apply_patch 와 같은 규칙)
function applyPatch(p) {
  Object.keys(p || {}).forEach(k => {
    if (!(k in D.state)) return;
    if (k === 'settings' && p[k] && typeof p[k] === 'object') S.settings = { ...S.settings, ...p[k] }; else S[k] = p[k];
  });
}
let onPatch = null;
window.DEMO_HOST = { now: () => now, key: e => key(e) };
window.addEventListener('message', e => {
  const n = e.source === W('student') ? 'student' : e.source === W('admin') ? 'admin' : null;
  if (!n || !e.data?.isStreamlitMessage) return;
  if (e.data.type === 'streamlit:componentReady') { ready[n] = true; injectStyle(n); watchHints(n); send(n); if (!started && ready.student && ready.admin) { started = true; setTimeout(() => go(0), 300); } }
  if (e.data.type === 'streamlit:setComponentValue') {
    const v = e.data.value || {};
    if (v.patch && Object.keys(v.patch).length) applyPatch(v.patch);
    rev++; S._rev = rev; send(n, v.nonce); send(n === 'student' ? 'admin' : 'student');
    const f = onPatch; f && f(n, v);
  }
});

// ------------------------------------------------------------------ 시계
function setClock() { $('clock').textContent = hhmm(now); drawBig(); }
function drawBig() {
  const b = $('bigclock'); if (!b || b.hidden) return;
  const [h, m] = hhmm(now).split(':').map(Number);
  $('bc-time').textContent = hhmm(now);
  $('bc-min').setAttribute('transform', `rotate(${m * 6} 32 32)`); $('bc-hour').setAttribute('transform', `rotate(${(h % 12) * 30 + m * .5} 32 32)`);
}
function showBig(on) {
  const b = $('bigclock');
  if (on) { b.hidden = false; b.classList.remove('out'); drawBig(); return; }
  if (b.hidden) return; b.classList.add('out');
  const c = $('clock'); c.classList.remove('land'); void c.offsetWidth; c.classList.add('land');
  setTimeout(() => { if (b.classList.contains('out')) b.hidden = true; }, 260);
}
// 시계를 to 까지 흘린다(ease-in-out). 분이 바뀔 때마다 앱에 다시 보낸다(교실 배정표의 'N분 뒤'가 줄어든다).
function tween(to, ms, id) {
  return new Promise(res => {
    const from = now; ms = dur(ms);
    if (from === to || ms <= 1) { now = to; setClock(); push(); res(); return; }
    const t0 = performance.now(); let last = hhmm(now);
    const tick = t => {
      if (id !== runId) { res(); return; }
      const p = Math.min(1, (t - t0) / ms), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      now = p < 1 ? Math.round((from + (to - from) * e) / 60000) * 60000 : to; setClock();
      if (hhmm(now) !== last) { last = hhmm(now); push(); }
      if (p < 1) requestAnimationFrame(tick); else res();
    };
    requestAnimationFrame(tick);
  });
}
async function setTime(hm, id) { now = T(hm); setClock(); push(); await wait(60); alive(id); }

// ------------------------------------------------------------------ 앱 화면 위 맥박 표시 · 누름 기다리기
function injectStyle(n) {
  const d = doc(n); if (!d || d.getElementById('demo-style')) return;
  const st = d.createElement('style'); st.id = 'demo-style';
  st.textContent = `@keyframes demoPulse{0%{box-shadow:0 0 0 3px #FFE14D,0 0 0 5px #111}70%{box-shadow:0 0 0 12px rgba(255,225,77,0),0 0 0 16px rgba(17,17,17,0)}100%{box-shadow:0 0 0 3px #FFE14D,0 0 0 5px #111}}
  .demo-hint{animation:demoPulse 1.4s cubic-bezier(.23,1,.32,1) infinite!important;cursor:pointer;position:relative;z-index:3}
  .demo-mark{outline:4px solid #FFE14D!important;outline-offset:2px;box-shadow:0 0 0 7px #111!important;position:relative;z-index:3}
  @media (prefers-reduced-motion:reduce){.demo-hint{animation:none!important;box-shadow:0 0 0 3px #FFE14D,0 0 0 5px #111}}
  /* 시연에 쓰지 않는 요소: 관리자 → 학생 앱 링크, 가입 화면의 예시 단추 */
  .side-link,[data-act="nav"],[data-act="toStudent"]{pointer-events:none}`;
  d.head.appendChild(st);
}
// 앱은 그릴 때마다 화면을 새로 만든다. 그래서 선택자로 기억해 두었다가 다시 그려질 때마다 표시를 다시 얹고(MutationObserver),
// 누르는 건 문서에서 먼저 받는다(pointerdown, 캡처 단계).
let hintF = null, hintSel = null, hintCb = null, markF = null, markSel = null;
function applyHint() {
  ['student', 'admin'].forEach(n => {
    const d = doc(n); if (!d) return;
    d.querySelectorAll('.demo-hint').forEach(x => { if (n !== hintF || !x.matches(hintSel)) x.classList.remove('demo-hint'); });
    d.querySelectorAll('.demo-mark').forEach(x => { if (n !== markF || !(typeof markSel === 'string' ? x.matches(markSel) : x === markSel(d))) x.classList.remove('demo-mark'); });
    if (n === hintF && hintSel) { const el = d.querySelector(hintSel); if (el) el.classList.add('demo-hint'); }
    if (n === markF && markSel) { const el = typeof markSel === 'string' ? d.querySelector(markSel) : markSel(d); if (el) el.classList.add('demo-mark'); }
  });
}
const watched = {};
function watchHints(n) {
  const d = doc(n); if (!d || watched[n] === d) return; watched[n] = d;
  let raf = 0; new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; applyHint(); }); }).observe(d.body, { childList: true, subtree: true });
  d.addEventListener('pointerdown', e => {
    if (n !== hintF || !hintSel) return; const t = e.target.closest?.(hintSel); if (!t || t.disabled) return;
    const cb = hintCb; hint(null); cb && setTimeout(cb, 0);
  }, true);
}
function hint(f, sel, cb) { hintF = f || null; hintSel = sel || null; hintCb = cb || null; applyHint(); }
function mark(f, sel) { markF = f || null; markSel = sel || null; applyHint(); }
// 앱 화면의 sel 을 누를 때까지 기다린다(누름은 앱에도 그대로 간다)
function tapApp(f, sel, id) { return new Promise(res => hint(f, sel, () => res())).then(() => alive(id)); }
async function appEl(f, sel, id, ok = () => true) { for (;;) { const el = typeof sel === 'string' ? doc(f)?.querySelector(sel) : sel(doc(f)); if (el && ok(el)) return el; await wait(120); alive(id); } }
function clickApp(f, sel) { const el = doc(f)?.querySelector(sel); if (el) el.click(); return !!el; }
function studentHome() { clickApp('student', '[data-act="recClose"]'); clickApp('student', '[data-act="go"][data-arg="home"]'); }
function adminTab(tab) { clickApp('admin', `[data-act="tab"][data-arg="${tab}"]`); }
const ourRow = d => d && [...d.querySelectorAll('.brow')].find(x => x.textContent.includes('우리 팀'));

// ------------------------------------------------------------------ 흐름 (위쪽 띠)
const FLOW = [['light'], ['book'], ['ai', 'queue'], ['board'], ['fb'], ['ai', 'queue']];
function updateFlow() {
  const cur = new Set(FLOW[i]), seen = new Set(FLOW.slice(0, i).flat());
  document.querySelectorAll('#flow [data-node]').forEach(n => { const k = n.dataset.node; n.className = cur.has(k) ? 'cur' : seen.has(k) ? 'seen' : ''; });
}
// 피드백 → AI 예측 으로 돌아가는 점선 고리 (글자 위치를 재서 그린다)
function drawBack() {
  const f = $('flow'), fb = f.querySelector('[data-node=fb]'), ai = f.querySelector('[data-node=ai]');
  const r0 = f.getBoundingClientRect(), a = fb.getBoundingClientRect(), b = ai.getBoundingClientRect();
  const x1 = a.left + a.width / 2 - r0.left, x2 = b.left + b.width / 2 - r0.left, y0 = a.bottom - r0.top + 3, y1 = y0 + 13;
  const svg = f.querySelector('.back'); svg.setAttribute('width', r0.width); svg.setAttribute('height', r0.height);
  svg.querySelector('path').setAttribute('d', `M${x1} ${y0}V${y1}H${x2}V${y0 + 2}M${x2 - 4} ${y0 + 6}l4 -4 4 4`);
  const l = f.querySelector('.learn-label'); l.style.left = ((x1 + x2) / 2) + 'px'; l.style.top = (y1 - 7) + 'px';
}
function learnFlow() { const f = $('flow'); f.classList.remove('learn'); void f.offsetWidth; f.classList.add('learn'); }

// ------------------------------------------------------------------ 무대: 학생 폰 / 관리자 웹
let showing = 'student';
function show(n) { showing = n; $('stage').classList.toggle('on-admin', n === 'admin'); frames.admin.hidden = n !== 'admin'; }

// ------------------------------------------------------------------ 안내 카드
// o = {step, big, small, act:{text}|{button,onClick}|{watch}, target:{f,app}|{f,find}|{el}, side:'right'|'left'|'below'|'above'}
let card = null, cardTimer = null, cardFn = null;
function showCard(o) {
  const el = $('card'); card = o; cardFn = o.act?.onClick || null;
  $('c-step').textContent = o.step || '';
  $('c-big').innerHTML = o.big || ''; $('c-small').innerHTML = o.small || ''; $('c-small').hidden = !o.small;
  const a = $('c-act'); a.hidden = !o.act; a.className = 'c-act' + (o.act?.button ? ' has-btn' : '');
  if (o.act?.button) a.innerHTML = `<button type="button" class="go">${esc(o.act.button)} ▸</button>`;
  else if (o.act?.text) a.innerHTML = `<svg viewBox="0 0 22 22" aria-hidden="true"><rect x="2" y="2" width="18" height="18" fill="#FFE14D" stroke="#111" stroke-width="2"/><rect x="7" y="7" width="8" height="8" fill="#111"/></svg>${esc(o.act.text)}`;
  else if (o.act?.watch) a.innerHTML = `<span class="watch">${esc(o.act.watch)}</span>`;
  const b = a.querySelector('button'); if (b) b.onclick = () => { const f = cardFn; cardFn = null; f && f(); };
  const body = $('c-body'); body.classList.remove('swap'); void body.offsetWidth; body.classList.add('swap');
  if (el.hidden) { el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); placeCard(true); } else placeCard(false);
  clearInterval(cardTimer); cardTimer = setInterval(() => placeCard(false), 200);
}
function hideCard() { clearInterval(cardTimer); card = null; cardFn = null; $('card').hidden = true; }
function targetRect(t) {
  if (!t) return null; const s = $('stage').getBoundingClientRect();
  if (t.app || t.find) {
    const d = doc(t.f); const e = d && (t.find ? t.find(d) : d.querySelector(t.app)); if (!e) return null;
    const b = e.getBoundingClientRect(), fr = frames[t.f].getBoundingClientRect(); if (!b.width && !b.height) return null;
    const top = Math.max(b.top, 0), bottom = Math.min(b.bottom, fr.height);   // 앱 안에서 스크롤로 가려진 부분은 뺀다
    return { left: fr.left - s.left + b.left, top: fr.top - s.top + top, right: fr.left - s.left + b.right, bottom: fr.top - s.top + Math.max(top + 4, bottom) };
  }
  if (t.el) { const e = $(t.el); if (!e || e.hidden) return null; const b = e.getBoundingClientRect(); return { left: b.left - s.left, top: b.top - s.top, right: b.right - s.left, bottom: b.bottom - s.top }; }
  return null;
}
function placeCard(first) {
  if (!card) return; const el = $('card'), st = $('stage');
  const Wd = st.clientWidth, Hd = st.clientHeight, cw = el.offsetWidth, ch = el.offsetHeight, G = 16, r = targetRect(card.target);
  let side = r ? card.side || 'right' : 'none', x, y, tail = 0;
  if (!r) {   // 가리킬 곳이 없으면 폰 오른쪽 가운데(관리자 화면이면 가운데)
    const p = $('phone').getBoundingClientRect(), s = st.getBoundingClientRect();
    x = showing === 'student' && !$('phone').hidden ? p.right - s.left + 48 : (Wd - cw) / 2; y = (Hd - ch) / 2;
  } else {
    const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    const ph = card.target.f === 'student' && !$('phone').hidden ? $('phone').getBoundingClientRect().right - st.getBoundingClientRect().left : -1;
    if (side === 'right') { x = Math.max(r.right, ph + 8) + 20; if (x + cw > Wd - G) side = 'left'; }
    if (side === 'left') { x = r.left - 20 - cw; if (x < G) { side = 'below'; } }
    if (side === 'right' || side === 'left') y = card.dy != null ? r.top + card.dy : cy - ch / 2;
    if (side === 'below') { x = cx - 60; y = r.bottom + 20; if (y + ch > Hd - G) side = 'above'; }
    if (side === 'above') { x = cx - 60; y = r.top - 20 - ch; }
    x = Math.max(G, Math.min(Wd - cw - G, x)); y = Math.max(G, Math.min(Hd - ch - G, y));
    tail = side === 'below' || side === 'above' ? Math.max(22, Math.min(cw - 22, cx - x)) : Math.max(22, Math.min(ch - 22, cy - y));
  }
  el.dataset.side = side; el.style.setProperty('--tail', tail + 'px');
  el.classList.toggle('moving', !first);
  el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
}
window.addEventListener('resize', () => { placeCard(true); drawBack(); });

// ------------------------------------------------------------------ 설명 판
function showOver(html) { const o = $('over'); o.innerHTML = html; o.hidden = false; o.style.animation = 'none'; void o.offsetWidth; o.style.animation = ''; }
function stopOver() { $('over').hidden = true; $('over').innerHTML = ''; }

// ------------------------------------------------------------------ 장면 사이의 상태
// 장면을 건너뛰거나 되돌아가면, 그 장면이 시작할 때의 상태를 앱과 같은 계산으로 다시 만든다.
const PICK = '12:20';
function bookRec(st) {   // 장면 2: 12:20(꽉 참) → 추천 1순위 수락 (학생 앱 'choose' 와 같은 계산)
  const N = calc(st, D.ai), top = N.recommend(DAY, PICK)[0]; if (!top) return;
  N.book(DAY, top.time, '추천 수락'); st.recLog.push({ date: N.dateKey(DAY), from: PICK, to: top.time, accepted: true }); st.user.points = (st.user.points || 0) + top.pt;
}
function sendFb(st) {    // 장면 5: 하교 후 기록 (학생 앱 'sendfb' 와 같은 계산)
  const N = calc(st, D.ai);
  N.sendFeedback(DAY, { ate: '예', timing: '예약대로', bucket: '0~3분', present: st.team.members.map(m => m.name) });
}
const booked = st => st.recLog.some(r => r.date === D.day && r.accepted);
const fbDone = st => st.feedback.some(f => f.date === D.day);
function stateFor(n) { const st = clone(D.state); if (n >= 2) bookRec(st); if (n >= 5) sendFb(st); return st; }
function ensure(n) { if (n >= 2 && !booked(S)) bookRec(S); if (n >= 5 && !fbDone(S)) sendFb(S); }

// ------------------------------------------------------------------ 장면
const SCENES = [
  { name: '혼잡 미리 보기', run: sceneLight },
  { name: '예약 · 추천', run: sceneBook },
  { name: 'AI 예측', run: sceneAI },
  { name: '교실 배정표', run: sceneBoard },
  { name: '하교 후 기록', run: sceneFeedback },
  { name: '다시 보정', run: sceneLoop },
];
function go(n) {
  n = Math.max(0, Math.min(SCENES.length - 1, n));
  const id = ++runId;
  if (n <= i || n > i + 1) { S = stateFor(n); } else ensure(n);
  i = n;
  $('scene-name').textContent = SCENES[i].name; $('count').textContent = `${i + 1} / ${SCENES.length}`;
  stopOver(); hint(null); mark(null); hideCard(); $('bigclock').hidden = true; $('phone').hidden = false; updateFlow(); $('flow').classList.remove('learn'); onPatch = null;
  SCENES[i].run(id).catch(e => { if (e !== CANCEL) console.error(e); });
}
const next = () => go(i + 1);

// 장면 1 · 등교 전 07:10 — 오늘 혼잡(신호등)과 정기 예약
// 카드 문구 규칙: 문장으로 끝내지 않는다 · 작은 줄은 제목에 없는 새 정보 하나만
async function sceneLight(id) {
  show('student'); await setTime('07:10', id); studentHome();
  await appEl('student', '.hcell', id);
  const N = calc(clone(S), D.ai), b = N.currentBooking(DAY), rows = N.queue(DAY), br = b && N.slotRow(rows, b.slot);
  const full = rows.filter(r => r.kind === 'b').map(r => r.time);
  await new Promise(res => showCard({ big: `${M}월 ${DD}일 ${WD[DAY.getDay()]}요일<br>2학년 3반 박유건 팀의 하루`, small: '실제 앱 화면 · 시연용 하루 (서버에 저장 안 함)',
    act: { button: '07:10 등교 전', onClick: res } }));
  alive(id);
  mark('student', '.hcell:nth-child(3)');
  showCard({ step: '1 / 2', big: `오늘 예상 혼잡`, small: `${full.join(' · ')} ${lv('b')} · 나머지는 ${lv('m')} ${lv('f')}`, target: { f: 'student', app: '.hcell:nth-child(3)' }, side: 'right' });
  await pause(3200, id);
  mark('student', '.postit');
  showCard({ step: '2 / 2', big: `정기 예약 <span class="mono">${b ? b.slot : '—'}</span> · 대기 약 ${br ? br.wait : 0}분`, small: `매주 ${WD[DAY.getDay()]}요일 자동 · 팀 ${N.teamCount()}명`,
    act: { button: '오늘만 12:20으로', onClick: next }, target: { f: 'student', app: '.postit' }, side: 'right' });
}

// 장면 2 · 07:12 — 꽉 찬 칸을 고르면 덜 붐비는 칸 추천 → 수락
async function sceneBook(id) {
  show('student'); await setTime('07:12', id); studentHome();
  await appEl('student', '[data-act="go"][data-arg="reserve"]', id);
  const N = calc(clone(S), D.ai), rows = N.queue(DAY, { booking: null }), p = N.slotRow(rows, PICK), recs = N.recommend(DAY, PICK), top = recs[0];
  showCard({ step: '1 / 4', big: '‘오늘만 바꾸기’', small: '친구들과 12:20에 먹고 싶을 때', act: { text: '클릭' }, target: { f: 'student', app: '[data-act="go"][data-arg="reserve"]' }, side: 'right' });
  await pause(300, id); await tapApp('student', '[data-act="go"][data-arg="reserve"]', id);
  const pickSel = `[data-act="pick"][data-arg="${PICK}"]`;
  await appEl('student', pickSel, id); await pause(500, id);
  showCard({ step: '2 / 4', big: `<span class="mono">${PICK}</span> ${lv(p.kind)}`, small: `예상 대기 <b>${p.wait}분</b> · 남은 자리 <b>${p.left}</b>`, act: { text: '클릭' }, target: { f: 'student', app: pickSel }, side: 'right' });
  await tapApp('student', pickSel, id);
  await appEl('student', '[data-act="rec"]', id);
  showCard({ step: '3 / 4', big: '덜 붐비는 시간 추천', small: `팀 ${N.teamCount()}명이 다 들어가는 칸 · 대기 짧고 가까운 순`, act: { text: '클릭' }, target: { f: 'student', app: '[data-act="rec"]' }, side: 'right' });
  await tapApp('student', '[data-act="rec"]', id);
  if (!top) { showCard({ big: '들어갈 칸 없음 · 대기 명단', act: { button: 'AI 예측', onClick: next } }); return; }
  const chooseSel = `[data-act="choose"][data-arg="${top.time}"]`;
  await appEl('student', chooseSel, id); await pause(900, id);
  showCard({ step: '4 / 4', big: `<span class="mono">${top.time}</span> · 대기 ${top.wait}분`, small: `<b>${Math.max(0, p.wait - top.wait)}분</b> 덜 기다림 · <b>+${top.pt}P</b>`, act: { text: '클릭' }, target: { f: 'student', app: chooseSel }, side: 'right' });
  await tapApp('student', chooseSel, id);
  await appEl('student', '.stamp', id); await pause(1300, id);
  const got = calc(clone(S), D.ai).currentBooking(DAY);
  showCard({ big: `<span class="mono">${got ? got.slot : top.time}</span> 예약 확정`, small: `팀 ${N.teamCount()}명 함께 · 교실 화면에도 표시`, act: { button: 'AI 예측 보기', onClick: next }, target: { f: 'student', app: '.stamp' }, side: 'right' });
}

// 장면 3 · 07:25 — AI ① 칸별 인원 예측 → 대기 계산 → 관리자 대시보드의 피크 예고
async function sceneAI(id) {
  show('admin'); await setTime('07:25', id); adminTab('dash');
  const N = calc(clone(S), D.ai), rows = N.queue(DAY), cap = N.capacity(), rate = S.settings.mu * S.settings.lines;
  const mx = Math.max(cap + 10, ...rows.map(r => r.pred)) * 1.4, m = D.model;
  const hot = rows.reduce((a, r) => (r.carry > a.carry ? r : a), rows[0]);
  const row = (r, k) => `<div class="r" data-k="${k}"><span class="t">${r.time}</span><span class="bars"><i class="res" data-w="${r.arrivals / mx * 100}"></i><i class="pr" data-w="${r.pred / mx * 100}"></i><span class="cap" style="left:${cap / mx * 100}%"></span><b style="left:calc(${r.pred / mx * 100}% + 8px)">${r.arrivals} → ${r.pred}</b></span><span class="w">${r.wait}분</span><span class="k">${lv(r.kind)}</span></div>`;
  const imp = (m?.importance || []), top = imp[0]?.[1] || 1;
  showOver(`<div class="label">AI ① 칸별 인원 예측 · ${M}.${DD} ${WD[DAY.getDay()]} · ${esc(S.settings.menu.name)}</div>
    <h1>예약한 인원 → 실제로 올 인원 → 대기 시간</h1><div class="rule"></div>
    <div class="pred"><div class="ptab"><div class="hd"><span>시간</span><span>예약 → AI 예측 (예약 안 한 학생 포함)</span><span>대기</span><span>혼잡</span></div>${rows.map(row).join('')}
      <div class="lg"><span><i style="background:#111"></i>예약</span><span><i style="border:2px solid #111;background:var(--stripe)"></i>AI 예측</span><span><i style="border-left:2px dashed #B42318;width:2px"></i>칸 정원 ${cap}명</span></div></div>
     <div class="why">
      <section id="w1"><h2>대기 시간 계산</h2><div class="f">대기 = (앞 칸에서 남은 줄 + 이 칸 예측) ÷ <b>${rate.toFixed(1)}명/분</b></div><div class="muted" style="margin-top:6px">배식 속도 ${S.settings.mu}명/분 × 라인 ${S.settings.lines}개 · 정원 = 속도 × 라인 × 5분 × ${S.settings.factor}</div></section>
      ${m ? `<section id="w2"><h2>AI가 보는 것</h2><div class="imp">${imp.map(([k, v]) => `<span>${esc(k)}</span><span class="tr"><i data-w="${Math.max(3, v / top * 100)}"></i></span>`).join('')}</div></section>
      <section id="w3"><h2>칸별 인원 오차 (명)</h2><div class="mae"><s>${m.mae_base.toFixed(1)}</s><span>기본 통계 →</span><b>${m.mae_ai.toFixed(1)}</b><span>AI</span><em>${Math.round(m.gain * 100)}% 줄어듦</em></div><div class="muted" style="margin-top:6px">${esc(m.source)} ${m.days}일로 학습 · 기본 통계보다 나을 때만 AI로 교체</div></section>` : ''}
     </div></div>`);
  const over = $('over');
  showCard({ step: '1 / 3', big: '예약 수 → AI 예측', small: '메뉴·요일·학사 일정까지 보고 예약 안 한 학생까지 예측', target: { el: 'over' }, side: 'left', dy: 40 });
  await pause(500, id);
  const rs = [...over.querySelectorAll('.r')];
  for (const r of rs) {
    r.classList.add('in'); r.querySelectorAll('[data-w]').forEach(x => x.style.width = x.dataset.w + '%');
    await pause(330, id); r.classList.add('done');
  }
  await pause(800, id);
  over.querySelector('#w1').classList.add('in');
  const hr = rs[rows.indexOf(hot)]; hr && hr.classList.add('hot');
  showCard({ step: '2 / 3', big: `<span class="mono">${hot.time}</span> · 예측 ${hot.pred}명 ${lv(hot.kind)}`, small: `정원 ${cap}명 초과 → 대기 <b>${hot.wait}분</b> · 남은 줄 <b>${Math.round(hot.carry)}명</b>은 다음 칸으로`, target: { el: 'over' }, side: 'left', dy: 40 });
  await pause(3400, id);
  if (m) {
    over.querySelector('#w2').classList.add('in'); over.querySelectorAll('.imp [data-w]').forEach(x => x.style.width = x.dataset.w + '%');
    await pause(900, id); over.querySelector('#w3').classList.add('in');
    showCard({ step: '3 / 3', big: `AI가 보는 것 1위 · ${esc(imp[0][0])}`, small: `칸별 인원 오차 <b>${m.mae_base.toFixed(1)} → ${m.mae_ai.toFixed(1)}명</b> (시뮬레이션 기준)`, target: { el: 'over' }, side: 'left', dy: 40 });
    await pause(3000, id);
  }
  await new Promise(res => showCard({ step: '3 / 3', big: '같은 예측이 관리자 화면으로', small: '07:30 예약 마감 · 08:00 예측 확정', act: { button: '관리자 화면', onClick: res }, target: { el: 'over' }, side: 'left', dy: 40 }));
  alive(id); stopOver(); hideCard(); push();
  const peak = rows.reduce((a, r) => (r.arrivals > a.arrivals ? r : a), rows[0]);
  const chartSel = '.dashgrid > .card', postSel = '.dashside .postit';
  await appEl('admin', chartSel, id); await pause(500, id);
  mark('admin', chartSel);
  showCard({ big: '영양교사 대시보드', small: '검정 = 예약 · 빗금 = AI 예측 · 빨간 점선 = 정원', target: { f: 'admin', app: chartSel }, side: 'below' });
  await pause(3200, id);
  mark('admin', postSel);
  const pi = rows.indexOf(peak), pe = rows[Math.min(rows.length - 1, pi + 1)];
  showCard({ big: `피크 예고 <span class="mono">${peak.time}~${pe.time}</span>`, small: `라인 ${S.settings.lines}개 모두 배식 준비`, act: { button: '점심시간', onClick: next }, target: { f: 'admin', app: postSel }, side: 'below' });
}

// 장면 4 · 12:00 → 12:10 — 휴대폰을 낸 뒤에는 교실 전자칠판이 '지금 갈 팀'을 알려 준다
async function sceneBoard(id) {
  show('admin'); await setTime('12:00', id); adminTab('board');
  await appEl('admin', '[data-act="kiosk"]', id); clickApp('admin', '[data-act="kiosk"]');
  const row = await appEl('admin', ourRow, id); await pause(600, id);
  const mine = calc(clone(S), D.ai).currentBooking(DAY), at = mine ? mine.slot : '12:10';
  mark('admin', ourRow);
  await new Promise(res => showCard({ big: '2학년 3반 전자칠판', small: '휴대폰 수거 학교 · 점심 전 교실 화면으로 안내', act: { button: `${at}으로`, onClick: res }, target: { f: 'admin', find: ourRow }, side: 'below' }));
  alive(id); hideCard(); mark(null);
  showBig(true);
  try { await tween(T(at), 3200, id); } finally { showBig(false); }
  alive(id); await pause(500, id);
  mark('admin', ourRow);
  const NQ = calc(clone(S), D.ai), rr = NQ.slotRow(NQ.queue(DAY), at);
  showCard({ big: `<span class="mono">${at}</span> · 우리 팀 차례`, small: `‘지금 가세요’ · 예상 대기 <b>${rr ? rr.wait : 0}분</b>`, act: { button: '하교 후 기록', onClick: next }, target: { f: 'admin', find: ourRow }, side: 'below' });
}

// 장면 5 · 16:35 — 하교 후 피드백 (30초 · 3번만 눌러도 됨)
async function sceneFeedback(id) {
  show('student'); await setTime('16:35', id); studentHome();
  const fbSel = '[data-act="go"][data-arg="feedback"]';
  await appEl('student', fbSel, id);
  showCard({ step: '1 / 3', big: '하교 후 기록', small: '휴대폰 돌려받은 뒤 · 30초', act: { text: '클릭' }, target: { f: 'student', app: fbSel }, side: 'right' });
  await pause(300, id); await tapApp('student', fbSel, id);
  const bSel = '[data-act="fb"][data-arg="0~3분"]';
  await appEl('student', bSel, id); await pause(400, id);
  const before = calc(clone(S), D.ai), rows = before.queue(DAY), b = before.currentBooking(DAY), exp = b ? before.slotRow(rows, b.slot).wait : 0;
  showCard({ step: '2 / 3', big: '줄 선 시간 ‘0~3분’', small: `예측은 <b>${exp}분</b> · 실제와 비교해 배식 속도 보정`, act: { text: '클릭' }, target: { f: 'student', app: bSel }, side: 'right' });
  await tapApp('student', bSel, id);
  await appEl('student', '[data-act="sendfb"]', id);
  const mu0 = S.settings.mu;
  const sent = new Promise(res => { onPatch = () => { if (fbDone(S)) { onPatch = null; res(); } }; });
  showCard({ step: '3 / 3', big: '‘보내기’', small: '팀 대표가 팀 대신 응답 · 안 온 팀원은 빼기', act: { text: '클릭' }, target: { f: 'student', app: '[data-act="sendfb"]' }, side: 'right' });
  await tapApp('student', '[data-act="sendfb"]', id);
  await sent; alive(id); await pause(900, id);
  showCard({ big: '응답 완료 · +5P', small: `배식 속도 <b>${mu0} → ${S.settings.mu}명/분</b>`, act: { button: '다시 보정', onClick: next } });
}

// 장면 6 · 22:00 — 피드백 → 배식 속도 보정 → 내일 예측 다시 계산 (+ AI ① 다시 학습) → 마무리
async function sceneLoop(id) {
  show('student'); $('phone').hidden = true; await setTime('22:00', id);
  const f = S.feedback.find(x => x.date === D.day) || {}, h = (S.settings.muHistory || []).find(x => x.date === D.day);
  const mu0 = h ? h.from : S.settings.mu, mu1 = S.settings.mu;
  const st0 = clone(S); st0.settings.mu = mu0;
  const N0 = calc(clone(st0), D.ai_next), cap0 = N0.capacity(), r0 = N0.queue(NEXT, { booking: null });
  const N1 = calc(clone(S), D.ai_next), cap1 = N1.capacity(), r1 = N1.queue(NEXT, { booking: null });
  const est = h ? Math.max(3, Math.min(12, mu0 * (f.expected / f.wait))) : mu1;
  const cells = (rows, other) => rows.map((r, k) => `<span class="c ${r.kind}${other && other[k].kind !== r.kind ? ' chg' : ''}"><em>${r.time.slice(3)}</em>${r.wait}분</span>`).join('');
  const step = dur(800);
  showOver(`<div class="label">오늘 피드백 → 내일 예측 · 매일 밤 자동</div><h1>쓸수록 우리 학교에 맞춰진다</h1><div class="rule"></div>
    <ol class="loop" style="--step:${step}ms">
     <li style="animation-delay:${step * 0}ms"><i class="n">01</i><b>피드백</b><span class="v">${esc(f.bucket || '—')}</span><span>예측 ${f.expected ?? '—'}분 · ${esc(f.slot || '')} 예약 팀 응답</span></li>
     <li style="animation-delay:${step * 1}ms"><i class="n">02</i><b>배식 속도</b><span class="v"><s>${mu0}</s> → ${mu1}</span><span>명/분/라인 · 0.8 × 어제 + 0.2 × 오늘 추정 ${est.toFixed(2)}</span></li>
     <li style="animation-delay:${step * 2}ms"><i class="n">03</i><b>칸 정원</b><span class="v"><s>${cap0}</s> → ${cap1}명</span><span>5분 칸 하나에 받을 수 있는 인원</span></li>
    </ol>
    <div class="tmr" id="tmr" style="animation-delay:${step * 3.2}ms"><h2>내일 ${NM}.${ND} ${WD[NEXT.getDay()]} 예상 대기 · AI ① 예측 위에 다시 계산</h2>
     <div class="row"><span>보정 전</span>${cells(r0)}</div><div class="row"><span>보정 후</span>${cells(r1, r0)}</div></div>
    <div class="foot" id="ofoot" style="opacity:0;transition:opacity .4s ease">피드백이 쌓이면 AI ①도 다시 학습 · 기본 통계보다 나을 때만 교체${D.model ? ` (지금: ${D.model.days}일 · 오차 ${D.model.mae_base.toFixed(1)} → ${D.model.mae_ai.toFixed(1)}명, 시뮬레이션)` : ''}</div>`);
  learnFlow();
  showCard({ step: '1 / 2', big: '피드백 → 배식 속도 보정', small: `<b>${mu0} → ${mu1}명/분</b> · 정원 <b>${cap0} → ${cap1}명</b>`, target: { el: 'over' }, side: 'left', dy: 40 });
  await pause(800 * 3.2 + 1600, id);
  $('ofoot').style.opacity = 1;
  const changed = r1.filter((r, k) => r.wait !== r0[k].wait || r.kind !== r0[k].kind).length;
  await new Promise(res => showCard({ step: '2 / 2', big: `내일 예측 다시 계산`, small: changed ? `${changed}개 칸의 대기·혼잡이 바뀜` : '바뀐 칸 없음', act: { button: '마무리', onClick: res }, target: { el: 'over' }, side: 'left', dy: 40 }));
  alive(id); hideCard();
  const o = $('over');
  o.querySelector('#ofoot')?.remove();
  o.classList.add('wide');
  o.insertAdjacentHTML('beforeend', `<div class="closing"><img src="qr.svg" alt="https://nunchibap.streamlit.app QR"><p>줄 서는 시간을 친구와 보내는 시간으로<small>눈치밥 · 마송고등학교 2조</small><b>nunchibap.streamlit.app</b></p>
    <svg class="bowl" width="120" height="90" viewBox="0 0 128 96" aria-hidden="true"><path d="M14 30 H114 L102 78 H26 Z" fill="#FFF" stroke="#111" stroke-width="4"/><path d="M22 30 C30 10, 98 10, 106 30" fill="#FFF" stroke="#111" stroke-width="4"/><rect x="38" y="80" width="52" height="12" fill="#111"/><path d="M40 54 L50 42 L60 54" fill="none" stroke="#111" stroke-width="6"/><path d="M70 54 L80 42 L90 54" fill="none" stroke="#111" stroke-width="6"/><rect x="44" y="62" width="40" height="8" fill="#FFE14D"/><rect x="22" y="56" width="10" height="5" fill="#FFB8A8"/><rect x="96" y="56" width="10" height="5" fill="#FFB8A8"/></svg></div>`);
}

// ------------------------------------------------------------------ 키보드 (발표 리모컨: → ← PageDown PageUp)
function key(e) {
  if (e.altKey || e.ctrlKey || e.metaKey) return false;
  const k = e.key;
  if (k === 'ArrowRight' || k === 'PageDown' || k === ' ') { if (cardFn) { const f = cardFn; cardFn = null; f(); } else if (hintSel) { const f = hintF, sel = hintSel, cb = hintCb; hint(null); clickApp(f, sel); cb && setTimeout(cb, 0); } return true; }
  if (k === 'ArrowLeft' || k === 'PageUp') { go(i - 1); return true; }
  if (/^[1-6]$/.test(k)) { go(+k - 1); return true; }
  if (k === 's' || k === 'S') { $('setup').hidden = !$('setup').hidden; return true; }
  if (k === 'Escape') { $('setup').hidden = true; return true; }
  return false;
}
window.addEventListener('keydown', e => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (key(e)) e.preventDefault(); });
// 배포본: 발표 리모컨 키가 바깥 Streamlit 화면으로 가도 시연이 받는다(같은 주소라 바깥 창에 귀를 달 수 있다)
if (EMBED && FRAMED) try { window.parent.addEventListener('keydown', e => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (key(e)) e.preventDefault(); }); } catch (e) { /* 다른 주소면 무시 */ }

$('setup').addEventListener('click', e => {
  const a = e.target.closest('[data-act]')?.dataset.act;
  if (a === 'restart') { $('setup').hidden = true; i = 0; go(0); }
  if (a === 'popout') window.open(location.href, '_blank');
  const sp = e.target.dataset?.speed; if (sp && SPEEDS[sp]) { speedKey = sp; try { localStorage.setItem('nunchibap.demo.speed', sp); } catch (err) { /* 무시 */ } markSpeed(); }
});
function markSpeed() { document.querySelectorAll('#setup [data-speed]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.speed === speedKey))); }
markSpeed();

// ------------------------------------------------------------------ 실제 앱 화면 불러오기 (앱 코드는 그대로, 앞에 shim.js 만 끼운다)
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
(async () => {
  await loadScript(APP_BASE('student') + 'nb-core.js');   // 바깥 계산도 앱과 같은 파일로
  for (const n of ['student', 'admin']) {
    const base = APP_BASE(n);
    const html = await (await fetch(base + 'index.html', { cache: 'no-store' })).text();
    frames[n].srcdoc = html.replace('<head>', `<head><base href="${base}"><script src="${new URL('shim.js?v=1', location.href).href}"><\/script>`);
  }
})();
$('brand-day').textContent = `${Y}.${M}.${DD} ${WD[DAY.getDay()]} · 마송고`;
setClock(); $('count').textContent = `1 / ${SCENES.length}`; $('scene-name').textContent = SCENES[0].name;
if (document.fonts?.ready) document.fonts.ready.then(drawBack); drawBack();
window.__demo = { get scene() { return i; }, get cardAction() { return card?.act?.button || null; }, get hint() { return hintSel; }, get state() { return S; } };   // 확인용(읽기만)
})();
