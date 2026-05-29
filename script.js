const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const NEXT_BLOCK = 24;
const EMPTY = 0;
const RANKING_KEY = "tetrisTopScores";
const MAX_RANKING_ITEMS = 5;
const ATTRACT_DELAY = 10000;
const ATTRACT_DEMO_DURATION = 12000;
const ATTRACT_RANKING_DURATION = 6000;
const ATTACK_MEME_DURATION = 2000;
const LINE_EFFECT_DURATION = 520;
const TROLL_FACE_SRC = "assets/troll_face.jpg";
const ATTACK_AUDIO_SRC = "assets/scream-of-incomprehensible-agony.mp3";

const COLORS = {
  I: "#4cc9f0",
  J: "#4361ee",
  L: "#f8961e",
  O: "#f9c74f",
  S: "#43aa8b",
  T: "#b5179e",
  Z: "#f94144",
  X: "#596171",
};

const TETROMINOES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
};

const boardCanvas = document.getElementById("board");
const boardCtx = boardCanvas.getContext("2d");
const nextCanvas = document.getElementById("next");
const nextCtx = nextCanvas.getContext("2d");
const scoreEl = document.getElementById("score");
const linesEl = document.getElementById("lines");
const levelEl = document.getElementById("level");
const rankingTargetEl = document.getElementById("ranking-target");
const gameOverEl = document.getElementById("game-over");
const gameOverMessageEl = document.getElementById("game-over-message");
const restartButton = document.getElementById("restart-button");
const menuButton = document.getElementById("menu-button");
const menuScreen = document.getElementById("menu-screen");
const rankingScreen = document.getElementById("ranking-screen");
const startButton = document.getElementById("start-button");
const rankingButton = document.getElementById("ranking-button");
const rankingStartButton = document.getElementById("ranking-start-button");
const rankingBackButton = document.getElementById("ranking-back-button");
const rankingListEl = document.getElementById("ranking-list");
const soloGameShell = document.querySelector(".game-shell");
const coopScreen = document.getElementById("coop-screen");
const coopButton = document.getElementById("coop-button");
const coopRestartButton = document.getElementById("coop-restart-button");
const coopMenuButton = document.getElementById("coop-menu-button");
const coopResult = document.getElementById("coop-result");
const coopResultTitle = document.getElementById("coop-result-title");
const trollFaceImage = typeof Image !== "undefined" ? new Image() : { complete: false };
trollFaceImage.src = TROLL_FACE_SRC;
const attackAudio =
  typeof Audio !== "undefined"
    ? new Audio(ATTACK_AUDIO_SRC)
    : { currentTime: 0, volume: 0, play: () => Promise.resolve() };
attackAudio.volume = 0.85;

let board;
let currentPiece;
let nextPiece;
let ranking;
let score;
let lines;
let level;
let dropCounter;
let dropInterval;
let lastTime;
let gameOver;
let gameRunning;
let attractMode;
let attractTimerId;
let attractPhaseTimerId;
let attractDemoStartedAt;
let demoTargetX;
let demoRotationCount;
let animationId;
let coopPlayers;
let coopRunning;
let coopAnimationId;
let coopLastTime;
let soloLineEffects;
let audioContext;
let musicTimerId;
let musicGain;
let musicStarted;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
}

function randomPiece() {
  const types = Object.keys(TETROMINOES);
  const type = types[Math.floor(Math.random() * types.length)];
  const matrix = TETROMINOES[type].map((row) => [...row]);

  return {
    type,
    matrix,
    x: Math.floor(COLS / 2) - Math.ceil(matrix[0].length / 2),
    y: 0,
  };
}

function startGame(options = {}) {
  const demo = Boolean(options.demo);
  unlockAudio();
  stopCoopGame();
  cancelAnimationFrame(animationId);
  clearTimeout(attractTimerId);
  clearTimeout(attractPhaseTimerId);
  board = createBoard();
  currentPiece = randomPiece();
  nextPiece = randomPiece();
  soloLineEffects = [];
  score = 0;
  lines = 0;
  level = 1;
  dropCounter = 0;
  dropInterval = demo ? 220 : 850;
  lastTime = 0;
  gameOver = false;
  gameRunning = true;
  attractMode = demo;
  attractDemoStartedAt = demo ? performance.now() : 0;
  chooseDemoMove();
  soloGameShell.classList.remove("hidden");
  coopScreen.classList.add("hidden");
  menuScreen.classList.add("hidden");
  rankingScreen.classList.add("hidden");
  gameOverEl.classList.add("hidden");
  updateHud();
  draw();
  animationId = requestAnimationFrame(update);
}

function update(time = 0) {
  if (gameOver || !gameRunning) {
    return;
  }

  const delta = time - lastTime;
  lastTime = time;
  dropCounter += delta;

  if (attractMode) {
    runDemoMove();

    if (time - attractDemoStartedAt >= ATTRACT_DEMO_DURATION) {
      showAttractRanking();
      return;
    }
  }

  if (dropCounter > dropInterval) {
    softDrop();
  }

  draw();
  animationId = requestAnimationFrame(update);
}

function movePiece(direction) {
  currentPiece.x += direction;

  if (collides(currentPiece)) {
    currentPiece.x -= direction;
  }
}

function softDrop() {
  currentPiece.y += 1;

  if (collides(currentPiece)) {
    currentPiece.y -= 1;
    lockPiece();
    clearLines();
    spawnPiece();
  }

  dropCounter = 0;
}

function hardDrop() {
  while (!collides(currentPiece)) {
    currentPiece.y += 1;
  }

  currentPiece.y -= 1;
  lockPiece();
  clearLines();
  spawnPiece();
  dropCounter = 0;
}

function rotatePiece() {
  const original = currentPiece.matrix;
  const originalX = currentPiece.x;
  currentPiece.matrix = rotateMatrix(currentPiece.matrix);

  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    currentPiece.x = originalX + kick;
    if (!collides(currentPiece)) {
      return;
    }
  }

  currentPiece.matrix = original;
  currentPiece.x = originalX;
}

function rotateMatrix(matrix) {
  return matrix[0].map((_, index) => matrix.map((row) => row[index]).reverse());
}

function collides(piece) {
  for (let y = 0; y < piece.matrix.length; y += 1) {
    for (let x = 0; x < piece.matrix[y].length; x += 1) {
      if (!piece.matrix[y][x]) {
        continue;
      }

      const boardX = piece.x + x;
      const boardY = piece.y + y;

      if (boardX < 0 || boardX >= COLS || boardY >= ROWS) {
        return true;
      }

      if (boardY >= 0 && board[boardY][boardX] !== EMPTY) {
        return true;
      }
    }
  }

  return false;
}

function lockPiece() {
  currentPiece.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value) {
        const boardY = currentPiece.y + y;
        const boardX = currentPiece.x + x;
        if (boardY >= 0) {
          board[boardY][boardX] = currentPiece.type;
        }
      }
    });
  });
}

function clearLines() {
  let cleared = 0;
  const clearedRows = [];

  for (let y = ROWS - 1; y >= 0; y -= 1) {
    if (board[y].every((cell) => cell !== EMPTY)) {
      clearedRows.push(y);
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(EMPTY));
      cleared += 1;
      y += 1;
    }
  }

  if (cleared > 0) {
    addLineClearEffects(soloLineEffects, clearedRows);
    playBlip(520, 0.08, "triangle");
    lines += cleared;
    addScore([0, 100, 300, 500, 800][cleared] * level);
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(120, 850 - (level - 1) * 70);
    updateHud();
  }
}

function spawnPiece() {
  currentPiece = nextPiece;
  nextPiece = randomPiece();
  chooseDemoMove();

  if (collides(currentPiece)) {
    endGame();
  }
}

function endGame() {
  gameOver = true;
  gameRunning = false;
  clearTimeout(attractPhaseTimerId);

  if (attractMode) {
    showAttractRanking();
    return;
  }

  const enteredRanking = saveScoreToRanking(score);
  gameOverMessageEl.textContent = enteredRanking
    ? `Sua pontuacao foi ${score}. Novo top 5!`
    : `Sua pontuacao foi ${score}.`;
  gameOverEl.classList.remove("hidden");
  draw();
  scheduleAttractMode();
}

function addScore(points) {
  score += points;
  updateHud();
}

function updateHud() {
  scoreEl.textContent = score.toString();
  linesEl.textContent = lines.toString();
  levelEl.textContent = level.toString();
  updateRankingTarget();
}

function chooseDemoMove() {
  if (!attractMode || !currentPiece) {
    return;
  }

  demoRotationCount = Math.floor(Math.random() * 4);
  for (let i = 0; i < demoRotationCount; i += 1) {
    rotatePiece();
  }

  const minX = getPieceMinX(currentPiece.matrix);
  const maxX = getPieceMaxX(currentPiece.matrix);
  demoTargetX = randomInteger(-minX, COLS - 1 - maxX);
}

function runDemoMove() {
  if (!currentPiece) {
    return;
  }

  if (currentPiece.x < demoTargetX) {
    movePiece(1);
  } else if (currentPiece.x > demoTargetX) {
    movePiece(-1);
  }
}

function getPieceMinX(matrix) {
  let minX = matrix[0].length;

  matrix.forEach((row) => {
    row.forEach((value, x) => {
      if (value) {
        minX = Math.min(minX, x);
      }
    });
  });

  return minX;
}

function getPieceMaxX(matrix) {
  let maxX = 0;

  matrix.forEach((row) => {
    row.forEach((value, x) => {
      if (value) {
        maxX = Math.max(maxX, x);
      }
    });
  });

  return maxX;
}

function randomInteger(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function draw() {
  const now = performance.now();
  boardCtx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
  drawBoardBackground();
  drawMatrix(boardCtx, board, 0, 0, BLOCK);
  drawMatrix(boardCtx, currentPiece.matrix, currentPiece.x, currentPiece.y, BLOCK, currentPiece.type);
  drawLineClearEffects(boardCtx, soloLineEffects, now);
  drawNextPiece();
}

function drawBoardBackground() {
  boardCtx.fillStyle = "#0d1117";
  boardCtx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);
  boardCtx.strokeStyle = "rgba(255, 255, 255, 0.055)";
  boardCtx.lineWidth = 1;

  for (let x = 0; x <= COLS; x += 1) {
    boardCtx.beginPath();
    boardCtx.moveTo(x * BLOCK, 0);
    boardCtx.lineTo(x * BLOCK, ROWS * BLOCK);
    boardCtx.stroke();
  }

  for (let y = 0; y <= ROWS; y += 1) {
    boardCtx.beginPath();
    boardCtx.moveTo(0, y * BLOCK);
    boardCtx.lineTo(COLS * BLOCK, y * BLOCK);
    boardCtx.stroke();
  }
}

function drawMatrix(ctx, matrix, offsetX, offsetY, size, forcedType = null) {
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) {
        return;
      }

      const type = forcedType || value;
      drawBlock(ctx, (offsetX + x) * size, (offsetY + y) * size, size, COLORS[type]);
    });
  });
}

function drawBlock(ctx, x, y, size, color) {
  if (color === COLORS.X && trollFaceImage.complete) {
    ctx.fillStyle = "#f5f5f5";
    ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
    ctx.drawImage(trollFaceImage, x + 2, y + 2, size - 4, size - 4);
    ctx.strokeStyle = "rgba(0, 0, 0, 0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
    return;
  }

  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
  ctx.fillRect(x + 3, y + 3, size - 6, Math.max(2, size * 0.16));
  ctx.strokeStyle = "rgba(0, 0, 0, 0.32)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
  drawFunnyTetrominoFace(ctx, x, y, size, color);
}

function drawFunnyTetrominoFace(ctx, x, y, size, color) {
  if (size < 18) {
    return;
  }

  const cx = x + size / 2;
  const eyeY = y + size * 0.42;
  const eyeOffset = size * 0.18;
  const radius = Math.max(2, size * 0.08);

  ctx.save();
  ctx.fillStyle = "#fffdf5";
  ctx.beginPath();
  ctx.arc(cx - eyeOffset, eyeY, radius, 0, Math.PI * 2);
  ctx.arc(cx + eyeOffset, eyeY, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#151515";
  ctx.beginPath();
  const wobble = color.charCodeAt(1) % 3;
  ctx.arc(cx - eyeOffset + wobble, eyeY + 1, radius * 0.45, 0, Math.PI * 2);
  ctx.arc(cx + eyeOffset - wobble, eyeY + 1, radius * 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#111";
  ctx.lineWidth = Math.max(1.4, size * 0.07);
  ctx.beginPath();
  ctx.arc(cx, y + size * 0.58, size * 0.18, 0.1, Math.PI - 0.1);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + size * 0.22, y + size * 0.24);
  ctx.lineTo(x + size * 0.4, y + size * 0.18);
  ctx.moveTo(x + size * 0.6, y + size * 0.18);
  ctx.lineTo(x + size * 0.78, y + size * 0.24);
  ctx.stroke();
  ctx.restore();
}

function addLineClearEffects(effects, rows) {
  const startedAt = performance.now();
  rows.forEach((row, index) => {
    effects.push({
      row,
      startedAt: startedAt + index * 35,
      text: ["POW!", "LIMPOU!", "HAHA!", "COMBO!"][index % 4],
    });
  });
}

function drawLineClearEffects(ctx, effects, now) {
  for (let i = effects.length - 1; i >= 0; i -= 1) {
    const effect = effects[i];
    const progress = (now - effect.startedAt) / LINE_EFFECT_DURATION;

    if (progress >= 1) {
      effects.splice(i, 1);
      continue;
    }

    const alpha = Math.sin(progress * Math.PI);
    const y = effect.row * BLOCK + BLOCK / 2;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#fff7a8";
    ctx.fillRect(0, effect.row * BLOCK + 6, COLS * BLOCK, BLOCK - 12);
    ctx.fillStyle = "#111318";
    ctx.font = "800 22px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.translate(COLS * BLOCK / 2, y);
    ctx.rotate((progress - 0.5) * 0.16);
    ctx.fillText(effect.text, 0, 0);
    ctx.restore();
  }
}

function drawNextPiece() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  nextCtx.fillStyle = "#111720";
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

  const matrix = nextPiece.matrix;
  const width = matrix[0].length * NEXT_BLOCK;
  const height = matrix.length * NEXT_BLOCK;
  const offsetX = Math.floor((nextCanvas.width - width) / 2 / NEXT_BLOCK);
  const offsetY = Math.floor((nextCanvas.height - height) / 2 / NEXT_BLOCK);
  drawMatrix(nextCtx, matrix, offsetX, offsetY, NEXT_BLOCK, nextPiece.type);
}

function unlockAudio() {
  const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioContextClass) {
    return;
  }

  if (!audioContext) {
    audioContext = new AudioContextClass();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  if (!musicStarted) {
    startBackgroundMusic();
  }
}

function startBackgroundMusic() {
  if (!audioContext || musicStarted) {
    return;
  }

  musicStarted = true;
  musicGain = audioContext.createGain();
  musicGain.gain.value = 0.035;
  musicGain.connect(audioContext.destination);

  const notes = [196, 247, 294, 247, 330, 294, 247, 220];
  let index = 0;

  musicTimerId = setInterval(() => {
    playTone(notes[index % notes.length], 0.1, "square", musicGain);
    index += 1;
  }, 190);
}

function playBlip(frequency = 440, duration = 0.08, type = "sine") {
  if (!audioContext || audioContext.state !== "running") {
    return;
  }

  playTone(frequency, duration, type);
}

function playTone(frequency, duration, type, output = null) {
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const destination = output || audioContext.destination;

  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.001, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.09, audioContext.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration + 0.02);
}

function playAttackAudio() {
  attackAudio.currentTime = 0;
  attackAudio.play().catch(() => {});
}

document.addEventListener("keydown", (event) => {
  if (coopRunning) {
    return;
  }

  if (attractMode) {
    return;
  }

  if (!gameRunning && event.key !== "Enter") {
    return;
  }

  const key = event.key.toLowerCase();
  const handledKeys = ["arrowleft", "a", "arrowright", "d", "arrowdown", "s", "arrowup", "w", " ", "enter"];

  if (!handledKeys.includes(key)) {
    return;
  }

  event.preventDefault();

  if (key === "enter" && !gameRunning) {
    startGame();
    return;
  }

  if (key === "arrowleft" || key === "a") {
    movePiece(-1);
  } else if (key === "arrowright" || key === "d") {
    movePiece(1);
  } else if (key === "arrowdown" || key === "s") {
    softDrop();
    if (gameRunning) {
      addScore(1);
    }
  } else if (key === "arrowup" || key === "w") {
    rotatePiece();
  } else if (key === " ") {
    hardDrop();
  }

  draw();
});

function loadRanking() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RANKING_KEY) || "[]");
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map((item) => Number(item))
      .filter((item) => Number.isFinite(item) && item >= 0)
      .sort((a, b) => b - a)
      .slice(0, MAX_RANKING_ITEMS);
  } catch {
    return [];
  }
}

function persistRanking() {
  try {
    localStorage.setItem(RANKING_KEY, JSON.stringify(ranking));
  } catch {
    // O jogo continua mesmo se o navegador bloquear o armazenamento local.
  }
}

function saveScoreToRanking(finalScore) {
  if (finalScore <= 0) {
    return false;
  }

  const previousLowest = ranking.length < MAX_RANKING_ITEMS ? 0 : ranking[ranking.length - 1];
  const enteredRanking = ranking.length < MAX_RANKING_ITEMS || finalScore > previousLowest;
  ranking = [...ranking, finalScore].sort((a, b) => b - a).slice(0, MAX_RANKING_ITEMS);
  persistRanking();
  renderRanking();
  return enteredRanking;
}

function updateRankingTarget() {
  if (!rankingTargetEl) {
    return;
  }

  if (ranking.length === 0) {
    rankingTargetEl.textContent = score > 0 ? "Top 5 aberto" : "--";
    return;
  }

  const ascendingRanking = [...ranking].sort((a, b) => a - b);
  const nextTarget = ascendingRanking.find((rankScore) => score <= rankScore);

  rankingTargetEl.textContent = nextTarget === undefined ? "Maior score" : `Bater ${nextTarget}`;
}

function renderRanking() {
  rankingListEl.innerHTML = "";

  if (ranking.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "empty-ranking";
    emptyItem.textContent = "Nenhuma pontuacao registrada";
    rankingListEl.appendChild(emptyItem);
    return;
  }

  ranking.forEach((rankScore, index) => {
    const item = document.createElement("li");
    const position = document.createElement("span");
    const value = document.createElement("strong");

    position.textContent = `${index + 1}. lugar`;
    value.textContent = rankScore.toString();
    item.append(position, value);
    rankingListEl.appendChild(item);
  });
}

function showMenu() {
  cancelAnimationFrame(animationId);
  clearTimeout(attractPhaseTimerId);
  stopCoopGame();
  gameRunning = false;
  gameOver = false;
  attractMode = false;
  gameOverEl.classList.add("hidden");
  rankingScreen.classList.add("hidden");
  coopScreen.classList.add("hidden");
  soloGameShell.classList.remove("hidden");
  menuScreen.classList.remove("hidden");
  board = createBoard();
  currentPiece = null;
  nextPiece = null;
  score = 0;
  lines = 0;
  level = 1;
  updateHud();
  drawIdleBoard();
  scheduleAttractMode();
}

function showRanking() {
  renderRanking();
  coopScreen.classList.add("hidden");
  soloGameShell.classList.remove("hidden");
  menuScreen.classList.add("hidden");
  rankingScreen.classList.remove("hidden");
  scheduleAttractMode();
}

function scheduleAttractMode() {
  clearTimeout(attractTimerId);

  if (gameRunning || coopRunning) {
    return;
  }

  attractTimerId = setTimeout(startAttractDemo, ATTRACT_DELAY);
}

function startAttractDemo() {
  startGame({ demo: true });
}

function showAttractRanking() {
  cancelAnimationFrame(animationId);
  clearTimeout(attractPhaseTimerId);
  gameRunning = false;
  gameOver = false;
  renderRanking();
  gameOverEl.classList.add("hidden");
  menuScreen.classList.add("hidden");
  rankingScreen.classList.remove("hidden");
  drawIdleBoard();
  attractPhaseTimerId = setTimeout(() => {
    if (attractMode) {
      startAttractDemo();
    }
  }, ATTRACT_RANKING_DURATION);
}

function handleUserInteraction(event) {
  if (attractMode) {
    event.preventDefault();
    event.stopImmediatePropagation();
    showMenu();
    return;
  }

  if (!gameRunning && !coopRunning) {
    scheduleAttractMode();
  }
}

function createCoopPlayer(number, controls) {
  const boardElement = document.getElementById(`coop-board-${number}`);
  const nextElement = document.getElementById(`coop-next-${number}`);

  return {
    number,
    controls,
    board: createBoard(),
    currentPiece: randomPiece(),
    nextPiece: randomPiece(),
    score: 0,
    lines: 0,
    dropCounter: 0,
    dropInterval: 850,
    gameOver: false,
    lineEffects: [],
    memeTimerId: null,
    boardCanvas: boardElement,
    boardCtx: boardElement.getContext("2d"),
    wrapEl: document.getElementById(`coop-wrap-${number}`),
    nextCanvas: nextElement,
    nextCtx: nextElement.getContext("2d"),
    scoreEl: document.getElementById(`coop-score-${number}`),
    linesEl: document.getElementById(`coop-lines-${number}`),
    statusEl: document.getElementById(`coop-status-${number}`),
    overEl: document.getElementById(`coop-over-${number}`),
    memeEl: document.getElementById(`fuuu-${number}`),
    meGustaEl: document.getElementById(`megusta-${number}`),
  };
}

function startCoopGame() {
  unlockAudio();
  cancelAnimationFrame(animationId);
  clearTimeout(attractTimerId);
  clearTimeout(attractPhaseTimerId);
  gameRunning = false;
  gameOver = false;
  attractMode = false;
  coopRunning = true;
  coopLastTime = 0;
  coopPlayers = [
    createCoopPlayer(1, {
      left: "a",
      right: "d",
      down: "s",
      rotate: "w",
    }),
    createCoopPlayer(2, {
      left: "arrowleft",
      right: "arrowright",
      down: "arrowdown",
      rotate: "arrowup",
    }),
  ];

  menuScreen.classList.add("hidden");
  rankingScreen.classList.add("hidden");
  gameOverEl.classList.add("hidden");
  soloGameShell.classList.add("hidden");
  coopScreen.classList.remove("hidden");
  coopResult.classList.add("hidden");
  coopPlayers.forEach((player) => {
    clearTimeout(player.memeTimerId);
    player.wrapEl.classList.remove("shake");
    player.memeEl.classList.add("hidden");
    player.memeEl.classList.remove("active");
    player.meGustaEl.classList.add("hidden");
    player.meGustaEl.classList.remove("active");
    player.overEl.classList.add("hidden");
    updateCoopHud(player);
    drawCoopPlayer(player);
  });
  coopAnimationId = requestAnimationFrame(updateCoopGame);
}

function stopCoopGame() {
  cancelAnimationFrame(coopAnimationId);
  coopRunning = false;
}

function updateCoopGame(time = 0) {
  if (!coopRunning) {
    return;
  }

  const delta = time - coopLastTime;
  coopLastTime = time;

  coopPlayers.forEach((player) => {
    if (player.gameOver) {
      return;
    }

    player.dropCounter += delta;
    if (player.dropCounter > player.dropInterval) {
      coopSoftDrop(player);
    }

    drawCoopPlayer(player);
  });

  coopAnimationId = requestAnimationFrame(updateCoopGame);
}

function coopMovePiece(player, direction) {
  player.currentPiece.x += direction;

  if (coopCollides(player, player.currentPiece)) {
    player.currentPiece.x -= direction;
  }
}

function coopSoftDrop(player) {
  player.currentPiece.y += 1;

  if (coopCollides(player, player.currentPiece)) {
    player.currentPiece.y -= 1;
    coopLockPiece(player);
    const cleared = coopClearLines(player);
    if (cleared >= 2) {
      const opponent = getOpponent(player);
      disableOpponentLine(opponent);
      triggerCoopAttackEffects(opponent, "victim");
      triggerCoopAttackEffects(player, "attacker");
    }
    coopSpawnPiece(player);
  }

  player.dropCounter = 0;
}

function coopRotatePiece(player) {
  const original = player.currentPiece.matrix;
  const originalX = player.currentPiece.x;
  player.currentPiece.matrix = rotateMatrix(player.currentPiece.matrix);

  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    player.currentPiece.x = originalX + kick;
    if (!coopCollides(player, player.currentPiece)) {
      return;
    }
  }

  player.currentPiece.matrix = original;
  player.currentPiece.x = originalX;
}

function coopCollides(player, piece) {
  for (let y = 0; y < piece.matrix.length; y += 1) {
    for (let x = 0; x < piece.matrix[y].length; x += 1) {
      if (!piece.matrix[y][x]) {
        continue;
      }

      const boardX = piece.x + x;
      const boardY = piece.y + y;

      if (boardX < 0 || boardX >= COLS || boardY >= ROWS) {
        return true;
      }

      if (boardY >= 0 && player.board[boardY][boardX] !== EMPTY) {
        return true;
      }
    }
  }

  return false;
}

function coopLockPiece(player) {
  player.currentPiece.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) {
        return;
      }

      const boardY = player.currentPiece.y + y;
      const boardX = player.currentPiece.x + x;
      if (boardY >= 0) {
        player.board[boardY][boardX] = player.currentPiece.type;
      }
    });
  });
}

function coopClearLines(player) {
  let cleared = 0;
  const clearedRows = [];

  for (let y = ROWS - 1; y >= 0; y -= 1) {
    const fullLine = player.board[y].every((cell) => cell !== EMPTY);
    const disabledLine = player.board[y].every((cell) => cell === "X");

    if (fullLine && !disabledLine) {
      clearedRows.push(y);
      player.board.splice(y, 1);
      player.board.unshift(Array(COLS).fill(EMPTY));
      cleared += 1;
      y += 1;
    }
  }

  if (cleared > 0) {
    addLineClearEffects(player.lineEffects, clearedRows);
    playBlip(620 + cleared * 80, 0.09, "sawtooth");
    player.lines += cleared;
    player.score += [0, 100, 300, 500, 800][cleared];
    updateCoopHud(player);
  }

  return cleared;
}

function disableOpponentLine(player) {
  if (!player || player.gameOver) {
    return;
  }

  const targetY = findLowestActiveLine(player);
  if (targetY === -1) {
    endCoopPlayer(player);
    return;
  }

  player.board[targetY] = Array(COLS).fill("X");

  if (coopCollides(player, player.currentPiece)) {
    endCoopPlayer(player);
  }

  drawCoopPlayer(player);
}

function triggerCoopAttackEffects(player, role = "victim") {
  if (!player) {
    return;
  }

  if (role === "victim") {
    playAttackAudio();
  }

  const memeEl = role === "attacker" ? player.meGustaEl : player.memeEl;
  player.wrapEl.classList.remove("shake");
  void player.wrapEl.offsetWidth;
  player.wrapEl.classList.add("shake");
  memeEl.classList.remove("hidden");
  memeEl.classList.remove("active");
  void memeEl.offsetWidth;
  memeEl.classList.add("active");
  clearTimeout(player.memeTimerId);
  player.memeTimerId = setTimeout(() => {
    memeEl.classList.add("hidden");
    memeEl.classList.remove("active");
    player.wrapEl.classList.remove("shake");
  }, ATTACK_MEME_DURATION);
}

function findLowestActiveLine(player) {
  for (let y = ROWS - 1; y >= 0; y -= 1) {
    if (!player.board[y].every((cell) => cell === "X")) {
      return y;
    }
  }

  return -1;
}

function coopSpawnPiece(player) {
  player.currentPiece = player.nextPiece;
  player.nextPiece = randomPiece();

  if (coopCollides(player, player.currentPiece)) {
    endCoopPlayer(player);
  }

  updateCoopHud(player);
}

function endCoopPlayer(player) {
  player.gameOver = true;
  player.statusEl.textContent = "Sem espaco";
  player.overEl.classList.remove("hidden");

  const opponent = getOpponent(player);
  if (opponent && !opponent.gameOver) {
    finishCoopGame(`Jogador ${opponent.number} venceu`);
  } else {
    finishCoopGame("Empate");
  }
}

function finishCoopGame(message) {
  coopRunning = false;
  cancelAnimationFrame(coopAnimationId);
  coopResultTitle.textContent = message;
  coopResult.classList.remove("hidden");
  scheduleAttractMode();
}

function getOpponent(player) {
  return coopPlayers.find((candidate) => candidate !== player);
}

function updateCoopHud(player) {
  player.scoreEl.textContent = player.score.toString();
  player.linesEl.textContent = player.lines.toString();

  if (!player.gameOver) {
    player.statusEl.textContent = player.number === 1 ? "WASD" : "Setinhas";
  }
}

function drawCoopPlayer(player) {
  const now = performance.now();
  player.boardCtx.clearRect(0, 0, player.boardCanvas.width, player.boardCanvas.height);
  drawBoardBackgroundFor(player.boardCtx, player.boardCanvas);
  drawMatrix(player.boardCtx, player.board, 0, 0, BLOCK);

  if (!player.gameOver) {
    drawMatrix(
      player.boardCtx,
      player.currentPiece.matrix,
      player.currentPiece.x,
      player.currentPiece.y,
      BLOCK,
      player.currentPiece.type,
    );
  }

  drawLineClearEffects(player.boardCtx, player.lineEffects, now);
  drawCoopNextPiece(player);
}

function drawCoopNextPiece(player) {
  player.nextCtx.clearRect(0, 0, player.nextCanvas.width, player.nextCanvas.height);
  player.nextCtx.fillStyle = "#111720";
  player.nextCtx.fillRect(0, 0, player.nextCanvas.width, player.nextCanvas.height);

  const matrix = player.nextPiece.matrix;
  const width = matrix[0].length * NEXT_BLOCK;
  const height = matrix.length * NEXT_BLOCK;
  const offsetX = Math.floor((player.nextCanvas.width - width) / 2 / NEXT_BLOCK);
  const offsetY = Math.floor((player.nextCanvas.height - height) / 2 / NEXT_BLOCK);
  drawMatrix(player.nextCtx, matrix, offsetX, offsetY, NEXT_BLOCK, player.nextPiece.type);
}

function drawBoardBackgroundFor(ctx, canvas) {
  ctx.fillStyle = "#0d1117";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
  ctx.lineWidth = 1;

  for (let x = 0; x <= COLS; x += 1) {
    ctx.beginPath();
    ctx.moveTo(x * BLOCK, 0);
    ctx.lineTo(x * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }

  for (let y = 0; y <= ROWS; y += 1) {
    ctx.beginPath();
    ctx.moveTo(0, y * BLOCK);
    ctx.lineTo(COLS * BLOCK, y * BLOCK);
    ctx.stroke();
  }
}

document.addEventListener("keydown", (event) => {
  if (!coopRunning) {
    return;
  }

  const key = event.key.toLowerCase();
  const player = coopPlayers.find((candidate) => Object.values(candidate.controls).includes(key));

  if (!player || player.gameOver) {
    return;
  }

  event.preventDefault();

  if (key === player.controls.left) {
    coopMovePiece(player, -1);
  } else if (key === player.controls.right) {
    coopMovePiece(player, 1);
  } else if (key === player.controls.down) {
    coopSoftDrop(player);
    if (!player.gameOver) {
      player.score += 1;
      updateCoopHud(player);
    }
  } else if (key === player.controls.rotate) {
    coopRotatePiece(player);
  }

  drawCoopPlayer(player);
});

function drawIdleBoard() {
  boardCtx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
  drawBoardBackground();
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  nextCtx.fillStyle = "#111720";
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
}

restartButton.addEventListener("click", startGame);
menuButton.addEventListener("click", showMenu);
startButton.addEventListener("click", startGame);
coopButton.addEventListener("click", startCoopGame);
coopRestartButton.addEventListener("click", startCoopGame);
coopMenuButton.addEventListener("click", showMenu);
rankingButton.addEventListener("click", showRanking);
rankingStartButton.addEventListener("click", startGame);
rankingBackButton.addEventListener("click", () => {
  rankingScreen.classList.add("hidden");
  menuScreen.classList.remove("hidden");
  scheduleAttractMode();
});
["pointerdown", "touchstart", "keydown"].forEach((eventName) => {
  document.addEventListener(eventName, handleUserInteraction, { capture: true });
});

ranking = loadRanking();
attractMode = false;
renderRanking();
showMenu();
