"""시연용 웹(?demo=1) 자료 — 실제 앱 계산과 AI 엔진(nb_ai)으로 만든 값만 담는다.

    python demo_data.py   →  frontend/demo/data.js 를 다시 만든다

시연 하루: 2026-11-17(화) · 마송고 2학년 3반 박유건 팀(4명).
화면에 보이는 숫자(혼잡·대기·추천·피크)는 시연 웹 안에서 실제 앱 코드(nb-core.js)가 이 자료로 다시 계산한다.
여기서는 그 계산에 들어가는 '처음 상태'와, 앱 안에 없는 AI 학습 결과(오차·중요도)만 만든다.
AI ①은 실제 급식실 측정 데이터가 아직 없어서 시뮬레이션 이력(nb_ai.make_history)으로 학습한 값이다.
"""
from __future__ import annotations

import json
from datetime import date
from pathlib import Path

import nb_core as nb

DAY = date(2026, 11, 17)
NEXT = date(2026, 11, 18)
OUT = Path(__file__).resolve().parent / "frontend" / "demo" / "data.js"


def start_state() -> dict:
    S = nb.defaults()
    S["user"] = {"email": "s25012@masong.hs.kr", "grade": "2", "cls": "3", "name": "박유건", "points": 340,
                 "notif1": True, "notif2": True, "introDone": True, "createdAt": "2026-09-01T08:00:00+09:00"}
    nb.ensure_team(S)
    S["_rev"] = 1
    return S


def ai_for(S: dict, d: date) -> dict:
    base = nb.base_demand(S, d)
    return {"key": nb.date_key(d), "pred": [int(round(p)) for p in nb.predict(S, d, base)], "label": nb.engine_label(S)}


def build() -> dict:
    S = start_state()
    out = {"day": DAY.isoformat(), "next": NEXT.isoformat(), "state": S, "ai": ai_for(S, DAY), "ai_next": ai_for(S, NEXT)}
    try:
        import nb_ai
        am, acc = nb_ai.engine(int(S["settings"].get("aiWeeks", 8)))
        out["model"] = {
            "stage": am.stage, "use_ai": bool(am.use_ai), "days": int(am.days),
            "mae_base": round(float(am.mae_base), 2) if am.mae_base else None,
            "mae_ai": round(float(am.mae_ai), 2) if am.mae_ai is not None else None,
            "gain": round(float(am.gain), 3) if am.gain is not None else None,
            "importance": [[k, round(float(v), 2)] for k, v in am.importance if v > 0.05][:5],
            "source": "시뮬레이션 이력",
        }
        out["accept"] = round(float(acc.prob(4, -10, 4, S["settings"].get("msg", "숫자형"))), 2)
    except Exception:  # scikit-learn 없이도 시연 웹은 열린다(그때는 계산 예측)
        out["model"] = None
        out["accept"] = None
    return out


def write() -> Path:
    data = build()
    OUT.write_text("// 시연용 웹 자료 · python demo_data.py 로 만든 파일 (직접 고치지 않는다)\n"
                   "window.DEMO=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    return OUT


if __name__ == "__main__":
    print(write())
