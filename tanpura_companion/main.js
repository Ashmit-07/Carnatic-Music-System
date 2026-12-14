import {
  TANPURA_PARAMS,
  initTanpuraAudio,
  pluckString,
  setAutoPluck,
  stopTanpura,
  setTanpuraParam,
  setTanpuraVolume
} from "../shared/tanpura-audio.js";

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

for (let midi = 24; midi <= 72; midi += 1) {
  const pitchClass = midi % 12;
  const option = document.createElement("option");
  option.value = String(midi);
  option.textContent = `${noteNames[pitchClass]} / ${kattaiNames[pitchClass]} Kattai · MIDI ${midi}`;
  sruthiPitch.appendChild(option);
}
sruthiPitch.value = "36";

function showError(error) {
  audioError.textContent = error instanceof Error ? `Audio unavailable: ${error.message}` : "Audio unavailable.";
  audioError.hidden = false;
  setPlaying(false);
}

function setPlaying(isPlaying) {
  playBtn.dataset.playing = String(isPlaying);
  playBtn.classList.toggle("is-active", isPlaying);
  playBtn.setAttribute("aria-label", isPlaying ? "Pause auto-pluck" : "Start auto-pluck");
  playBtn.querySelector(".material-symbols-outlined").textContent = isPlaying ? "pause" : "play_arrow";
  playingHint.classList.toggle("is-playing", isPlaying);
  playingHint.querySelector("span:last-child").textContent = isPlaying ? "Auto-pluck running" : "Ready to play";
}

playBtn.addEventListener("click", async () => {
  const shouldPlay = playBtn.dataset.playing !== "true";
  try {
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
  try {
    await setTanpuraParam(TANPURA_PARAMS.sa, Number(event.target.value));
  } catch (error) {
    showError(error);
  }
});

tempoSlider.addEventListener("input", async event => {
  document.getElementById("tempoValue").textContent = `${event.target.value} Hz`;
  try {
    await setTanpuraParam(TANPURA_PARAMS.autoPluckRate, event.target.value);
  } catch (error) {
    showError(error);
  }
});

jawariSlider.addEventListener("input", async event => {
  document.getElementById("jawariValue").textContent = event.target.value;
  try {
    await setTanpuraParam(TANPURA_PARAMS.jawari, event.target.value);
  } catch (error) {
    showError(error);
  }
});

volumeSlider.addEventListener("input", async event => {
  document.getElementById("volumeValue").textContent = `${event.target.value} dB`;
  try {
    await setTanpuraVolume(event.target.value);
  } catch (error) {
    showError(error);
  }
});

decaySlider.addEventListener("input", async event => {
  document.getElementById("decayValue").textContent = `${event.target.value} s`;
  try {
    await setTanpuraParam(TANPURA_PARAMS.decayTime, event.target.value);
  } catch (error) {
    showError(error);
  }
});
