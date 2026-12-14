'use strict';
// 시연용 학교 설정과 계산. 화면(demo.js)과 테스트(tests/test_demo.py → node)가 같이 쓴다.
// 확정: 재학생 수, 학년별 입장 시각, 배식대 수, 점심시간  (2026-12 학교 제공 자료)
// 가상: 급식 이용률, 배식 속도, 학년별 도착 분포, 다른 팀 구성  → 실측값이 오면 VIRTUAL 만 바꾼다
(function (root) {
const SCHOOL = {
  name: '마송고등학교',
  grades: { 3: { students: 200, start: '12:00' }, 2: { students: 157, start: '12:05' }, 1: { students: 209, start: '12:10' } },
  lines: 2, lunchStart: '12:00', lunchEnd: '12:40', recommendUntil: '12:25', slotMin: 5,
};
const VIRTUAL = {
  eatRate: 0.8,                                    // 당일 급식 이용률
  mu: 8.5,                                          // 배식대 한 줄이 1분에 받는 학생 수
  shape: [0.40, 0.26, 0.16, 0.10, 0.05, 0.03, 0, 0], // 입장 시작 칸부터 5분마다 도착하는 비율 (시작 직후에 몰림)
  others: [                                        // 장면 3: 추천을 받아 시간을 옮기는 다른 팀들 (모두 12:10 에서 출발)
    { id: 'o1', name: '2-1 A팀', grade: 2, size: 6, slot: '12:10' }, { id: 'o2', name: '2-4 B팀', grade: 2, size: 6, slot: '12:10' },
    { id: 'o3', name: '3-2 C팀', grade: 3, size: 6, slot: '12:10' }, { id: 'o4', name: '2-6 D팀', grade: 2, size: 6, slot: '12:10' },
    { id: 'o5', name: '3-7 E팀', grade: 3, size: 5, slot: '12:10' }, { id: 'o6', name: '2-2 F팀', grade: 2, size: 5, slot: '12:10' },
    { id: 'o7', name: '3-5 G팀', grade: 3, size: 4, slot: '12:10' }, { id: 'o8', name: '2-8 H팀', grade: 2, size: 4, slot: '12:10' },
  ],
};
const TEAM = { id: 'us', name: '이예니 팀', grade: 2, cls: 3, usual: '12:05',
  members: [{ id: 'yn', name: '이예니', lead: true }, { id: 'jj', name: '주진성' }, { id: 'sa', name: '오수아' }, { id: 'jy', name: '이재영' }, { id: 'yg', name: '박유건' }] };

const mins = t => +t.slice(0, 2) * 60 + +t.slice(3);
const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const SLOTS = []; for (let m = mins(SCHOOL.lunchStart); m < mins(SCHOOL.lunchEnd); m += SCHOOL.slotMin) SLOTS.push(hm(m));
const capacity = () => VIRTUAL.mu * SCHOOL.lines * SCHOOL.slotMin;
const rate = () => VIRTUAL.mu * SCHOOL.lines;

// 학년별 기본 도착(정수, 학년 합이 이용 인원과 정확히 같게 · 최대 잉여법)
function baseArrivals() {
  const out = {};
  for (const g of [3, 2, 1]) {
    const G = SCHOOL.grades[g], n = Math.round(G.students * VIRTUAL.eatRate), i0 = SLOTS.indexOf(G.start);
    const sh = VIRTUAL.shape.slice(0, SLOTS.length - i0), tot = sh.reduce((a, b) => a + b, 0);
    const raw = sh.map(p => p / tot * n), fl = raw.map(Math.floor); let left = n - fl.reduce((a, b) => a + b, 0);
    raw.map((r, k) => [r - fl[k], k]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach(([, k]) => fl[k]++);
    out[g] = SLOTS.map((s, k) => (k >= i0 ? fl[k - i0] : 0));
  }
  return out;
}
// 처음 상태: 기본 도착 안에 이예니 팀(12:05)과 다른 팀들(12:10)이 이미 들어 있다. 팀이 옮기면 원래 칸에서 빼고 새 칸에 더한다.
function initial() {
  return { base: baseArrivals(), groups: [{ id: TEAM.id, grade: TEAM.grade, size: TEAM.members.length, slot: TEAM.usual, home: TEAM.usual }, ...VIRTUAL.others.map(o => ({ ...o, home: o.slot }))],
    absent: [], feedback: [] };
}
const clone = s => JSON.parse(JSON.stringify(s));
const group = (st, id) => st.groups.find(g => g.id === id);
// 학년별 칸 인원 (팀 이동·불참 반영)
function arrivals(st) {
  const a = {}; for (const g of [3, 2, 1]) a[g] = st.base[g].slice();
  for (const gr of st.groups) { const k0 = SLOTS.indexOf(gr.home), k1 = SLOTS.indexOf(gr.slot); a[gr.grade][k0] -= gr.home0 ?? gr.size; a[gr.grade][k1] += gr.size; }
  return a;
}
// 대기행렬: 이 칸의 줄 = 앞 칸에서 남은 줄 + 이 칸 도착, 이 칸에서 처리 = 배식 능력, 남은 줄은 다음 칸으로
function queue(st) {
  const a = arrivals(st), cap = capacity(), r = rate(); let carry = 0;
  return SLOTS.map((s, k) => {
    const byGrade = { 3: a[3][k], 2: a[2][k], 1: a[1][k] }, arr = byGrade[3] + byGrade[2] + byGrade[1], line = carry + arr;
    const wait = Math.round(line / r), row = { time: s, byGrade, arr, carryIn: carry, line, wait, kind: wait <= 3 ? 'f' : wait <= 7 ? 'm' : 'b' };
    carry = Math.max(0, line - cap); row.carryOut = carry; return row;
  });
}
const total = st => { const a = arrivals(st); return [3, 2, 1].reduce((t, g) => t + a[g].reduce((x, y) => x + y, 0), 0); };
const allowed = (grade, t) => mins(t) >= mins(SCHOOL.grades[grade].start) && mins(t) <= mins(SCHOOL.recommendUntil);
// 추천: 학년 입장 시각 ~ 12:25 중에서, 그 팀이 옮겨 갔을 때 그 칸의 대기가 가장 짧은 곳 (같으면 원하는 시간에 가까운 곳)
function recommend(st, id, want, from) {
  const gr = group(st, id); want = want || gr.slot;
  const c = SLOTS.filter(t => allowed(gr.grade, t) && (!from || mins(t) >= mins(from))).map(t => {
    const s2 = clone(st); group(s2, id).slot = t; const row = queue(s2).find(r => r.time === t);
    return { time: t, wait: row.wait, kind: row.kind, dist: Math.abs(mins(t) - mins(want)) };
  });
  return c.sort((x, y) => x.wait - y.wait || x.dist - y.dist);
}
function move(st, id, t) { const s2 = clone(st); const gr = group(s2, id); if (!allowed(gr.grade, t)) throw new Error('입장 전 시간'); gr.slot = t; return s2; }
// 팀원 불참: 그날 팀 인원에서 뺀다(전체 수요 감소). 다시 오면 더한다.
function setAbsent(st, mid, on) {
  const s2 = clone(st); const gr = group(s2, TEAM.id); gr.home0 = gr.home0 ?? gr.size;
  const set = new Set(s2.absent); on ? set.add(mid) : set.delete(mid); s2.absent = [...set]; gr.size = TEAM.members.length - s2.absent.length; return s2;
}
root.NBS = { SCHOOL, VIRTUAL, TEAM, SLOTS, mins, hm, capacity, rate, initial, clone, group, arrivals, queue, total, allowed, recommend, move, setAbsent };
})(typeof window !== 'undefined' ? window : globalThis);
