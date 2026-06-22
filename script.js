const SHEET_URL = "https://opensheet.elk.sh/1GFKgz3gFAvxso4Fos6tFADfVJXrzthp1Kh55JqzBhhM/Songs";
const QUESTIONS_PER_ROUND = 10;
const RANKING_KEY = "guess-song-ranking-v2";

let allSongs = [];
let gameSongs = [];
let currentIndex = 0;
let score = 0;
let answeredCount = 0;
let revealed = false;
let controller = null;
let pendingUri = null;

const trackIndex = document.querySelector("#trackIndex");
const trackTotal = document.querySelector("#trackTotal");
const songTitle = document.querySelector("#songTitle");
const artistName = document.querySelector("#artistName");
const playBtn = document.querySelector("#playBtn");
const revealBtn = document.querySelector("#revealBtn");
const prevBtn = document.querySelector("#prevBtn");
const nextBtn = document.querySelector("#nextBtn");
const resetBtn = document.querySelector("#resetBtn");
const answerInput = document.querySelector("#answerInput");
const scoreBoard = document.querySelector("#scoreBoard");
const statusText = document.querySelector("#statusText");
const categorySelect = document.querySelector("#categorySelect");
const loadPlaylistBtn = document.querySelector("#loadPlaylistBtn");
const leaderboard = document.querySelector("#leaderboard");
const coverMask = document.querySelector("#coverMask");
const mount = document.querySelector("#spotifyMount");

function setStatus(text) {
  statusText.textContent = text;
}

function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/\s/g, "")
    .replace(/[()（）【】「」『』\[\]《》〈〉]/g, "")
    .replace(/[.,!?！？。。，、:：;；\-＿_]/g, "");
}

function getTrackId(url) {
  if (!url) return null;
  const match = String(url).match(/track\/([a-zA-Z0-9]+)/);
  return match ? match[1] : null;
}

function shuffle(array) {
  const copied = [...array];
  for (let i = copied.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copied[i], copied[j]] = [copied[j], copied[i]];
  }
  return copied;
}

async function loadSongs() {
  const response = await fetch(SHEET_URL);
  if (!response.ok) throw new Error("Google Sheet 題庫讀取失敗，請確認已公開。 ");

  const data = await response.json();
  return data
    .map((song) => {
      const title = song["歌曲名稱"] || song.title || "";
      const artist = song["歌手"] || song.artist || "";
      const category = song["分類"] || song.category || "未分類";
      const spotifyUrl = song["Spotify網址"] || song.spotify || "";
      const id = getTrackId(spotifyUrl);
      return {
        title: title.trim(),
        artist: artist.trim(),
        category: category.trim(),
        spotifyUrl,
        uri: id ? `spotify:track:${id}` : ""
      };
    })
    .filter((song) => song.title && song.artist && song.uri);
}

function renderLeaderboard() {
  const ranking = JSON.parse(localStorage.getItem(RANKING_KEY) || "[]");
  if (!ranking.length) {
    leaderboard.textContent = "尚無紀錄";
    return;
  }
  leaderboard.textContent = ranking
    .map((item, index) => `${index + 1}. ${item.name}｜${item.score}/${item.total}｜${item.rate}%`)
    .join("\n");
}

function saveScore() {
  const rate = Math.round((score / gameSongs.length) * 100);
  const name = prompt("請輸入你的名字，加入排行榜") || "匿名";
  const ranking = JSON.parse(localStorage.getItem(RANKING_KEY) || "[]");
  ranking.push({ name, score, total: gameSongs.length, rate, time: Date.now() });
  ranking.sort((a, b) => b.score - a.score || b.rate - a.rate || a.time - b.time);
  localStorage.setItem(RANKING_KEY, JSON.stringify(ranking.slice(0, 10)));
  renderLeaderboard();
}

function getTitleByRate(rate) {
  if (rate >= 90) return "猜歌王";
  if (rate >= 70) return "猜歌達人";
  if (rate >= 50) return "資深歌迷";
  return "需要再練練";
}

async function startGame() {
  try {
    setStatus("讀取 Google Sheet 題庫中...");
    loadPlaylistBtn.disabled = true;

    allSongs = await loadSongs();
    const category = categorySelect.value;
    const pool = category === "全部" ? allSongs : allSongs.filter((song) => song.category === category);

    if (pool.length < 1) {
      setStatus(`「${category}」目前沒有可用歌曲，請檢查 Google Sheet 分類。`);
      return;
    }

    gameSongs = shuffle(pool).slice(0, Math.min(QUESTIONS_PER_ROUND, pool.length));
    currentIndex = 0;
    score = 0;
    answeredCount = 0;
    revealed = false;

    scoreBoard.textContent = "分數：0 / 0";
    trackTotal.textContent = gameSongs.length;
    setStatus(`已載入 ${gameSongs.length} 題，開始猜歌！`);
    renderQuestion();
  } catch (error) {
    setStatus(error.message);
  } finally {
    loadPlaylistBtn.disabled = false;
  }
}

function renderQuestion() {
  if (!gameSongs.length) {
    trackIndex.textContent = "0";
    trackTotal.textContent = "10";
    songTitle.textContent = "尚未開始";
    artistName.textContent = "請先按開始遊戲";
    return;
  }

  const song = gameSongs[currentIndex];
  revealed = false;
  trackIndex.textContent = currentIndex + 1;
  trackTotal.textContent = gameSongs.length;
  songTitle.textContent = "？？？？？？";
  artistName.textContent = "請輸入歌名";
  answerInput.value = "";
  answerInput.focus();
  revealBtn.textContent = "揭曉答案";
  coverMask.classList.remove("is-hidden");

  pendingUri = song.uri;
  if (controller) controller.loadUri(song.uri);
}

function revealAnswer() {
  if (!gameSongs.length) return;

  const song = gameSongs[currentIndex];

  if (!revealed) {
    const userAnswer = normalize(answerInput.value);
    const correctAnswer = normalize(song.title);
    answeredCount += 1;

    const isCorrect = Boolean(userAnswer) && (
      correctAnswer.includes(userAnswer) || userAnswer.includes(correctAnswer)
    );

    if (isCorrect) score += 1;

    scoreBoard.textContent = `分數：${score} / ${answeredCount}`;
    songTitle.textContent = song.title;
    artistName.textContent = song.artist;
    revealBtn.textContent = isCorrect ? "✅ 答對！下一題" : "❌ 答錯，下一題";
    coverMask.classList.add("is-hidden");
    revealed = true;
    return;
  }

  goNextOrFinish();
}

function goNextOrFinish() {
  if (currentIndex < gameSongs.length - 1) {
    currentIndex += 1;
    renderQuestion();
    return;
  }

  const rate = Math.round((score / gameSongs.length) * 100);
  const title = getTitleByRate(rate);
  alert(`🎉 遊戲結束\n\n總分：${score}/${gameSongs.length}\n答對率：${rate}%\n稱號：${title}`);
  saveScore();
}

window.onSpotifyIframeApiReady = (IFrameAPI) => {
  IFrameAPI.createController(
    mount,
    { width: "100%", height: "152", uri: "spotify:track:1k0HWr86sW60kK5A5gFsy7" },
    (EmbedController) => {
      controller = EmbedController;
      if (pendingUri) controller.loadUri(pendingUri);
    }
  );
};

playBtn.addEventListener("click", () => {
  if (controller) controller.resume();
});

loadPlaylistBtn.addEventListener("click", startGame);
resetBtn.addEventListener("click", startGame);
revealBtn.addEventListener("click", revealAnswer);

nextBtn.addEventListener("click", () => {
  if (!gameSongs.length) return;
  if (!revealed) {
    revealAnswer();
    return;
  }
  goNextOrFinish();
});

prevBtn.addEventListener("click", () => {
  if (!gameSongs.length || currentIndex === 0) return;
  currentIndex -= 1;
  renderQuestion();
});

answerInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") revealAnswer();
});

renderLeaderboard();
