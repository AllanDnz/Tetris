const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const NEXT_BLOCK = 24;
const EMPTY = 0;

const COLORS = {
  I: "#4cc9f0",
  J: "#4361ee",
  L: "#f8961e",
  O: "#f9c74f",
  S: "#43aa8b",
  T: "#b5179e",
  Z: "#f94144",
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
const gameOverEl = document.getElementById("game-over");
const restartButton = document.getElementById("restart-button");

let board;
let currentPiece;
let nextPiece;
let score;
let lines;
let level;
let dropCounter;
let dropInterval;
let lastTime;
let gameOver;
let animationId;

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

function resetGame() {
  cancelAnimationFrame(animationId);
  board = createBoard();
  currentPiece = randomPiece();
  nextPiece = randomPiece();
  score = 0;
  lines = 0;
  level = 1;
  dropCounter = 0;
  dropInterval = 850;
  lastTime = 0;
  gameOver = false;
  gameOverEl.classList.add("hidden");
  updateHud();
  draw();
  animationId = requestAnimationFrame(update);
}

function update(time = 0) {
  if (gameOver) {
    return;
  }

  const delta = time - lastTime;
  lastTime = time;
  dropCounter += delta;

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

  for (let y = ROWS - 1; y >= 0; y -= 1) {
    if (board[y].every((cell) => cell !== EMPTY)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(EMPTY));
      cleared += 1;
      y += 1;
    }
  }

  if (cleared > 0) {
    lines += cleared;
    score += [0, 100, 300, 500, 800][cleared] * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(120, 850 - (level - 1) * 70);
    updateHud();
  }
}

function spawnPiece() {
  currentPiece = nextPiece;
  nextPiece = randomPiece();

  if (collides(currentPiece)) {
    endGame();
  }
}

function endGame() {
  gameOver = true;
  gameOverEl.classList.remove("hidden");
  draw();
}

function updateHud() {
  scoreEl.textContent = score.toString();
  linesEl.textContent = lines.toString();
  levelEl.textContent = level.toString();
}

function draw() {
  boardCtx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
  drawBoardBackground();
  drawMatrix(boardCtx, board, 0, 0, BLOCK);
  drawMatrix(boardCtx, currentPiece.matrix, currentPiece.x, currentPiece.y, BLOCK, currentPiece.type);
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
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
  ctx.fillRect(x + 3, y + 3, size - 6, Math.max(2, size * 0.16));
  ctx.strokeStyle = "rgba(0, 0, 0, 0.32)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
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

document.addEventListener("keydown", (event) => {
  if (gameOver && event.key !== "Enter") {
    return;
  }

  const key = event.key.toLowerCase();
  const handledKeys = ["arrowleft", "a", "arrowright", "d", "arrowdown", "s", "arrowup", "w", " ", "enter"];

  if (!handledKeys.includes(key)) {
    return;
  }

  event.preventDefault();

  if (key === "enter" && gameOver) {
    resetGame();
    return;
  }

  if (key === "arrowleft" || key === "a") {
    movePiece(-1);
  } else if (key === "arrowright" || key === "d") {
    movePiece(1);
  } else if (key === "arrowdown" || key === "s") {
    softDrop();
    score += 1;
    updateHud();
  } else if (key === "arrowup" || key === "w") {
    rotatePiece();
  } else if (key === " ") {
    hardDrop();
  }

  draw();
});

restartButton.addEventListener("click", resetGame);

resetGame();
