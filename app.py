"""눈치밥 학생 앱 — 화면은 frontend/student (시안 HTML), 데이터는 서버 data/state.json"""
import streamlit as st

st.set_page_config(page_title="눈치밥", page_icon="🍚", layout="wide", initial_sidebar_state="collapsed")

import nb_bridge as br  # noqa: E402

if not hasattr(br, "mount_slides"):  # 배포 서버가 예전 nb_bridge를 기억하고 있을 때 새로 읽기
    import importlib

    br = importlib.reload(br)

if st.query_params.get("demo") == "1":  # 발표용 시연 웹 (하루 재현)
    br.mount_demo()
elif st.query_params.get("slides") == "1":  # 발표자료 웹
    br.mount_slides()
else:
    br.mount("student", view="student")
