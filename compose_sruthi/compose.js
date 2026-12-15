import { CARNATIC_RAGAS, CARNATIC_TALAS } from "../shared/carnatic-data.js";
import { getStoredSruthiPitchClass, storeSruthiPitchClass } from "../shared/sruthi-pitch.js";
import {
    allNotesOff,
    getAudioContext,
    getOutputNode,
    initHarmoniumAudio,
    isReady,
    noteOff,
    noteOn,
    setVolume
} from "../shared/harmonium-audio.js";

const STORAGE_KEY = "sruthi-compose-v1";
const SOUND_OPTIONS = {
    soundfontUrl: "../harmonium_companion/harmonium.sf2",
    processorUrl: "https://unpkg.com/spessasynth_lib@4.3.0/dist/spessasynth_processor.min.js"
};

const state = {
    title: "Untitled composition",
    raga: "Kalyani",
    tala: "Adi",
    talaBeats: 8,
    bpm: 90,
    rootMidi: 60,
    volume: 80,
    activeOctave: 0,
    notes: [],
    cursorIndex: 0,
    undoStack: [],
    redoStack: []
};

const swaraLetters = ["S", "R", "G", "M", "P", "D", "N"];
const dropdowns = new Map();
const sequence = document.getElementById("composition-sequence");
const swaraPad = document.getElementById("swara-pad");
let audioInitialization;
let playbackTimer = null;
let playbackFrame = null;
let playbackStartTime = 0;
let playbackNextIndex = 0;
let playbackNextBeat = 0;
let playbackStartOffset = 0;
let playheadBeat = 0;
let playbackCompletion = null;
let captureModuleLoaded = false;
let captureNode = null;
let captureSilencer = null;
let captureButton = null;
let captureChunks = [];
let captureSampleRate = 0;
let captureFinishPromise = null;
let resolveCaptureFinish = null;
const scheduledTimers = new Set();
const auditionTimers = new Set();

function setAudioStatus(text, ready = false) {
    const status = document.getElementById("audio-status");
    status.textContent = text;
    status.classList.toggle("is-ready", ready);
}

async function ensureAudio() {
    if (isReady()) return true;
    if (!audioInitialization) {
        setAudioStatus("Loading harmonium…");
        audioInitialization = initHarmoniumAudio(SOUND_OPTIONS).then(() => {
            setVolume(state.volume / 100);
            setAudioStatus("Harmonium Ready", true);
            return true;
        }).catch(error => {
            audioInitialization = undefined;
            setAudioStatus("Audio unavailable · try Play again");
            console.error("Harmonium initialization failed:", error);
            return false;
        });
    }
    return audioInitialization;
}

function getSwaraEntry(swara) {
    const letter = swara[0];
    return [...currentRaga().arohana, ...currentRaga().avarohana].find(note => note.swara[0] === letter);
}

function midiForNote(note) {
    const swara = getSwaraEntry(note.swara);
    if (!swara || note.swara === "-") return null;
    return Math.max(0, Math.min(127, state.rootMidi + swara.semitone + note.octave * 12));
}

async function auditionNote(note) {
    if (note.swara === "-" || !(await ensureAudio())) return;
    const midi = midiForNote(note);
    if (midi === null) return;
    noteOn(midi, 96);
    const timer = window.setTimeout(() => {
        noteOff(midi);
        auditionTimers.delete(timer);
    }, Math.max(140, 60 / state.bpm * 700));
    auditionTimers.add(timer);
}

function persistState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot()));
    } catch {
        const status = document.getElementById("export-status");
        if (status) status.textContent = "Autosave unavailable in this browser";
    }
}

function restoreSavedState() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
        if (!saved || typeof saved !== "object") return;
        const ragaExists = CARNATIC_RAGAS.some(raga => raga.name === saved.raga);
        const tala = CARNATIC_TALAS.find(entry => entry.name === saved.tala);
        const beatsValid = tala && (tala.variants || [tala]).some(variant => variant.beatCount === saved.talaBeats);
        if (!ragaExists || !beatsValid || !Array.isArray(saved.notes)) return;
        state.title = typeof saved.title === "string" ? saved.title : state.title;
        state.raga = saved.raga;
        state.tala = saved.tala;
        state.talaBeats = saved.talaBeats;
        state.bpm = Math.max(40, Math.min(200, Number(saved.bpm) || 90));
        state.rootMidi = Math.max(60, Math.min(71, Number(saved.rootMidi) || 60));
        state.volume = Math.max(0, Math.min(100, Number(saved.volume) ?? 80));
        state.activeOctave = [-1, 0, 1].includes(saved.activeOctave) ? saved.activeOctave : 0;
        state.notes = saved.notes.filter(note => note && (note.swara === "-" || /^[SRGMPDN][0-3]?$/.test(note.swara)) && [-1, 0, 1].includes(note.octave))
            .map(note => ({ swara: note.swara, octave: note.octave, beats: Math.max(1, Number(note.beats) || 1) }));
        state.cursorIndex = Math.max(0, Math.min(state.notes.length, Number(saved.cursorIndex) || 0));
    } catch {
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch {
            return;
        }
    }
}

function currentRaga() {
    return CARNATIC_RAGAS.find(raga => raga.name === state.raga) || CARNATIC_RAGAS[0];
}

function currentTala() {
    return CARNATIC_TALAS.find(tala => tala.name === state.tala) || CARNATIC_TALAS[0];
}

function currentTalaVariant() {
    const tala = currentTala();
    return tala.variants?.find(variant => variant.beatCount === state.talaBeats) || tala;
}

function snapshot() {
    return {
        title: state.title,
        raga: state.raga,
        tala: state.tala,
        talaBeats: state.talaBeats,
        bpm: state.bpm,
        rootMidi: state.rootMidi,
        volume: state.volume,
        activeOctave: state.activeOctave,
        notes: state.notes.map(note => ({ ...note })),
        cursorIndex: state.cursorIndex
    };
}

function restoreSnapshot(saved) {
    Object.assign(state, saved, { notes: saved.notes.map(note => ({ ...note })) });
}

function editComposition(edit) {
    if (isPlaying) pausePlayback();
    const previous = snapshot();
    edit();
    if (JSON.stringify(previous) === JSON.stringify(snapshot())) return;
    state.undoStack.push(previous);
    state.redoStack.length = 0;
    render();
    persistState();
}

function undo() {
    if (!state.undoStack.length) return;
    state.redoStack.push(snapshot());
    restoreSnapshot(state.undoStack.pop());
    render();
    persistState();
}

function redo() {
    if (!state.redoStack.length) return;
    state.undoStack.push(snapshot());
    restoreSnapshot(state.redoStack.pop());
    render();
    persistState();
}

function createDropdown(trigger, label, options, onSelect) {
    const menu = document.createElement("div");
    menu.id = `${trigger.id}-menu`;
    menu.setAttribute("role", "listbox");
    menu.setAttribute("aria-label", label);
    menu.hidden = true;
    menu.className = "dropdown-menu";
    trigger.parentElement.appendChild(menu);
    trigger.setAttribute("aria-controls", menu.id);

    for (const option of options) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.value = option.value;
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", "false");
        button.className = "dropdown-option";
        if (option.badge) {
            const label = document.createElement("span");
            label.textContent = option.label;
            const badge = document.createElement("span");
            badge.className = "dropdown-option-badge";
            badge.textContent = option.badge;
            button.append(label, badge);
        } else {
            button.textContent = option.label;
        }
        button.addEventListener("click", () => {
            onSelect(option);
            closeMenu();
            trigger.focus();
        });
        menu.appendChild(button);
    }

    function closeMenu() {
        menu.hidden = true;
        menu.classList.add("hidden");
        trigger.setAttribute("aria-expanded", "false");
    }

    function openMenu() {
        menu.hidden = false;
        menu.classList.remove("hidden");
        trigger.setAttribute("aria-expanded", "true");
        const selected = menu.querySelector('[aria-selected="true"]') || menu.querySelector('[role="option"]');
        selected?.focus();
    }

    trigger.addEventListener("click", () => {
        if (menu.hidden) openMenu();
        else closeMenu();
    });
    trigger.addEventListener("keydown", event => {
        if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openMenu();
        }
    });
    menu.addEventListener("keydown", event => {
        const optionsInMenu = [...menu.querySelectorAll('[role="option"]')];
        const focusedIndex = optionsInMenu.indexOf(document.activeElement);
        let nextIndex = focusedIndex;
        if (event.key === "ArrowDown") nextIndex = (focusedIndex + 1) % optionsInMenu.length;
        else if (event.key === "ArrowUp") nextIndex = (focusedIndex - 1 + optionsInMenu.length) % optionsInMenu.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = optionsInMenu.length - 1;
        else if (event.key === "Escape") {
            event.preventDefault();
            closeMenu();
            trigger.focus();
            return;
        } else {
            return;
        }
        event.preventDefault();
        optionsInMenu[nextIndex]?.focus();
    });
    document.addEventListener("pointerdown", event => {
        if (!trigger.parentElement.contains(event.target)) closeMenu();
    });

    dropdowns.set(trigger.id, {
        trigger,
        menu,
        update(value, text) {
            const valueElement = trigger.querySelector(".trigger-value");
            if (valueElement) valueElement.textContent = text;
            menu.querySelectorAll('[role="option"]').forEach(option => {
                option.setAttribute("aria-selected", String(option.dataset.value === value));
            });
        }
    });
}

const ragaOptions = CARNATIC_RAGAS.map(raga => ({
    value: raga.name,
    label: raga.name,
    badge: `${raga.tradition} · ${raga.category}`
}));
createDropdown(document.getElementById("raga-trigger"), "Raga", ragaOptions, option => {
    editComposition(() => { state.raga = option.value; });
});

const talaOptions = CARNATIC_TALAS.flatMap(tala => (tala.variants || [tala]).map(variant => ({
    value: `${tala.name}|${variant.beatCount}`,
    tala: tala.name,
    beatCount: variant.beatCount,
    label: `${tala.name} · ${variant.beatCount} beats`
})));
createDropdown(document.getElementById("tala-trigger"), "Tala", talaOptions, option => {
    editComposition(() => {
        state.tala = option.tala;
        state.talaBeats = option.beatCount;
    });
});

function getSwaraForLetter(letter) {
    const raga = currentRaga();
    return [...raga.arohana, ...raga.avarohana].find(note => note.swara[0] === letter)?.swara;
}

function addNote(swara) {
    if (swara !== "-" && !getSwaraForLetter(swara)) return;
    const note = {
            swara: swara === "-" ? "-" : getSwaraForLetter(swara),
            octave: state.activeOctave,
            beats: 1
        };
    editComposition(() => {
        state.notes.splice(state.cursorIndex, 0, note);
        state.cursorIndex++;
    });
    void auditionNote(note);
    if (swara !== "-") {
        const button = swaraPad.querySelector(`[data-swara="${swara}"]`);
        button?.classList.add("is-pressed");
        window.setTimeout(() => button?.classList.remove("is-pressed"), 140);
    }
}

function deleteBeforeCursor() {
    if (state.cursorIndex <= 0) return;
    editComposition(() => {
        state.notes.splice(state.cursorIndex - 1, 1);
        state.cursorIndex--;
    });
}

function deleteAtCursor() {
    if (state.cursorIndex >= state.notes.length) return;
    editComposition(() => state.notes.splice(state.cursorIndex, 1));
}

function addInputActions() {
    const actions = document.createElement("div");
    actions.id = "input-actions";
    actions.className = "input-actions";

    const restButton = document.createElement("button");
    restButton.type = "button";
    restButton.id = "rest-btn";
    restButton.className = "rest-button";
    restButton.textContent = "Rest / Sustain (-)";
    restButton.addEventListener("click", () => addNote("-"));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.id = "backspace-btn";
    deleteButton.setAttribute("aria-label", "Backspace: delete note before cursor");
    deleteButton.title = "Backspace: delete note before cursor";
    deleteButton.className = "backspace-button";
    deleteButton.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">backspace</span>';
    deleteButton.addEventListener("click", deleteBeforeCursor);
    actions.append(restButton, deleteButton);
    swaraPad.after(actions);
}

function addCompositionTitle() {
    const titleInput = document.getElementById("composition-title");
    if (!titleInput) return;
    titleInput.value = state.title;
    titleInput.addEventListener("input", () => {
        state.title = titleInput.value;
        persistState();
    });
}

function addRootPitchSelector() {
    const select = document.getElementById("root-midi");
    if (!select) return;
    select.replaceChildren();
    const pitchNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    pitchNames.forEach((pitch, semitone) => {
        const option = document.createElement("option");
        option.value = String(60 + semitone);
        option.textContent = `${pitch}4`;
        select.appendChild(option);
    });
    select.value = String(state.rootMidi);
    select.addEventListener("change", () => editComposition(() => {
        state.rootMidi = parseInt(select.value, 10);
        storeSruthiPitchClass(state.rootMidi % 12);
    }));
}

function wireSwaraButtons() {
    const buttons = [...swaraPad.querySelectorAll("button")];
    buttons.forEach((button, index) => {
        const letter = swaraLetters[index];
        button.dataset.swara = letter;
        button.setAttribute("aria-label", `Add ${letter}`);
        button.querySelector(".swara-variant").textContent = getSwaraForLetter(letter) || "—";
        button.addEventListener("click", () => addNote(letter));
    });
}

function wireOctaveButtons() {
    const controls = document.getElementById("octave-controls");
    [...controls.querySelectorAll("button")].forEach((button, index) => {
        const octave = index - 1;
        button.dataset.octave = String(octave);
        button.setAttribute("aria-pressed", String(octave === state.activeOctave));
        button.addEventListener("click", () => editComposition(() => { state.activeOctave = octave; }));
    });
}

function renderRagaCard() {
    const raga = currentRaga();
    document.getElementById("arohana-heading").textContent = `${raga.name} Arohana`;
    document.getElementById("avarohana-heading").textContent = `${raga.name} Avarohana`;

    const renderBadges = (containerId, notes, upperSaIndex) => {
        const container = document.getElementById(containerId);
        container.replaceChildren();
        notes.forEach((note, index) => {
            const badge = document.createElement("span");
            badge.className = `swara-chip${note.swara === "S" ? " tonic-chip" : ""}`;
            badge.textContent = note.swara === "S" && index === upperSaIndex ? "Ṡ" : note.swara;
            container.appendChild(badge);
        });
    };

    renderBadges("arohana-badges", raga.arohana, raga.arohana.length - 1);
    renderBadges("avarohana-badges", raga.avarohana, 0);

    const svg = document.getElementById("raga-contour");
    const svgNamespace = "http://www.w3.org/2000/svg";
    const finalIndex = raga.arohana.length - 1;
    const points = raga.arohana.map((note, index) => {
        const semitone = note.swara === "S" && index === finalIndex && index > 0 ? 12 : note.semitone;
        return {
            x: raga.arohana.length === 1 ? 50 : index * 100 / finalIndex,
            y: 35 - semitone * 2.5
        };
    });
    const path = document.createElementNS(svgNamespace, "path");
    path.setAttribute("class", "contour-line");
    path.setAttribute("d", points.map((point, index) => `${index ? "L" : "M"}${point.x} ${point.y}`).join(" "));
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-width", "2");
    const pointGroup = document.createElementNS(svgNamespace, "g");
    points.forEach(point => {
        const circle = document.createElementNS(svgNamespace, "circle");
        circle.setAttribute("class", "contour-point");
        circle.setAttribute("cx", String(point.x));
        circle.setAttribute("cy", String(point.y));
        circle.setAttribute("r", "2");
        circle.setAttribute("fill", "currentColor");
        pointGroup.appendChild(circle);
    });
    svg.replaceChildren(path, pointGroup);
}

function renderSwaraButtons() {
    const raga = currentRaga();
    const available = new Set([...raga.arohana, ...raga.avarohana].map(note => note.swara[0]));
    swaraPad.querySelectorAll("button").forEach(button => {
        const enabled = available.has(button.dataset.swara);
        const variant = getSwaraForLetter(button.dataset.swara);
        button.disabled = !enabled;
        button.querySelector(".swara-variant").textContent = variant || "Not in raga";
        button.setAttribute("aria-disabled", String(!enabled));
    });
}

function renderOctaveButtons() {
    document.querySelectorAll("#octave-controls button").forEach(button => {
        const active = parseInt(button.dataset.octave, 10) === state.activeOctave;
        button.setAttribute("aria-pressed", String(active));
        button.classList.toggle("is-active", active);
    });
}

function appendCursor(container, index) {
    const cursor = document.createElement("button");
    cursor.type = "button";
    cursor.dataset.cursorIndex = String(index);
    cursor.setAttribute("aria-label", `Move cursor to position ${index + 1}`);
    cursor.className = "insertion-cursor";
    cursor.setAttribute("aria-current", String(index === state.cursorIndex));
    cursor.innerHTML = '<span class="cursor-line" aria-hidden="true"></span>';
    cursor.addEventListener("click", () => {
        state.cursorIndex = index;
        renderCanvas();
        persistState();
    });
    container.appendChild(cursor);
}

function appendBarline(container, kind) {
    const barline = document.createElement("span");
    barline.dataset.barline = kind;
    barline.setAttribute("role", "img");
    barline.setAttribute("aria-label", kind === "avartanam" ? "End of avartanam" : "Anga boundary");
    barline.className = kind === "avartanam" ? "barline avartanam-barline" : "barline anga-barline";
    if (kind === "avartanam") {
        barline.innerHTML = '<span></span><span></span>';
    } else {
        barline.innerHTML = '<span></span>';
    }
    container.appendChild(barline);
}

function renderCanvas() {
    sequence.replaceChildren();
    sequence.dataset.noteCount = String(state.notes.length);
    sequence.dataset.cursorIndex = String(state.cursorIndex);
    sequence.dataset.talaBeats = String(currentTalaVariant().beatCount);
    sequence.dataset.anga = currentTalaVariant().anga.join(",");

    if (!state.notes.length) {
        const emptyState = document.createElement("div");
        emptyState.className = "empty-state";
        emptyState.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">music_note</span><strong>Your composition begins here</strong><p>Choose a swara or use the keyboard to write your first phrase.</p>';
        const sampleButton = document.createElement("button");
        sampleButton.id = "load-sample-btn";
        sampleButton.type = "button";
        sampleButton.className = "load-sample-button";
        sampleButton.textContent = "Load Sample";
        sampleButton.addEventListener("click", loadSample);
        emptyState.appendChild(sampleButton);
        sequence.appendChild(emptyState);
        updateHistoryButtons();
        return;
    }

    const variant = currentTalaVariant();
    const beatCount = variant.beatCount;
    const totalBeats = state.notes.reduce((sum, note) => sum + Math.max(1, note.beats), 0);
    const avartanamCount = Math.max(1, Math.ceil(totalBeats / beatCount));
    const content = document.createElement("div");
    content.className = "sequence-content";
    let noteIndex = 0;

    for (let cycle = 0; cycle < avartanamCount; cycle++) {
        const avartanam = document.createElement("section");
        avartanam.className = "avartanam";
        avartanam.dataset.avartanam = String(cycle + 1);
        const heading = document.createElement("div");
        heading.className = "avartanam-heading";
        heading.innerHTML = `<span>Avartanam ${String(cycle + 1).padStart(2, "0")}</span><span>${state.tala} · ${beatCount} beats</span>`;
        avartanam.appendChild(heading);

        const row = document.createElement("div");
        row.className = "anga-row";
        let beatInCycle = 0;
        variant.anga.forEach((angaBeats, angaIndex) => {
            const group = document.createElement("div");
            group.className = "anga-group";
            group.dataset.anga = String(angaIndex + 1);
            const firstBeat = beatInCycle + 1;
            const lastBeat = beatInCycle + angaBeats;
            const groupLabel = document.createElement("span");
            groupLabel.className = "anga-label";
            groupLabel.textContent = `Anga ${angaIndex + 1} · ${firstBeat}–${lastBeat}`;
            group.appendChild(groupLabel);
            const noteRow = document.createElement("div");
            noteRow.className = "anga-notes";

            const groupEnd = beatInCycle + angaBeats;
            while (noteIndex < state.notes.length && beatInCycle < groupEnd) {
                const noteIndexForToken = noteIndex;
                const note = state.notes[noteIndexForToken];
                appendCursor(noteRow, noteIndexForToken);
                const token = document.createElement("button");
                token.type = "button";
                token.dataset.noteIndex = String(noteIndexForToken);
                token.dataset.swara = note.swara;
                token.dataset.octave = String(note.octave);
                token.dataset.beats = String(note.beats);
                token.dataset.beat = String(beatInCycle + 1);
                token.setAttribute("aria-pressed", String(state.cursorIndex === noteIndexForToken));
                token.setAttribute("aria-label", `${note.swara}, beat ${beatInCycle + 1}, ${note.octave < 0 ? "Mandra" : note.octave > 0 ? "Tara" : "Madhya"}, ${note.beats} beat${note.beats === 1 ? "" : "s"}. Move cursor here.`);
                token.className = `note-chip${note.swara === "-" ? " rest-chip" : ""}`;
                const beatNumber = document.createElement("span");
                beatNumber.className = "beat-number";
                beatNumber.textContent = String(beatInCycle + 1);
                token.appendChild(beatNumber);
                if (note.swara !== "-" && note.octave !== 0) {
                    const octaveDot = document.createElement("span");
                    octaveDot.className = `octave-dot ${note.octave < 0 ? "below" : "above"}`;
                    octaveDot.textContent = "•";
                    token.appendChild(octaveDot);
                }
                const label = document.createElement("span");
                label.textContent = note.swara;
                token.appendChild(label);
                token.addEventListener("click", () => {
                    state.cursorIndex = noteIndexForToken;
                    renderCanvas();
                    persistState();
                });
                noteRow.appendChild(token);
                group.appendChild(noteRow);
                beatInCycle += Math.max(1, note.beats);
                noteIndex++;
            }
            if (!noteRow.childElementCount) group.appendChild(noteRow);
            row.appendChild(group);
            appendBarline(row, angaIndex === variant.anga.length - 1 ? "avartanam" : "anga");
            beatInCycle = groupEnd;
        });
        avartanam.appendChild(row);
        content.appendChild(avartanam);
    }

    const tail = document.createElement("div");
    tail.className = "sequence-tail";
    appendCursor(tail, state.notes.length);
    tail.append("Insert at end");
    content.appendChild(tail);
    sequence.appendChild(content);
    updateHistoryButtons();
}

function loadSample() {
    const phrase = ["S", "R2", "G3", "M2", "P", "D2", "N3"];
    editComposition(() => {
        state.raga = "Kalyani";
        state.tala = "Adi";
        state.talaBeats = 8;
        state.activeOctave = 0;
        state.notes = [...phrase.map(swara => ({ swara, octave: 0, beats: 1 })), { swara: "S", octave: 1, beats: 1 }];
        state.cursorIndex = state.notes.length;
    });
}

function updateHistoryButtons() {
    document.getElementById("undo-btn").disabled = state.undoStack.length === 0;
    document.getElementById("redo-btn").disabled = state.redoStack.length === 0;
    document.getElementById("clear-btn").disabled = state.notes.length === 0;
}

export function getMusicString() {
    const tala = currentTalaVariant();
    const boundaries = new Set();
    let boundary = 0;
    tala.anga.slice(0, -1).forEach(beats => {
        boundary += beats;
        boundaries.add(boundary);
    });
    let beat = 0;
    const parts = [];
    const allBeats = totalBeats();
    state.notes.forEach(note => {
        parts.push(note.swara);
        beat += Math.max(1, note.beats);
        const cycleBeat = beat % tala.beatCount;
        if (cycleBeat === 0) parts.push("||");
        else if (boundaries.has(cycleBeat)) parts.push("|");
    });
    return parts.join(" ").replace(/\s+\|\|\s*$/, " ||").trim() || "(empty)";
}

function encodeVariableLength(value) {
    let remaining = Math.max(0, Math.floor(value));
    const bytes = [remaining & 0x7f];
    while ((remaining >>= 7) > 0) bytes.unshift((remaining & 0x7f) | 0x80);
    return bytes;
}

function asciiBytes(text) {
    return [...text].map(character => character.charCodeAt(0));
}

export function createMidiBytes() {
    const ticksPerBeat = 480;
    const tempo = Math.round(60000000 / state.bpm);
    const events = [{ tick: 0, order: 0, bytes: [0xff, 0x51, 0x03, (tempo >> 16) & 0xff, (tempo >> 8) & 0xff, tempo & 0xff] }];
    let tick = 0;
    state.notes.forEach(note => {
        const duration = Math.max(1, note.beats) * ticksPerBeat;
        const midi = midiForNote(note);
        if (midi !== null) {
            events.push({ tick, order: 2, bytes: [0x90, midi, 96] });
            events.push({ tick: tick + duration, order: 1, bytes: [0x80, midi, 0] });
        }
        tick += duration;
    });
    events.push({ tick, order: 3, bytes: [0xff, 0x2f, 0x00] });
    events.sort((left, right) => left.tick - right.tick || left.order - right.order);
    const track = [];
    let previousTick = 0;
    events.forEach(event => {
        track.push(...encodeVariableLength(event.tick - previousTick), ...event.bytes);
        previousTick = event.tick;
    });
    return new Uint8Array([
        ...asciiBytes("MThd"), 0, 0, 0, 6, 0, 0, 0, 1, 1, 0xe0,
        ...asciiBytes("MTrk"), (track.length >>> 24) & 0xff, (track.length >>> 16) & 0xff,
        (track.length >>> 8) & 0xff, track.length & 0xff, ...track
    ]);
}

function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function filenameBase() {
    return (state.title.trim() || "sruthi-composition").replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
}

function exportJson() {
    const payload = { format: "sruthi-composition", version: 1, composition: snapshot() };
    downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), `${filenameBase()}.json`);
    setExportStatus("JSON composition downloaded");
}

function setExportStatus(message) {
    document.getElementById("export-status").textContent = message;
}

function loadCompositionData(data) {
    const composition = data?.composition || data;
    const raga = CARNATIC_RAGAS.find(item => item.name === composition?.raga);
    const tala = CARNATIC_TALAS.find(item => item.name === composition?.tala);
    const validBeats = tala && (tala.variants || [tala]).some(variant => variant.beatCount === composition.talaBeats);
    if (!raga || !validBeats || !Array.isArray(composition.notes)) throw new Error("This file is not a valid Sruthi composition.");
    const notes = composition.notes.map(note => {
        if (!note || (note.swara !== "-" && !/^[SRGMPDN][0-3]?$/.test(note.swara)) || ![-1, 0, 1].includes(note.octave)) {
            throw new Error("The file contains an invalid swara note.");
        }
        return { swara: note.swara, octave: note.octave, beats: Math.max(1, Number(note.beats) || 1) };
    });
    editComposition(() => {
        state.title = typeof composition.title === "string" ? composition.title : "Untitled composition";
        state.raga = raga.name;
        state.tala = tala.name;
        state.talaBeats = composition.talaBeats;
        state.bpm = Math.max(40, Math.min(200, Number(composition.bpm) || 90));
        state.rootMidi = Math.max(60, Math.min(71, Number(composition.rootMidi) || 60));
        state.volume = Math.max(0, Math.min(100, Number(composition.volume) ?? 80));
        state.activeOctave = [-1, 0, 1].includes(composition.activeOctave) ? composition.activeOctave : 0;
        state.notes = notes;
        state.cursorIndex = Math.max(0, Math.min(notes.length, Number(composition.cursorIndex) || notes.length));
    });
    state.undoStack.length = 0;
    state.redoStack.length = 0;
    render();
    persistState();
    setVolume(state.volume / 100);
    setExportStatus("Composition loaded");
}

function downloadMidi() {
    if (!state.notes.length) {
        setExportStatus("Add notes before downloading MIDI");
        return;
    }
    downloadBlob(new Blob([createMidiBytes()], { type: "audio/midi" }), `${filenameBase()}.mid`);
    setExportStatus("MIDI file downloaded");
}

const captureProcessorSource = `class SruthiWavCapture extends AudioWorkletProcessor {
    constructor() {
        super();
        this.pending = new Float32Array(4096);
        this.offset = 0;
        this.port.onmessage = event => {
            if (event.data !== "flush") return;
            if (this.offset) {
                const samples = this.pending.slice(0, this.offset);
                this.port.postMessage({ type: "samples", samples }, [samples.buffer]);
                this.offset = 0;
            }
            this.port.postMessage({ type: "flushed" });
        };
    }
    process(inputs, outputs) {
        const channels = inputs[0] || [];
        const frameCount = channels[0]?.length || 0;
        for (let frame = 0; frame < frameCount; frame++) {
            let sample = 0;
            for (const channel of channels) sample += channel[frame] || 0;
            this.pending[this.offset++] = sample / Math.max(1, channels.length);
            if (this.offset === this.pending.length) {
                const samples = this.pending;
                this.pending = new Float32Array(4096);
                this.offset = 0;
                this.port.postMessage({ type: "samples", samples }, [samples.buffer]);
            }
        }
        for (const channel of outputs[0] || []) channel.fill(0);
        return true;
    }
}
registerProcessor("sruthi-wav-capture", SruthiWavCapture);`;

async function ensureCaptureModule() {
    if (captureModuleLoaded) return;
    const url = URL.createObjectURL(new Blob([captureProcessorSource], { type: "application/javascript" }));
    try {
        await getAudioContext().audioWorklet.addModule(url);
        captureModuleLoaded = true;
    } finally {
        URL.revokeObjectURL(url);
    }
}

function encodeWav(chunks, sampleRate) {
    const sampleCount = chunks.reduce((count, chunk) => count + chunk.length, 0);
    const buffer = new ArrayBuffer(44 + sampleCount * 2);
    const view = new DataView(buffer);
    const writeText = (offset, text) => [...text].forEach((character, index) => view.setUint8(offset + index, character.charCodeAt(0)));
    writeText(0, "RIFF");
    view.setUint32(4, 36 + sampleCount * 2, true);
    writeText(8, "WAVE");
    writeText(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeText(36, "data");
    view.setUint32(40, sampleCount * 2, true);
    let offset = 44;
    chunks.forEach(chunk => chunk.forEach(sample => {
        const clipped = Math.max(-1, Math.min(1, sample));
        view.setInt16(offset, clipped < 0 ? clipped * 0x8000 : clipped * 0x7fff, true);
        offset += 2;
    }));
    return new Blob([buffer], { type: "audio/wav" });
}

function handleCaptureMessage(event) {
    if (event.data?.type === "samples") {
        captureChunks.push(event.data.samples);
        return;
    }
    if (event.data?.type !== "flushed") return;

    const wav = encodeWav(captureChunks, captureSampleRate);
    getOutputNode().disconnect(captureNode);
    captureNode.disconnect();
    captureSilencer.disconnect();
    captureNode = null;
    captureSilencer = null;
    captureChunks = [];
    captureButton.textContent = "Download Audio";
    captureButton.disabled = false;
    if (wav.size > 44) {
        downloadBlob(wav, `${filenameBase()}.wav`);
        setExportStatus(`WAV downloaded · ${Math.ceil(wav.size / 1024)} KB`);
    } else {
        setExportStatus("Recording was empty; try again");
    }
    captureFinishPromise = null;
    const resolve = resolveCaptureFinish;
    resolveCaptureFinish = null;
    resolve?.(wav.size);
}

function finishWavCapture() {
    if (!captureNode) return Promise.resolve(0);
    if (captureFinishPromise) return captureFinishPromise;
    captureFinishPromise = new Promise(resolve => {
        resolveCaptureFinish = resolve;
        captureNode.port.postMessage("flush");
    });
    return captureFinishPromise;
}

async function downloadAudio() {
    if (!state.notes.length) {
        setExportStatus("Add notes before recording audio");
        return;
    }
    if (!(await ensureAudio())) return;
    try {
        await ensureCaptureModule();
        const context = getAudioContext();
        captureSampleRate = context.sampleRate;
        captureChunks = [];
        captureButton = document.getElementById("download-audio-btn");
        captureNode = new AudioWorkletNode(context, "sruthi-wav-capture", {
            numberOfInputs: 1,
            numberOfOutputs: 1,
            outputChannelCount: [2],
            channelCount: 2,
            channelCountMode: "explicit"
        });
        captureNode.port.onmessage = handleCaptureMessage;
        captureSilencer = context.createGain();
        captureSilencer.gain.value = 0;
        getOutputNode().connect(captureNode);
        captureNode.connect(captureSilencer);
        captureSilencer.connect(context.destination);
        captureButton.textContent = "Recording…";
        captureButton.disabled = true;
        setExportStatus("Recording harmonium playback…");
        if (!startPlaybackAt(0, () => { void finishWavCapture(); })) await finishWavCapture();
    } catch (error) {
        if (captureNode) {
            getOutputNode().disconnect(captureNode);
            captureNode.disconnect();
            captureSilencer?.disconnect();
            captureNode = null;
        }
        if (captureButton) {
            captureButton.textContent = "Download Audio";
            captureButton.disabled = false;
        }
        setExportStatus(`Audio recording failed: ${error.message}`);
    }
}

function render() {
    const raga = currentRaga();
    const tala = currentTalaVariant();
    dropdowns.get("raga-trigger").update(raga.name, raga.name);
    dropdowns.get("tala-trigger").update(`${state.tala}|${tala.beatCount}`, `${state.tala} · ${tala.beatCount} beats`);
    renderRagaCard();
    renderSwaraButtons();
    renderOctaveButtons();
    renderCanvas();
    document.getElementById("composition-title").value = state.title;
    document.getElementById("bpm-display").textContent = String(state.bpm);
    document.getElementById("bpm-input").value = String(state.bpm);
    const bpmFill = document.getElementById("bpm-fill");
    if (bpmFill) bpmFill.style.width = `${(state.bpm - 40) / 160 * 100}%`;
    document.getElementById("root-midi").value = String(state.rootMidi);
    document.getElementById("volume-input").value = String(state.volume);
    document.getElementById("volume-display").textContent = String(state.volume);
    document.getElementById("volume-fill").style.width = `${state.volume}%`;
    document.getElementById("volume-icon").textContent = state.volume === 0 ? "volume_off" : state.volume < 35 ? "volume_down" : "volume_up";
    updateTransportReadout();
}

function setupTempo() {
    const bpmInput = document.getElementById("bpm-input");
    bpmInput.addEventListener("input", () => {
        const beat = isPlaying ? currentPlaybackBeat() : playheadBeat;
        state.bpm = parseInt(bpmInput.value, 10);
        document.getElementById("bpm-display").textContent = String(state.bpm);
        document.getElementById("bpm-fill").style.width = `${(state.bpm - 40) / 160 * 100}%`;
        persistState();
        if (isPlaying) startPlaybackAt(beat);
        updateTransportReadout();
    });
    const volumeInput = document.getElementById("volume-input");
    volumeInput.addEventListener("input", () => {
        state.volume = parseInt(volumeInput.value, 10);
        setVolume(state.volume / 100);
        document.getElementById("volume-display").textContent = String(state.volume);
        document.getElementById("volume-fill").style.width = `${state.volume}%`;
        document.getElementById("volume-icon").textContent = state.volume === 0 ? "volume_off" : state.volume < 35 ? "volume_down" : "volume_up";
        persistState();
    });
}

let isPlaying = false;

function formatTime(seconds) {
    const wholeSeconds = Math.max(0, Math.floor(seconds));
    return `${String(Math.floor(wholeSeconds / 60)).padStart(2, "0")}:${String(wholeSeconds % 60).padStart(2, "0")}`;
}

function totalBeats() {
    return state.notes.reduce((sum, note) => sum + Math.max(1, note.beats), 0);
}

function beatDuration() {
    return 60 / Math.max(40, state.bpm);
}

function currentPlaybackBeat() {
    if (!isPlaying || !getAudioContext()) return playheadBeat;
    return Math.min(totalBeats(), Math.max(0, (getAudioContext().currentTime - playbackStartTime) / beatDuration()));
}

function updateTransportReadout() {
    const beats = totalBeats();
    if (isPlaying) playheadBeat = currentPlaybackBeat();
    playheadBeat = Math.max(0, Math.min(beats, playheadBeat));
    const scrubber = document.getElementById("timeline-scrubber");
    scrubber.value = String(beats ? Math.round(playheadBeat / beats * 1000) : 0);
    document.getElementById("time-readout").textContent = `${formatTime(playheadBeat * beatDuration())} / ${formatTime(beats * beatDuration())}`;
    const preview = document.getElementById("music-string-preview");
    if (preview) preview.textContent = getMusicString();
}

function setPlaying(playing) {
    isPlaying = playing;
    const button = document.getElementById("play-btn");
    document.getElementById("play-icon").textContent = playing ? "pause" : "play_arrow";
    button.setAttribute("aria-pressed", String(playing));
    button.setAttribute("aria-label", playing ? "Pause composition" : "Play composition");
    button.title = playing ? "Pause composition" : "Play composition";
}

function noteAtBeat(beat) {
    let start = 0;
    for (let index = 0; index < state.notes.length; index++) {
        const duration = Math.max(1, state.notes[index].beats);
        if (beat < start + duration || index === state.notes.length - 1) {
            return { index, offset: Math.min(duration - 0.001, Math.max(0, beat - start)) };
        }
        start += duration;
    }
    return { index: state.notes.length, offset: 0 };
}

function clearPlaybackTimers() {
    if (playbackTimer !== null) window.clearInterval(playbackTimer);
    playbackTimer = null;
    scheduledTimers.forEach(timer => window.clearTimeout(timer));
    scheduledTimers.clear();
    if (playbackFrame !== null) cancelAnimationFrame(playbackFrame);
    playbackFrame = null;
}

function scheduleTimer(callback, delay) {
    const timer = window.setTimeout(() => {
        scheduledTimers.delete(timer);
        callback();
    }, Math.max(0, delay));
    scheduledTimers.add(timer);
}

function clearPlayingHighlights() {
    document.querySelectorAll(".note-chip.is-playing").forEach(note => note.classList.remove("is-playing"));
}

function scheduleAhead() {
    if (!isPlaying || !isReady()) return;
    const context = getAudioContext();
    const lookaheadSeconds = 0.12;
    while (playbackNextIndex < state.notes.length) {
        const index = playbackNextIndex;
        const note = state.notes[index];
        const durationBeats = Math.max(0.05, note.beats - playbackStartOffset);
        const scheduledTime = playbackStartTime + playbackNextBeat * beatDuration();
        if (scheduledTime > context.currentTime + lookaheadSeconds) break;
        const delay = Math.max(0, (scheduledTime - context.currentTime) * 1000);
        const midi = midiForNote(note);
        scheduleTimer(() => {
            if (!isPlaying) return;
            clearPlayingHighlights();
            const chip = document.querySelector(`[data-note-index="${index}"]`);
            chip?.classList.add("is-playing");
            if (midi !== null) noteOn(midi, 100);
            scheduleTimer(() => {
                if (midi !== null) noteOff(midi);
                chip?.classList.remove("is-playing");
            }, durationBeats * beatDuration() * 1000 * 0.92);
        }, delay);
        playbackNextBeat += durationBeats;
        playbackNextIndex++;
        playbackStartOffset = 0;
    }
}

function updatePlaybackFrame() {
    if (!isPlaying) return;
    playheadBeat = currentPlaybackBeat();
    updateTransportReadout();
    if (playheadBeat >= totalBeats()) {
        finishPlayback();
        return;
    }
    playbackFrame = requestAnimationFrame(updatePlaybackFrame);
}

function startPlaybackAt(beat, completion = playbackCompletion) {
    if (!state.notes.length) return false;
    const context = getAudioContext();
    if (!context || !isReady()) return false;
    clearPlaybackTimers();
    allNotesOff();
    clearPlayingHighlights();
    playheadBeat = Math.max(0, Math.min(totalBeats(), beat));
    if (playheadBeat >= totalBeats()) playheadBeat = 0;
    const position = noteAtBeat(playheadBeat);
    playbackNextIndex = position.index;
    playbackNextBeat = playheadBeat;
    playbackStartOffset = position.offset;
    playbackStartTime = context.currentTime - playheadBeat * beatDuration();
    playbackCompletion = completion;
    setPlaying(true);
    scheduleAhead();
    playbackTimer = window.setInterval(scheduleAhead, 25);
    playbackFrame = requestAnimationFrame(updatePlaybackFrame);
    updateTransportReadout();
    return true;
}

function pausePlayback() {
    if (!isPlaying) return;
    playheadBeat = currentPlaybackBeat();
    clearPlaybackTimers();
    allNotesOff();
    clearPlayingHighlights();
    setPlaying(false);
    updateTransportReadout();
}

function finishPlayback() {
    const completion = playbackCompletion;
    playbackCompletion = null;
    clearPlaybackTimers();
    allNotesOff();
    clearPlayingHighlights();
    playheadBeat = totalBeats();
    setPlaying(false);
    updateTransportReadout();
    completion?.();
}

function stopPlayback(reset = true) {
    clearPlaybackTimers();
    allNotesOff();
    clearPlayingHighlights();
    setPlaying(false);
    if (reset) playheadBeat = 0;
    updateTransportReadout();
}

async function togglePlayback() {
    if (isPlaying) {
        pausePlayback();
        return;
    }
    if (!state.notes.length) {
        setExportStatus("Add swaras or load the sample before playing");
        return;
    }
    if (!(await ensureAudio())) return;
    if (playheadBeat >= totalBeats()) playheadBeat = 0;
    startPlaybackAt(playheadBeat);
}

function seekPlayback() {
    const total = totalBeats();
    playheadBeat = total * parseInt(document.getElementById("timeline-scrubber").value, 10) / 1000;
    if (isPlaying) startPlaybackAt(playheadBeat);
    else updateTransportReadout();
}

function resetTransport() {
    stopPlayback(true);
    playbackCompletion = null;
    if (captureNode) void finishWavCapture();
}

function setupEditorControls() {
    addInputActions();
    addCompositionTitle();
    addRootPitchSelector();
    wireSwaraButtons();
    wireOctaveButtons();
    setupTempo();
    const navToggle = document.getElementById("nav-toggle");
    const siteNav = document.getElementById("site-nav");
    const mobileNav = window.matchMedia("(max-width: 820px)");
    const syncNavigation = () => {
        if (!mobileNav.matches) {
            siteNav.hidden = false;
            navToggle.setAttribute("aria-expanded", "false");
            navToggle.setAttribute("aria-label", "Open navigation");
            siteNav.classList.remove("is-open");
        } else if (navToggle.getAttribute("aria-expanded") !== "true") {
            siteNav.hidden = true;
        }
    };
    navToggle.addEventListener("click", () => {
        const open = navToggle.getAttribute("aria-expanded") !== "true";
        navToggle.setAttribute("aria-expanded", String(open));
        navToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
        siteNav.hidden = !open;
        siteNav.classList.toggle("is-open", open);
    });
    mobileNav.addEventListener("change", syncNavigation);
    syncNavigation();

    document.getElementById("undo-btn").addEventListener("click", undo);
    document.getElementById("redo-btn").addEventListener("click", redo);
    document.getElementById("clear-btn").addEventListener("click", () => {
        if (!state.notes.length) return;
        editComposition(() => {
            state.notes = [];
            state.cursorIndex = 0;
        });
    });
    document.getElementById("play-btn").addEventListener("click", togglePlayback);
    document.getElementById("stop-btn").addEventListener("click", resetTransport);
    document.getElementById("skip-start-btn").addEventListener("click", resetTransport);
    document.getElementById("timeline-scrubber").addEventListener("input", seekPlayback);
    document.getElementById("save-json-btn").addEventListener("click", exportJson);
    document.getElementById("load-json-btn").addEventListener("click", () => document.getElementById("load-json-input").click());
    document.getElementById("load-json-input").addEventListener("change", async event => {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
            loadCompositionData(JSON.parse(await file.text()));
        } catch (error) {
            setExportStatus(error.message || "Unable to load this JSON file");
        } finally {
            event.target.value = "";
        }
    });
    document.getElementById("copy-string-btn").addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(getMusicString());
            setExportStatus("Music string copied");
        } catch {
            setExportStatus("Clipboard access was denied");
        }
    });
    document.getElementById("download-midi-btn").addEventListener("click", downloadMidi);
    document.getElementById("download-audio-btn").addEventListener("click", downloadAudio);

    document.addEventListener("keydown", event => {
        if (event.target instanceof Element && event.target.closest(".dropdown-menu, .select-trigger")) return;
        if (event.target instanceof HTMLElement && (event.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName))) return;
        const key = event.key.toLowerCase();
        if (swaraLetters.includes(key.toUpperCase())) {
            event.preventDefault();
            addNote(key.toUpperCase());
        } else if (key === "-") {
            event.preventDefault();
            addNote("-");
        } else if (event.key === "Backspace") {
            event.preventDefault();
            deleteBeforeCursor();
        } else if (event.key === "Delete") {
            event.preventDefault();
            deleteAtCursor();
        }
    });
}

restoreSavedState();
const storedSruthiPitchClass = getStoredSruthiPitchClass();
if (storedSruthiPitchClass !== null) state.rootMidi = 60 + storedSruthiPitchClass;
const requestedRagaId = new URLSearchParams(window.location.search).get("raga");
const requestedRaga = CARNATIC_RAGAS.find(raga =>
    raga.id === requestedRagaId || raga.name.toLocaleLowerCase() === requestedRagaId?.toLocaleLowerCase()
);
if (requestedRaga) state.raga = requestedRaga.name;
setupEditorControls();
render();