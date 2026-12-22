# 旅館向けデモ「みどり屋」

予約を台帳に取り込み、入込み表と食事表を自動で作る営業用デモ。宿も宿泊者もすべて架空。

- `web/` … 画面（React + Vite + TypeScript）
- `api/` … API（Python + FastAPI）。ビルドした画面もここから配る

`web/src/data/` にサンプルがある。`seed.ts` は最初から台帳に入っている予約、CSVとテキストは取り込み用の見本（画面からはまだ使っていない）。
直した台帳はそのブラウザの中（localStorage）だけに残る。ホームの「サンプルに戻す」で最初に戻る。

tokinets.com には載らない（リポジトリ直下の `.vercelignore` で外している）。

## 手元で動かす

最初の1回だけ：

```powershell
py -3 -m venv api/.venv
api/.venv/Scripts/python -m pip install -r api/requirements.txt
npm --prefix web install
```

API（1つ目のターミナル）：

```powershell
api/.venv/Scripts/python -m uvicorn main:app --app-dir api --port 8010 --reload
```

画面（2つ目のターミナル）：

```powershell
npm --prefix web run dev
```

http://localhost:5180 を開く。

## 本番と同じ形で動かす

```powershell
npm --prefix web run build
```

そのあとAPIを起動し直して http://localhost:8010 を開く。
