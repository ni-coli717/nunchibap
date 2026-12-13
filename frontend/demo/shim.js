'use strict';
// 시연용 웹 전용. 실제 앱 화면(student · admin) 안에서 앱 코드보다 먼저 실행된다.
// 앱 코드는 바꾸지 않고, 앱이 바깥에서 받는 것 세 가지만 시연용으로 바꿔 끼운다:
//   시계(시연 하루 2026-11-17) · 브라우저 저장소(이 탭 메모리에서만) · 화면 분위기(항상 밝게)
// 서버(Streamlit) 역할은 바깥 시연 웹(demo.js)이 같은 메시지 모양으로 대신한다. 실제 서버 데이터는 건드리지 않는다.
(function () {
  var host = window.parent.DEMO_HOST;
  // 1) 시계: 지금 = 시연 시각. 흐르는 속도는 그대로.
  var RealDate = Date, offset = host.now() - RealDate.now();
  class DemoDate extends RealDate {
    constructor(...a) { if (a.length === 0) super(RealDate.now() + offset); else super(...a); }
    static now() { return RealDate.now() + offset; }
  }
  window.Date = DemoDate;
  // 2) 저장소: 이 탭 메모리에만 (발표 노트북의 실제 앱 로그인·예약을 건드리지 않게)
  function memStore() {
    var mem = new Map();
    return { getItem: function (k) { return mem.has(k) ? mem.get(k) : null; }, setItem: function (k, v) { mem.set(k, String(v)); },
      removeItem: function (k) { mem.delete(k); }, clear: function () { mem.clear(); }, key: function (i) { return Array.from(mem.keys())[i] || null; },
      get length() { return mem.size; } };
  }
  try { Object.defineProperty(window, 'localStorage', { value: memStore(), configurable: true }); } catch (e) { /* 무시 */ }
  try { Object.defineProperty(window, 'sessionStorage', { value: memStore(), configurable: true }); } catch (e) { /* 무시 */ }
  // 3) 화면 분위기: 발표 노트북이 다크 모드여도 시안 그대로(밝게)
  window.NB_LOOK = 'a';
  // 발표자 키(→ ← PageDown PageUp, 숫자, S)는 앱이 아니라 시연 진행으로 보낸다.
  window.addEventListener('keydown', function (e) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (host.key(e)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  window.__demo = { setNow: function (ms) { offset = ms - RealDate.now(); } };
})();
