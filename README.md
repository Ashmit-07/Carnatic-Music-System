# Sruthi — Carnatic Music System

[![Visit Website](https://img.shields.io/badge/Visit%20Website-Sruthi-775a19?style=for-the-badge)](https://ashmit-07.github.io/Carnatic-Music-System/)

Sruthi is a browser-based Carnatic music project with learning and composition pages, playable Harmonium and Tanpura companions, and a preview for the planned Mridangam companion.

## What is included

- **Home** (`home_sruthi/code.html`) - project landing page.
- **Learn** (`learn_sruthi/code.html`) - Beginner, Medium, and Advanced PDF lesson viewers with open and download actions.
- **Compose** (`compose_sruthi/code.html`) - functional swara composition and playback workspace.
- **Instruments** (`instruments_sruthi/code.html`) - instrument selection page.
- **Harmonium Companion** (`harmonium_companion/index.html`) - playable browser-based harmonium.
- **Tanpura Companion** (`tanpura_companion/index.html`) - playable browser-based Tanpura drone.
- **Mridangam** (`mridangam_companion/index.html`) - preview placeholder; a playable companion is future work.

### Current feature status

| Area | Status |
| --- | --- |
| Learn lesson PDFs | Beginner, Medium, and Advanced PDF viewers with open/download actions and mobile fallback guidance |
| Composition editor | Swara composition, playback, export, raga selection, and shared Sruthi root-pitch persistence |
| Tanpura companion | Interactive drone controls, loading/error feedback, and shared Sruthi root-pitch persistence |
| Harmonium companion | Touch and computer keyboard, optional WebMIDI, raga filtering, Carnatic/Hindustani/Western notation, lazy audio initialization, and shared Sruthi root-pitch persistence |
| Header raga search | Keyboard-accessible search on Home, Learn, and Instruments; results can initialize a selected raga in Compose or Harmonium |
| Mridangam | Preview placeholder / Future work |

### Composition workspace

The Compose page supports:

- Raga and Tala selection, including tala beat variants.
- Adjustable BPM, volume, root pitch, and octave.
- Adding, removing, and undoing swara notes and rests.
- Timeline playback, scrubbing, pause, stop, and an example composition.
- Local browser autosave.
- JSON save/load, copyable swara strings, MIDI export, and WAV audio export.
- Playback through the bundled Harmonium Companion soundfont.

### Harmonium Companion

The companion supports on-screen, touch, and computer-keyboard playing; Carnatic, Hindustani, and Western note labels; selectable ragas with note highlighting; automatic or manual bellows; sustain, drone, octave coupler and sub-octave modes; and adjustable effects. Sound initialization is deferred until the first user interaction and reports loading or failure states. The selected Sruthi root pitch is shared with Compose and Tanpura.

Controls:

| Action | Input |
| --- | --- |
| Play notes | On-screen keyboard, computer keyboard, or MIDI |
| Pump bellows in manual mode | Spacebar |
| Sustain notes | Hold Shift |
| Scroll the on-screen keyboard | Swipe/touch horizontal scrolling or previous/next octave buttons |
| Show or hide key labels | Accessible label toggle |
| Highlight/filter notes in the selected raga | Click the raga name |

## Verification & Browser Requirements

- Serve the repository over HTTP and open `shared/carnatic-data-check.html`; the page should report `PASS` for the shared raga and tala data.
- The audio companions require a modern browser with Web Audio, AudioWorklet, WebAssembly, and ES module support. Use `localhost` or HTTPS for the secure browser features.
- WebMIDI is optional and browser/device-dependent. It generally requires a supported browser, a secure context, a connected MIDI device, and user permission. The on-screen and computer keyboards remain available when WebMIDI is unsupported.

## Run locally

There is no package installation or build step. From the repository root, start a local server:

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000/`. The root `index.html` redirects to the Home page. Other pages are available at:

- Home: `http://localhost:8000/home_sruthi/code.html`
- Learn: `http://localhost:8000/learn_sruthi/code.html`
- Compose: `http://localhost:8000/compose_sruthi/code.html`
- Instruments: `http://localhost:8000/instruments_sruthi/code.html`
- Tanpura Companion: `http://localhost:8000/tanpura_companion/index.html`
- Harmonium Companion: `http://localhost:8000/harmonium_companion/index.html`

Use a local server for the Harmonium Companion rather than opening its HTML file directly. Its synthesis engine is loaded from unpkg, and the companion's fonts and the prototype pages' Tailwind CSS and fonts use external services, so an internet connection is needed. The soundfont is bundled at `harmonium_companion/harmonium.sf2`.

## Repository layout

```text
.
├── compose_sruthi/          # Composition workspace
├── harmonium_companion/     # Playable harmonium app, assets, and its own README/license
├── home_sruthi/             # Home page
├── instruments_sruthi/      # Instrument selection cards
├── learn_sruthi/            # Learning page prototype
├── mridangam_companion/     # Coming-soon preview page
├── sruthi_shadow/           # Visual design reference
├── shared/                  # Shared data, navigation, audio helpers, and shell
│   ├── Tambura.wasm
│   ├── brand.css
│   ├── carnatic-data.js
│   ├── carnatic-data-check.html
│   ├── faust-tambura.js
│   ├── harmonium-audio.js
│   ├── site-navigation.js
│   ├── site-shell.css
│   ├── sruthi-pitch.js
│   ├── tailwind-config.js
│   ├── tanpura-audio.js
│   └── tanpura-bridge-ir.js
├── tanpura_companion/        # Playable Tanpura companion
├── index.html               # Redirects to the Home page
├── TASKS_LEFT.txt           # Remaining future work
└── README.md
```

`sruthi_shadow/DESIGN.md` documents the visual direction. The Harmonium Companion is distributed under the MIT License; see `harmonium_companion/LICENSE` and `harmonium_companion/README.md`. That license applies to the companion and does not by itself define the license for the entire repository.

The bundled `shared/Tambura.wasm` and the Tambura DSP integration originate from [olilarkin/Tambura](https://github.com/olilarkin/Tambura), distributed under GPL. They are separate from the MIT-licensed Harmonium Companion. The compiled WASM is a GPL derivative, so this repository should not be described as MIT-only while it ships this Tambura artifact.

## Future work

- Build a playable Mridangam companion with strokes, practice patterns, and tempo controls.
- Add interactive practice activities and optional persisted lesson progress.
- Continue cross-browser testing of audio initialization, MIDI behavior, and composition exports.
- Consider replacing the external Tailwind CDN with a local build for production deployments.
