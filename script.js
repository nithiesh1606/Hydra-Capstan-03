"use strict";

const canvas = document.getElementById("gameCanvas");
const context = canvas.getContext("2d");

const palette = {
  deepWater: "#071827",
  midWater: "#0b3040",
  lane: "#1a6671",
  laneLight: "#56a7a5",
  stone: "#172a2c",
  stoneLight: "#28494a",
  glow: "#77d3c7",
};

let viewWidth = 0;
let viewHeight = 0;
let animationFrame = 0;
let activeScreen = "menu";
let soundEnabled = true;
let audioContext = null;
let previousFrameTime = 0;
let playerPosition = { x: 0, y: 0, vx: 0, vy: 0, radius: 15, facing: 1 };
let bargePosition = { x: 0, y: 0, width: 0, height: 0, vx: 0, vy: 0, activated: false };
let capstanActivated = false;
let capstanAngle = 0;
let ratchetClicks = 0;
let mechanismFlash = 0;
let chainTension = 0;
let chainPulse = 0;
let bumperEffects = [];
let reboundCount = 0;
let reboundMessage = "";
let reboundMessageTime = 0;
let levelLost = false;
let levelStartTime = 0;
let currentLevelNumber = 1;
let gamePaused = false;
let pausedElapsedBeforePause = 0;
let lastCapstanInteraction = -Infinity;
let levelComplete = false;
let trainingTipDismissed = false;
let levelOneCompleted = false;
let successAnimationTime = 0;
let successParticles = [];
let levelTwoBarges = [];
let selectedBargeIndex = 0;
let reboundTimingWindow = 0;
let reboundTimingState = "READY";
let levelTwoTimeLimit = 90;
let levelTwoElapsed = 0;
let levelTwoPenaltySeconds = 0;
let floodgateWarning = "";
let floodgateWarningTime = 0;
let levelTwoCompletionTime = 0;
let waterSoundGain = null;
let waterSoundOscillator = null;
let splashParticles = [];
let floodgateCollisionCount = 0;
const pressedKeys = new Set();

function resizeCanvas() {
  if (!context) return;

  const bounds = canvas.getBoundingClientRect();
  const devicePixelRatio = window.devicePixelRatio || 1;
  viewWidth = Math.max(1, bounds.width);
  viewHeight = Math.max(1, bounds.height);

  canvas.width = Math.round(viewWidth * devicePixelRatio);
  canvas.height = Math.round(viewHeight * devicePixelRatio);
  context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawWater(time) {
  const gradient = context.createLinearGradient(0, 0, 0, viewHeight);
  gradient.addColorStop(0, "#092236");
  gradient.addColorStop(0.48, palette.deepWater);
  gradient.addColorStop(1, "#06131d");
  context.fillStyle = gradient;
  context.fillRect(0, 0, viewWidth, viewHeight);

  context.save();
  context.globalAlpha = 0.15;
  for (let y = 0; y < viewHeight; y += 7) {
    const shift = Math.sin(y * 0.025 + time * 0.00018) * 18;
    context.strokeStyle = y % 14 === 0 ? "#67aaa8" : "#1e6170";
    context.lineWidth = 1;
    context.beginPath();
    for (let x = -40; x <= viewWidth + 40; x += 24) {
      const py = y + Math.sin(x * 0.018 + time * 0.00025) * 2;
      if (x === -40) context.moveTo(x + shift, py);
      else context.lineTo(x + shift, py);
    }
    context.stroke();
  }
  context.restore();

  const vignette = context.createRadialGradient(
    viewWidth * 0.5,
    viewHeight * 0.48,
    viewWidth * 0.1,
    viewWidth * 0.5,
    viewHeight * 0.48,
    viewWidth * 0.72
  );
  vignette.addColorStop(0, "rgba(26, 96, 106, 0)");
  vignette.addColorStop(1, "rgba(1, 8, 14, 0.58)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, viewWidth, viewHeight);
}

function drawTitle() {
  const panelWidth = Math.min(viewWidth * 0.44, 620);
  const panelHeight = Math.max(72, viewHeight * 0.105);
  const x = (viewWidth - panelWidth) / 2;
  const y = viewHeight * 0.035;

  context.save();
  context.shadowColor = "rgba(98, 203, 195, 0.18)";
  context.shadowBlur = 20;
  context.fillStyle = "rgba(5, 21, 31, 0.92)";
  roundedRect(context, x, y, panelWidth, panelHeight, 7);
  context.fill();
  context.shadowBlur = 0;

  context.strokeStyle = "rgba(105, 188, 180, 0.58)";
  context.lineWidth = 1;
  context.stroke();

  context.fillStyle = "#c3ece4";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `700 ${Math.max(20, Math.min(38, panelHeight * 0.42))}px Georgia, serif`;
  context.letterSpacing = "3px";
  context.fillText("CONFLUENT-CANAL", viewWidth / 2, y + panelHeight * 0.43);

  context.fillStyle = "#72bcb3";
  context.font = `600 ${Math.max(9, Math.min(15, panelHeight * 0.18))}px "Segoe UI", sans-serif`;
  context.letterSpacing = "8px";
  context.fillText("C A P S T A N", viewWidth / 2, y + panelHeight * 0.76);
  context.restore();
}

function drawAqueduct(time) {
  const top = viewHeight * 0.19;
  const bottom = viewHeight * 0.86;

  if (currentLevelNumber === 2) {
    context.save();
    const splitY = viewHeight * 0.50;
    context.strokeStyle = "#173f48";
    context.lineCap = "round";
    context.lineJoin = "round";

    [
      { y: viewHeight * 0.34, bend: -0.07, width: viewWidth * 0.13 },
      { y: viewHeight * 0.64, bend: 0.07, width: viewWidth * 0.13 },
    ].forEach((lane, index) => {
      context.beginPath();
      context.moveTo(viewWidth * 0.12, lane.y);
      context.bezierCurveTo(
        viewWidth * 0.30,
        lane.y + lane.bend * viewHeight,
        viewWidth * 0.58,
        splitY + (index === 0 ? -lane.width * 0.25 : lane.width * 0.25),
        viewWidth * 0.88,
        lane.y
      );
      context.strokeStyle = "#102f34";
      context.lineWidth = lane.width + 24;
      context.stroke();
      context.strokeStyle = "#1b5962";
      context.lineWidth = lane.width + 10;
      context.stroke();
      context.strokeStyle = index === 0 ? "#247985" : "#206b78";
      context.lineWidth = lane.width;
      context.stroke();
      context.strokeStyle = "rgba(128, 211, 198, 0.40)";
      context.lineWidth = 3;
      context.setLineDash([20, 18]);
      context.lineDashOffset = -(time * 0.025) % 38;
      context.stroke();
      context.setLineDash([]);
    });

    context.strokeStyle = "rgba(236, 178, 102, 0.38)";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(viewWidth * 0.50, viewHeight * 0.22);
    context.lineTo(viewWidth * 0.50, viewHeight * 0.78);
    context.stroke();
    context.restore();
    return;
  }

  const channels = [
    { center: 0.22, width: 0.09, bend: -0.05, phase: 0.2 },
    { center: 0.42, width: 0.105, bend: 0.04, phase: 1.1 },
    { center: 0.62, width: 0.09, bend: -0.035, phase: 2.0 },
    { center: 0.79, width: 0.12, bend: 0.06, phase: 3.0 },
  ];

  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";

  channels.forEach((channel) => {
    const w = viewWidth;
    const h = bottom - top;
    const laneWidth = w * channel.width;
    const path = new Path2D();
    path.moveTo(w * channel.center - laneWidth * 0.5, top);
    path.bezierCurveTo(
      w * (channel.center + channel.bend),
      top + h * 0.28,
      w * (channel.center - channel.bend * 1.5),
      top + h * 0.68,
      w * (channel.center + channel.bend),
      bottom
    );

    context.strokeStyle = "#102f34";
    context.lineWidth = laneWidth + 22;
    context.stroke(path);

    context.strokeStyle = "#284847";
    context.lineWidth = laneWidth + 10;
    context.stroke(path);

    context.strokeStyle = palette.lane;
    context.lineWidth = laneWidth;
    context.stroke(path);

    context.strokeStyle = "rgba(102, 181, 174, 0.38)";
    context.lineWidth = Math.max(2, laneWidth * 0.06);
    context.setLineDash([18, 24]);
    context.lineDashOffset = -(time * 0.018) % 42 + channel.phase * 10;
    context.stroke(path);
    context.setLineDash([]);

    context.strokeStyle = "rgba(151, 218, 201, 0.17)";
    context.lineWidth = Math.max(1, laneWidth * 0.025);
    context.stroke(path);
  });

  context.restore();
}

function drawBanks() {
  const islands = [
    [0.03, 0.20, 0.19, 0.62],
    [0.28, 0.28, 0.11, 0.48],
    [0.48, 0.18, 0.12, 0.56],
    [0.68, 0.25, 0.10, 0.50],
    [0.86, 0.16, 0.14, 0.64],
  ];

  islands.forEach(([rx, ry, rw, rh], index) => {
    const x = viewWidth * rx;
    const y = viewHeight * ry;
    const width = viewWidth * rw;
    const height = viewHeight * rh;
    context.save();
    context.translate(x + width / 2, y + height / 2);
    context.rotate((index % 2 ? 1 : -1) * 0.08);
    context.translate(-(x + width / 2), -(y + height / 2));

    const bank = context.createLinearGradient(x, y, x + width, y + height);
    bank.addColorStop(0, "#1b3838");
    bank.addColorStop(1, "#102829");
    context.fillStyle = bank;
    context.beginPath();
    context.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0.12, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = "rgba(91, 140, 132, 0.30)";
    context.lineWidth = 2;
    context.stroke();

    context.fillStyle = "rgba(74, 119, 111, 0.22)";
    for (let i = 0; i < 5; i++) {
      const px = x + width * (0.18 + ((i * 0.19) % 0.62));
      const py = y + height * (0.22 + ((i * 0.31) % 0.54));
      context.beginPath();
      context.arc(px, py, Math.max(3, width * 0.018), 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  });

  const warning = getFloodgateWarning();
  if (warning) {
    context.save();
    const warningClosing = warning === "FLOODGATES CLOSING";
    context.fillStyle = warningClosing ? "rgba(109, 48, 32, 0.92)" : "rgba(25, 83, 76, 0.92)";
    context.strokeStyle = warningClosing ? "#ed9d5e" : "#78ccb9";
    context.lineWidth = 2;
    roundedRect(context, viewWidth * 0.5 - 130, viewHeight * 0.22, 260, 34, 5);
    context.fill();
    context.stroke();
    context.fillStyle = warningClosing ? "#ffd0a1" : "#bbecdf";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "700 10px 'Segoe UI', sans-serif";
    context.fillText(warning, viewWidth * 0.5, viewHeight * 0.22 + 17);
    context.restore();
  }
}

function drawGates() {
  const gateX = [0.18, 0.38, 0.58, 0.75];
  const gateY = [0.55, 0.46, 0.61, 0.40];

  gateX.forEach((rx, index) => {
    const x = viewWidth * rx;
    const y = viewHeight * gateY[index];
    context.save();
    context.translate(x, y);
    context.fillStyle = "#0b1f21";
    context.strokeStyle = "rgba(112, 170, 160, 0.55)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-20, -12);
    context.lineTo(-20, 18);
    context.lineTo(20, 18);
    context.lineTo(20, -12);
    context.closePath();
    context.fill();
    context.stroke();

    context.fillStyle = palette.glow;
    context.globalAlpha = 0.72;
    context.fillRect(-13, 2, 26, 3);
    context.restore();
  });
}

function drawCanalBoundaries() {
  const top = viewHeight * 0.19;
  const bottom = viewHeight * 0.86;
  const posts = [0.12, 0.32, 0.52, 0.72, 0.92];

  context.save();
  context.strokeStyle = "rgba(109, 165, 156, 0.32)";
  context.lineWidth = 2;
  context.setLineDash([10, 8]);
  context.beginPath();
  context.moveTo(viewWidth * 0.06, bottom);
  context.lineTo(viewWidth * 0.94, bottom);
  context.moveTo(viewWidth * 0.06, top);
  context.lineTo(viewWidth * 0.94, top);
  context.stroke();
  context.setLineDash([]);

  posts.forEach((rx, index) => {
    [top, bottom].forEach((y) => {
      context.fillStyle = index % 2 ? "#6a4b32" : "#80603e";
      context.strokeStyle = "#201712";
      context.lineWidth = 2;
      context.fillRect(viewWidth * rx - 4, y - 8, 8, 16);
      context.strokeRect(viewWidth * rx - 4, y - 8, 8, 16);
      context.fillStyle = "#9d7a50";
      context.beginPath();
      context.arc(viewWidth * rx, y - 8, 5, 0, Math.PI * 2);
      context.fill();
    });
  });
  context.restore();
}

function drawWoodenPlatforms() {
  const platforms = [
    { x: 0.29, y: 0.66, width: 0.19, angle: -0.07 },
    { x: 0.55, y: 0.35, width: 0.21, angle: 0.06 },
  ];

  platforms.forEach((platform) => {
    const x = viewWidth * platform.x;
    const y = viewHeight * platform.y;
    const width = viewWidth * platform.width;

    context.save();
    context.translate(x + width * 0.5, y);
    context.rotate(platform.angle);
    context.translate(-x - width * 0.5, -y);

    context.fillStyle = "#563c27";
    roundedRect(context, x, y - 9, width, 18, 3);
    context.fill();
    context.strokeStyle = "#161312";
    context.lineWidth = 2;
    context.stroke();

    context.strokeStyle = "rgba(169, 128, 78, 0.75)";
    context.lineWidth = 1;
    for (let px = x + 12; px < x + width; px += 16) {
      context.beginPath();
      context.moveTo(px, y - 8);
      context.lineTo(px - 3, y + 8);
      context.stroke();
    }

    context.fillStyle = "#9b7b50";
    context.fillRect(x - 6, y - 14, 12, 28);
    context.fillRect(x + width - 6, y - 14, 12, 28);
    context.restore();
  });
}

function drawStoneStructures(time) {
  const structures = [
    { x: 0.09, y: 0.48, size: 34 },
    { x: 0.34, y: 0.25, size: 28 },
    { x: 0.72, y: 0.70, size: 38 },
  ];

  structures.forEach((structure, index) => {
    const x = viewWidth * structure.x;
    const y = viewHeight * structure.y;
    const size = structure.size;

    context.save();
    context.translate(x, y);
    context.fillStyle = "#263a38";
    context.strokeStyle = "#5d7770";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-size * 0.38, size * 0.48);
    context.lineTo(-size * 0.5, -size * 0.38);
    context.lineTo(-size * 0.18, -size * 0.58);
    context.lineTo(size * 0.42, -size * 0.42);
    context.lineTo(size * 0.52, size * 0.45);
    context.closePath();
    context.fill();
    context.stroke();

    context.fillStyle = "#152829";
    context.fillRect(-size * 0.24, -size * 0.12, size * 0.48, size * 0.4);
    context.fillStyle = `rgba(116, 219, 199, ${0.32 + Math.sin(time * 0.002 + index) * 0.12})`;
    context.fillRect(-size * 0.16, size * 0.02, size * 0.32, size * 0.16);
    context.restore();
  });
}

function resetBarge() {
  bargePosition = {
    x: currentLevelNumber === 2 ? viewWidth * 0.18 : viewWidth * 0.42,
    y: currentLevelNumber === 2 ? viewHeight * 0.48 : viewHeight * 0.48,
    width: Math.max(118, Math.min(190, viewWidth * 0.14)),
    height: Math.max(48, Math.min(68, viewHeight * 0.075)),
    vx: 0,
    vy: 0,
    activated: false,
  };
  capstanActivated = false;
  capstanAngle = 0;
  ratchetClicks = 0;
  mechanismFlash = 0;
  chainTension = 0;
  chainPulse = 0;
  bumperEffects = [];
  reboundCount = 0;
  reboundMessage = "";
  reboundMessageTime = 0;
  levelLost = false;
  gamePaused = false;
  successAnimationTime = 0;
  successParticles = [];
  splashParticles = [];
  pausedElapsedBeforePause = 0;
  lastCapstanInteraction = -Infinity;
  levelComplete = false;
  trainingTipDismissed = false;
  selectedBargeIndex = 0;
  levelTwoBarges = [];
  reboundTimingWindow = 0;
  reboundTimingState = "READY";
  levelTwoElapsed = 0;
  levelTwoPenaltySeconds = 0;
  floodgateCollisionCount = 0;
  floodgateWarning = "";
  floodgateWarningTime = 0;
  levelTwoCompletionTime = 0;
  if (currentLevelNumber === 2) {
    levelTwoBarges = [
      {
        id: "A",
        x: viewWidth * 0.18,
        y: viewHeight * 0.34,
        width: Math.max(118, Math.min(190, viewWidth * 0.14)),
        height: Math.max(48, Math.min(68, viewHeight * 0.075)),
        vx: 0,
        vy: 0,
        activated: false,
        completed: false,
        ratchetClicks: 0,
      },
      {
        id: "B",
        x: viewWidth * 0.18,
        y: viewHeight * 0.64,
        width: Math.max(118, Math.min(190, viewWidth * 0.14)),
        height: Math.max(48, Math.min(68, viewHeight * 0.075)),
        vx: 0,
        vy: 0,
        activated: false,
        completed: false,
        ratchetClicks: 0,
      },
    ];
    bargePosition = levelTwoBarges[0];
  }
  levelStartTime = performance.now();
  document.getElementById("hazard-overlay").classList.remove("active");
  document.querySelector("#hazard-overlay h2").textContent = "BARGE LOST";
  document.querySelector("#hazard-overlay p").textContent =
    "The silted lock jammed the canal route.";
  document.querySelector("#hazard-overlay .hazard-kicker").textContent = "FLOODGATE LOCK";
  document.getElementById("pause-overlay").classList.remove("active");
  document.getElementById("complete-overlay").classList.remove("active");
  document.getElementById("training-tip").classList.remove("dismissed");
}

function getBargeDestination() {
  if (currentLevelNumber === 2) {
    if (levelTwoBarges.length > 0) {
      const target = levelTwoBarges[selectedBargeIndex];
      return target.id === "A"
        ? { x: viewWidth * 0.78, y: viewHeight * 0.34 }
        : { x: viewWidth * 0.78, y: viewHeight * 0.64 };
    }
    return {
      x: viewWidth * 0.78,
      y: viewHeight * 0.34,
    };
  }
  return {
    x: viewWidth * 0.66,
    y: viewHeight * 0.48,
  };
}

function getFloodgateHazards() {
  if (currentLevelNumber === 2) {
    const time = levelTwoElapsed;
    return [
      {
        x: viewWidth * 0.12,
        y: viewHeight * (0.24 + Math.sin(time * 0.72) * 0.055),
        width: viewWidth * 0.050,
        height: viewHeight * 0.08,
        label: "UPPER LOCK",
        phase: time * 0.72,
      },
      {
        x: viewWidth * 0.50,
        y: viewHeight * (0.50 + Math.sin(time * 0.58 + 1.2) * 0.08),
        width: viewWidth * 0.055,
        height: viewHeight * 0.14,
        label: "SPLIT LOCK",
        phase: time * 0.58 + 1.2,
      },
      {
        x: viewWidth * 0.88,
        y: viewHeight * (0.68 + Math.sin(time * 0.82 + 2.4) * 0.06),
        width: viewWidth * 0.050,
        height: viewHeight * 0.14,
        label: "LOWER LOCK",
        phase: time * 0.82 + 2.4,
      },
    ];
  }
  return [
    {
      x: viewWidth * 0.14,
      y: viewHeight * 0.52,
      width: viewWidth * 0.055,
      height: viewHeight * 0.20,
      label: "SILT LOCK A",
    },
    {
      x: viewWidth * 0.84,
      y: viewHeight * 0.36,
      width: viewWidth * 0.09,
      height: viewHeight * 0.18,
      label: "SILT LOCK B",
    },
  ];
}

function isFloodgateOpen(hazard) {
  if (currentLevelNumber !== 2 || typeof hazard.phase !== "number") return true;
  const normalized = ((hazard.phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return normalized < Math.PI * 1.08;
}

function getFloodgateWarning() {
  if (currentLevelNumber !== 2) return null;
  const cycle = levelTwoElapsed % 6;
  if (cycle > 4.1 && cycle < 5.15) {
    return "FLOODGATES CLOSING";
  }
  if (cycle >= 5.15 && cycle < 6) {
    return "PASSAGE WINDOW ACTIVE";
  }
  return null;
}

function drawFloodgateHazards(time) {
  if (activeScreen !== "game") return;

  getFloodgateHazards().forEach((hazard, index) => {
    const pulse = 0.5 + Math.sin(time * 0.006 + index) * 0.5;
    const open = isFloodgateOpen(hazard);
    context.save();

    context.fillStyle = open
      ? `rgba(65, 112, 104, ${0.58 + pulse * 0.10})`
      : `rgba(122, 71, 47, ${0.72 + pulse * 0.10})`;
    context.strokeStyle = open
      ? `rgba(119, 211, 199, ${0.58 + pulse * 0.20})`
      : `rgba(236, 151, 87, ${0.72 + pulse * 0.28})`;
    context.lineWidth = 3;
    roundedRect(context, hazard.x, hazard.y, hazard.width, hazard.height, 5);
    context.fill();
    context.stroke();

    context.strokeStyle = `rgba(255, 188, 112, ${0.38 + pulse * 0.42})`;
    context.lineWidth = 2;
    context.setLineDash([6, 5]);
    context.lineDashOffset = -(time * 0.018) % 11;
    roundedRect(
      context,
      hazard.x - 8 - pulse * 3,
      hazard.y - 8 - pulse * 3,
      hazard.width + 16 + pulse * 6,
      hazard.height + 16 + pulse * 6,
      8
    );
    context.stroke();
    context.setLineDash([]);

    context.fillStyle = "#ad7551";
    for (let row = 0; row < 4; row++) {
      const sy = hazard.y + 12 + row * hazard.height / 5;
      for (let column = 0; column < 5; column++) {
        const sx = hazard.x + 8 + column * hazard.width / 5;
        context.beginPath();
        context.arc(sx, sy + Math.sin(time * 0.003 + row + column) * 2, 2.5, 0, Math.PI * 2);
        context.fill();
      }
    }

    context.fillStyle = "#efb56f";
    context.beginPath();
    context.moveTo(hazard.x + hazard.width / 2 - 8, hazard.y - 18);
    context.lineTo(hazard.x + hazard.width / 2 + 8, hazard.y - 18);
    context.lineTo(hazard.x + hazard.width / 2, hazard.y - 32);
    context.closePath();
    context.fill();
    context.fillStyle = "#352419";
    context.font = "700 9px 'Segoe UI', sans-serif";
    context.textAlign = "center";
    context.fillText("!", hazard.x + hazard.width / 2, hazard.y - 22);

    context.fillStyle = "#f0c18a";
    context.font = "700 8px 'Segoe UI', sans-serif";
    context.fillText(hazard.label, hazard.x + hazard.width / 2, hazard.y + hazard.height + 14);
    context.restore();
  });
}

function bargeTouchesFloodgate() {
  if (levelLost) return true;
  const halfWidth = bargePosition.width * 0.5;
  const halfHeight = bargePosition.height * 0.5;
  const left = bargePosition.x - halfWidth;
  const right = bargePosition.x + halfWidth;
  const top = bargePosition.y - halfHeight;
  const bottom = bargePosition.y + halfHeight;

  return getFloodgateHazards().some((hazard) => {
    if (currentLevelNumber === 2 && isFloodgateOpen(hazard)) return false;
    return right > hazard.x &&
      left < hazard.x + hazard.width &&
      bottom > hazard.y &&
      top < hazard.y + hazard.height;
  });
}

function triggerLevelComplete() {
  if (levelComplete || levelLost) return;
  if (currentLevelNumber === 2 &&
      (!levelTwoBarges.length || !levelTwoBarges.every((barge) => barge.completed))) {
    return;
  }
  levelComplete = true;
  levelOneCompleted = true;
  buildLevelGrid();
  successAnimationTime = 1.8;
  successParticles = Array.from({ length: 24 }, (_, index) => {
    const angle = (Math.PI * 2 * index) / 24;
    return {
      x: getBargeDestination().x,
      y: getBargeDestination().y,
      vx: Math.cos(angle) * (18 + (index % 5) * 5),
      vy: Math.sin(angle) * (18 + (index % 5) * 5),
      life: 1,
    };
  });
  bargePosition.activated = false;
  bargePosition.vx = 0;
  bargePosition.vy = 0;
  document.getElementById("training-tip").classList.add("dismissed");
  document.getElementById("complete-overlay").classList.add("active");
  addSplashBurst(getBargeDestination().x, getBargeDestination().y, 34);
  playVictorySound();
  const completeTitle = document.querySelector("#complete-overlay h2");
  const completeKicker = document.querySelector("#complete-overlay .hazard-kicker");
  if (completeTitle) completeTitle.textContent =
    currentLevelNumber === 2 ? "LEVEL 2 COMPLETED" : "LEVEL 1 COMPLETED";
  if (completeKicker) completeKicker.textContent =
    currentLevelNumber === 2 ? "SPLIT CANAL CLEARED" : "TRAINING COMPLETE";
  const nextButton = document.getElementById("next-level-button");
  if (nextButton) nextButton.textContent =
    currentLevelNumber === 2 ? "LEVEL SELECT" : "NEXT LEVEL";
  const completeMessage = document.getElementById("complete-message");
  if (completeMessage) completeMessage.textContent =
    currentLevelNumber === 2
      ? `Both barges reached their respective destinations. Total completion time: ${formatCompletionTime(levelTwoCompletionTime)}.`
      : "The heavy barge reached the marked destination.";
  const completionSummary = document.getElementById("level-2-completion-summary");
  if (completionSummary) {
    completionSummary.textContent = currentLevelNumber === 2
      ? `TARGET A 100%  |  TARGET B 100%  |  TIME ${formatCompletionTime(levelTwoCompletionTime)}`
      : "";
  }
  playTone(330, 0.28);
}

function triggerGameOver(reason, detail) {
  if (levelLost || levelComplete) return;
  levelLost = true;
  gamePaused = false;
  bargePosition.activated = false;
  bargePosition.vx = 0;
  bargePosition.vy = 0;
  pressedKeys.clear();
  document.querySelector("#hazard-overlay .hazard-kicker").textContent = reason;
  document.querySelector("#hazard-overlay h2").textContent = "GAME OVER";
  document.querySelector("#hazard-overlay p").textContent = detail;
  document.getElementById("hazard-overlay").classList.add("active");
  playFailureSound();
}

function triggerFloodgateLoss() {
  if (levelLost) return;
  if (currentLevelNumber === 2) {
    floodgateCollisionCount += 1;
    levelTwoPenaltySeconds += 5;
    levelTwoElapsed += 5;
    bargePosition.vx *= -0.8;
    bargePosition.vy *= -0.8;
    floodgateWarning = "COLLISION PENALTY +5 SEC";
    floodgateWarningTime = 2;
    reboundMessage = "DANGEROUS LOCK COLLISION";
    reboundMessageTime = 1.8;
    playSplashSound();
    playTone(78, 0.18);
    if (floodgateCollisionCount >= 2) {
      triggerGameOver("CRITICAL LOCK COLLISION", "Repeated floodgate impacts caused a complete lock failure.");
    }
    return;
  }
  triggerGameOver("FLOODGATE LOCK", "The barge collided with a dangerous silted lock.");
}

function getCurrentZones() {
  if (currentLevelNumber === 2) {
    return [
      {
        x: viewWidth * 0.14,
        y: viewHeight * 0.32,
        width: viewWidth * 0.70,
        height: viewHeight * 0.16,
        vx: 15,
        vy: -5,
        strength: "STRONG UP",
        angle: -0.16,
        dangerous: true,
      },
      {
        x: viewWidth * 0.24,
        y: viewHeight * 0.56,
        width: viewWidth * 0.68,
        height: viewHeight * 0.18,
        vx: -11,
        vy: 7,
        strength: "CROSSFLOW",
        angle: 0.22,
        dangerous: true,
      },
    ];
  }
  return [
    {
      x: viewWidth * 0.12,
      y: viewHeight * 0.40,
      width: viewWidth * 0.76,
      height: viewHeight * 0.10,
      vx: 4,
      vy: 0,
      strength: "CALM",
      angle: 0,
      dangerous: false,
    },
    {
      x: viewWidth * 0.24,
      y: viewHeight * 0.58,
      width: viewWidth * 0.22,
      height: viewHeight * 0.22,
      vx: 2,
      vy: -2,
      strength: "GENTLE",
      angle: -0.48,
      dangerous: false,
    },
  ];
}

function getBumperWalls() {
  if (currentLevelNumber === 2) {
    return [
      { x: viewWidth * 0.34, y: viewHeight * 0.42, length: Math.max(82, viewWidth * 0.09), angle: 0.68 },
      { x: viewWidth * 0.46, y: viewHeight * 0.56, length: Math.max(92, viewWidth * 0.11), angle: -0.58 },
      { x: viewWidth * 0.58, y: viewHeight * 0.34, length: Math.max(78, viewWidth * 0.09), angle: -0.72 },
      { x: viewWidth * 0.62, y: viewHeight * 0.68, length: Math.max(88, viewWidth * 0.10), angle: 0.64 },
      { x: viewWidth * 0.72, y: viewHeight * 0.50, length: Math.max(88, viewWidth * 0.10), angle: -0.42 },
      { x: viewWidth * 0.82, y: viewHeight * 0.70, length: Math.max(74, viewWidth * 0.08), angle: -0.34 },
      { x: viewWidth * 0.66, y: viewHeight * 0.24, length: Math.max(70, viewWidth * 0.08), angle: 0.48 },
      { x: viewWidth * 0.86, y: viewHeight * 0.46, length: Math.max(72, viewWidth * 0.08), angle: 0.78 },
    ];
  }
  return [
    {
      x: viewWidth * 0.48,
      y: viewHeight * 0.58,
      length: Math.max(92, viewWidth * 0.11),
      angle: -0.48,
    },
    {
      x: viewWidth * 0.54,
      y: viewHeight * 0.43,
      length: Math.max(88, viewWidth * 0.10),
      angle: 0.55,
    },
    {
      x: viewWidth * 0.74,
      y: viewHeight * 0.61,
      length: Math.max(82, viewWidth * 0.09),
      angle: -0.62,
    },
  ];
}

function getIndirectRouteStage(stage) {
  if (currentLevelNumber === 2) {
    const stages = [
      { x: 0.42, y: 0.48 },
      { x: 0.34, y: 0.42 },
      { x: 0.52, y: 0.64 },
      { x: 0.58, y: 0.34 },
      { x: 0.72, y: 0.50 },
      { x: 0.78, y: 0.34 },
      { x: 0.72, y: 0.58 },
      { x: 0.78, y: 0.64 },
    ];
    const stageIndex = Math.max(0, Math.min(stages.length - 1, stage));
    return {
      x: viewWidth * stages[stageIndex].x,
      y: viewHeight * stages[stageIndex].y,
    };
  }
  const stages = [
    { x: 0.42, y: 0.48 },
    { x: 0.47, y: 0.58 },
    { x: 0.54, y: 0.58 },
    { x: 0.60, y: 0.43 },
    { x: 0.66, y: 0.43 },
    { x: 0.66, y: 0.48 },
  ];
  const stageIndex = Math.max(0, Math.min(stages.length - 1, stage));
  return {
    x: viewWidth * stages[stageIndex].x,
    y: viewHeight * stages[stageIndex].y,
  };
}

function drawIndirectRoute() {
  if (activeScreen !== "game") return;

  context.save();
  if (currentLevelNumber === 2) {
    const routes = [
      {
        color: "rgba(119, 211, 199, 0.48)",
        label: "TARGET A",
        points: [
          [0.18, 0.34], [0.34, 0.42], [0.46, 0.56], [0.58, 0.34],
          [0.66, 0.24], [0.72, 0.50], [0.78, 0.34],
        ],
      },
      {
        color: "rgba(214, 168, 103, 0.50)",
        label: "TARGET B",
        points: [
          [0.18, 0.64], [0.34, 0.58], [0.46, 0.56], [0.62, 0.68],
          [0.72, 0.50], [0.82, 0.70], [0.78, 0.64],
        ],
      },
    ];

    routes.forEach((route, routeIndex) => {
      context.strokeStyle = route.color;
      context.fillStyle = route.color;
      context.lineWidth = 2;
      context.setLineDash([7, 7]);
      context.beginPath();
      route.points.forEach((point, pointIndex) => {
        const x = viewWidth * point[0];
        const y = viewHeight * point[1];
        if (pointIndex === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.stroke();
      context.setLineDash([]);
      route.points.forEach((point, pointIndex) => {
        if (pointIndex === 0 || pointIndex === route.points.length - 1) return;
        context.beginPath();
        context.arc(viewWidth * point[0], viewHeight * point[1], 7, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#08202a";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.font = "700 7px 'Segoe UI', sans-serif";
        context.fillText(String(pointIndex), viewWidth * point[0], viewHeight * point[1]);
        context.fillStyle = route.color;
      });
      context.fillStyle = routeIndex === 0 ? "#9fd6ca" : "#dfb77d";
      context.textAlign = "center";
      context.font = "700 8px 'Segoe UI', sans-serif";
      context.fillText(route.label, viewWidth * route.points.at(-1)[0], viewHeight * route.points.at(-1)[1] - 24);
    });
    context.restore();
    return;
  }

  context.strokeStyle = "rgba(191, 224, 197, 0.42)";
  context.fillStyle = "rgba(191, 224, 197, 0.72)";
  context.lineWidth = 1.5;
  context.setLineDash([5, 7]);

  let previous = getIndirectRouteStage(0);
  const stageCount = currentLevelNumber === 2 ? 8 : 6;
  for (let stage = 1; stage <= stageCount; stage++) {
    const point = getIndirectRouteStage(stage);
    context.beginPath();
    context.moveTo(previous.x, previous.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    context.beginPath();
    context.arc(point.x, point.y, 3.5, 0, Math.PI * 2);
    context.fill();
    previous = point;
  }
  context.setLineDash([]);

  context.fillStyle = "#b8d3c9";
  context.textAlign = "center";
  context.font = "700 8px 'Segoe UI', sans-serif";
  context.fillText("INDIRECT ROUTE", viewWidth * 0.54, viewHeight * 0.33);
  context.restore();
}

function drawBumperWalls(time) {
  if (activeScreen !== "game") return;

  getBumperWalls().forEach((wall, index) => {
    const halfLength = wall.length * 0.5;
    const dx = Math.cos(wall.angle) * halfLength;
    const dy = Math.sin(wall.angle) * halfLength;
    const x1 = wall.x - dx;
    const y1 = wall.y - dy;
    const x2 = wall.x + dx;
    const y2 = wall.y + dy;

    context.save();
    context.lineCap = "butt";
    context.strokeStyle = "rgba(5, 13, 16, 0.95)";
    context.lineWidth = 18;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();

    context.strokeStyle = "#7d9a91";
    context.lineWidth = 11;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();

    context.strokeStyle = "#b18b5c";
    context.lineWidth = 4;
    context.setLineDash([10, 8]);
    context.lineDashOffset = -(time * 0.012) % 18;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
    context.setLineDash([]);

    context.fillStyle = "#d7bf91";
    context.beginPath();
    context.arc(x1, y1, 7, 0, Math.PI * 2);
    context.arc(x2, y2, 7, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#8dbbb1";
    context.textAlign = "center";
    context.font = "700 8px 'Segoe UI', sans-serif";
    context.fillText(`ANGLE ${index + 1}  ->`, wall.x, wall.y - 16);
    context.restore();
  });

  bumperEffects = bumperEffects.filter((effect) => effect.life > 0);
  bumperEffects.forEach((effect) => {
    context.save();
    context.translate(effect.x, effect.y);
    context.globalAlpha = effect.life;
    context.strokeStyle = "#d7c18e";
    context.fillStyle = "rgba(119, 211, 199, 0.18)";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, 8 + (1 - effect.life) * 18, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.restore();
  });
}

function getCurrentAt(x, y) {
  for (const zone of getCurrentZones()) {
    const dx = (x - (zone.x + zone.width * 0.5)) / (zone.width * 0.5);
    const dy = (y - (zone.y + zone.height * 0.5)) / (zone.height * 0.5);
    if (dx * dx + dy * dy <= 1) {
      return zone;
    }
  }
  return { vx: 1, vy: 0, strength: "CALM", dangerous: false };
}

function drawCurrentIndicators(time) {
  if (activeScreen !== "game") return;

  context.save();
  getCurrentZones().forEach((zone, zoneIndex) => {
    context.save();
    context.translate(
      zone.x + zone.width * 0.5,
      zone.y + zone.height * 0.5
    );
    context.rotate(zone.angle);

    context.strokeStyle = "rgba(109, 190, 186, 0.38)";
    context.fillStyle = "rgba(109, 190, 186, 0.10)";
    context.lineWidth = 1;
    context.setLineDash([7, 8]);
    context.strokeRect(
      -zone.width * 0.5,
      -zone.height * 0.5,
      zone.width,
      zone.height
    );
    context.setLineDash([]);

    const arrowCount = zoneIndex === 0 ? 5 : 3;
    for (let index = 0; index < arrowCount; index++) {
      const offset = ((time * 0.018 + index * zone.width / arrowCount) % zone.width) -
        zone.width * 0.5;
      context.strokeStyle = zone.dangerous
        ? "rgba(232, 168, 94, 0.85)"
        : "rgba(137, 219, 205, 0.72)";
      context.lineWidth = zone.dangerous ? 3 : 2;
      context.beginPath();
      context.moveTo(offset - 12, 0);
      context.lineTo(offset + 8, 0);
      context.moveTo(offset + 2, -5);
      context.lineTo(offset + 8, 0);
      context.lineTo(offset + 2, 5);
      context.stroke();
    }

    context.restore();

    context.fillStyle = zone.dangerous ? "#ddb06f" : "#82bdb4";
    context.font = "700 8px 'Segoe UI', sans-serif";
    context.textAlign = "center";
    context.fillText(
      zone.dangerous ? `! ${zone.strength} CURRENT` : `${zone.strength} CURRENT`,
      zone.x + zone.width * 0.5,
      zone.y + zone.height * 0.5 + zone.height * 0.5 + 10
    );
  });
  context.restore();
}

function drawBargeDestination(time) {
  if (!activeScreen) return;
  if (currentLevelNumber === 2) {
    const targets = [
      { x: viewWidth * 0.78, y: viewHeight * 0.34, label: "TARGET A" },
      { x: viewWidth * 0.78, y: viewHeight * 0.64, label: "TARGET B" },
    ];
    targets.forEach((target, index) => {
      context.save();
      context.translate(target.x, target.y);
      context.strokeStyle = `rgba(238, 178, 103, ${0.55 + Math.sin(time * 0.004 + index) * 0.18})`;
      context.lineWidth = 3;
      context.setLineDash([10, 7]);
      context.strokeRect(
        -bargePosition.width * 0.5 - 10,
        -bargePosition.height * 0.5 - 10,
        bargePosition.width + 20,
        bargePosition.height + 20
      );
      context.setLineDash([]);
      context.fillStyle = "#efbc7c";
      context.textAlign = "center";
      context.font = "700 9px 'Segoe UI', sans-serif";
      context.fillText(target.label, 0, bargePosition.height * 0.5 + 20);
      context.restore();
    });
    return;
  }
  const destination = getBargeDestination();
  context.save();
  context.translate(destination.x, destination.y);
  context.strokeStyle = `rgba(119, 211, 199, ${0.38 + Math.sin(time * 0.003) * 0.12})`;
  context.lineWidth = 2;
  context.setLineDash([8, 7]);
  context.strokeRect(
    -bargePosition.width * 0.5 - 8,
    -bargePosition.height * 0.5 - 8,
    bargePosition.width + 16,
    bargePosition.height + 16
  );
  context.setLineDash([]);
  context.restore();
}

function drawBarge(time) {
  if (activeScreen !== "game") return;

  if (currentLevelNumber === 2) {
    levelTwoBarges.forEach((barge, index) => {
      context.save();
      context.translate(barge.x, barge.y);
      context.fillStyle = barge.completed ? "rgba(109, 178, 154, 0.42)" : "rgba(5, 18, 24, 0.42)";
      context.beginPath();
      context.ellipse(0, barge.height * 0.43, barge.width * 0.58, barge.height * 0.18, 0, 0, Math.PI * 2);
      context.fill();

      context.fillStyle = barge.completed ? "#6d9f86" : (index === selectedBargeIndex ? "#314f4d" : "#26383a");
      context.strokeStyle = barge.completed ? "#a8cbbb" : (index === selectedBargeIndex ? "#c9a76d" : "#91aaa3");
      context.lineWidth = barge.completed ? 2 : 3;
      context.beginPath();
      context.moveTo(-barge.width * 0.5, -barge.height * 0.32);
      context.lineTo(barge.width * 0.42, -barge.height * 0.32);
      context.lineTo(barge.width * 0.5, -barge.height * 0.12);
      context.lineTo(barge.width * 0.44, barge.height * 0.36);
      context.lineTo(-barge.width * 0.44, barge.height * 0.36);
      context.lineTo(-barge.width * 0.5, -barge.height * 0.12);
      context.closePath();
      context.fill();
      context.stroke();

      context.fillStyle = "#4a3b2b";
      context.fillRect(-barge.width * 0.43, -barge.height * 0.31, barge.width * 0.79, barge.height * 0.19);
      context.fillStyle = "#d0b47b";
      context.fillRect(-barge.width * 0.14, -barge.height * 0.64, barge.width * 0.28, barge.height * 0.32);

      context.fillStyle = barge.completed ? "#b9eadf" : "#d8c18b";
      context.font = "700 12px 'Segoe UI', sans-serif";
      context.textAlign = "center";
      context.fillText(barge.id, 0, 5);
      context.restore();
    });
    return;
  }

  const x = bargePosition.x;
  const y = bargePosition.y;
  const width = bargePosition.width;
  const height = bargePosition.height;
  const wake = bargePosition.activated ? Math.sin(time * 0.008) * 2 : 0;

  context.save();
  context.translate(x, y);

  context.fillStyle = "rgba(5, 18, 24, 0.42)";
  context.beginPath();
  context.ellipse(0, height * 0.43, width * 0.58, height * 0.18, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#26383a";
  context.strokeStyle = "#91aaa3";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(-width * 0.5, -height * 0.32);
  context.lineTo(width * 0.42, -height * 0.32);
  context.lineTo(width * 0.5, -height * 0.12);
  context.lineTo(width * 0.44, height * 0.36);
  context.lineTo(-width * 0.44, height * 0.36);
  context.lineTo(-width * 0.5, -height * 0.12);
  context.closePath();
  context.fill();
  context.stroke();

  context.fillStyle = "#4a3b2b";
  context.beginPath();
  context.moveTo(-width * 0.43, -height * 0.31);
  context.lineTo(width * 0.36, -height * 0.31);
  context.lineTo(width * 0.32, -height * 0.12);
  context.lineTo(-width * 0.38, -height * 0.12);
  context.closePath();
  context.fill();

  context.strokeStyle = "#816a4a";
  context.lineWidth = 2;
  for (let px = -width * 0.36; px < width * 0.34; px += 18) {
    context.beginPath();
    context.moveTo(px, -height * 0.3);
    context.lineTo(px - 4, -height * 0.12);
    context.stroke();
  }

  context.fillStyle = "#9d7a50";
  context.fillRect(-width * 0.16, -height * 0.62, width * 0.32, height * 0.31);
  context.strokeStyle = "#d0b47b";
  context.lineWidth = 2;
  context.strokeRect(-width * 0.16, -height * 0.62, width * 0.32, height * 0.31);

  context.fillStyle = "#16292b";
  context.fillRect(-width * 0.11, -height * 0.55, width * 0.22, height * 0.13);
  context.fillStyle = "#86cfc1";
  context.fillRect(-width * 0.07, -height * 0.52, width * 0.14, height * 0.06);

  context.strokeStyle = "rgba(180, 211, 201, 0.65)";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(-width * 0.58, height * 0.48);
  context.quadraticCurveTo(-width * 0.72, height * 0.56 + wake, -width * 0.82, height * 0.48);
  context.moveTo(width * 0.56, height * 0.48);
  context.quadraticCurveTo(width * 0.72, height * 0.56 - wake, width * 0.82, height * 0.48);
  context.stroke();

  context.restore();
}

function drawCapstan() {
  if (activeScreen !== "game") return;
  const capstan = { x: viewWidth * 0.38, y: viewHeight * 0.72 };
  context.save();
  context.translate(capstan.x, capstan.y);
  if (mechanismFlash > 0) {
    context.strokeStyle = `rgba(119, 211, 199, ${mechanismFlash})`;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, 22 + (1 - mechanismFlash) * 12, 0, Math.PI * 2);
    context.stroke();
  }
  context.fillStyle = "#2b2e27";
  context.strokeStyle = "#9c8060";
  context.lineWidth = 3;
  context.beginPath();
  context.arc(0, 0, 14, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.strokeStyle = "#c3a576";
  context.lineWidth = 4;
  context.save();
  context.rotate(capstanAngle);
  context.beginPath();
  context.moveTo(-10, -10);
  context.lineTo(10, 10);
  context.moveTo(10, -10);
  context.lineTo(-10, 10);
  context.stroke();
  context.restore();

  context.fillStyle = capstanActivated ? "#77d3c7" : "#6f7e73";
  context.beginPath();
  context.arc(0, 0, 4, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "rgba(5, 18, 24, 0.92)";
  roundedRect(context, -42, 22, 84, 22, 3);
  context.fill();
  context.strokeStyle = capstanActivated ? "#77d3c7" : "#78918a";
  context.lineWidth = 1;
  context.stroke();
  context.fillStyle = capstanActivated ? "#91e1d2" : "#a1ada7";
  context.textAlign = "center";
  context.font = "700 9px 'Segoe UI', sans-serif";
  context.fillText(capstanActivated ? "RATCHET ENGAGED" : "E / CLICK", 0, 37);
  context.restore();
}

function drawAnchorChains() {
  if (activeScreen !== "game") return;
  const capstan = { x: viewWidth * 0.38, y: viewHeight * 0.72 };

  if (currentLevelNumber === 2) {
    context.save();
    levelTwoBarges.forEach((barge, index) => {
      const startX = capstan.x + (index === 0 ? -12 : 12);
      const startY = capstan.y - 8;
      const endX = barge.x;
      const endY = barge.y + barge.height * 0.24;
      const sag = barge.completed ? 6 : 14 - barge.ratchetClicks;
      const controlX = (startX + endX) * 0.5 + (index === 0 ? -16 : 16);
      const controlY = startY + 18 + sag;

      context.strokeStyle = "#201a15";
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(startX, startY);
      context.quadraticCurveTo(controlX, controlY, endX, endY);
      context.stroke();

      const linkCount = 18;
      for (let link = 0; link <= linkCount; link++) {
        const t = link / linkCount;
        const inv = 1 - t;
        const x = inv * inv * startX + 2 * inv * t * controlX + t * t * endX;
        const y = inv * inv * startY + 2 * inv * t * controlY + t * t * endY;
        context.save();
        context.translate(x, y);
        context.strokeStyle = barge.completed ? "#82bcaa" : "#b79a66";
        context.lineWidth = 2;
        context.beginPath();
        context.ellipse(0, 0, 4.5, 2.8, index * 0.4, 0, Math.PI * 2);
        context.stroke();
        context.restore();
      }

      context.fillStyle = index === selectedBargeIndex ? "#d4b77d" : "#7c9b91";
      context.beginPath();
      context.arc(endX, endY, 5, 0, Math.PI * 2);
      context.fill();
    });
    context.restore();
    return;
  }

  const ratchetLimit = currentLevelNumber === 2 ? 8 : 6;
  const tension = ratchetClicks / ratchetLimit;

  context.save();
  context.lineCap = "round";
  [-bargePosition.width * 0.28, bargePosition.width * 0.28].forEach((offset, index) => {
    const startX = capstan.x + (index === 0 ? -8 : 8);
    const startY = capstan.y - 8;
    const endX = bargePosition.x + offset;
    const endY = bargePosition.y + bargePosition.height * 0.28;
    const centerX = (startX + endX) * 0.5;
    const sag = (18 - tension * 12) * (1 - chainTension * 0.35);
    const controlX = centerX + (index === 0 ? -chainPulse * 3 : chainPulse * 3);
    const controlY = startY + 20 + sag;

    context.strokeStyle = "#201a15";
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(startX, startY);
    context.quadraticCurveTo(controlX, controlY, endX, endY);
    context.stroke();

    const linkCount = Math.max(12, Math.round(Math.hypot(endX - startX, endY - startY) / 10));
    for (let link = 0; link <= linkCount; link++) {
      const t = link / linkCount;
      const inv = 1 - t;
      const x = inv * inv * startX + 2 * inv * t * controlX + t * t * endX;
      const y = inv * inv * startY + 2 * inv * t * controlY + t * t * endY;
      const previousT = Math.max(0, t - 0.02);
      const previousInv = 1 - previousT;
      const px = previousInv * previousInv * startX +
        2 * previousInv * previousT * controlX +
        previousT * previousT * endX;
      const py = previousInv * previousInv * startY +
        2 * previousInv * previousT * controlY +
        previousT * previousT * endY;
      const angle = Math.atan2(y - py, x - px);

      context.save();
      context.translate(x, y);
      context.rotate(angle);
      context.strokeStyle = link === 0 || link === linkCount
        ? "#d4b16f"
        : (tension > 0.66 ? "#c9a76d" : "#a89066");
      context.lineWidth = 2.2;
      context.beginPath();
      context.ellipse(0, 0, 4.8, 3.1, 0, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }

    context.fillStyle = "#c3a576";
    context.strokeStyle = "#171917";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(startX, startY, 5.5, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.beginPath();
    context.arc(endX, endY, 5.5, 0, Math.PI * 2);
    context.fill();
    context.stroke();
  });
  context.restore();
}

function drawAquaticDetails(time) {
  const reeds = [
    [0.05, 0.36], [0.08, 0.72], [0.26, 0.28],
    [0.46, 0.20], [0.66, 0.34], [0.84, 0.62],
    [0.94, 0.30], [0.74, 0.84],
  ];

  context.save();
  reeds.forEach(([rx, ry], index) => {
    const x = viewWidth * rx;
    const y = viewHeight * ry;
    context.strokeStyle = index % 2 ? "#5d9a78" : "#477d69";
    context.lineWidth = 2;
    for (let stem = -2; stem <= 2; stem++) {
      const sway = Math.sin(time * 0.0015 + index + stem) * 3;
      context.beginPath();
      context.moveTo(x + stem * 4, y + 14);
      context.quadraticCurveTo(x + stem * 4 + sway, y, x + stem * 4 + sway * 1.4, y - 16);
      context.stroke();
    }
  });

  const lilies = [[0.12, 0.82], [0.52, 0.52], [0.88, 0.78], [0.63, 0.88]];
  lilies.forEach(([rx, ry], index) => {
    context.fillStyle = "#3e7770";
    context.beginPath();
    context.ellipse(viewWidth * rx, viewHeight * ry, 10, 5, index * 0.4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#7fb2a1";
    context.beginPath();
    context.arc(viewWidth * rx + 2, viewHeight * ry - 1, 2, 0, Math.PI * 2);
    context.fill();
  });

  context.globalAlpha = 0.45;
  context.fillStyle = "#b1ddd1";
  for (let i = 0; i < 18; i++) {
    const bx = ((i * 97 + time * (0.012 + (i % 3) * 0.004)) % (viewWidth + 40)) - 20;
    const by = viewHeight * (0.24 + ((i * 43) % 58) / 100);
    context.beginPath();
    context.arc(bx, by, 1 + (i % 3), 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function drawHud() {
  const scale = Math.min(viewWidth / 1000, 1);
  const padding = 24 * scale;
  const panelY = viewHeight - 58 * scale;

  context.save();
  context.fillStyle = "rgba(5, 18, 27, 0.82)";
  roundedRect(context, padding, panelY, 190 * scale, 38 * scale, 5);
  context.fill();
  context.strokeStyle = "rgba(100, 176, 168, 0.35)";
  context.stroke();

  context.fillStyle = "#87c4ba";
  context.font = `600 ${11 * scale}px "Segoe UI", sans-serif`;
  context.textAlign = "left";
  context.fillText("STEALTH NETWORK", padding + 14 * scale, panelY + 15 * scale);
  context.fillStyle = "#4e7e78";
  context.fillRect(padding + 14 * scale, panelY + 25 * scale, 130 * scale, 3 * scale);
  context.fillStyle = "#86d8c8";
  context.fillRect(padding + 14 * scale, panelY + 25 * scale, 96 * scale, 3 * scale);
  if (activeScreen === "game") {
    context.fillStyle = "#a0c9c0";
    context.textAlign = "right";
    context.fillText(
      ratchetClicks >= (currentLevelNumber === 2 ? 16 : 6)
        ? "BARGE SECURED"
        : `${ratchetClicks}/${currentLevelNumber === 2 ? 16 : 6} RATCHET CLICKS`,
      viewWidth - padding - 10 * scale,
      panelY + 24 * scale
    );

    const tension = ratchetClicks / (currentLevelNumber === 2 ? 8 : 6);
    context.fillStyle = "#4e7e78";
    context.fillRect(viewWidth - padding - 130 * scale, panelY + 31 * scale, 120 * scale, 3 * scale);
    context.fillStyle = tension >= 0.66 ? "#edc66b" : "#86d8c8";
    context.fillRect(viewWidth - padding - 130 * scale, panelY + 31 * scale, 120 * scale * tension, 3 * scale);

    context.textAlign = "left";
    context.fillStyle = "#90c8be";
    context.fillText(`REBOUNDS ${reboundCount}`, padding + 14 * scale, panelY - 10 * scale);
  }
  context.restore();
}

function formatCompletionTime(seconds) {
  const wholeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(wholeSeconds / 60).toString().padStart(2, "0");
  const remainder = (wholeSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

function formatElapsedTime() {
  if (currentLevelNumber === 2) {
    const remaining = Math.max(0, levelTwoTimeLimit - levelTwoElapsed - levelTwoPenaltySeconds);
    const minutes = Math.floor(remaining / 60).toString().padStart(2, "0");
    const seconds = Math.ceil(remaining % 60).toString().padStart(2, "0");
    return `${minutes}:${seconds}`;
  }
  if (!levelStartTime) return "00:00";
  const elapsedMilliseconds = gamePaused
    ? pausedElapsedBeforePause
    : pausedElapsedBeforePause + performance.now() - levelStartTime;
  const elapsedSeconds = Math.max(0, Math.floor(elapsedMilliseconds / 1000));
  const minutes = Math.floor(elapsedSeconds / 60).toString().padStart(2, "0");
  const seconds = (elapsedSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function updateGameplayHud() {
  if (activeScreen !== "game") return;

  document.getElementById("hud-level").textContent =
    String(currentLevelNumber).padStart(2, "0");

  let playerStatus = "STATIONARY";
  const playerSpeed = Math.hypot(playerPosition.vx, playerPosition.vy);
  if (levelLost) {
    playerStatus = "LOCK LOST";
  } else if (levelComplete) {
    playerStatus = "MISSION CLEAR";
  } else if (playerSpeed > 12) {
    playerStatus = "MOVING";
  } else {
    const capstan = getCapstanPosition();
    if (Math.hypot(playerPosition.x - capstan.x, playerPosition.y - capstan.y) < 48) {
      playerStatus = "AT CAPSTAN";
    }
  }
  document.getElementById("hud-player").textContent = playerStatus;

  const bargeColumn = Math.max(1, Math.min(8, Math.ceil((bargePosition.x / viewWidth) * 8)));
  const bargeRow = Math.max(1, Math.min(6, Math.ceil((bargePosition.y / viewHeight) * 6)));
  const startX = viewWidth * 0.42;
  const destinationX = getBargeDestination().x;
  const progress = Math.max(0, Math.min(100,
    ((bargePosition.x - startX) / Math.max(1, destinationX - startX)) * 100
  ));
  document.getElementById("hud-barge").textContent =
    `${String.fromCharCode(64 + bargeColumn)}${bargeRow} / ${Math.round(progress)}%`;

  const dualRow = document.getElementById("dual-barge-row");
  if (dualRow) dualRow.style.display = currentLevelNumber === 2 ? "grid" : "none";
  const dualProgressA = document.getElementById("dual-progress-row");
  const dualProgressB = document.getElementById("dual-progress-row-b");
  if (dualProgressA) dualProgressA.style.display = currentLevelNumber === 2 ? "grid" : "none";
  if (dualProgressB) dualProgressB.style.display = currentLevelNumber === 2 ? "grid" : "none";
  if (currentLevelNumber === 2) {
    const targetStatuses = levelTwoBarges.map((barge) =>
      `${barge.id}: ${barge.completed ? "DONE" : (levelTwoBarges.indexOf(barge) === selectedBargeIndex ? "SELECTED" : "READY")}`
    );
    const penalty = levelTwoPenaltySeconds > 0 ? ` / PEN -${levelTwoPenaltySeconds}s` : "";
    document.getElementById("hud-dual-barges").textContent =
      targetStatuses.join(" / ") + penalty;
    levelTwoBarges.forEach((barge, index) => {
      const progress = barge.completed ? 100 : Math.min(100, Math.round((barge.ratchetClicks / 8) * 100));
      const letter = index === 0 ? "A" : "B";
      document.getElementById(`hud-barge-${letter.toLowerCase()}`).textContent = `${progress}%`;
      document.getElementById(`hud-barge-${letter.toLowerCase()}-fill`).style.width = `${progress}%`;
    });
  }

  document.getElementById("hud-capstan").textContent =
    levelLost ? "LOCKED" : levelComplete ? "COMPLETE" : capstanActivated ? "ENGAGED" : "STANDBY";

  const ratchetLimit = currentLevelNumber === 2 ? 16 : 6;
  const tension = Math.round((ratchetClicks / ratchetLimit) * 100);
  document.getElementById("hud-tension").textContent = `${tension}%`;
  document.getElementById("hud-tension-fill").style.width = `${tension}%`;

  const current = getCurrentAt(bargePosition.x, bargePosition.y);
  let direction = "EAST";
  if (current.vy < 0) direction = "DIAGONAL UP";
  else if (current.vy > 0) direction = "DIAGONAL DOWN";
  else if (current.vx < 0) direction = "WEST";
  document.getElementById("hud-current").textContent =
    `${direction} / ${current.strength}`;

  document.getElementById("hud-time").textContent = formatElapsedTime();
  if (currentLevelNumber === 2) {
    const timeRow = document.querySelector(".hud-timer span");
    if (timeRow) timeRow.textContent = "COUNTDOWN";
  } else {
    const timeRow = document.querySelector(".hud-timer span");
    if (timeRow) timeRow.textContent = "TIME";
  }

  const objectiveProgress = Math.round((ratchetClicks / ratchetLimit) * 100);
  document.getElementById("hud-progress-text").textContent = `${objectiveProgress}%`;
  document.getElementById("hud-progress-fill").style.width = `${objectiveProgress}%`;
}

function addSplashBurst(x, y, amount = 8) {
  for (let index = 0; index < amount; index++) {
    const angle = Math.PI * 2 * (index / amount) + Math.random() * 0.35;
    const speed = 18 + Math.random() * 25;
    splashParticles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      size: 2 + Math.random() * 3,
    });
  }
}

function drawSplashEffects(deltaSeconds) {
  splashParticles = splashParticles.filter((particle) => particle.life > 0);
  splashParticles.forEach((particle) => {
    particle.x += particle.vx * deltaSeconds;
    particle.y += particle.vy * deltaSeconds;
    particle.vy += 28 * deltaSeconds;
    particle.vx *= 0.985;
    particle.life = Math.max(0, particle.life - deltaSeconds * 1.25);
    context.save();
    context.globalAlpha = particle.life;
    context.fillStyle = particle.life > 0.5 ? "#9ed8d1" : "#5e9fa1";
    context.beginPath();
    context.arc(particle.x, particle.y, particle.size * particle.life, 0, Math.PI * 2);
    context.fill();
    context.restore();
  });
}

function drawSuccessAnimation(deltaSeconds) {
  if (successAnimationTime > 0) {
    successAnimationTime = Math.max(0, successAnimationTime - deltaSeconds);
  }

  successParticles.forEach((particle) => {
    particle.x += particle.vx * deltaSeconds;
    particle.y += particle.vy * deltaSeconds;
    particle.vx *= 0.985;
    particle.vy *= 0.985;
    particle.life = Math.max(0, particle.life - deltaSeconds * 0.55);

    context.save();
    context.globalAlpha = particle.life;
    context.fillStyle = particle.life > 0.55 ? "#b9eadf" : "#d8b56f";
    context.beginPath();
    context.arc(particle.x, particle.y, 2.5 + particle.life * 2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  });

  if (levelComplete) {
    const destination = getBargeDestination();
    context.save();
    context.strokeStyle = `rgba(119, 211, 199, ${0.35 + Math.sin(performance.now() * 0.008) * 0.25})`;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(destination.x, destination.y, 42 + successAnimationTime * 10, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }
}

function drawReboundFeedback() {
  if (activeScreen !== "game") return;

  if (reboundMessageTime > 0) {
    const alpha = Math.min(1, reboundMessageTime * 2);
    context.save();
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = `rgba(5, 21, 29, ${0.82 * alpha})`;
    roundedRect(context, viewWidth * 0.5 - 130, viewHeight * 0.18, 260, 42, 6);
    context.fill();
    context.strokeStyle = `rgba(119, 211, 199, ${alpha})`;
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = `rgba(205, 238, 229, ${alpha})`;
    context.font = "700 12px 'Segoe UI', sans-serif";
    context.fillText(reboundMessage, viewWidth * 0.5, viewHeight * 0.18 + 21);
    context.restore();
  }

  if (currentLevelNumber === 2 && reboundTimingWindow > 0) {
    context.save();
    const x = viewWidth * 0.5;
    const y = viewHeight * 0.27;
    context.strokeStyle = "rgba(119, 211, 199, 0.25)";
    context.lineWidth = 5;
    context.beginPath();
    context.arc(x, y, 18, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = "#d7b778";
    context.beginPath();
    context.arc(x, y, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * reboundTimingWindow / 1.6);
    context.stroke();
    context.fillStyle = "#d7e5df";
    context.textAlign = "center";
    context.font = "700 7px 'Segoe UI', sans-serif";
    context.fillText(reboundTimingState, x, y - 25);
    context.restore();
  }
}

function getBankColliders() {
  return [
    [0.03, 0.20, 0.19, 0.62],
    [0.28, 0.28, 0.11, 0.48],
    [0.48, 0.18, 0.12, 0.56],
    [0.68, 0.25, 0.10, 0.50],
    [0.86, 0.16, 0.14, 0.64],
  ].map(([rx, ry, rw, rh]) => ({
    x: viewWidth * rx + viewWidth * rw * 0.5,
    y: viewHeight * ry + viewHeight * rh * 0.5,
    rx: viewWidth * rw * 0.5,
    ry: viewHeight * rh * 0.5,
  }));
}

function getGateColliders() {
  const gateX = [0.18, 0.38, 0.58, 0.75];
  const gateY = [0.55, 0.46, 0.61, 0.40];
  return gateX.map((rx, index) => ({
    x: viewWidth * rx - 21,
    y: viewHeight * gateY[index] - 13,
    width: 42,
    height: 32,
  }));
}

function getStoneColliders() {
  return [
    { x: viewWidth * 0.09, y: viewHeight * 0.48, rx: 20, ry: 18 },
    { x: viewWidth * 0.34, y: viewHeight * 0.25, rx: 17, ry: 16 },
    { x: viewWidth * 0.72, y: viewHeight * 0.70, rx: 21, ry: 19 },
  ];
}

function resolveBargeBumperCollision(previousX, previousY) {
  if (!bargePosition.activated) return false;

  const radius = Math.max(
    bargePosition.height * 0.42,
    bargePosition.width * 0.14
  );

  for (const wall of getBumperWalls()) {
    const halfLength = wall.length * 0.5;
    const tx = Math.cos(wall.angle);
    const ty = Math.sin(wall.angle);
    const x1 = wall.x - tx * halfLength;
    const y1 = wall.y - ty * halfLength;
    const x2 = wall.x + tx * halfLength;
    const y2 = wall.y + ty * halfLength;
    const segmentX = x2 - x1;
    const segmentY = y2 - y1;
    const segmentLengthSquared = segmentX * segmentX + segmentY * segmentY;
    const projection = (
      (bargePosition.x - x1) * segmentX +
      (bargePosition.y - y1) * segmentY
    ) / segmentLengthSquared;
    const clamped = Math.max(0, Math.min(1, projection));
    const closestX = x1 + clamped * segmentX;
    const closestY = y1 + clamped * segmentY;
    const deltaX = bargePosition.x - closestX;
    const deltaY = bargePosition.y - closestY;
    const distance = Math.hypot(deltaX, deltaY);

    if (distance < radius) {
      let normalX;
      let normalY;
      if (distance > 0.001) {
        normalX = deltaX / distance;
        normalY = deltaY / distance;
      } else {
        normalX = -ty;
        normalY = tx;
      }

      bargePosition.x = closestX + normalX * (radius + 2);
      bargePosition.y = closestY + normalY * (radius + 2);

      const dot = bargePosition.vx * normalX + bargePosition.vy * normalY;
      if (dot < 0) {
        bargePosition.vx -= 1.72 * dot * normalX;
        bargePosition.vy -= 1.72 * dot * normalY;
        bargePosition.vx *= 0.82;
        bargePosition.vy *= 0.82;
        reboundCount += 1;
        reboundMessage = "SUCCESSFUL REBOUND";
        reboundMessageTime = 1.2;
        if (currentLevelNumber === 2) {
          reboundTimingWindow = 1.6;
          reboundTimingState = "CHAIN WINDOW";
        }
      }

      bumperEffects.push({
        x: closestX,
        y: closestY,
        life: 1,
      });
      addSplashBurst(closestX, closestY, 12);
      playBumperSound();
      return true;
    }
  }

  return false;
}

function collidesWithWorld(x, y) {
  const radius = playerPosition.radius;
  if (x - radius < 8 || x + radius > viewWidth - 8 ||
      y - radius < 78 || y + radius > viewHeight - 8) {
    return true;
  }

  for (const bank of getBankColliders()) {
    const dx = (x - bank.x) / (bank.rx + radius);
    const dy = (y - bank.y) / (bank.ry + radius);
    if (dx * dx + dy * dy < 1) return true;
  }

  for (const gate of getGateColliders()) {
    const closestX = Math.max(gate.x, Math.min(x, gate.x + gate.width));
    const closestY = Math.max(gate.y, Math.min(y, gate.y + gate.height));
    if (Math.hypot(x - closestX, y - closestY) < radius) return true;
  }

  for (const stone of getStoneColliders()) {
    const dx = (x - stone.x) / (stone.rx + radius);
    const dy = (y - stone.y) / (stone.ry + radius);
    if (dx * dx + dy * dy < 1) return true;
  }

  if (activeScreen === "game") {
    const dx = (x - bargePosition.x) / (bargePosition.width * 0.5 + radius);
    const dy = (y - bargePosition.y) / (bargePosition.height * 0.5 + radius);
    if (dx * dx + dy * dy < 1) return true;
  }

  return false;
}

function drawPlayer(time) {
  if (activeScreen !== "game") return;

  const x = playerPosition.x;
  const y = playerPosition.y;
  const radius = playerPosition.radius;
  const walk = Math.abs(playerPosition.vx) + Math.abs(playerPosition.vy);
  const bob = walk > 8 ? Math.sin(time * 0.012) * 1.2 : 0;

  context.save();
  context.translate(x, y + bob);
  context.scale(playerPosition.facing, 1);

  context.fillStyle = "rgba(109, 221, 202, 0.18)";
  context.beginPath();
  context.arc(0, radius * 0.72, radius * 1.25, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "rgba(5, 12, 17, 0.9)";
  context.lineWidth = 3;

  context.fillStyle = "#d7a66d";
  context.beginPath();
  context.arc(0, -9, 6.5, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.fillStyle = "#d4d6cb";
  context.beginPath();
  context.moveTo(-8, -15);
  context.quadraticCurveTo(0, -22, 8, -15);
  context.lineTo(7, -12);
  context.lineTo(-7, -12);
  context.closePath();
  context.fill();
  context.stroke();

  context.fillStyle = "#78bcb1";
  roundedRect(context, -9, -3, 18, 18, 4);
  context.fill();
  context.stroke();

  context.fillStyle = "#1b3a3e";
  context.fillRect(-10, 10, 7, 7);
  context.fillRect(3, 10, 7, 7);

  context.strokeStyle = "#d3aa73";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(-8, 1);
  context.lineTo(-14, 8);
  context.moveTo(8, 1);
  context.lineTo(14, 7);
  context.stroke();

  context.fillStyle = "#e5eee5";
  context.beginPath();
  context.arc(2, -10, 1.2, 0, Math.PI * 2);
  context.fill();

  context.restore();
}

function render(time) {
  const deltaSeconds = previousFrameTime
    ? Math.min((time - previousFrameTime) / 1000, 0.032)
    : 0;
  previousFrameTime = time;
  if (mechanismFlash > 0) {
    mechanismFlash = Math.max(0, mechanismFlash - deltaSeconds * 1.8);
  }
  if (chainTension > 0) {
    chainTension = Math.max(0, chainTension - deltaSeconds * 0.38);
  }
  bumperEffects.forEach((effect) => {
    effect.life = Math.max(0, effect.life - deltaSeconds * 1.8);
  });
  if (reboundMessageTime > 0) {
    reboundMessageTime = Math.max(0, reboundMessageTime - deltaSeconds);
  }
  if (reboundTimingWindow > 0) {
    reboundTimingWindow = Math.max(0, reboundTimingWindow - deltaSeconds);
    if (reboundTimingWindow === 0) reboundTimingState = "READY";
  }
  if (floodgateWarningTime > 0) {
    floodgateWarningTime = Math.max(0, floodgateWarningTime - deltaSeconds);
  }
  if (currentLevelNumber === 2 && activeScreen === "game" &&
      !gamePaused && !levelLost && !levelComplete) {
    levelTwoElapsed += deltaSeconds;
    if (levelTwoTimeLimit - levelTwoElapsed - levelTwoPenaltySeconds <= 0) {
      triggerGameOver("COUNTDOWN EXPIRED", "The split lock cycle closed before both barges cleared.");
    }
  }
  chainPulse = Math.sin(time * (capstanActivated ? 0.012 : 0.004)) *
    (0.5 + chainTension * 2);
  if (soundEnabled && activeScreen === "game") {
    ensureWaterSound();
    setWaterSoundStrength(currentLevelNumber === 2 ? 7 : 3);
  }
  updatePlayerMovement(deltaSeconds);
  updateGameplayHud();
  drawWater(time);
  drawBanks();
  drawAqueduct(time);
  drawCanalBoundaries();
  drawWoodenPlatforms();
  drawStoneStructures(time);
  drawAquaticDetails(time);
  drawGates();
  drawCurrentIndicators(time);
  drawIndirectRoute();
  drawBumperWalls(time);
  drawFloodgateHazards(time);
  drawBargeDestination(time);
  drawAnchorChains();
  drawBarge(time);
  drawSuccessAnimation(deltaSeconds);
  drawSplashEffects(deltaSeconds);
  drawCapstan();
  drawReboundFeedback();
  drawPlayer(time);
  animationFrame = window.requestAnimationFrame(render);
}

window.addEventListener("resize", resizeCanvas);
if ("ResizeObserver" in window) {
  new ResizeObserver(resizeCanvas).observe(canvas);
}

resizeCanvas();
window.cancelAnimationFrame(animationFrame);
animationFrame = window.requestAnimationFrame(render);

const screenElements = {
  menu: document.getElementById("menu-screen"),
  levels: document.getElementById("level-screen"),
  instructions: document.getElementById("instructions-screen"),
  game: document.getElementById("game-screen"),
};

function playTone(frequency = 180, duration = 0.07) {
  if (!soundEnabled) return;
  audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.035, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
}

function playNoise(duration = 0.12, volume = 0.025) {
  if (!soundEnabled) return;
  audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
  const frameCount = Math.floor(audioContext.sampleRate * duration);
  const buffer = audioContext.createBuffer(1, frameCount, audioContext.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < frameCount; index++) {
    samples[index] = (Math.random() * 2 - 1) * (1 - index / frameCount);
  }
  const source = audioContext.createBufferSource();
  const gain = audioContext.createGain();
  gain.gain.setValueAtTime(volume, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
  source.buffer = buffer;
  source.connect(gain);
  gain.connect(audioContext.destination);
  source.start();
}

function playCapstanSound() {
  playTone(92, 0.09);
  window.setTimeout(() => playTone(138, 0.12), 45);
  playNoise(0.08, 0.018);
}

function playChainSound() {
  playTone(210, 0.05);
  window.setTimeout(() => playTone(176, 0.07), 70);
}

function playBumperSound() {
  playTone(72, 0.11);
  playNoise(0.16, 0.045);
}

function playSplashSound() {
  playNoise(0.22, 0.028);
  playTone(260, 0.05);
}

function playVictorySound() {
  playTone(330, 0.16);
  window.setTimeout(() => playTone(440, 0.18), 130);
  window.setTimeout(() => playTone(554, 0.24), 280);
}

function playFailureSound() {
  playTone(128, 0.25);
  window.setTimeout(() => playTone(82, 0.34), 180);
  playNoise(0.28, 0.03);
}

function ensureWaterSound() {
  if (!soundEnabled) return;
  audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
  if (waterSoundOscillator) return;
  waterSoundOscillator = audioContext.createOscillator();
  waterSoundGain = audioContext.createGain();
  waterSoundOscillator.type = "sine";
  waterSoundOscillator.frequency.value = 55;
  waterSoundGain.gain.value = 0.008;
  waterSoundOscillator.connect(waterSoundGain);
  waterSoundGain.connect(audioContext.destination);
  waterSoundOscillator.start();
}

function setWaterSoundStrength(strength = 0) {
  if (!waterSoundGain || !soundEnabled) return;
  waterSoundGain.gain.setTargetAtTime(
    0.004 + Math.min(0.018, strength * 0.002),
    audioContext.currentTime,
    0.08
  );
}

function showScreen(name) {
  activeScreen = name;
  if (name === "game" && soundEnabled) {
    ensureWaterSound();
  } else if (waterSoundGain) {
    waterSoundGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.05);
  }
  if (name !== "game") {
    gamePaused = false;
    pressedKeys.clear();
  }
  Object.entries(screenElements).forEach(([key, element]) => {
    element.classList.toggle("active", key === name);
  });
  playTone(name === "menu" ? 150 : 210);
}

function startLevel(levelNumber) {
  currentLevelNumber = levelNumber;
  playerPosition = {
    x: viewWidth * 0.22,
    y: viewHeight * 0.82,
    vx: 0,
    vy: 0,
    radius: 15,
    facing: 1,
  };
  resetBarge();
  document.getElementById("level-label").textContent = `LEVEL ${levelNumber}`;
  document.getElementById("mission-label").textContent =
    levelNumber === 1 ? "CALM AQUEDUCT TRAINING" :
    levelNumber === 2 ? "SPLIT CANAL CHALLENGE" : "CANAL " + levelNumber;
  document.querySelector("#game-screen .objective strong").textContent =
    levelNumber === 2 ? "SECURE BOTH TARGETS" : "REACH THE GATE";
  if (levelNumber === 2) {
    document.querySelector("#training-tip strong").textContent = "SPLIT CANAL";
    document.querySelector("#training-tip span").textContent =
      "Secure both targets. Strong currents and crossflow require angled rebounds.";
  } else {
    document.querySelector("#training-tip strong").textContent = "CAPSTAN TRAINING";
    document.querySelector("#training-tip span").textContent =
      "Move near the capstan, then press E or Space to pull the barge.";
  }
  updatePlayerMarker();
  showScreen("game");
  playTone(260, 0.12);
}

function updatePlayerMarker() {
  const marker = document.getElementById("player-marker");
  if (!marker) return;
  marker.style.display = "none";
}

function getCapstanPosition() {
  return { x: viewWidth * 0.38, y: viewHeight * 0.72 };
}

function activateCapstan() {
  if (activeScreen !== "game" || levelLost || levelComplete) return false;
  if (performance.now() - lastCapstanInteraction < 220) return false;

  const capstan = getCapstanPosition();
  const distance = Math.hypot(playerPosition.x - capstan.x, playerPosition.y - capstan.y);
  if (distance >= 48) return false;

  lastCapstanInteraction = performance.now();
  capstanActivated = true;
  capstanAngle += Math.PI / 3;
  mechanismFlash = 1;
  chainTension = 1;

  if (currentLevelNumber === 2) {
    const barge = levelTwoBarges[selectedBargeIndex];
    if (barge.completed) return false;
    barge.ratchetClicks += 1;
    barge.activated = true;
    bargePosition = barge;
    ratchetClicks = levelTwoBarges.reduce((total, item) => total + item.ratchetClicks, 0);
  } else {
    ratchetClicks += 1;
    bargePosition.activated = true;
  }
  trainingTipDismissed = true;
  document.getElementById("training-tip").classList.add("dismissed");
  playCapstanSound();
  window.setTimeout(playChainSound, 80);
  return true;
}

function buildLevelGrid() {
  const levels = [
    { number: 1, name: "CALM AQUEDUCT TRAINING", unlocked: true },
    { number: 2, name: "SPLIT CANAL CHALLENGE", unlocked: levelOneCompleted },
    { number: 3, name: "LOCKED DISTRICT", unlocked: false },
  ];
  const grid = document.getElementById("level-grid");
  grid.replaceChildren();

  levels.forEach((level) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `level-card${level.unlocked ? "" : " locked"}`;
    button.disabled = !level.unlocked;
    button.innerHTML = `
      <strong>${String(level.number).padStart(2, "0")}</strong>
      <span>${level.unlocked ? level.name : "LOCKED"}</span>
    `;
    if (level.unlocked) {
      button.addEventListener("click", () => startLevel(level.number));
    }
    grid.appendChild(button);
  });
}

document.getElementById("play-button").addEventListener("click", () => startLevel(1));
document.getElementById("levels-button").addEventListener("click", () => showScreen("levels"));
document.getElementById("instructions-button").addEventListener("click", () => showScreen("instructions"));

document.querySelectorAll("[data-back]").forEach((button) => {
  button.addEventListener("click", () => showScreen(button.dataset.back));
});

document.getElementById("retry-button").addEventListener("click", () => {
  startLevel(currentLevelNumber);
});

document.getElementById("hazard-menu-button").addEventListener("click", () => {
  showScreen("menu");
});

document.getElementById("loss-levels-button").addEventListener("click", () => {
  showScreen("levels");
});

document.getElementById("resume-button").addEventListener("click", () => {
  resumeGame();
});

document.getElementById("pause-menu-button").addEventListener("click", () => {
  resumeGame();
  showScreen("menu");
});

document.getElementById("replay-button").addEventListener("click", () => {
  startLevel(currentLevelNumber);
});

document.getElementById("next-level-button").addEventListener("click", () => {
  if (currentLevelNumber < 2) startLevel(currentLevelNumber + 1);
  else showScreen("levels");
});

document.getElementById("complete-menu-button").addEventListener("click", () => {
  showScreen("menu");
});

document.getElementById("victory-levels-button").addEventListener("click", () => {
  showScreen("levels");
});

document.getElementById("sound-button").addEventListener("click", (event) => {
  soundEnabled = !soundEnabled;
  event.currentTarget.setAttribute("aria-pressed", String(soundEnabled));
  event.currentTarget.setAttribute("aria-label", soundEnabled ? "Turn sound off" : "Turn sound on");
  document.getElementById("sound-label").textContent = soundEnabled ? "SOUND ON" : "SOUND OFF";
  document.getElementById("sound-icon").textContent = soundEnabled ? "\u266b" : "\u00d7";
  if (soundEnabled) playTone(220);
  else if (waterSoundGain) waterSoundGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.05);
});

function pauseGame() {
  if (activeScreen !== "game" || levelLost || levelComplete) return;
  gamePaused = true;
  pausedElapsedBeforePause = performance.now() - levelStartTime + pausedElapsedBeforePause;
  pressedKeys.clear();
  document.getElementById("pause-overlay").classList.add("active");
  playTone(150, 0.08);
}

function resumeGame() {
  if (activeScreen !== "game" || !gamePaused) return;
  gamePaused = false;
  levelStartTime = performance.now();
  pressedKeys.clear();
  document.getElementById("pause-overlay").classList.remove("active");
  playTone(210, 0.08);
}

window.addEventListener("keydown", (event) => {
  const movementKeys = ["w", "a", "s", "d", "shift", "arrowup", "arrowleft", "arrowdown", "arrowright"];
  const key = event.key.toLowerCase();
  if (movementKeys.includes(key)) {
    event.preventDefault();
    if (!gamePaused && activeScreen === "game") pressedKeys.add(key);
  }

  if (key === "escape" && activeScreen === "game" && !event.repeat) {
    event.preventDefault();
    if (gamePaused) resumeGame();
    else pauseGame();
  }

  if (currentLevelNumber === 2 && activeScreen === "game" && !event.repeat &&
      (key === "1" || key === "2")) {
    event.preventDefault();
    const index = key === "1" ? 0 : 1;
    if (!levelTwoBarges[index].completed) {
      selectedBargeIndex = index;
      bargePosition = levelTwoBarges[index];
      playTone(index === 0 ? 180 : 220, 0.06);
    }
  }

  if ((key === "e" || key === " " || key === "enter") &&
      activeScreen === "game" && !gamePaused && !event.repeat) {
    event.preventDefault();
    activateCapstan();
  }
});

window.addEventListener("click", (event) => {
  if (activeScreen !== "game" || gamePaused || levelLost) return;
  const bounds = canvas.getBoundingClientRect();
  const clickX = event.clientX - bounds.left;
  const clickY = event.clientY - bounds.top;
  const capstan = getCapstanPosition();
  if (activeScreen === "game" && currentLevelNumber === 2) {
    for (let index = 0; index < levelTwoBarges.length; index++) {
      const barge = levelTwoBarges[index];
      if (!barge.completed && Math.hypot(clickX - barge.x, clickY - barge.y) <= 70) {
        selectedBargeIndex = index;
        bargePosition = barge;
        return;
      }
    }
  }
  if (Math.hypot(clickX - capstan.x, clickY - capstan.y) <= 54) {
    activateCapstan();
  }
});

window.addEventListener("keyup", (event) => {
  pressedKeys.delete(event.key.toLowerCase());
});

function updatePlayerMovement(deltaSeconds) {
  if (activeScreen !== "game" || levelLost || levelComplete || gamePaused) return;
  if (!deltaSeconds) return;

  let inputX = 0;
  let inputY = 0;
  if (pressedKeys.has("a") || pressedKeys.has("arrowleft")) inputX -= 1;
  if (pressedKeys.has("d") || pressedKeys.has("arrowright")) inputX += 1;
  if (pressedKeys.has("w") || pressedKeys.has("arrowup")) inputY -= 1;
  if (pressedKeys.has("s") || pressedKeys.has("arrowdown")) inputY += 1;

  const length = Math.hypot(inputX, inputY);
  if (length > 0) {
    inputX /= length;
    inputY /= length;
  }

  const speed = pressedKeys.has("shift") ? 105 : 175;
  const targetVx = inputX * speed;
  const targetVy = inputY * speed;
  const smoothing = 1 - Math.exp(-12 * deltaSeconds);
  playerPosition.vx += (targetVx - playerPosition.vx) * smoothing;
  playerPosition.vy += (targetVy - playerPosition.vy) * smoothing;

  if (inputX > 0) playerPosition.facing = 1;
  if (inputX < 0) playerPosition.facing = -1;

  const nextX = playerPosition.x + playerPosition.vx * deltaSeconds;
  if (!collidesWithWorld(nextX, playerPosition.y)) {
    playerPosition.x = nextX;
  } else {
    playerPosition.vx = 0;
  }

  const nextY = playerPosition.y + playerPosition.vy * deltaSeconds;
  if (!collidesWithWorld(playerPosition.x, nextY)) {
    playerPosition.y = nextY;
  } else {
    playerPosition.vy = 0;
  }

  if (currentLevelNumber === 2 && bargePosition.completed === false) {
    const selected = levelTwoBarges[selectedBargeIndex];
    bargePosition = selected;
    if (selected.activated) {
      const destination = selected.id === "A"
        ? { x: viewWidth * 0.78, y: viewHeight * 0.34 }
        : { x: viewWidth * 0.78, y: viewHeight * 0.64 };

      if (selected.ratchetClicks >= 8) {
        selected.x = destination.x;
        selected.y = destination.y;
        selected.vx = 0;
        selected.vy = 0;
        selected.activated = false;
        selected.completed = true;
        addSplashBurst(selected.x, selected.y, 22);
        playSplashSound();
        reboundMessage = `TARGET ${selected.id} SECURED`;
        reboundMessageTime = 1.8;
        if (levelTwoBarges.every((barge) => barge.completed)) {
          levelTwoCompletionTime = levelTwoElapsed + levelTwoPenaltySeconds;
          triggerLevelComplete();
        } else {
          selectedBargeIndex = levelTwoBarges.findIndex((barge) => !barge.completed);
          bargePosition = levelTwoBarges[selectedBargeIndex];
        }
        updatePlayerMarker();
        return;
      }

      const stageIndex = Math.min(selected.ratchetClicks, 7);
      const routeA = [
        { x: 0.18, y: 0.34 }, { x: 0.34, y: 0.42 }, { x: 0.52, y: 0.64 },
        { x: 0.58, y: 0.34 }, { x: 0.72, y: 0.50 }, { x: 0.78, y: 0.34 },
      ];
      const routeB = [
        { x: 0.18, y: 0.64 }, { x: 0.34, y: 0.58 }, { x: 0.52, y: 0.64 },
        { x: 0.58, y: 0.50 }, { x: 0.72, y: 0.64 }, { x: 0.78, y: 0.64 },
      ];
      const route = selected.id === "A" ? routeA : routeB;
      const routePoint = route[Math.floor(stageIndex * route.length / 8)];
      const targetX = viewWidth * routePoint.x;
      const targetY = viewHeight * routePoint.y;
      const dx = targetX - selected.x;
      const dy = targetY - selected.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const current = getCurrentAt(selected.x, selected.y);
      const currentScale = viewWidth / 1100;
      selected.vx += ((dx / distance) * 18 + current.vx * currentScale - selected.vx) *
        (1 - Math.exp(-4.5 * deltaSeconds));
      selected.vy += ((dy / distance) * 18 + current.vy * currentScale - selected.vy) *
        (1 - Math.exp(-4.5 * deltaSeconds));

      selected.x += selected.vx * deltaSeconds;
      selected.y += selected.vy * deltaSeconds;
      selected.x = Math.max(80, Math.min(viewWidth - 80, selected.x));
      selected.y = Math.max(viewHeight * 0.28, Math.min(viewHeight * 0.68, selected.y));

      levelTwoBarges.forEach((other) => {
        if (other === selected || !other.completed) return;
        const separation = Math.hypot(selected.x - other.x, selected.y - other.y);
        if (separation < 72) {
          const angle = Math.atan2(selected.y - other.y, selected.x - other.x);
          selected.x = other.x + Math.cos(angle) * 72;
          selected.y = other.y + Math.sin(angle) * 72;
          selected.vx *= -0.45;
          selected.vy *= -0.45;
        }
      });

      resolveBargeBumperCollision(0, 0);
      if (selected.ratchetClicks >= 2 && bargeTouchesFloodgate()) {
        triggerFloodgateLoss();
        return;
      }
    }
  } else if (bargePosition.activated) {
    const destination = getBargeDestination();
    const ratchetLimit = currentLevelNumber === 2 ? 8 : 6;
    if (ratchetClicks >= ratchetLimit) {
      const finalRoutePoint = getIndirectRouteStage(ratchetClicks);
      bargePosition.x = finalRoutePoint.x;
      bargePosition.y = finalRoutePoint.y;
      bargePosition.vx = 0;
      bargePosition.vy = 0;
      bargePosition.activated = false;
      triggerLevelComplete();
      updatePlayerMarker();
      return;
    }
    const routeTarget = getIndirectRouteStage(ratchetClicks);
    const targetX = routeTarget.x;
    const targetY = routeTarget.y;
    const dx = targetX - bargePosition.x;
    const dy = targetY - bargePosition.y;
    const targetDistance = Math.max(1, Math.hypot(dx, dy));
    const current = getCurrentAt(bargePosition.x, bargePosition.y);
    const currentScale = viewWidth / 1100;
    const pullSpeed = 18;
    const desiredVx = (dx / targetDistance) * pullSpeed + current.vx * currentScale;
    const desiredVy = (dy / targetDistance) * pullSpeed + current.vy * currentScale;
    const smoothing = 1 - Math.exp(-4.5 * deltaSeconds);
    bargePosition.vx += (desiredVx - bargePosition.vx) * smoothing;
    bargePosition.vy += (desiredVy - bargePosition.vy) * smoothing;

    const previousX = bargePosition.x;
    const previousY = bargePosition.y;
    bargePosition.x += bargePosition.vx * deltaSeconds;
    bargePosition.y += bargePosition.vy * deltaSeconds;

    bargePosition.x = Math.max(80, Math.min(viewWidth - 80, bargePosition.x));
    bargePosition.y = Math.max(viewHeight * 0.28, Math.min(viewHeight * 0.68, bargePosition.y));

    if (bargePosition.x === 80 || bargePosition.x === viewWidth - 80 ||
        bargePosition.y === viewHeight * 0.28 || bargePosition.y === viewHeight * 0.68) {
      bargePosition.vx *= -0.55;
      bargePosition.vy *= -0.55;
    }

    resolveBargeBumperCollision(previousX, previousY);

    if (bargeTouchesFloodgate()) {
      triggerFloodgateLoss();
      return;
    }

    const finalDistance = Math.hypot(targetX - bargePosition.x, targetY - bargePosition.y);
    if (finalDistance > 2) {
      bargePosition.activated = true;
    } else {
      bargePosition.activated = false;
      bargePosition.x = targetX;
      bargePosition.y = targetY;
      if (ratchetClicks >= (currentLevelNumber === 2 ? 8 : 6)) {
        addSplashBurst(targetX, targetY, 24);
        playSplashSound();
        triggerLevelComplete();
      }
    }
  }

  updatePlayerMarker();
}

buildLevelGrid();

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
