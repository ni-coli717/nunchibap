"""발표자료 웹 (?slides=1) 만들기.

원본은 Claude 아티팩트 '눈치밥 최종 발표'(슬라이드)의 파일을 그대로 옮긴 src/ 폴더:
  src/deck.json  (순서 · 글꼴)   src/deck.css  (공통 스타일)   src/slides/<id>.html  (한 장씩)
아티팩트를 고치면 src/ 를 새 파일로 바꾸고  python frontend/slides/build.py  → index.html 이 다시 만들어진다.
"""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / "src"

ARROWS = {  # 아티팩트 전용 <x-shape> → 일반 SVG
    "arrow-right": '<path d="M0 30 H62 M44 10 L66 30 L44 50" fill="none" stroke="{c}" stroke-width="10"/>',
    "arrow-left": '<path d="M70 30 H8 M26 10 L4 30 L26 50" fill="none" stroke="{c}" stroke-width="10"/>',
}


BLOBS = {  # 아티팩트에 올린 이미지 id → 로컬 파일 (없으면 QR)
    "c6512887502151c921fc35f487e2cd65": "img/ivan.png",
    "b252a61c6577a1a680dcdfcc3e6cc6db": "img/rambandara.png",
    "971ec11df808b110f9213fffd532fda4": "img/aci.png",
}


def convert(sec: str) -> str:
    def shape(m: re.Match) -> str:
        kind, style = m.group(1), m.group(2) or ""
        color = (re.search(r"background:\s*(#[0-9A-Fa-f]{3,8})", style) or [None, "#111111"])[1]
        inner = ARROWS.get(kind)
        if not inner:
            return f'<div style="{style}"></div>'
        return f'<svg viewBox="0 0 70 60" style="{style};background:none" aria-hidden="true">{inner.format(c=color)}</svg>'
    sec = re.sub(r'<x-shape kind="([a-z-]+)"(?: style="([^"]*)")?></x-shape>', shape, sec)
    sec = re.sub(r'src="/?_blob/([0-9a-f]+)"', lambda m: f'src="{BLOBS.get(m[1], "qr.svg")}"', sec)  # 아티팩트 업로드 → 같은 로컬 파일
    sec = sec.replace("nunchibap.streamlit.app/?demo=1",
                      '<a href="https://nunchibap.streamlit.app/?demo=1" target="_blank" rel="noopener" style="color:inherit">nunchibap.streamlit.app/?demo=1</a>')
    return sec


def build() -> Path:
    deck = json.loads((SRC / "deck.json").read_text(encoding="utf-8"))
    css = (SRC / "deck.css").read_text(encoding="utf-8")
    order = deck["order"] + sorted(p.stem for p in (SRC / "slides").glob("*.html") if p.stem not in deck["order"])
    secs = [convert((SRC / "slides" / f"{i}.html").read_text(encoding="utf-8")) for i in order]
    fonts = "\n".join(f'<link rel="stylesheet" href="{html.escape(f["href"])}">' for f in deck.get("faces", {}).values() if f.get("href", "").startswith("https://fonts.googleapis.com/"))
    page = (HERE / "viewer.html").read_text(encoding="utf-8")
    page = page.replace("{{TITLE}}", html.escape(deck.get("title", "발표")))
    page = page.replace("{{FONTS}}", fonts).replace("{{DECK_CSS}}", css).replace("{{SLIDES}}", "\n".join(secs))
    out = HERE / "index.html"
    out.write_text(page, encoding="utf-8")
    return out


if __name__ == "__main__":
    print(build())
