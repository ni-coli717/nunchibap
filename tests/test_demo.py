"""시연용 웹 (?demo=1) 확인 (python -m pytest tests)"""
import json
from pathlib import Path

from streamlit.testing.v1 import AppTest

ROOT = Path(__file__).resolve().parent.parent


def test_demo_data_is_up_to_date():
    """frontend/demo/data.js 가 지금 코드(nb_core · nb_ai)로 만든 값과 같아야 한다 — 다르면 python demo_data.py"""
    import demo_data
    raw = (ROOT / "frontend" / "demo" / "data.js").read_text(encoding="utf-8")
    saved = json.loads(raw.split("window.DEMO=", 1)[1].rstrip().rstrip(";"))
    assert saved == json.loads(json.dumps(demo_data.build(), ensure_ascii=False))


def test_demo_files_exist():
    for f in ["index.html", "demo.js", "demo.css", "shim.js", "data.js", "qr.svg"]:
        assert (ROOT / "frontend" / "demo" / f).exists(), f


def test_demo_route_does_not_touch_server_state(tmp_path, monkeypatch):
    import nb_core
    monkeypatch.setattr(nb_core, "DATA_DIR", tmp_path)
    monkeypatch.setattr(nb_core, "DATA_FILE", tmp_path / "state.json")
    at = AppTest.from_file(str(ROOT / "app.py"), default_timeout=30)
    at.query_params["demo"] = "1"
    at.run()
    assert not at.exception
    assert not (tmp_path / "state.json").exists()
