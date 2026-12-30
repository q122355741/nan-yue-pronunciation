# 南越口音越南語發音 App（Vercel 版）

單頁前端 + Vercel serverless 後端：
- `api/tts.js`：Microsoft Edge 神經語音，只用南越 HoaiMy／NamMinh，失敗明確報錯、絕不以北越替代。
- `api/stt.js`：越南語語音辨識（16 kHz PCM）。
- `index.html`：貼上越南語、男女聲切換、六段語速、逐音節點播、輸入預生成、口說檢測（錄音／上傳）、旅遊日常 100 句。

部署步驟見 `DEPLOY.md`。
