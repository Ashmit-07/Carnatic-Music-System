import {
    getAnalyser,
    initHarmoniumAudio,
    isReady,
    noteOff,
    noteOn,
    setController,
    setVolume
} from "../shared/harmonium-audio.js";
import { CARNATIC_RAGAS } from "../shared/carnatic-data.js";
import { getStoredSruthiPitchClass, storeSruthiPitchClass } from "../shared/sruthi-pitch.js";

let octaveShift = 0;
let transposeShift = getStoredSruthiPitchClass() ?? 0;
let reservoir = 100;
let audioInitialization;
let audioLoopStarted = false;
let midiSetupPromise;
let isManual = false;
let isDroneMode = false;
let isCoupler = false;
let isSubOct = false;
let isSustain = false;
let isStrictRaga = false;
let labelsHidden = false;
let baseVol = 0.8;
let pumpCharge = 0;
let currentRagaIdx = 0;
let analyser;
let smoothedDataArray = null;

const activeNotes = new Map();
const heldKeys = new Set();
const sustainQueue = new Set();
const scale = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const carnaticScale = ["S", "R1", "R2", "G2", "G3", "M1", "M2", "P", "D1", "D2", "N2", "N3"];
const hindustaniScale = ["Sa", "re", "Re", "ga", "Ga", "Ma", "ma", "Pa", "dha", "Dha", "ni", "Ni"];
const keyMap = {
    a: 12, w: 13, s: 14, e: 15, d: 16, f: 17, t: 18,
    g: 19, y: 20, h: 21, u: 22, j: 23, k: 24, o: 25,
    l: 26, p: 27, ";": 28, "'": 29
};
const ragas = {
    none: [],
    ...Object.fromEntries(CARNATIC_RAGAS.map(entry => [
        entry.id,
        [...new Set([...entry.arohana, ...entry.avarohana].map(note => note.semitone))]
    ]))
};
const ragaById = new Map(CARNATIC_RAGAS.map(entry => [entry.id, entry]));
const ragaKeys = Object.keys(ragas);
const requestedRagaId = new URLSearchParams(window.location.search).get("raga");
const requestedRaga = CARNATIC_RAGAS.find(entry =>
    entry.id === requestedRagaId || entry.name.toLocaleLowerCase() === requestedRagaId?.toLocaleLowerCase()
);
if (requestedRaga) {
    currentRagaIdx = ragaKeys.indexOf(requestedRaga.id);
    setRagaDisplay(requestedRaga);
}
const canvas = document.getElementById("visualizer-canvas");
const ctx = canvas.getContext("2d");
const rootPitchSelect = document.getElementById("root-pitch");
const swaraModeControl = document.getElementById("swara-mode-control");
const swaraModeSelect = document.getElementById("swara-mode");
if (rootPitchSelect) rootPitchSelect.value = String(transposeShift % 12);
document.getElementById("trans-display").textContent = transposeShift
    ? `+${transposeShift}`
    : "T";

function setAudioStatus(message, state = "idle") {
    const status = document.getElementById("audio-status");
    const text = document.getElementById("audio-status-text");
    if (!status || !text) return;
    text.textContent = message;
    status.classList.toggle("is-loading", state === "loading");
    status.classList.toggle("is-ready", state === "ready");
    status.classList.toggle("is-error", state === "error");
}

function showAudioError(error) {
    const message = error instanceof Error ? error.message : "The harmonium audio engine could not start.";
    const errorBanner = document.getElementById("audio-error");
    errorBanner.textContent = `${message} Check your connection and allow audio for this site, then try a key again.`;
    errorBanner.hidden = false;
    setAudioStatus("Audio unavailable · try again", "error");
    console.error("Harmonium audio initialization failed:", error);
}

async function ensureAudio() {
    if (isReady()) return true;
    if (!audioInitialization) {
        document.getElementById("audio-error").hidden = true;
        setAudioStatus("Loading harmonium sound...", "loading");
        audioInitialization = initHarmoniumAudio({
            soundfontUrl: "./harmonium.sf2",
            processorUrl: "https://unpkg.com/spessasynth_lib@4.3.0/dist/spessasynth_processor.min.js"
        }).then(() => {
            analyser = getAnalyser();
            setVolume(baseVol);
            setController(11, isManual ? 0 : 127);
            const sustain = document.getElementById("sus");
            if (sustain) {
                const min = parseFloat(sustain.min) || 0.05;
                const max = parseFloat(sustain.max) || 2;
                setController(72, ((parseFloat(sustain.value) - min) / (max - min)) * 127);
            }
            setController(91, parseFloat(document.getElementById("rev")?.value) * 127 || 0);
            setController(93, (parseFloat(document.getElementById("chorus-slider")?.value) / 0.2) * 127 || 0);
            setAudioStatus("Ready to play", "ready");
            if (!audioLoopStarted) {
                audioLoopStarted = true;
                loop();
                drawVisualizer();
            }
            applyRagaFilter();
            heldKeys.forEach(index => startAudio(index));
            return true;
        }).catch(error => {
            audioInitialization = undefined;
            showAudioError(error);
            return false;
        });
    }
    return audioInitialization;
}

function setRootPitchClass(pitchClass) {
    const selected = Math.max(0, Math.min(11, Number(pitchClass) || 0));
    transposeShift = selected;
    if (rootPitchSelect) rootPitchSelect.value = String(selected);
    document.getElementById("trans-display").textContent = selected ? `+${selected}` : "T";
    storeSruthiPitchClass(selected);
    toggleNotation();
    applyRagaFilter();
    refreshAudio(true);
}

function initKeyboard() {
    const keyboard = document.getElementById("keyboard");
    const keyboardWrapper = document.querySelector(".keyboard-wrapper");
    if (!keyboard || !keyboardWrapper) return;

    keyboard.innerHTML = "";
    const activePointers = new Map();
    const pointersByKey = new Map();
    const releasePointer = pointerId => {
        const index = activePointers.get(pointerId);
        if (index === undefined) return;
        activePointers.delete(pointerId);
        const pointers = pointersByKey.get(index);
        pointers?.delete(pointerId);
        if (!pointers?.size) {
            pointersByKey.delete(index);
            handleKeyRelease(index);
        }
    };

    for (let index = 0; index < 48; index++) {
        const key = document.createElement("div");
        const noteName = scale[index % 12];
        const displayOctave = Math.floor(index / 12) + 2;
        key.className = `key ${noteName.includes("#") ? "black" : "white"}`;
        key.dataset.idx = index;
        key.innerHTML = `<span class="note-txt">${noteName}${displayOctave}</span>`;
        keyboard.appendChild(key);

        key.addEventListener("pointerdown", event => {
            if (event.button !== 0 || activePointers.has(event.pointerId)) return;
            const rect = key.getBoundingClientRect();
            const velocity = ((event.clientY - rect.top) / rect.height) * 0.7 + 0.3;
            let pointers = pointersByKey.get(index);
            if (!pointers) {
                pointers = new Set();
                pointersByKey.set(index, pointers);
            }
            const isFirstPointer = pointers.size === 0;
            pointers.add(event.pointerId);
            activePointers.set(event.pointerId, index);
            if (key.setPointerCapture) key.setPointerCapture(event.pointerId);
            if (isFirstPointer) handleKeyPress(index, velocity);
        });
        key.addEventListener("pointerup", event => releasePointer(event.pointerId));
        key.addEventListener("pointercancel", event => releasePointer(event.pointerId));
        key.addEventListener("lostpointercapture", event => releasePointer(event.pointerId));
    }

    window.addEventListener("blur", () => {
        [...activePointers.keys()].forEach(releasePointer);
    });
    document.querySelectorAll("[data-scroll-direction]").forEach(button => {
        button.addEventListener("click", () => {
            const firstKey = keyboard.querySelector('[data-idx="0"]');
            const nextOctave = keyboard.querySelector('[data-idx="12"]');
            const octaveWidth = firstKey && nextOctave
                ? nextOctave.offsetLeft - firstKey.offsetLeft
                : keyboardWrapper.clientWidth * 0.75;
            keyboardWrapper.scrollBy({
                left: Number(button.dataset.scrollDirection) * octaveWidth,
                behavior: "smooth"
            });
        });
    });
    keyboardWrapper.addEventListener("scroll", () => {
        const viewCenter = keyboardWrapper.scrollLeft + keyboardWrapper.clientWidth / 2;
        const keyIndex = Math.floor(viewCenter / (keyboardWrapper.scrollWidth / 48));
        const physicalOctave = Math.floor(keyIndex / 12) + 2;
        const targetOctave = physicalOctave <= 2 ? -1 : physicalOctave >= 4 ? 1 : 0;
        const targetId = targetOctave === -1 ? "oct-low" : targetOctave === 1 ? "oct-high" : "oct-mid";

        if (octaveShift !== targetOctave) {
            octaveShift = targetOctave;
            toggleNotation();
        }
        document.querySelectorAll(".oct-led").forEach(led => led.classList.remove("active"));
        document.getElementById(targetId)?.classList.add("active");
    });

    const targetKey = keyboard.querySelector('[data-idx="5"]');
    if (!targetKey) return;
    const scrollBehavior = keyboardWrapper.style.scrollBehavior;
    keyboardWrapper.style.scrollBehavior = "auto";
    keyboardWrapper.scrollLeft = targetKey.offsetLeft + 1;
    keyboardWrapper.style.scrollBehavior = scrollBehavior;
    octaveShift = 0;
    toggleNotation();
    document.querySelectorAll(".oct-led").forEach(led => led.classList.remove("active"));
    document.getElementById("oct-mid")?.classList.add("active");
}

function setupUIButtons() {
    const audioControls = document.querySelectorAll(
        "#manual-toggle, #vol, #sus, #rev, #chorus-slider, #trans-display, .trans-btn, #root-pitch, #sub-oct-toggle, #coupler-toggle, #hold-btn"
    );
    audioControls.forEach(control => {
        control.addEventListener("pointerdown", () => { void ensureAudio(); });
        control.addEventListener("focus", () => { void ensureAudio(); });
    });

    rootPitchSelect?.addEventListener("change", event => {
        setRootPitchClass(parseInt(event.target.value, 10));
    });

    const midiSelect = document.getElementById("midi-select");
    midiSelect?.addEventListener("pointerdown", () => { void setupMIDI(); });
    midiSelect?.addEventListener("focus", () => { void setupMIDI(); });

    document.getElementById("manual-toggle")?.addEventListener("change", event => {
        isManual = event.target.checked;
        reservoir = isManual ? 0 : 100;
        document.getElementById("meter-ui").style.display = isManual ? "block" : "none";
        if (isReady()) setController(11, isManual ? 0 : 127);
    });

    const notationCheckbox = document.getElementById("notation-checkbox");
    document.getElementById("labels-toggle")?.addEventListener("click", event => {
        labelsHidden = !labelsHidden;
        const toggle = event.currentTarget;
        toggle.setAttribute("aria-pressed", String(labelsHidden));
        toggle.querySelector(".labels-toggle-text").textContent = labelsHidden ? "Show labels" : "Hide labels";
        toggle.querySelector(".material-symbols-outlined").textContent = labelsHidden ? "visibility" : "visibility_off";
        toggleNotation();
    });
    notationCheckbox?.addEventListener("change", toggleNotation);
    swaraModeSelect?.addEventListener("change", toggleNotation);

    document.getElementById("sub-oct-toggle")?.addEventListener("change", event => {
        isSubOct = event.target.checked;
        refreshAudio();
    });
    document.getElementById("coupler-toggle")?.addEventListener("change", event => {
        isCoupler = event.target.checked;
        refreshAudio();
    });

    const holdButton = document.getElementById("hold-btn");
    holdButton?.addEventListener("click", () => {
        isDroneMode = !isDroneMode;
        holdButton.classList.toggle("active", isDroneMode);
        if (!isDroneMode) {
            activeNotes.forEach((_, index) => {
                if (!heldKeys.has(index)) stopAudio(index);
            });
        } else {
            heldKeys.forEach(index => {
                if (!activeNotes.has(index)) startAudio(index);
            });
        }
    });

    document.getElementById("vol")?.addEventListener("input", event => {
        baseVol = parseFloat(event.target.value);
        setVolume(baseVol);
    });
    document.getElementById("sus")?.addEventListener("input", event => {
        const min = parseFloat(event.target.min) || 0.05;
        const max = parseFloat(event.target.max) || 2;
        const normalized = (parseFloat(event.target.value) - min) / (max - min);
        setController(72, Math.floor(normalized * 127));
    });
    document.getElementById("rev")?.addEventListener("input", event => {
        setController(91, parseFloat(event.target.value) * 127);
    });
    document.getElementById("chorus-slider")?.addEventListener("input", event => {
        const max = parseFloat(event.target.max) || 0.2;
        setController(93, (parseFloat(event.target.value) / max) * 127);
    });

    document.querySelector(".trans-left")?.addEventListener("click", () => setTranspose(-1));
    document.querySelector(".trans-right")?.addEventListener("click", () => setTranspose(1));
    document.querySelectorAll(".oct-unit").forEach(button => {
        button.style.cursor = "pointer";
        button.addEventListener("click", () => setOctave(parseInt(button.dataset.octave, 10)));
    });
    document.querySelector(".stepper-left")?.addEventListener("click", () => cycleRaga(-1));
    document.querySelector(".stepper-right")?.addEventListener("click", () => cycleRaga(1));
}

async function setupMIDI() {
    if (midiSetupPromise) return midiSetupPromise;
    if (!navigator.requestMIDIAccess) {
        const select = document.getElementById("midi-select");
        if (select) select.innerHTML = '<option value="">MIDI not supported in this browser</option>';
        return;
    }

    midiSetupPromise = (async () => {
      try {
        const midiAccess = await navigator.requestMIDIAccess();
        midiAccess.onstatechange = event => console.log(event.port.name, event.port.state);
        const select = document.getElementById("midi-select");
        const midiGroup = document.getElementById("midi-control-group");
        select.innerHTML = '<option value="">MIDI (OFF)</option>';
        const inputs = Array.from(midiAccess.inputs.values());
        inputs.forEach(input => {
            const option = document.createElement("option");
            option.value = input.id;
            option.textContent = input.name;
            select.appendChild(option);
        });
        select.onchange = () => {
            const portId = select.value;
            inputs.forEach(input => input.onmidimessage = null);
            if (!portId) {
                midiGroup.classList.remove("active");
                return;
            }
            midiGroup.classList.add("active");
            const input = inputs.find(candidate => candidate.id === portId);
            if (input) input.onmidimessage = handleMidiMessage;
        };
      } catch (error) {
        midiSetupPromise = undefined;
        if (error.name === "NotAllowedError") {
            const select = document.getElementById("midi-select");
            if (select) select.innerHTML = '<option value="">MIDI permission denied</option>';
        } else {
            console.error("MIDI failed:", error);
        }
      }
    })();
    return midiSetupPromise;
}

function handleMidiMessage(event) {
    const [status, note, velocity] = event.data;
    const isNoteOn = (status & 0xf0) === 0x90;
    const isNoteOff = (status & 0xf0) === 0x80 || (isNoteOn && velocity === 0);
    const index = note - 36;
    if (isNoteOn && velocity > 0) handleKeyPress(index, velocity / 127);
    else if (isNoteOff) handleKeyRelease(index);
}

function handleKeyPress(index, velocity = 0.8) {
    if (!Number.isInteger(index) || index < 0 || index >= 48) return;
    if (isStrictRaga) {
        const selected = ragaKeys[currentRagaIdx];
        const allowed = ragas[selected];
        if (selected !== "none" && allowed) {
            const note = ((index - transposeShift) % 12 + 12) % 12;
            if (!allowed.includes(note)) return;
        }
    }

    if (isDroneMode && activeNotes.has(index)) {
        stopAudio(index);
        heldKeys.add(index);
        heldKeys.delete(index);
        return;
    }
    heldKeys.add(index);
    void ensureAudio().then(ready => {
        if (ready && heldKeys.has(index)) startAudio(index, velocity);
    });
}

function handleKeyRelease(index) {
    heldKeys.delete(index);
    if (isDroneMode) return;
    if (isSustain) {
        sustainQueue.add(index);
        return;
    }
    stopAudio(index);
}

function startAudio(index, velocity = 0.8) {
    if (activeNotes.has(index) || !isReady()) return;
    const midi = 36 + index + transposeShift;
    const midiVelocity = Math.floor(velocity * 127);
    noteOn(midi, midiVelocity);
    if (isCoupler) noteOn(midi + 12, midiVelocity);
    if (isSubOct) noteOn(midi - 12, midiVelocity);
    activeNotes.set(index, { playedMidi: midi, velocity, couplerActive: isCoupler, subOctActive: isSubOct });
    document.querySelector(`[data-idx="${index}"]`)?.classList.add("active");
}

function stopAudio(index) {
    const note = activeNotes.get(index);
    if (!note || !isReady()) return;
    noteOff(note.playedMidi);
    if (note.couplerActive) noteOff(note.playedMidi + 12);
    if (note.subOctActive) noteOff(note.playedMidi - 12);
    activeNotes.delete(index);
    document.querySelector(`[data-idx="${index}"]`)?.classList.remove("active");
}

function refreshAudio(forceRestart = false) {
    if (!isReady()) return;
    if (forceRestart) {
        const notesToRestart = Array.from(activeNotes.entries());
        notesToRestart.forEach(([index]) => stopAudio(index));
        notesToRestart.forEach(([index, note]) => startAudio(index, note.velocity));
        return;
    }

    activeNotes.forEach(note => {
        const midiVelocity = Math.floor(note.velocity * 127);
        if (isCoupler && !note.couplerActive) {
            noteOn(note.playedMidi + 12, midiVelocity);
            note.couplerActive = true;
        } else if (!isCoupler && note.couplerActive) {
            noteOff(note.playedMidi + 12);
            note.couplerActive = false;
        }
        if (isSubOct && !note.subOctActive) {
            noteOn(note.playedMidi - 12, midiVelocity);
            note.subOctActive = true;
        } else if (!isSubOct && note.subOctActive) {
            noteOff(note.playedMidi - 12);
            note.subOctActive = false;
        }
    });
}

function setTranspose(direction) {
    transposeShift = Math.max(-12, Math.min(12, transposeShift + direction));
    document.getElementById("trans-display").innerText = transposeShift === 0
        ? "T"
        : `${transposeShift > 0 ? "+" : ""}${transposeShift}`;
    const pitchClass = ((transposeShift % 12) + 12) % 12;
    if (rootPitchSelect) rootPitchSelect.value = String(pitchClass);
    storeSruthiPitchClass(pitchClass);
    toggleNotation();
    applyRagaFilter();
    refreshAudio(true);
}

function setOctave(value) {
    const keyboardWrapper = document.querySelector(".keyboard-wrapper");
    const keyboard = document.getElementById("keyboard");
    if (!keyboard || !keyboardWrapper) return;
    octaveShift = value;
    const targetIndex = value === -1 ? 5 : value === 1 ? 29 : 17;
    const targetKey = keyboard.querySelector(`[data-idx="${targetIndex}"]`);
    if (targetKey) {
        keyboardWrapper.scrollLeft = targetKey.offsetLeft - keyboardWrapper.clientWidth / 2 + targetKey.clientWidth / 2;
    }
    document.querySelectorAll(".oct-led").forEach(led => led.classList.remove("active"));
    document.getElementById(value === -1 ? "oct-low" : value === 1 ? "oct-high" : "oct-mid")?.classList.add("active");
    toggleNotation();
}

function toggleNotation() {
    const isIndian = document.getElementById("notation-checkbox")?.checked || false;
    const isHindustani = isIndian && swaraModeSelect?.value === "hindustani";
    document.getElementById("keyboard")?.classList.toggle("hindustani-notation", isHindustani);
    if (swaraModeControl) swaraModeControl.hidden = !isIndian;
    document.querySelectorAll(".key").forEach(key => {
        const noteText = key.querySelector(".note-txt");
        if (!noteText) return;
        if (labelsHidden) {
            noteText.innerHTML = "";
            return;
        }

        const index = parseInt(key.dataset.idx, 10);
        const labelIndex = (index - transposeShift + 12) % 12;
        if (!isIndian) {
            const noteName = scale[labelIndex];
            const physicalOctave = Math.floor(index / 12) + 2;
            noteText.innerHTML = noteName === "C" ? `${noteName}<span class="octave-num">${physicalOctave}</span>` : noteName;
            return;
        }

        const swara = (isHindustani ? hindustaniScale : carnaticScale)[labelIndex];
        const keyOctave = Math.floor((index + transposeShift) / 12) + 2;
        const octaveOffset = keyOctave - 3;
        let label = swara;
        if (isHindustani && swara === swara.toLowerCase() && !["Sa", "Pa", "ma"].includes(swara)) label = `<u>${swara}</u>`;
        else if (isHindustani && swara === "ma") label = `<span class="teevra">${swara}</span>`;
        if (octaveOffset <= -2) label = `<span class="double-dot-below">${label}</span>`;
        else if (octaveOffset === -1) label = `<span class="dot-below">${label}</span>`;
        else if (octaveOffset === 1) label = `<span class="dot-above">${label}</span>`;
        else if (octaveOffset >= 2) label = `<span class="double-dot-above">${label}</span>`;
        noteText.innerHTML = label;
    });
}

function cycleRaga(direction) {
    currentRagaIdx = (currentRagaIdx + direction + ragaKeys.length) % ragaKeys.length;
    const selected = ragaById.get(ragaKeys[currentRagaIdx]);
    const label = document.getElementById("current-raga-name");
    setRagaDisplay(selected);
    label.classList.toggle("is-locked", isStrictRaga);
    applyRagaFilter();
}

function setRagaDisplay(raga) {
    const label = document.getElementById("current-raga-name");
    const tag = document.getElementById("current-raga-tag");
    label.textContent = raga?.name || "Chromatic";
    if (tag) {
        tag.textContent = raga ? `${raga.tradition} · ${raga.category}` : "";
        tag.hidden = !raga;
    }
}

function applyRagaFilter(ragaId) {
    const selected = (ragaId || ragaKeys[currentRagaIdx]).toLowerCase();
    const allowed = ragas[selected];
    document.querySelectorAll(".key").forEach(key => {
        key.classList.remove("highlight-y", "highlight-p", "highlight-o", "highlight-b", "highlight-g", "raga-dimmed", "raga-locked");
        if (selected === "none" || !allowed) return;
        const index = parseInt(key.dataset.idx, 10);
        const note = ((index - transposeShift) % 12 + 12) % 12;
        if (!allowed.includes(note)) {
            key.classList.add(isStrictRaga ? "raga-locked" : "raga-dimmed");
            return;
        }
        let color = "highlight-y";
        if (["kalyan", "purvi", "marwa"].includes(selected)) color = "highlight-p";
        if (["bhairav", "todi", "bhopali", "shree"].includes(selected)) color = "highlight-o";
        if (["malkauns", "asavari", "bhairavi"].includes(selected)) color = "highlight-b";
        if (["khamaj", "kafi", "desh"].includes(selected)) color = "highlight-g";
        key.classList.add(color);
    });
}

function toggleSustain(enabled) {
    isSustain = enabled;
    setController(64, enabled ? 127 : 0);
    if (!enabled) {
        isDroneMode = false;
        document.getElementById("hold-btn")?.classList.remove("active");
        activeNotes.forEach((_, index) => {
            if (!heldKeys.has(index)) stopAudio(index);
        });
        sustainQueue.clear();
    }
}

function loop() {
    if (isManual) {
        const targetFill = Math.min(100, reservoir + pumpCharge);
        reservoir += (targetFill - reservoir) * 0.04;
        pumpCharge *= 0.95;
        reservoir = Math.max(0, reservoir - 0.02 - activeNotes.size * 0.03);
        setController(11, Math.max(0, Math.min(127, Math.floor(reservoir / 100 * 127))));
    }
    const airFill = document.getElementById("air-fill");
    if (airFill) airFill.style.width = `${reservoir}%`;
    requestAnimationFrame(loop);
}

function drawVisualizer() {
    requestAnimationFrame(drawVisualizer);
    if (!analyser) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteTimeDomainData(data);
    if (!smoothedDataArray || smoothedDataArray.length !== data.length) {
        smoothedDataArray = Float32Array.from(data);
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    ctx.strokeStyle = "rgba(212,175,55,0.8)";
    ctx.lineWidth = 1.5;
    for (let index = 0; index < data.length; index++) {
        smoothedDataArray[index] += (data[index] - smoothedDataArray[index]) * 0.25;
        const x = index / data.length * canvas.width;
        const y = smoothedDataArray[index] / 128 * 0.5 * canvas.height;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
}

initKeyboard();
setupUIButtons();
toggleNotation();
setAudioStatus("Click any key to start");

document.getElementById("current-raga-name")?.addEventListener("click", () => {
    isStrictRaga = !isStrictRaga;
    document.getElementById("current-raga-name").classList.toggle("is-locked", isStrictRaga);
    applyRagaFilter();
});

window.addEventListener("keydown", event => {
    if (event.repeat) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select, button"))) return;
    if (event.code === "Space") {
        if (isManual) {
            event.preventDefault();
            pumpCharge = Math.min(pumpCharge + 70, 100);
            void ensureAudio();
        }
        return;
    }
    if (event.key === "Shift") {
        toggleSustain(true);
        void ensureAudio();
        return;
    }
    const index = keyMap[event.key.toLowerCase()];
    if (index !== undefined) handleKeyPress(index);
});
window.addEventListener("keyup", event => {
    if (event.key === "Shift") toggleSustain(false);
    const index = keyMap[event.key.toLowerCase()];
    if (index !== undefined) handleKeyRelease(index);
});
window.addEventListener("dragstart", event => event.preventDefault(), false);

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js");
}