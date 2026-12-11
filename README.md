# NEON RIFT / ECHO

A 3D third-person arena combat game with five campaign levels, a shared combat simulation, and an adaptive final opponent.

## Run

Install Node.js, then run:

```sh
npm start
```

Open http://127.0.0.1:5173 in a desktop browser with WebGL support.

## Controls

WASD: move; mouse: camera and aim; left click/F: attack; right click: parry; Space: jump; E: dash; Q: projectile; Shift: sprint; Escape: pause.

## Architecture

- `game.js`: rendering and game loop using bundled Three.js.
- `combat.js`: shared combat rules and physics.
- `campaign.js`: five-level progression and scripted opponents.
- `player-model.js`: statistical player-behaviour profiles.
- `echo-policy.js`: final opponent adaptation.
- `echo-dialogue.js`: pattern-based dialogue.
- `recording.js`: local gameplay recording.
- `training/`: Python training, JavaScript simulation bridge and browser inference.
- `tests/`: simulation, deployment and player-model tests.

The combat policy uses an MLP trained with imitation learning and PPO. Gameplay builds a statistical profile; neural weights are fixed during inference.

## Training

```sh
python -m venv .venv
```

Activate the environment, then:

```sh
pip install -r training/requirements.txt
node training/relative_data.mjs
python training/relative_run.py check
python training/relative_run.py train --steps 16384 --epochs 40 --model artifacts/relative-base
python training/export.py artifacts/relative-base.zip --out artifacts/echo-base.json
```

This source-only repository excludes model weights, datasets, recordings, checkpoints and evaluation outputs. Generate and export a policy to enable neural ECHO; the game uses its labelled fallback when weights are unavailable. The training viewer requires separately generated evaluation artifacts.

## Tests

```sh
npm test
```

## Dependencies

JavaScript, Node.js, Three.js, Python, NumPy, PyTorch, Stable-Baselines3 and Gymnasium. Third-party license notices are retained with bundled code.
