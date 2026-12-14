# Sruthi — Carnatic Music System

[![Visit Website](https://img.shields.io/badge/Visit%20Website-Sruthi-775a19?style=for-the-badge)](https://ashmit-07.github.io/Carnatic-Music-System/)

Sruthi is a browser-based Carnatic music project. It includes a set of front-end page prototypes and a playable Harmonium Companion.

## What is included

- **Home** (`home_sruthi/code.html`) - project landing page.
- **Learn** (`learn_sruthi/code.html`) - Beginner, Medium, and Advanced PDF lesson viewers with open and download actions.
- **Compose** (`compose_sruthi/code.html`) - functional swara composition and playback workspace.
- **Instruments** (`instruments_sruthi/code.html`) - instrument selection page.
- **Harmonium Companion** (`harmonium_companion/index.html`) - playable browser-based harmonium.
- **Tanpura Companion** (`tanpura_companion/index.html`) - playable browser-based Tanpura drone.

### Current feature status

| Area | Status |
| --- | --- |
| Learn lesson PDFs | Available for Beginner, Medium, and Advanced levels |
| Composition editor | Implemented with playback and file/audio export |
| Tanpura companion | Implemented with interactive strings and controllable drone synthesis |
| Harmonium companion | Implemented with keyboard, MIDI, raga, drone, and effect controls |
| Mridangam companion | Placeholder page; not yet playable |
| Learning progress | Not implemented; the displayed progress UI is decorative |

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

The companion supports on-screen and computer-keyboard playing, compatible MIDI devices, selectable ragas with note highlighting, automatic or manual bellows, sustain, drone, octave coupler and sub-octave modes, and an adjustable chorus effect. MIDI availability depends on the browser and device.

Controls:

| Action | Input |
| --- | --- |
| Play notes | On-screen keyboard, computer keyboard, or MIDI |
| Pump bellows in manual mode | Spacebar |
| Sustain notes | Hold Shift |
| Scroll the on-screen keyboard | Right-click and drag |
| Highlight/filter notes in the selected raga | Click the raga name |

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
├── sruthi_shadow/           # Visual design reference
├── tanpura_companion/       # Playable Tanpura companion
├── index.html               # Redirects to the Home page
└── README.md
```

`sruthi_shadow/DESIGN.md` documents the visual direction. The Harmonium Companion is distributed under the MIT License; see `harmonium_companion/LICENSE` and `harmonium_companion/README.md`. That license applies to the companion and does not by itself define the license for the entire repository.

The bundled `shared/Tambura.wasm` and the Tambura DSP integration originate from [olilarkin/Tambura](https://github.com/olilarkin/Tambura), distributed under GPL. They are separate from the MIT-licensed Harmonium Companion. The compiled WASM is a GPL derivative, so this repository should not be described as MIT-only while it ships this Tambura artifact.
