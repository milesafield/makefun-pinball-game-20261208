// input.js — keyboard, mouse and touch controls for the pinball table.
// One job: turn raw device events into named game intents. The game loop
// reads the intent state; this file never moves a ball itself.

export function createInput(canvas, handlers) {
  const state = {
    leftFlipper: false,
    rightFlipper: false,
    launchHeld: false,
    launchReleased: false, // set for one frame when the plunger is released
  };

  function pressLeft(down) {
    if (down && !state.leftFlipper) handlers.onFlipper('left', true);
    if (!down && state.leftFlipper) handlers.onFlipper('left', false);
    state.leftFlipper = down;
  }

  function pressRight(down) {
    if (down && !state.rightFlipper) handlers.onFlipper('right', true);
    if (!down && state.rightFlipper) handlers.onFlipper('right', false);
    state.rightFlipper = down;
  }

  function onKeyDown(e) {
    if (e.repeat) return;
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyZ':
        pressLeft(true);
        e.preventDefault();
        break;
      case 'ArrowRight':
      case 'Slash':
        pressRight(true);
        e.preventDefault();
        break;
      case 'Space':
        state.launchHeld = true;
        handlers.onAction('space-down');
        e.preventDefault();
        break;
      case 'Enter':
        handlers.onAction('enter');
        break;
      case 'KeyR':
        handlers.onAction('restart');
        break;
      case 'KeyM':
        handlers.onAction('mute');
        break;
      default:
        break;
    }
  }

  function onKeyUp(e) {
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyZ':
        pressLeft(false);
        break;
      case 'ArrowRight':
      case 'Slash':
        pressRight(false);
        break;
      case 'Space':
        if (state.launchHeld) {
          state.launchHeld = false;
          state.launchReleased = true;
          handlers.onAction('space-up');
        }
        break;
      default:
        break;
    }
  }

  // Pointer position relative to the canvas, for flipper and plunger zones.
  function pointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function onPointerDown(e) {
    const p = pointerPos(e);
    if (p.x < 360) pressLeft(true);
    else pressRight(true);
    // The right edge is the plunger: pressing there charges a launch.
    if (p.x > 620 && p.y > 900) {
      state.launchHeld = true;
      handlers.onAction('space-down');
    }
    handlers.onAction('pointer');
    e.preventDefault();
  }

  function onPointerUp(e) {
    const p = pointerPos(e);
    if (p.x < 360) pressLeft(false);
    else pressRight(false);
    if (state.launchHeld) {
      state.launchHeld = false;
      state.launchReleased = true;
      handlers.onAction('space-up');
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  return {
    state,
    // Consume the one-frame launch flag.
    takeLaunchRelease() {
      const v = state.launchReleased;
      state.launchReleased = false;
      return v;
    },
  };
}
