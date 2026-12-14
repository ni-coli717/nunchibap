"""시연용 웹 (?demo=1) 확인 (python -m pytest tests)"""
import json
import shutil
import subprocess
from pathlib import Path

import pytest
from streamlit.testing.v1 import AppTest

ROOT = Path(__file__).resolve().parent.parent
DEMO = ROOT / "frontend" / "demo"


def test_demo_files_exist():
    for f in ["index.html", "demo.js", "demo.css", "school.js", "qr.svg"]:
        assert (DEMO / f).exists(), f


@pytest.mark.skipif(not shutil.which("node"), reason="node 없음")
def test_school_model_rules():
    """학년 입장 제한 · 총인원 보존 · 불참 반영 · 추천이 실제 계산으로 바뀌는지"""
    js = r"""
    require(process.argv[1]); const N = NBS; let s = N.initial(); const t0 = N.total(s), out = {};
    out.total = t0; out.cap = N.capacity();
    out.allowed = { g2_1200: N.allowed(2, '12:00'), g2_1205: N.allowed(2, '12:05'), g1_1205: N.allowed(1, '12:05'), g1_1210: N.allowed(1, '12:10'), g3_1230: N.allowed(3, '12:30') };
    out.recSlots = N.recommend(s, 'us', '12:10').map(r => r.time);
    try { N.move(s, 'us', '12:00'); out.blocked = false; } catch (e) { out.blocked = true; }
    const a = N.setAbsent(s, 'jy', true); out.absent = N.total(a); out.back = N.total(N.setAbsent(a, 'jy', false));
    let recs = []; s = N.move(s, 'us', N.recommend(s, 'us', '12:10', '12:10')[0].time);
    for (const o of N.VIRTUAL.others) { const r = N.recommend(s, o.id, o.slot, o.slot)[0]; recs.push(r.time); s = N.move(s, o.id, r.time); }
    out.recs = recs; out.after = N.total(s);
    console.log(JSON.stringify(out));
    """
    r = subprocess.run(["node", "-e", js, str(DEMO / "school.js")], capture_output=True, text=True, check=True)
    o = json.loads(r.stdout)
    assert o["total"] == round(200 * .8) + round(157 * .8) + round(209 * .8)
    assert o["allowed"] == {"g2_1200": False, "g2_1205": True, "g1_1205": False, "g1_1210": True, "g3_1230": False}
    assert "12:00" not in o["recSlots"] and max(o["recSlots"]) <= "12:25"
    assert o["blocked"] is True
    assert o["absent"] == o["total"] - 1 and o["back"] == o["total"]
    assert o["after"] == o["total"]                      # 팀이 옮겨도 총인원 그대로
    assert len(set(o["recs"])) > 1                       # 다른 팀이 몰리면 추천이 바뀐다 (고정 추천 아님)


def test_demo_route_does_not_touch_server_state(tmp_path, monkeypatch):
    import nb_core
    monkeypatch.setattr(nb_core, "DATA_DIR", tmp_path)
    monkeypatch.setattr(nb_core, "DATA_FILE", tmp_path / "state.json")
    at = AppTest.from_file(str(ROOT / "app.py"), default_timeout=30)
    at.query_params["demo"] = "1"
    at.run()
    assert not at.exception
    assert not (tmp_path / "state.json").exists()
