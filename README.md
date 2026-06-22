# 猜歌王 2.0

這是一個 GitHub Pages 可直接上架的猜歌遊戲。

## 功能
- Google Sheet 題庫自動同步
- Spotify Embed 播放
- 隨機抽 10 首
- 玩家輸入歌名
- 揭曉答案後自動計分
- LocalStorage 排行榜

## Google Sheet 欄位
工作表名稱：Songs

必填欄位：
- 歌曲名稱
- 歌手
- Spotify網址
- 分類

## 修改題庫
在 `script.js` 修改：

```js
const SHEET_URL = "你的 opensheet API 網址";
```

目前預設：
https://opensheet.elk.sh/1GFKgz3gFAvxso4Fos6tFADfVJXrzthp1Kh55JqzBhhM/Songs
