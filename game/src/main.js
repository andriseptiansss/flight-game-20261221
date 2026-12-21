// Dawn Duster boot: fixed-step loop, mode switches, screenshot poses.
import { newGame, update, poseShot, reseed, startWave } from './world.js';
import { draw } from './render.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);
const sfx = makeAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let game = newGame();
reseed(Number(params.get('seed')) || 20261221);
if (shot) poseShot(game, shot);

let lastWave = game.wave;
function beginRun() {
  const keepMode = 'play';
  game = newGame();
  game.mode = keepMode;
  startWave(game, 1);
  lastWave = 1;
  sfx.unlock();
}

let acc = 0, prev = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - prev) / 1000);
  prev = now;
  const presses = input.takePresses();
  if (input.anyGesture) sfx.unlock();
  if (presses.has('KeyM')) sfx.toggleMute();

  if (!shot) {
    if (game.mode === 'menu' && (presses.has('Enter') || presses.has('Space') || input.sprayMouse)) beginRun();
    else if (game.mode === 'end' && (presses.has('Enter') || presses.has('Space'))) beginRun();
    else if (presses.has('KeyP') || presses.has('Escape')) {
      if (game.mode === 'play') game.mode = 'pause';
      else if (game.mode === 'pause') game.mode = 'play';
    }
    if (game.mode === 'play') {
      acc += dt;
      const step = 1 / 60;
      let guard = 0;
      while (acc >= step && guard++ < 8) {
        update(game, step, input.poll(), sfx);
        acc -= step;
        if (game.mode !== 'play') break;
      }
      if (game.wave !== lastWave) { lastWave = game.wave; sfx.fanfare(); }
    } else {
      game.time += dt; // keep clouds and prop alive behind panels
    }
  } else {
    game.time += dt * 0.25; // gentle motion so a posed shot still looks alive
  }
  sfx.engine(game.plane.knots, game.mode === 'play' && !shot);
  draw(ctx, game);
}
requestAnimationFrame(frame);
