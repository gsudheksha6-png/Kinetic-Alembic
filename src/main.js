// Kinetic Alembic — Canvas Initialization & Main Rendering Loop

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 540;
const MOMENTUM_MAX = 100;
const MOMENTUM_ACTIVATION_THRESHOLD = 35;
const HEAT_MAX = 100;
const HEAT_WARNING_THRESHOLD = 70;
const HEAT_OVERHEAT_LIMIT = 85;

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

// UI References
const startScreen = document.getElementById("start-screen");
const startBtn = document.getElementById("start-btn");
const endScreen = document.getElementById("end-screen");
const endTitle = document.getElementById("end-title");
const endMessage = document.getElementById("end-message");
const endScore = document.getElementById("end-score");
const nextLevelBtn = document.getElementById("next-level-btn");
const playAgainBtn = document.getElementById("play-again-btn");
const condenseBtn = document.getElementById("condense-btn");
const restartBtn = document.getElementById("restart-btn");
const soundToggleBtn = document.getElementById("sound-toggle-btn");
const touchLeftBtn = document.getElementById("touch-left-btn");
const touchRightBtn = document.getElementById("touch-right-btn");
const touchCondenseBtn = document.getElementById("touch-condense-btn");
const touchLaneBtn = document.getElementById("touch-lane-btn");
const achievementsBtn = document.getElementById("achievements-btn");
const achievementsScreen = document.getElementById("achievements-screen");
const achievementsList = document.getElementById("achievements-list");
const closeAchievementsBtn = document.getElementById("close-achievements-btn");
const statsBtn = document.getElementById("stats-btn");
const statsScreen = document.getElementById("stats-screen");
const statsList = document.getElementById("stats-list");
const closeStatsBtn = document.getElementById("close-stats-btn");

// Statistics System (persisted in localStorage)
const STATS_STORAGE_KEY = "kinetic_alembic_stats";
const defaultStats = {
  attempts: 0,
  successes: 0,
  pureElixirs: 0,
  overheats: 0,
  levelsCompleted: 0,
  highScore: 0,
};

let playerStats = { ...defaultStats };
try {
  playerStats = { ...defaultStats, ...JSON.parse(localStorage.getItem(STATS_STORAGE_KEY) || "{}") };
} catch {
  playerStats = { ...defaultStats };
}

function saveStats() {
  if (state.score > playerStats.highScore) {
    playerStats.highScore = state.score;
  }
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(playerStats));
  } catch {
    // ignore storage errors
  }
}

function renderStatsList() {
  if (!statsList) return;
  const rate =
    playerStats.attempts > 0
      ? Math.round((playerStats.successes / playerStats.attempts) * 100)
      : 0;
  statsList.innerHTML = [
    `<li><strong>Highest Score:</strong> ${playerStats.highScore}</li>`,
    `<li><strong>Success Rate:</strong> ${rate}% (${playerStats.successes} / ${playerStats.attempts})</li>`,
    `<li><strong>Total Attempts:</strong> ${playerStats.attempts}</li>`,
    `<li><strong>Pure Elixirs Collected:</strong> ${playerStats.pureElixirs}</li>`,
    `<li><strong>Overheating Incidents:</strong> ${playerStats.overheats}</li>`,
    `<li><strong>Completed Levels:</strong> ${playerStats.levelsCompleted}</li>`,
  ].join("");
}

// Achievement System (persisted in localStorage)
const ACHIEVEMENTS_STORAGE_KEY = "kinetic_alembic_achievements";
const ACHIEVEMENT_DEFS = [
  { id: "first_pure", title: "First Distillation", desc: "Collect your first pure elixir." },
  { id: "elixir_master", title: "Elixir Master", desc: "Collect 5 pure elixirs in a single level." },
  { id: "cool_operator", title: "Cool Operator", desc: "Complete a level without hitting overheat lockout." },
  { id: "speed_alchemist", title: "Speed Alchemist", desc: "Complete a level with at least 45 seconds left." },
  { id: "flow_master", title: "Flow Master", desc: "Trigger a conveyor reversal and keep distilling." },
];

let unlockedAchievements = {};
try {
  unlockedAchievements = JSON.parse(localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY) || "{}");
} catch {
  unlockedAchievements = {};
}

function unlockAchievement(id) {
  if (unlockedAchievements[id]) return;
  const def = ACHIEVEMENT_DEFS.find((a) => a.id === id);
  if (!def) return;
  unlockedAchievements[id] = true;
  try {
    localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(unlockedAchievements));
  } catch {
    // ignore storage errors
  }
  state.feedback = {
    text: `ACHIEVEMENT UNLOCKED: ${def.title.toUpperCase()}!`,
    color: "#c084fc",
    timer: 2.2,
  };
}

function renderAchievementsList() {
  if (!achievementsList) return;
  achievementsList.innerHTML = ACHIEVEMENT_DEFS.map((a) => {
    const done = Boolean(unlockedAchievements[a.id]);
    return `<li><strong style="color:${done ? "#2cf2ff" : "#92a6c4"}">${done ? "✓" : "○"} ${a.title}</strong> — ${a.desc}</li>`;
  }).join("");
}

const ui = {
  level: document.getElementById("level-value"),
  score: document.getElementById("score-value"),
  timer: document.getElementById("timer-value"),
  elixirs: document.getElementById("elixirs-value"),
  elixirsBar: document.getElementById("elixirs-bar-fill"),
  elixirsTrack: document.getElementById("elixirs-bar-track"),
  heatText: document.getElementById("heat-value"),
  heatBar: document.getElementById("heat-bar-fill"),
  heatTrack: document.getElementById("heat-bar-track"),
  momentumText: document.getElementById("momentum-value"),
  momentumBar: document.getElementById("momentum-bar-fill"),
  momentumTrack: document.getElementById("momentum-bar-track"),
};

// Shared Rendering State
const state = {
  mode: "title", // "title" | "playing"
  soundEnabled: true,
  lastCrankSound: 0,
  level: 1,
  score: 0,
  timeRemaining: 90,
  elixirsCollected: 0,
  elixirsTarget: 3,
  hitOverheatThisLevel: false,
  condensationCount: 0,
  activeLane: 0, // 0 = Upper Lane (1), 1 = Lower Lane (2)
  heatLimit: HEAT_OVERHEAT_LIMIT,
  heat: 28,
  momentum: 0,
  condenserActive: false,
  crankAngle: 0,
  crankVelocity: 0,
  crankMaxVelocity: 10,
  crankInputDir: 0,
  crankSparks: [],
  beltOffset: 0,
  beltSpeed: 75,
  beltDir: 1, // 1 = right, -1 = left
  beltInterrupted: false,
  beltFlashTimer: 0,
  beltTimer: 0,
  windMode: "steady", // "steady" | "swirl" | "gust"
  windTimer: 0,
  stars: [],
  vaporParticles: [],
  impactEffects: [],
  vials: [],
  feedback: null, // { text, color, timer }
  elapsed: 0,
};

// Lightweight Procedural Web Audio Synthesizer
let audioCtx = null;

function playSound(type) {
  if (!state.soundEnabled) return;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  if (type === "crank") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(140 + state.momentum * 1.4, now);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.start(now);
    osc.stop(now + 0.055);
  } else if (type === "condense") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.start(now);
    osc.stop(now + 0.17);
  } else if (type === "collect") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.setValueAtTime(659.25, now + 0.08);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.start(now);
    osc.stop(now + 0.29);
  } else if (type === "win") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(554.37, now + 0.12);
    osc.frequency.setValueAtTime(659.25, now + 0.24);
    osc.frequency.setValueAtTime(880, now + 0.36);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.start(now);
    osc.stop(now + 0.66);
  }
}

function showEndScreen(title, message, canAdvance = false) {
  if (!endScreen) return;
  endTitle.textContent = title;
  endMessage.textContent = message;
  endScore.textContent = `Score: ${state.score}  •  Elixirs: ${state.elixirsCollected} / ${state.elixirsTarget}`;
  if (nextLevelBtn) {
    nextLevelBtn.classList.toggle("is-hidden", !canAdvance);
  }
  endScreen.classList.remove("is-hidden");
}

function hideEndScreen() {
  endScreen?.classList.add("is-hidden");
}

// Trigger Condensation Attempt
function triggerCondensation() {
  if (state.mode !== "playing") return;

  if (state.momentum < MOMENTUM_ACTIVATION_THRESHOLD) {
    state.feedback = {
      text: `NEED ${MOMENTUM_ACTIVATION_THRESHOLD}% MOMENTUM!`,
      color: "#ff4d6d",
      timer: 1.5,
    };
    state.impactEffects.push({ x: 580, y: 306, r: 8, alpha: 0.9, rgb: "255, 77, 109" });
    return;
  }

  // Prevent condensation when flask temperature exceeds the permitted limit
  if (state.heat >= state.heatLimit) {
    state.hitOverheatThisLevel = true;
    playerStats.overheats += 1;
    saveStats();
    state.feedback = {
      text: `OVERHEAT! WAIT FOR FLASK TO COOL (< ${state.heatLimit}%)`,
      color: "#ff4d6d",
      timer: 1.8,
    };
    state.impactEffects.push({ x: 290, y: 290, r: 16, alpha: 0.95, rgb: "255, 77, 109" });
    return;
  }

  // Increase heat during condensation and track activation count
  state.heat = Math.min(HEAT_MAX, state.heat + 14);
  state.condensationCount += 1;

  // Special mechanic: reverse conveyor directions after every 3rd condensation activation
  const triggeredReversal = state.condensationCount % 3 === 0;
  if (triggeredReversal) {
    state.beltDir *= -1;
    state.beltFlashTimer = 1.4;
    unlockAchievement("flow_master");
    for (const p of state.vaporParticles) {
      if (p.zone === "nozzle") {
        p.vx += state.beltDir * 35;
      }
    }
  }

  // Calculate elixir quality from flask temperature, momentum stability, and nozzle timing
  const heatOptimal = state.heat >= 40 && state.heat <= 75;
  const momentumStable = state.momentum >= 50 && state.momentum <= 85;
  const vialAligned = state.vials.some(
    (v) =>
      (state.level === 1 || v.lane === state.activeLane) &&
      Math.abs(v.x - 580) <= 52
  );
  const windBonus =
    state.windMode === "steady" ? 0.1 : state.windMode === "swirl" ? 0.03 : -0.05;

  const rawQuality =
    (heatOptimal ? 0.48 : 0.22) +
    (momentumStable ? 0.28 : 0.14) +
    (vialAligned ? 0.22 : 0.05) +
    windBonus;
  const quality = Math.max(0.2, Math.min(1, rawQuality));
  const pct = Math.round(quality * 100);

  // Determine quality tier & visual color
  const tier =
    quality >= 0.8 ? "PURE" : quality >= 0.55 ? "HIGH-QUALITY" : "STANDARD";
  const tierColor =
    tier === "PURE" ? "#2cf2ff" : tier === "HIGH-QUALITY" ? "#c084fc" : "#ff9d3b";
  const tierRgb =
    tier === "PURE"
      ? "44, 242, 255"
      : tier === "HIGH-QUALITY"
        ? "192, 132, 252"
        : "255, 157, 59";
  const scoreAward =
    tier === "PURE" ? 150 : tier === "HIGH-QUALITY" ? 90 : 45;

  // Helpful tip explaining what boosted or lowered quality
  const tip = !heatOptimal
    ? "Adjust heat (40–75%)"
    : !momentumStable
      ? "Hold steady momentum (50–85%)"
      : !vialAligned
        ? "Time drop with a vial"
        : "Perfect alignment!";

  // Transform vapor fraction into a burst of elixir drops
  for (let i = 0; i < (tier === "PURE" ? 8 : 6); i++) {
    state.vaporParticles.push({
      zone: "nozzle",
      status: "active",
      x: 580 + (Math.random() - 0.5) * 16,
      y: 310 + Math.random() * 6,
      vx: (Math.random() - 0.5) * 28,
      vy: 85 + Math.random() * 35,
      r: 4 + Math.random() * 2.5,
      purity: quality,
      alpha: 0.95,
    });
  }

  // Consume a small pulse of momentum energy
  state.momentum = Math.max(0, state.momentum - 14);
  state.score += scoreAward;
  playerStats.attempts += 1;
  state.impactEffects.push({ x: 580, y: 310, r: tier === "PURE" ? 12 : 9, alpha: 1, rgb: tierRgb });

  if (tier === "PURE") {
    state.elixirsCollected += 1;
    playerStats.successes += 1;
    playerStats.pureElixirs += 1;
    saveStats();
    unlockAchievement("first_pure");
    if (state.elixirsCollected >= 5) unlockAchievement("elixir_master");
    playSound("collect");
    state.feedback = {
      text: triggeredReversal
        ? `PURE ELIXIR (${pct}%, +${scoreAward}) — CONVEYOR REVERSED!`
        : `PURE ELIXIR! (${pct}%, +${scoreAward}) • ${tip}`,
      color: triggeredReversal ? "#ff9d3b" : tierColor,
      timer: 1.9,
    };

    if (state.elixirsCollected >= state.elixirsTarget) {
      playSound("win");
      playerStats.levelsCompleted += 1;
      saveStats();
      if (!state.hitOverheatThisLevel) unlockAchievement("cool_operator");
      if (state.timeRemaining >= 45) unlockAchievement("speed_alchemist");
      state.mode = "won";
      if (state.level === 1) {
        showEndScreen(
          "Level 1 Complete!",
          "You mastered momentum, condensation, and heat control. Ready for dual conveyor lanes?",
          true
        );
      } else {
        showEndScreen(
          "Victory!",
          "You collected all pure elixirs across both orbital conveyor lanes!",
          false
        );
      }
    }
  } else {
    playSound("condense");
    saveStats();
    state.feedback = {
      text: triggeredReversal
        ? `${tier} (${pct}%, +${scoreAward}) — CONVEYOR REVERSED!`
        : `${tier} ELIXIR (${pct}%, +${scoreAward}) • ${tip}`,
      color: tierColor,
      timer: 1.9,
    };
  }
}

// Keyboard Input State
const keys = {
  left: false,
  right: false,
};

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyA" || e.code === "ArrowLeft") {
    keys.left = true;
    e.preventDefault();
  } else if (e.code === "KeyD" || e.code === "ArrowRight") {
    keys.right = true;
    e.preventDefault();
  } else if (e.code === "Space" && state.mode === "playing") {
    e.preventDefault();
    if (!e.repeat) {
      triggerCondensation();
    }
  } else if (e.code === "KeyW" || e.code === "ArrowUp") {
    state.activeLane = 0;
  } else if (e.code === "KeyS" || e.code === "ArrowDown") {
    if (state.level === 2) state.activeLane = 1;
  } else if (e.code === "Enter" && state.mode === "won" && state.level === 1) {
    startLevel(2);
  } else if (e.code === "KeyR" && state.mode !== "title") {
    startLevel(state.level);
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "KeyA" || e.code === "ArrowLeft") {
    keys.left = false;
  } else if (e.code === "KeyD" || e.code === "ArrowRight") {
    keys.right = false;
  }
});

// Initialize Stars
function initStars(count = 75) {
  state.stars = Array.from({ length: count }, (_, i) => ({
    x: (i * 137.5) % CANVAS_WIDTH,
    y: (i * 73.1) % (CANVAS_HEIGHT * 0.72),
    r: 0.8 + (i % 3) * 0.65,
    alpha: 0.35 + (i % 5) * 0.13,
    twinkleSpeed: 1 + (i % 4) * 0.45,
  }));
}

// Initialize Conveyor Vials for Active Level
function initVials() {
  state.vials = [
    { x: 180, lane: 0, fill: 0.85, state: "pure" },
    { x: 420, lane: 0, fill: 0.45, state: "filling" },
    { x: 660, lane: 0, fill: 0, state: "empty" },
    { x: 900, lane: 0, fill: 0, state: "empty" },
  ];
  if (state.level === 2) {
    state.vials.push(
      { x: 120, lane: 1, fill: 0, state: "empty" },
      { x: 440, lane: 1, fill: 0.5, state: "filling" },
      { x: 760, lane: 1, fill: 0, state: "empty" }
    );
  }
}

function startLevel(levelNum) {
  state.level = levelNum;
  state.score = levelNum === 1 ? 0 : state.score;
  state.timeRemaining = levelNum === 1 ? 90 : 75;
  state.elixirsCollected = 0;
  state.elixirsTarget = levelNum === 1 ? 3 : 5;
  state.hitOverheatThisLevel = false;
  state.condensationCount = 0;
  state.heatLimit = levelNum === 1 ? HEAT_OVERHEAT_LIMIT : 75;
  state.activeLane = 0;
  state.heat = 28;
  state.momentum = 0;
  state.condenserActive = false;
  state.crankVelocity = 0;
  state.crankInputDir = 0;
  state.beltSpeed = levelNum === 1 ? 75 : 95;
  state.beltDir = 1;
  state.beltTimer = 0;
  state.beltInterrupted = false;
  state.beltFlashTimer = 0;
  state.windMode = "steady";
  state.windTimer = 0;
  state.crankSparks.length = 0;
  state.vaporParticles.length = 0;
  state.impactEffects.length = 0;
  state.feedback =
    levelNum === 2
      ? { text: "LEVEL 2: TWO LANES! USE W/S OR ↑/↓ TO SWITCH", color: "#c084fc", timer: 2.6 }
      : null;
  initVials();
  state.mode = "playing";
  startScreen?.classList.add("is-hidden");
  hideEndScreen();
  syncHUD();
}

// Reusable Drawing Helpers
function drawSpaceBackground(t) {
  const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  bg.addColorStop(0, "#050814");
  bg.addColorStop(0.55, "#0c1229");
  bg.addColorStop(1, "#090d1f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Subtle nebula glows shifting gently with gameplay progress
  const progress = Math.min(1, state.elixirsCollected / Math.max(1, state.elixirsTarget));
  const nebulaPurple = ctx.createRadialGradient(210, 140, 20, 210, 140, 280);
  nebulaPurple.addColorStop(0, `rgba(168, 85, 247, ${(0.18 + progress * 0.14).toFixed(2)})`);
  nebulaPurple.addColorStop(1, "rgba(168, 85, 247, 0)");
  ctx.fillStyle = nebulaPurple;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const nebulaCyan = ctx.createRadialGradient(740, 170, 20, 740, 170, 260);
  nebulaCyan.addColorStop(0, `rgba(44, 242, 255, ${(0.14 + progress * 0.16).toFixed(2)})`);
  nebulaCyan.addColorStop(1, "rgba(44, 242, 255, 0)");
  ctx.fillStyle = nebulaCyan;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Distant ringed planet for orbital atmosphere
  ctx.save();
  ctx.translate(790, 118);
  const planetGrad = ctx.createRadialGradient(-12, -12, 8, 0, 0, 48);
  planetGrad.addColorStop(0, "#38bdf8");
  planetGrad.addColorStop(0.6, "#312e81");
  planetGrad.addColorStop(1, "#0f172a");
  ctx.fillStyle = planetGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(44, 242, 255, 0.28)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 74, 14, -0.22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Twinkling stars
  for (const star of state.stars) {
    const twinkle = 0.65 + 0.35 * Math.sin(t * star.twinkleSpeed + star.x);
    ctx.fillStyle = `rgba(220, 242, 255, ${(star.alpha * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drifting ambient space dust reacting to wind conditions
  const windDrift =
    state.windMode === "gust" ? 48 : state.windMode === "lull" ? 8 : state.windMode === "swirl" ? 26 : 16;
  ctx.fillStyle = "rgba(44, 242, 255, 0.22)";
  for (let i = 0; i < 16; i++) {
    const dx = ((i * 83 + t * windDrift * (0.6 + (i % 3) * 0.2)) % (CANVAS_WIDTH + 20)) - 10;
    const dy =
      ((i * 47 + Math.sin(t * 1.4 + i) * (state.windMode === "swirl" ? 18 : 6)) %
        (CANVAS_HEIGHT * 0.78)) +
      16;
    ctx.beginPath();
    ctx.arc(dx, dy, 1.2 + (i % 2) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLaboratoryFrame() {
  // Observatory floor deck
  ctx.fillStyle = "#111830";
  ctx.fillRect(0, 415, CANVAS_WIDTH, CANVAS_HEIGHT - 415);

  ctx.strokeStyle = "rgba(44, 242, 255, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 415);
  ctx.lineTo(CANVAS_WIDTH, 415);
  ctx.stroke();

  // Condenser pipe from reagent flask to conveyor nozzle
  const condenserOn = state.condenserActive;
  ctx.save();
  ctx.strokeStyle = condenserOn
    ? "rgba(44, 242, 255, 0.52)"
    : "rgba(120, 140, 180, 0.22)";
  ctx.lineWidth = 18;
  ctx.lineCap = "round";
  if (condenserOn) {
    ctx.shadowColor = "#2cf2ff";
    ctx.shadowBlur = 16;
  }
  ctx.beginPath();
  ctx.moveTo(290, 210);
  ctx.bezierCurveTo(290, 105, 580, 105, 580, 295);
  ctx.stroke();

  ctx.strokeStyle = condenserOn
    ? "rgba(180, 252, 255, 0.85)"
    : "rgba(148, 163, 184, 0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(290, 210);
  ctx.bezierCurveTo(290, 105, 580, 105, 580, 295);
  ctx.stroke();

  // Moving energy stream pulses along condenser pipe when active
  if (condenserOn) {
    ctx.save();
    ctx.setLineDash([16, 28]);
    ctx.lineDashOffset = -state.elapsed * 95;
    ctx.strokeStyle = "#2cf2ff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(290, 210);
    ctx.bezierCurveTo(290, 105, 580, 105, 580, 295);
    ctx.stroke();
    ctx.restore();
  }

  // Drip nozzle
  ctx.fillStyle = condenserOn ? "#1b334f" : "#1e2948";
  ctx.strokeStyle = condenserOn ? "#2cf2ff" : "rgba(148, 163, 184, 0.5)";
  ctx.lineWidth = 2;
  ctx.fillRect(566, 292, 28, 18);
  ctx.strokeRect(566, 292, 28, 18);

  // Condenser status indicator badge
  ctx.shadowBlur = 0;
  ctx.font = "700 11px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = condenserOn ? "#2cf2ff" : "rgba(180, 195, 220, 0.72)";
  ctx.fillText(
    condenserOn
      ? "CONDENSER: ACTIVE"
      : `CONDENSER: NEED ${MOMENTUM_ACTIVATION_THRESHOLD}% MOMENTUM`,
    435,
    126
  );
  ctx.restore();
}

function drawCrankMechanism(cx, cy, radius, angle, velocity, inputDir) {
  const speedRatio = Math.min(1, Math.abs(velocity) / state.crankMaxVelocity);

  ctx.save();
  ctx.translate(cx, cy);

  // Outer glow ring scales with momentum
  ctx.strokeStyle =
    inputDir > 0
      ? "rgba(44, 242, 255, 0.85)"
      : inputDir < 0
        ? "rgba(255, 157, 59, 0.85)"
        : `rgba(168, 85, 247, ${(0.35 + speedRatio * 0.45).toFixed(2)})`;
  ctx.lineWidth = 4 + speedRatio * 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 8, 0, Math.PI * 2);
  ctx.stroke();

  // Active directional torque arc feedback
  if (inputDir !== 0) {
    ctx.save();
    ctx.strokeStyle = inputDir > 0 ? "#2cf2ff" : "#ff9d3b";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.shadowColor = inputDir > 0 ? "#2cf2ff" : "#ff9d3b";
    ctx.shadowBlur = 14;
    const startA = angle - inputDir * 0.9;
    const endA = angle;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 18, Math.min(startA, endA), Math.max(startA, endA));
    ctx.stroke();
    ctx.restore();
  }

  // Flywheel body
  ctx.fillStyle = "#141d38";
  ctx.strokeStyle = speedRatio > 0.6 ? "#2cf2ff" : "#7dd3fc";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating spokes
  ctx.rotate(angle);
  ctx.strokeStyle = inputDir < 0 ? "#ff9d3b" : "#a855f7";
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.stroke();
  }

  // Crank handle knob with glow when active
  ctx.save();
  if (inputDir !== 0 || speedRatio > 0.25) {
    ctx.shadowColor = inputDir < 0 ? "#ff9d3b" : "#2cf2ff";
    ctx.shadowBlur = 14;
  }
  ctx.fillStyle = inputDir < 0 ? "#ff9d3b" : "#2cf2ff";
  ctx.beginPath();
  ctx.arc(radius * 0.72, 0, 10 + (inputDir !== 0 ? 2 : 0), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Center hub
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Render crank feedback sparks
  for (const s of state.crankSparks) {
    ctx.save();
    ctx.fillStyle = s.color.replace("ALPHA", s.alpha.toFixed(3));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle control hint below the crank
  ctx.save();
  ctx.font = "700 12px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = inputDir !== 0 ? "#2cf2ff" : "rgba(180, 200, 230, 0.7)";
  ctx.fillText("A / D  OR  ← / →", cx, cy + radius + 34);
  ctx.restore();
}

function drawReagentFlask(cx, cy, heatPercent) {
  const glowColor =
    heatPercent >= 76
      ? "rgba(255, 77, 109, 0.55)"
      : heatPercent >= 40
        ? "rgba(44, 242, 255, 0.55)"
        : "rgba(168, 85, 247, 0.35)";

  ctx.save();
  // Burner base
  ctx.fillStyle = "#1b2442";
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = 2;
  ctx.fillRect(cx - 58, cy + 56, 116, 16);
  ctx.strokeRect(cx - 58, cy + 56, 116, 16);

  // Flask bulb
  ctx.fillStyle = "rgba(18, 30, 58, 0.78)";
  ctx.strokeStyle = "rgba(180, 245, 255, 0.8)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy + 12, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Flask liquid
  const liquidHeight = 20 + (heatPercent / 100) * 28;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy + 12, 42, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = glowColor;
  ctx.fillRect(cx - 46, cy + 58 - liquidHeight, 92, liquidHeight);
  ctx.restore();

  // Warning glow when approaching dangerous heat
  if (heatPercent >= HEAT_WARNING_THRESHOLD) {
    const pulse = 0.45 + 0.55 * Math.abs(Math.sin(state.elapsed * 8));
    ctx.save();
    ctx.strokeStyle = `rgba(255, 77, 109, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 4;
    ctx.shadowColor = "#ff4d6d";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(cx, cy + 12, 56, 0, Math.PI * 2);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.font = "800 11px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ff4d6d";
    ctx.fillText(
      heatPercent >= HEAT_OVERHEAT_LIMIT ? "OVERHEAT LOCKOUT!" : "HEAT WARNING!",
      cx,
      cy - 94
    );
    ctx.restore();
  }

  // Flask neck
  ctx.fillStyle = "rgba(18, 30, 58, 0.82)";
  ctx.fillRect(cx - 16, cy - 82, 32, 52);
  ctx.strokeRect(cx - 16, cy - 82, 32, 52);

  ctx.restore();
}

function drawVaporParticle(p) {
  ctx.save();
  const isPure = p.purity >= 0.6;
  const color = isPure ? "44, 242, 255" : "255, 157, 59";
  ctx.fillStyle = `rgba(${color}, ${p.alpha.toFixed(3)})`;
  ctx.shadowColor = isPure ? "#2cf2ff" : "#ff9d3b";
  ctx.shadowBlur = isPure ? 10 : 6;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawImpactEffect(fx) {
  ctx.save();
  ctx.strokeStyle = `rgba(${fx.rgb}, ${fx.alpha.toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(fx.x, fx.y, fx.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawWindBadge() {
  ctx.save();
  ctx.font = "700 11px Inter, system-ui, sans-serif";
  ctx.textAlign = "right";
  const label = state.windMode === "lull" ? "GUST LULL" : state.windMode.toUpperCase();
  const color =
    state.windMode === "gust"
      ? "#ff9d3b"
      : state.windMode === "swirl"
        ? "#c084fc"
        : state.windMode === "lull"
          ? "#94a3b8"
          : "#2cf2ff";
  ctx.fillStyle = "rgba(13, 19, 36, 0.78)";
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.fillRect(CANVAS_WIDTH - 156, 16, 140, 26);
  ctx.strokeRect(CANVAS_WIDTH - 156, 16, 140, 26);
  ctx.fillStyle = color;
  ctx.fillText(`WIND: ${label}`, CANVAS_WIDTH - 28, 33);
  ctx.restore();
}

function drawConveyorBelt(offset, y = 392, laneIndex = 0, label = "LANE 1") {
  const height = 24;
  const isFlashing = state.beltFlashTimer > 0;
  const isInterrupted = state.beltInterrupted;
  const isActive = state.level === 1 || state.activeLane === laneIndex;
  const arrowDir = laneIndex === 1 ? -state.beltDir : state.beltDir;

  ctx.save();
  // Belt track
  ctx.fillStyle = isInterrupted ? "#2b1624" : isActive ? "#161f38" : "#0e1428";
  ctx.fillRect(0, y, CANVAS_WIDTH, height);

  ctx.strokeStyle = isInterrupted
    ? "#ff4d6d"
    : isFlashing
      ? "#ff9d3b"
      : isActive
        ? "#2cf2ff"
        : "rgba(168, 85, 247, 0.4)";
  ctx.lineWidth = isFlashing || isInterrupted || isActive ? 2.5 : 1.5;
  ctx.strokeRect(0, y, CANVAS_WIDTH, height);

  // Moving directional chevrons
  ctx.strokeStyle = isInterrupted
    ? "rgba(255, 77, 109, 0.65)"
    : isFlashing
      ? "rgba(255, 157, 59, 0.85)"
      : isActive
        ? "rgba(44, 242, 255, 0.55)"
        : "rgba(168, 85, 247, 0.3)";
  ctx.lineWidth = 3;
  const spacing = 48;
  const dirOffset = laneIndex === 1 ? -offset : offset;
  const shift = ((dirOffset % spacing) + spacing) % spacing;
  for (let x = -spacing + shift; x < CANVAS_WIDTH + spacing; x += spacing) {
    ctx.beginPath();
    ctx.moveTo(x - 6 * arrowDir, y + 5);
    ctx.lineTo(x + 6 * arrowDir, y + height / 2);
    ctx.lineTo(x - 6 * arrowDir, y + height - 5);
    ctx.stroke();
  }

  // Flow direction indicator badge
  ctx.font = "700 11px Inter, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = isInterrupted
    ? "#ff4d6d"
    : isFlashing
      ? "#ff9d3b"
      : isActive
        ? "#2cf2ff"
        : "#a78bfa";
  const statusText = isInterrupted
    ? `${label}: HALTED (OVERHEAT)`
    : `${label}${state.level === 2 && isActive ? " [ACTIVE]" : ""}: ${arrowDir > 0 ? "RIGHT →" : "← LEFT"}`;
  ctx.fillText(statusText, 16, y + height + 16);
  ctx.restore();
}

function drawCollectionVial(vial) {
  const x = vial.x;
  const y = vial.lane === 1 ? 468 : 392;
  const w = 34;
  const h = 44;

  ctx.save();
  // Vial body
  ctx.fillStyle = "rgba(12, 22, 46, 0.85)";
  ctx.strokeStyle =
    vial.state === "pure" ? "#2cf2ff" : "rgba(196, 220, 255, 0.65)";
  ctx.lineWidth = 2.5;
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.strokeRect(x - w / 2, y - h, w, h);

  // Liquid fill
  if (vial.fill > 0) {
    const fillH = Math.round((h - 6) * vial.fill);
    ctx.fillStyle =
      vial.state === "pure" ? "rgba(44, 242, 255, 0.8)" : "rgba(168, 85, 247, 0.72)";
    ctx.fillRect(x - w / 2 + 3, y - 3 - fillH, w - 6, fillH);
  }

  // Rim
  ctx.fillStyle = "#2b3960";
  ctx.fillRect(x - w / 2 - 4, y - h - 6, w + 8, 6);
  ctx.restore();
}

// Update Simulation
function update(dt) {
  state.elapsed += dt;
  const speedScale = state.mode === "playing" ? 1 : 0.45;

  // Cap transient particle arrays for consistent 60fps performance
  if (state.vaporParticles.length > 90) {
    state.vaporParticles.splice(0, state.vaporParticles.length - 90);
  }
  if (state.crankSparks.length > 40) {
    state.crankSparks.splice(0, state.crankSparks.length - 40);
  }
  if (state.impactEffects.length > 32) {
    state.impactEffects.splice(0, state.impactEffects.length - 32);
  }

  // Momentum-crank physics
  if (state.mode === "playing") {
    // Level 1 countdown timer
    state.timeRemaining = Math.max(0, state.timeRemaining - dt);
    if (state.timeRemaining <= 0) {
      state.mode = "lost";
      showEndScreen(
        "Time Expired",
        "The orbital distillation window closed before all pure elixirs were collected.",
        false
      );
      return;
    }

    const inputDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    state.crankInputDir = inputDir;

    const torque = 12.5;
    const drag = 2.6;

    if (inputDir !== 0) {
      state.crankVelocity += inputDir * torque * dt;
      if (state.elapsed - state.lastCrankSound > 0.14) {
        state.lastCrankSound = state.elapsed;
        playSound("crank");
      }
      // Spawn visual feedback sparks off the crank handle
      if (Math.random() < dt * 28) {
        const handleX = 135 + Math.cos(state.crankAngle) * (58 * 0.72);
        const handleY = 305 + Math.sin(state.crankAngle) * (58 * 0.72);
        state.crankSparks.push({
          x: handleX,
          y: handleY,
          vx: (Math.random() - 0.5) * 90,
          vy: (Math.random() - 0.5) * 90,
          r: 2 + Math.random() * 2.5,
          alpha: 0.95,
          color: inputDir > 0 ? "rgba(44, 242, 255, ALPHA)" : "rgba(255, 157, 59, ALPHA)",
        });
      }
    } else {
      // Natural angular friction / coasting
      state.crankVelocity *= Math.max(0, 1 - drag * dt);
      if (Math.abs(state.crankVelocity) < 0.04) {
        state.crankVelocity = 0;
      }
    }

    state.crankVelocity = Math.max(
      -state.crankMaxVelocity,
      Math.min(state.crankMaxVelocity, state.crankVelocity)
    );
    state.crankAngle += state.crankVelocity * dt;

    // Accumulate momentum energy consistently when cranking, with hard limits [0, MOMENTUM_MAX]
    const windEnergyFactor = state.windMode === "lull" ? 0.8 : state.windMode === "gust" ? 1.15 : 1;
    const energyGain = Math.abs(state.crankVelocity) * (inputDir !== 0 ? 5.2 : 0.8) * windEnergyFactor;
    const energyDecay = (inputDir === 0 ? 14 : 6) * (state.windMode === "lull" ? 1.25 : 1);
    state.momentum += (energyGain - energyDecay) * dt;
    state.momentum = Math.max(0, Math.min(MOMENTUM_MAX, state.momentum));

    // Condensation mechanism requires sufficient momentum
    state.condenserActive =
      state.momentum >= MOMENTUM_ACTIVATION_THRESHOLD && state.heat < HEAT_OVERHEAT_LIMIT;

    // Heat rises slowly while actively cranking, cools gradually when inactive
    if (inputDir !== 0) {
      state.heat += 5.5 * dt;
    } else {
      state.heat -= 8.5 * dt;
    }
    state.heat = Math.max(0, Math.min(HEAT_MAX, state.heat));
    if (state.heat >= HEAT_MAX) {
      state.mode = "lost";
      showEndScreen(
        "Thermal Failure",
        "The reagent flask exceeded its maximum heat limit and shattered.",
        false
      );
      return;
    }
  } else {
    state.crankInputDir = 0;
    state.crankAngle += dt * 1.1;
    state.momentum = 0;
    state.condenserActive = false;
  }

  // Update crank feedback sparks
  for (let i = state.crankSparks.length - 1; i >= 0; i--) {
    const s = state.crankSparks[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.alpha -= dt * 2.4;
    if (s.alpha <= 0) {
      state.crankSparks.splice(i, 1);
    }
  }

  // Conveyor interruption on overheat & periodic direction shift during gameplay
  if (state.beltFlashTimer > 0) {
    state.beltFlashTimer = Math.max(0, state.beltFlashTimer - dt);
  }
  const shouldInterrupt = state.mode === "playing" && state.heat >= HEAT_OVERHEAT_LIMIT;
  if (shouldInterrupt !== state.beltInterrupted) {
    state.beltInterrupted = shouldInterrupt;
    state.beltFlashTimer = 1.1;
  }

  if (state.mode === "playing" && !state.beltInterrupted && state.level > 1) {
    state.beltTimer += dt;
    if (state.beltTimer > 12) {
      state.beltTimer = 0;
      state.beltDir *= -1;
      state.beltFlashTimer = 1.0;
    }
  }

  const windSpeedMultiplier =
    state.windMode === "lull" ? 0.45 : state.windMode === "gust" ? 1.25 : 1;
  const effectiveBeltVel = state.beltInterrupted
    ? 0
    : state.beltSpeed * state.beltDir * speedScale * windSpeedMultiplier;
  state.beltOffset += effectiveBeltVel * dt;

  // Move vials smoothly across their assigned conveyor lane
  for (const vial of state.vials) {
    const laneDir = vial.lane === 1 ? -1 : 1;
    vial.x += effectiveBeltVel * laneDir * dt;
    if (vial.x > CANVAS_WIDTH + 40) {
      vial.x = -40;
      vial.fill = 0;
      vial.state = "empty";
    } else if (vial.x < -40) {
      vial.x = CANVAS_WIDTH + 40;
      vial.fill = 0;
      vial.state = "empty";
    }
  }

  // Cycle wind conditions periodically (Level 1 stays steady for tutorial control)
  if (state.level > 1) {
    state.windTimer += dt;
    if (state.windTimer > 6.5) {
      state.windTimer = 0;
      const modes = ["steady", "swirl", "gust", "lull"];
      const nextIdx = (modes.indexOf(state.windMode) + 1) % modes.length;
      state.windMode = modes[nextIdx];
      state.feedback = {
        text:
          state.windMode === "lull"
            ? "GUST LULL: SYSTEM SLOWING — CRANK HARDER!"
            : `WIND SHIFT: ${state.windMode.toUpperCase()}`,
        color: state.windMode === "lull" ? "#94a3b8" : state.windMode === "gust" ? "#ff9d3b" : "#c084fc",
        timer: 1.8,
      };
    }
  } else {
    state.windMode = "steady";
  }

  // Spawn rising vapor inside/above the reagent flask
  if (Math.random() < dt * (state.condenserActive ? 10 : 5)) {
    const purity = state.heat >= 40 && state.heat <= 75 ? 0.92 : 0.35;
    state.vaporParticles.push({
      zone: "flask",
      status: "active", // "active" | "collected" | "processed"
      x: 290 + (Math.random() - 0.5) * 26,
      y: 265 + Math.random() * 14,
      vx: (Math.random() - 0.5) * 14,
      vy: -(38 + Math.random() * 22),
      r: 3 + Math.random() * 3.5,
      purity,
      alpha: 0.72,
    });
  }

  // Spawn falling vapor droplets from the condenser nozzle when active (or preview mode)
  if ((state.condenserActive || state.mode === "title") && Math.random() < dt * 11) {
    const purity = state.heat >= 40 && state.heat <= 75 ? 0.95 : 0.4;
    state.vaporParticles.push({
      zone: "nozzle",
      status: "active",
      x: 580 + (Math.random() - 0.5) * 10,
      y: 312,
      vx: (Math.random() - 0.5) * 18,
      vy: 56 + Math.random() * 26,
      r: 3 + Math.random() * 3.8,
      purity,
      alpha: 0.88,
    });
  }

  // Update vapor particles with wind patterns & flask/conveyor interactions
  for (let i = state.vaporParticles.length - 1; i >= 0; i--) {
    const p = state.vaporParticles[i];

    // Wind offset
    let windX = 0;
    if (state.windMode === "swirl") {
      windX = Math.sin(state.elapsed * 4.5 + p.y * 0.06) * 42;
    } else if (state.windMode === "gust") {
      windX = 32 + Math.sin(state.elapsed * 7) * 28;
    }

    p.x += (p.vx + windX) * dt;
    p.y += p.vy * dt;
    // Particles near the conveyor surface are carried along by the belt flow
    if (p.zone === "nozzle" && p.y >= 362) {
      p.x += effectiveBeltVel * 0.65 * dt;
    }
    p.alpha -= dt * (p.zone === "flask" ? 0.65 : 0.55);

    // Skip already processed/collected particles to guarantee single collection
    if (p.status !== "active") {
      state.vaporParticles.splice(i, 1);
      continue;
    }

    // Flask neck boundary glow / processing check
    if (p.zone === "flask" && p.y <= 206 && Math.abs(p.x - 290) <= 24) {
      p.status = "processed";
      state.impactEffects.push({
        x: 290,
        y: 205,
        r: 6,
        alpha: 0.55,
        rgb: p.purity >= 0.6 ? "44, 242, 255" : "255, 157, 59",
      });
      state.vaporParticles.splice(i, 1);
      continue;
    }

    // Conveyor & collection vial boundary/distance checks
    if (p.zone === "nozzle") {
      let hitVial = null;
      for (const vial of state.vials) {
        const vialY = vial.lane === 1 ? 468 : 392;
        const dx = Math.abs(p.x - vial.x);
        const dy = vialY - p.y;
        if (dx <= 17 + p.r && dy >= 0 && dy <= 44 + p.r) {
          hitVial = vial;
          break;
        }
      }

      if (hitVial) {
        p.status = "collected";
        const isPure = p.purity >= 0.6;
        if (isPure && hitVial.fill < 1) {
          hitVial.fill = Math.min(1, hitVial.fill + 0.09);
          hitVial.state = hitVial.fill >= 0.95 ? "pure" : "filling";
        }
        state.impactEffects.push({
          x: p.x,
          y: Math.min(p.y, hitVial.lane === 1 ? 428 : 352),
          r: 4,
          alpha: 0.85,
          rgb: isPure ? "44, 242, 255" : "255, 157, 59",
        });
        state.vaporParticles.splice(i, 1);
        continue;
      }

      const beltBottomY = state.level === 2 ? 468 : 392;
      if (p.y >= beltBottomY) {
        p.status = "processed";
        state.impactEffects.push({
          x: p.x,
          y: beltBottomY,
          r: 3,
          alpha: 0.6,
          rgb: "168, 85, 247",
        });
        state.vaporParticles.splice(i, 1);
        continue;
      }
    }

    if (p.alpha <= 0) {
      state.vaporParticles.splice(i, 1);
    }
  }

  // Update feedback banner timer
  if (state.feedback) {
    state.feedback.timer -= dt;
    if (state.feedback.timer <= 0) {
      state.feedback = null;
    }
  }

  // Update visual impact ripples
  for (let i = state.impactEffects.length - 1; i >= 0; i--) {
    const fx = state.impactEffects[i];
    fx.r += dt * 42;
    fx.alpha -= dt * 2.2;
    if (fx.alpha <= 0) {
      state.impactEffects.splice(i, 1);
    }
  }
}

// Render Frame
function render() {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawSpaceBackground(state.elapsed);
  drawLaboratoryFrame();
  drawCrankMechanism(
    135,
    305,
    58,
    state.crankAngle,
    state.crankVelocity,
    state.crankInputDir
  );
  drawReagentFlask(290, 290, state.heat);

  for (const p of state.vaporParticles) {
    drawVaporParticle(p);
  }
  for (const fx of state.impactEffects) {
    drawImpactEffect(fx);
  }

  drawConveyorBelt(state.beltOffset, 392, 0, "LANE 1");
  if (state.level === 2) {
    drawConveyorBelt(state.beltOffset, 468, 1, "LANE 2");
  }
  for (const vial of state.vials) {
    drawCollectionVial(vial);
  }
  drawWindBadge();

  // Dynamic Level 1 tutorial guidance bar
  if (state.mode === "playing" && state.level === 1) {
    const remaining = Math.max(0, state.elixirsTarget - state.elixirsCollected);
    let hint = "";
    if (state.heat >= 68) {
      hint = "TIP: Flask is getting hot! Release crank briefly to cool down before 85%.";
    } else if (state.momentum < MOMENTUM_ACTIVATION_THRESHOLD) {
      hint = "STEP 1: Hold D or → to spin the crank and build momentum (35%+).";
    } else if (state.elixirsCollected === 0) {
      hint = "STEP 2: Press SPACE or click Condense to distill your first pure elixir!";
    } else {
      hint = `NICE! Keep heat below 85% and collect ${remaining} more pure elixir${remaining === 1 ? "" : "s"}.`;
    }

    ctx.save();
    ctx.fillStyle = "rgba(13, 19, 36, 0.82)";
    ctx.strokeStyle = "rgba(44, 242, 255, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(160, CANVAS_HEIGHT - 44, CANVAS_WIDTH - 320, 30);
    ctx.strokeRect(160, CANVAS_HEIGHT - 44, CANVAS_WIDTH - 320, 30);
    ctx.font = "600 12px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = state.heat >= 68 ? "#ff9d3b" : "#dff6ff";
    ctx.fillText(hint, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 25);
    ctx.restore();
  }

  if (state.feedback) {
    ctx.save();
    ctx.font = "800 16px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = state.feedback.color;
    ctx.shadowColor = state.feedback.color;
    ctx.shadowBlur = 14;
    ctx.fillText(state.feedback.text, CANVAS_WIDTH / 2, 56);
    ctx.restore();
  }
}

// Sync HUD Values
function syncHUD() {
  const mins = String(Math.floor(state.timeRemaining / 60)).padStart(2, "0");
  const secs = String(Math.floor(state.timeRemaining % 60)).padStart(2, "0");

  ui.level.textContent = String(state.level);
  ui.score.textContent = String(state.score);
  ui.timer.textContent = `${mins}:${secs}`;
  ui.elixirs.textContent = `${state.elixirsCollected} / ${state.elixirsTarget}`;
  const elixirPct = Math.min(100, Math.round((state.elixirsCollected / Math.max(1, state.elixirsTarget)) * 100));
  if (ui.elixirsBar && ui.elixirsTrack) {
    ui.elixirsBar.style.width = `${elixirPct}%`;
    ui.elixirsTrack.setAttribute("aria-valuenow", String(elixirPct));
  }

  const heatRounded = Math.round(state.heat);
  ui.heatText.textContent = `${heatRounded}%`;
  ui.heatBar.style.width = `${heatRounded}%`;
  ui.heatTrack.setAttribute("aria-valuenow", String(heatRounded));

  const momentumRounded = Math.round(state.momentum);
  ui.momentumText.textContent = `${momentumRounded} RPM`;
  ui.momentumBar.style.width = `${Math.min(100, momentumRounded)}%`;
  ui.momentumTrack.setAttribute("aria-valuenow", String(Math.min(100, momentumRounded)));
}

// UI Events
startBtn?.addEventListener("click", () => {
  state.mode = "playing";
  startScreen?.classList.add("is-hidden");
});

condenseBtn?.addEventListener("click", () => {
  triggerCondensation();
});

// Touch / Pointer Controls
function bindHoldButton(btn, keyName) {
  if (!btn) return;
  const press = (e) => {
    e.preventDefault();
    keys[keyName] = true;
  };
  const release = () => {
    keys[keyName] = false;
  };
  btn.addEventListener("pointerdown", press);
  btn.addEventListener("pointerup", release);
  btn.addEventListener("pointerleave", release);
  btn.addEventListener("pointercancel", release);
}

bindHoldButton(touchLeftBtn, "left");
bindHoldButton(touchRightBtn, "right");

touchCondenseBtn?.addEventListener("click", () => {
  triggerCondensation();
});

touchLaneBtn?.addEventListener("click", () => {
  if (state.level === 2) {
    state.activeLane = state.activeLane === 0 ? 1 : 0;
  }
});

achievementsBtn?.addEventListener("click", () => {
  renderAchievementsList();
  achievementsScreen?.classList.remove("is-hidden");
});

closeAchievementsBtn?.addEventListener("click", () => {
  achievementsScreen?.classList.add("is-hidden");
});

statsBtn?.addEventListener("click", () => {
  renderStatsList();
  statsScreen?.classList.remove("is-hidden");
});

closeStatsBtn?.addEventListener("click", () => {
  statsScreen?.classList.add("is-hidden");
});

restartBtn?.addEventListener("click", () => {
  startLevel(state.level);
});

nextLevelBtn?.addEventListener("click", () => {
  startLevel(2);
});

playAgainBtn?.addEventListener("click", () => {
  startLevel(state.mode === "won" && state.level === 2 ? 1 : state.level);
});

soundToggleBtn?.addEventListener("click", () => {
  state.soundEnabled = !state.soundEnabled;
  soundToggleBtn.setAttribute("aria-pressed", String(state.soundEnabled));
  soundToggleBtn.textContent = state.soundEnabled ? "Sound: On" : "Sound: Off";
});

// Main Animation Loop
let lastTime = performance.now();

function gameLoop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  update(dt);
  render();
  syncHUD();

  requestAnimationFrame(gameLoop);
}

// Boot
initStars();
initVials();
syncHUD();
requestAnimationFrame(gameLoop);
