# 南越口音越南語發音 App — Vercel 部署步驟

部署完成後，你會拿到一個 `https://xxx.vercel.app` 網址。
用 Chrome 或手機瀏覽器打開就能用：播放南越口音、口說檢測按了就錄（第一次會跳麥克風授權，按「允許」）。
不用綁信用卡，免費方案夠個人使用。

## 第一步：把程式放到你的 GitHub

1. 打開 https://github.com ，登入你的帳號（沒有帳號就先註冊一個，免費）。
2. 右上角按「+」→「New repository」。
3. Repository name 填 `nan-yue-pronunciation`，選 **Public**，按「Create repository」。
4. 把這個資料夾裡的所有檔案上傳到該 repo：
   - 在 repo 頁面點「uploading an existing file」連結
   - 把 `index.html`、`travel.json`、`package.json`、`vercel.json`、`DEPLOY.md` 和 `api` 資料夾（裡面有 `tts.js`、`stt.js`）全部拖進去
   - 按「Commit changes」

## 第二步：在 Vercel 部署

1. 打開 https://vercel.com ，點「Sign Up」，選 **Continue with GitHub**，用剛才的 GitHub 帳號登入授權。
2. 登入後點「Add New…」→「Project」。
3. 在列表找到 `nan-yue-pronunciation`，按「Import」。
4. 設定全部保持預設（Framework Preset 選 Other 或留空都可以），直接按「Deploy」。
5. 等約 1 分鐘，出現慶祝畫面後點「Visit」，就是你的 App 網址。

## 第三步：測試

1. 用 Chrome 打開網址，輸入框已有 `Xin chào, bạn khỏe không?`，等狀態列顯示「語音已備好」，按播放，應立即出聲（南越女聲）。
2. 切男聲 NamMinh 再播一次。
3. 按「開始唸」，允許麥克風，唸一句後按停止，看逐音節評分。
4. 手機也開同一個網址測試，建議加入主畫面，之後一點就開。

## 之後更新

程式有修改時，把新檔案上傳到 GitHub repo（覆蓋同名檔案），Vercel 會自動重新部署，不用再做任何事。

## 常見問題

- **播放沒聲音／顯示生成失敗**：語音由微軟線上服務即時生成，對方維護或改版時可能暫時失效，稍後再試；App 絕不會偷偷換北越口音。
- **麥克風被擋**：確認是用 Chrome 直接開 Vercel 網址（不是在其他 App 內嵌視窗裡），並在網址列左邊的圖示允許麥克風。
- **費用**：免費 Hobby 方案有額度上限，個人練習用不完；沒綁卡，超過只會暫停、不會扣款。
- **隱私**：你輸入的越南語句子會送微軟生成語音；錄音送 Google 做越南語辨識、不保存。App 本身不存你的資料。
