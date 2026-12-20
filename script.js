"use strict";

const canvas = document.getElementById("gameCanvas");
const context = canvas.getContext("2d");

function resizeCanvas() {
  if (!context) {
    return;
  }

  const devicePixelRatio = window.devicePixelRatio || 1;
  const width = window.innerWidth;
  const height = window.innerHeight;

  canvas.width = Math.round(width * devicePixelRatio);
  canvas.height = Math.round(height * devicePixelRatio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  context.clearRect(0, 0, width, height);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
