const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;

const COLORS = {
  I: '#22d3ee',
  O: '#facc15',
  T: '#a855f7',
  S: '#4ade80',
  Z: '#ef4444',
  J: '#3b82f6',
  L: '#fb923c',
};

const SHAPES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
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
};

const canvas = document.getElementById('tetris');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const startBtn = document.getElementById('startBtn');
const overlay = document.getElementById('overlay');
const overlayText = document.getElementById('overlayText');

ctx.scale(BLOCK_SIZE, BLOCK_SIZE);

let board;
let currentPiece;
let dropCounter;
let dropInterval;
let lastTime;
let score;
let level;
let lines;
let gameOver;
let paused;
let animationId;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function rotate(matrix) {
  return matrix[0].map((_, i) => matrix.map((row) => row[i]).reverse());
}

function randomPiece() {
  const keys = Object.keys(SHAPES);
  const type = keys[Math.floor(Math.random() * keys.length)];
  const shape = SHAPES[type].map((row) => [...row]);
  return {
    x: Math.floor((COLS - shape[0].length) / 2),
    y: 0,
    shape,
    type,
  };
}

function drawCell(x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
  ctx.lineWidth = 0.06;
  ctx.strokeRect(x, y, 1, 1);
}

function drawBoard() {
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, COLS, ROWS);

  board.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell) {
        drawCell(x, y, cell);
      }
    });
  });
}

function drawPiece(piece) {
  piece.shape.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value) {
        drawCell(piece.x + x, piece.y + y, COLORS[piece.type]);
      }
    });
  });
}

function collides(piece, offsetX = 0, offsetY = 0, testShape = piece.shape) {
  return testShape.some((row, y) =>
    row.some((value, x) => {
      if (!value) {
        return false;
      }

      const nextX = piece.x + x + offsetX;
      const nextY = piece.y + y + offsetY;

      if (nextX < 0 || nextX >= COLS || nextY >= ROWS) {
        return true;
      }

      if (nextY < 0) {
        return false;
      }

      return Boolean(board[nextY][nextX]);
    }),
  );
}

function mergePiece(piece) {
  piece.shape.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value && piece.y + y >= 0) {
        board[piece.y + y][piece.x + x] = COLORS[piece.type];
      }
    });
  });
}

function clearLines() {
  let cleared = 0;

  for (let y = board.length - 1; y >= 0; y -= 1) {
    if (board[y].every((cell) => cell !== 0)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(0));
      cleared += 1;
      y += 1;
    }
  }

  if (cleared > 0) {
    const lineScore = [0, 100, 300, 500, 800];
    score += lineScore[cleared] * level;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(110, 1000 - (level - 1) * 85);
    updateHUD();
  }
}

function spawnPiece() {
  currentPiece = randomPiece();

  if (collides(currentPiece)) {
    setGameOver();
  }
}

function movePiece(direction) {
  if (!collides(currentPiece, direction, 0)) {
    currentPiece.x += direction;
  }
}

function softDrop() {
  if (!collides(currentPiece, 0, 1)) {
    currentPiece.y += 1;
    score += 1;
    updateHUD();
    return;
  }

  mergePiece(currentPiece);
  clearLines();
  spawnPiece();
}

function hardDrop() {
  let steps = 0;
  while (!collides(currentPiece, 0, 1)) {
    currentPiece.y += 1;
    steps += 1;
  }

  if (steps > 0) {
    score += steps * 2;
    updateHUD();
  }

  mergePiece(currentPiece);
  clearLines();
  spawnPiece();
}

function rotatePiece() {
  const rotated = rotate(currentPiece.shape);
  const kickOffsets = [0, -1, 1, -2, 2];

  for (const offset of kickOffsets) {
    if (!collides(currentPiece, offset, 0, rotated)) {
      currentPiece.x += offset;
      currentPiece.shape = rotated;
      return;
    }
  }
}

function updateHUD() {
  scoreEl.textContent = String(score);
  levelEl.textContent = String(level);
  linesEl.textContent = String(lines);
}

function setOverlay(text) {
  overlayText.textContent = text;
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

function setGameOver() {
  gameOver = true;
  cancelAnimationFrame(animationId);
  setOverlay('Game Over - R 키로 재시작');
}

function togglePause() {
  if (gameOver) {
    return;
  }

  paused = !paused;

  if (paused) {
    setOverlay('일시정지 - P 키로 계속');
    cancelAnimationFrame(animationId);
    return;
  }

  hideOverlay();
  lastTime = performance.now();
  animationId = requestAnimationFrame(update);
}

function resetGame() {
  board = createBoard();
  currentPiece = randomPiece();
  dropCounter = 0;
  dropInterval = 1000;
  lastTime = 0;
  score = 0;
  level = 1;
  lines = 0;
  gameOver = false;
  paused = false;
  updateHUD();
  hideOverlay();

  cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(update);
}

function update(time = 0) {
  if (paused || gameOver) {
    return;
  }

  const deltaTime = time - lastTime;
  lastTime = time;
  dropCounter += deltaTime;

  if (dropCounter > dropInterval) {
    softDrop();
    dropCounter = 0;
  }

  drawBoard();
  drawPiece(currentPiece);
  animationId = requestAnimationFrame(update);
}

window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyR') {
    resetGame();
    return;
  }

  if (!currentPiece || gameOver) {
    return;
  }

  if (event.code === 'KeyP') {
    togglePause();
    return;
  }

  if (paused) {
    return;
  }

  switch (event.code) {
    case 'ArrowLeft':
      event.preventDefault();
      movePiece(-1);
      break;
    case 'ArrowRight':
      event.preventDefault();
      movePiece(1);
      break;
    case 'ArrowDown':
      event.preventDefault();
      softDrop();
      break;
    case 'ArrowUp':
      event.preventDefault();
      rotatePiece();
      break;
    case 'Space':
      event.preventDefault();
      hardDrop();
      break;
    default:
      break;
  }

  drawBoard();
  drawPiece(currentPiece);
});

startBtn.addEventListener('click', resetGame);

setOverlay('시작 버튼 또는 R 키를 누르세요');
updateHUD();
drawBoard();
