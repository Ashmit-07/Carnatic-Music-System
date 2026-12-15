# 🎹 Harmonium Companion

[Play in the browser](https://ledlaux.github.io/harmonium-companion/)  

![Harmonium Companion](images/harmonium-companion.jpg)
---

## 🛠 Features
* **Auto / Manual Bellows**: Real-time air reservoir simulation (requires pumping for sound).
* **Learn Ragas**: Color-coded highlighting and note filtering for 12+ Indian Ragas (Morning, Evening, Night).
* **Three notation modes**: Choose Carnatic swaras, Hindustani Sargam, or Western note names.
* **Octave Coupler**: Includes Sub-Octave and Coupler modes for richer textures.
* **Drone Mode**: Continues note holding. 
* **Effects**: Adjustable Chorus and Reverb to experiment with acoustics.
* **MIDI Support**: Optional WebMIDI input; browser support and device permissions vary.
* **Touch and audio feedback**: Pointer-friendly keys, lazy audio initialization, and clear loading/error states.
* **Shared Sruthi pitch**: The selected root pitch stays synchronized with the Compose and Tanpura tools.

* **In development:** pwa mobile app, .mid file loading and visual keyboard player, midi cc.

---

## ⌨️ Controls
| Action | Input |
| :--- | :--- |
| **Play Notes** | Keyboard and MIDI |
| **Pump Bellows** | Spacebar |
| **Hold notes** | Shift key |
| **Keyboard scroll** | Swipe/touch horizontal scrolling or previous/next octave buttons |
| **Filter notes** | Click raga name |
| **Show or hide labels** | Accessible label toggle |


---

## 🧰 Technical Stack
* **Core**: [Spessasynth](https://github.com/spessasus/spessasynth_core) for SF2 processing and Web Audio synthesis.
* **Graphics**: HTML5 Canvas for waveform visualization.

---

## 📜 License

This project is licensed under the MIT License. See the LICENSE file for details.
