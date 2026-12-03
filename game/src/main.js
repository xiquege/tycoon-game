// Mango Bay Tycoon: bootstrap. Fixed-step loop, canvas setup, and the
// ?shot= start|play|staff|end scenes the screenshots are taken from.

import { createGame, stepGame } from './game.js';
import { createSound, createSoundApi } from './audio.js';
import { createInput } from './input.js';
import { draw, H, W } from './render.js';
import { stageShot } from './shots.js';
import { STEP } from './config.js';
// Milestone, advertising and VIP systems: loaded with the game, wired
// into the economy through sim.js and the actions in game.js.
import './achievements.js';
import './marketing.js';
import './vip.js';

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);

function seedFrom(params) {
  const wanted = Number(params.get('seed'));
  if (Number.isFinite(wanted) && wanted > 0) return wanted;
  return Date.now() % 2147483647;
}

const game = createGame(seedFrom(params));
const input = createInput(canvas);
const soundState = createSound();
const sound = createSoundApi(soundState);

const shot = params.get('shot');
window.__game = game; // test handle: lets a driver click and read state
if (shot) {
  stageShot(shot, game);
  draw(ctx, game);
  document.title = `Mango Bay Tycoon — ${shot}`;
} else {
  let acc = 0;
  let last = performance.now();
  const status = document.getElementById('status');
  function frame(now) {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      stepGame(game, input, sound);
    }
    draw(ctx, game);
    if (status) {
      status.textContent = `Mango Bay Tycoon, day ${game.day} of 30, ${game.money} dollars, ${game.state}.`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
