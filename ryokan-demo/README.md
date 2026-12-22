# 旅館向けデモ「みどり屋」

すでに宿泊システムを使っている宿に見せる営業用デモ。システムはそのままで、電話・メールの打ち込みと、調理場への書き写しをなくす。宿も宿泊者もすべて架空。

- `web/` … 画面（React + Vite + TypeScript）
- `api/` … API（Python + FastAPI）。ビルドした画面もここから配る

`web/src/data/` にサンプルがある。`system.ts` は宿のシステムに入っている予約、`inbox.ts` は届いた電話メモとメール。
読み取り結果は今のところ用意したもので、AIはまだつないでいない。
確認した内容はそのブラウザの中（localStorage）だけに残る。ホームの「サンプルに戻す」で最初に戻る。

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
