"""みどり屋デモのAPI。ビルドした画面（web/dist）も同じサーバーから配る。"""

from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

WEB_DIST = Path(__file__).resolve().parent.parent / "web" / "dist"

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/api/health")
def health() -> dict[str, bool]:
    return {"ok": True}


# /api より後に置く。先に置くと、APIへの呼び出しまで画面側が受け取ってしまう。
if WEB_DIST.is_dir():
    app.mount("/", StaticFiles(directory=WEB_DIST, html=True), name="web")
