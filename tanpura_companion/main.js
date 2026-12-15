import {
  TANPURA_PARAMS,
  initTanpuraAudio,
  pluckString,
  setAutoPluck,
  stopTanpura,
  setTanpuraParam,
  setTanpuraVolume
} from "../shared/tanpura-audio.js";
import { getStoredSruthiPitchClass, storeSruthiPitchClass } from "../shared/sruthi-pitch.js";

const playBtn = document.getElementById("playBtn");
const stopBtn = document.getElementById("stopBtn");
const playingHint = document.getElementById("playingHint");
const audioError = document.getElementById("audioError");
const sruthiPitch = document.getElementById("sruthiPitch");
const tempoSlider = document.getElementById("tempoSlider");
const jawariSlider = document.getElementById("jawariSlider");
const volumeSlider = document.getElementById("volumeSlider");
const decaySlider = document.getElementById("decaySlider");

const noteNames = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const kattaiNames = ["1", "1½", "2", "2½", "3", "3½", "4", "4½", "5", "5½", "6", "7"];
let audioInitialization;
let audioReady = false;

for (let midi = 24; midi <= 72; midi += 1) {
  const pitchClass = midi % 12;
  const option = document.createElement("option");
  option.value = String(midi);
  option.textContent = `${noteNames[pitchClass]} / ${kattaiNames[pitchClass]} Kattai · MIDI ${midi}`;
  sruthiPitch.appendChild(option);
}
const storedSruthiPitchClass = getStoredSruthiPitchClass();
sruthiPitch.value = String(36 + (storedSruthiPitchClass ?? 0));

function showError(error) {
  const reason = error instanceof Error ? error.message : "The audio engine could not start.";
  audioError.textContent = `${reason} Check your connection and allow audio for this site, then try again.`;
  audioError.hidden = false;
  playingHint.classList.remove("is-loading", "is-playing");
  playingHint.querySelector("span:last-child").textContent = "Audio unavailable";
  setPlaying(false);
}

async function ensureAudio() {
  if (audioReady) return true;
  if (!audioInitialization) {
    audioError.hidden = true;
    playingHint.classList.add("is-loading");
    playingHint.querySelector("span:last-child").textContent = "Loading Tanpura DSP...";
    playBtn.disabled = true;
    audioInitialization = initTanpuraAudio()
      .then(async () => {
        await setTanpuraParam(TANPURA_PARAMS.sa, Number(sruthiPitch.value));
        audioReady = true;
        playingHint.classList.remove("is-loading");
        playingHint.querySelector("span:last-child").textContent = "Ready to play";
        return true;
      })
      .catch(error => {
        audioInitialization = undefined;
        showError(error);
        return false;
      })
      .finally(() => {
        playBtn.disabled = false;
      });
  }
  return audioInitialization;
}

function setPlaying(isPlaying) {
  playBtn.dataset.playing = String(isPlaying);
  playBtn.classList.toggle("is-active", isPlaying);
  playBtn.setAttribute("aria-label", isPlaying ? "Pause auto-pluck" : "Start auto-pluck");
  playBtn.querySelector(".material-symbols-outlined").textContent = isPlaying ? "pause" : "play_arrow";
  playingHint.classList.toggle("is-playing", isPlaying);
  if (audioReady) playingHint.querySelector("span:last-child").textContent = isPlaying ? "Auto-pluck running" : "Ready to play";
}

playBtn.addEventListener("click", async () => {
  const shouldPlay = playBtn.dataset.playing !== "true";
  try {
    if (!(await ensureAudio())) return;
    await setAutoPluck(shouldPlay);
    setPlaying(shouldPlay);
  } catch (error) {
    showError(error);
  }
});

stopBtn.addEventListener("click", () => {
  stopTanpura();
  setPlaying(false);
  document.querySelectorAll(".tanpura-string").forEach(stringGroup => {
    stringGroup.classList.remove("string-plucked");
  });
});

document.querySelectorAll(".tanpura-string").forEach(stringGroup => {
  const trigger = async () => {
    const index = Number(stringGroup.dataset.string);
    stringGroup.classList.remove("string-plucked");
    void stringGroup.offsetWidth;
    stringGroup.classList.add("string-plucked");
    window.setTimeout(() => stringGroup.classList.remove("string-plucked"), 450);
    try {
      if (!(await ensureAudio())) return;
      await pluckString(index);
    } catch (error) {
      showError(error);
    }
  };
  stringGroup.addEventListener("click", trigger);
  stringGroup.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      trigger();
    }
  });
});

sruthiPitch.addEventListener("change", async event => {
  const midi = Number(event.target.value);
  storeSruthiPitchClass(midi % 12);
  try {
    if (!(await ensureAudio())) return;
    await setTanpuraParam(TANPURA_PARAMS.sa, midi);
  } catch (error) {
    showError(error);
  }
});

tempoSlider.addEventListener("input", async event => {
  document.getElementById("tempoValue").textContent = `${event.target.value} Hz`;
  try {
    if (!(await ensureAudio())) return;
    await setTanpuraParam(TANPURA_PARAMS.autoPluckRate, event.target.value);
  } catch (error) {
    showError(error);
  }
});

jawariSlider.addEventListener("input", async event => {
  document.getElementById("jawariValue").textContent = event.target.value;
  try {
    if (!(await ensureAudio())) return;
    await setTanpuraParam(TANPURA_PARAMS.jawari, event.target.value);
  } catch (error) {
    showError(error);
  }
});

volumeSlider.addEventListener("input", async event => {
  document.getElementById("volumeValue").textContent = `${event.target.value} dB`;
  try {
    if (!(await ensureAudio())) return;
    await setTanpuraVolume(event.target.value);
  } catch (error) {
    showError(error);
  }
});

decaySlider.addEventListener("input", async event => {
  document.getElementById("decayValue").textContent = `${event.target.value} s`;
  try {
    if (!(await ensureAudio())) return;
    await setTanpuraParam(TANPURA_PARAMS.decayTime, event.target.value);
  } catch (error) {
    showError(error);
  }
});
