let audioContext;
let synth;
let analyser;
let volumeNode;
let initialization;
const activeNotes = new Set();

export function initHarmoniumAudio({ soundfontUrl, processorUrl }) {
    if (initialization) return initialization;

    initialization = (async () => {
        const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextConstructor) {
            throw new Error("This browser does not support Web Audio.");
        }

        audioContext = new AudioContextConstructor();
        const resumePromise = audioContext.resume();
        const libraryPromise = import("https://unpkg.com/spessasynth_lib@4.3.0/dist/index.js");
        const [library] = await Promise.all([libraryPromise, resumePromise]);
        if (audioContext.state !== "running") {
            throw new Error("Audio is blocked. Tap the page and allow sound, then try again.");
        }
        const { WorkletSynthesizer } = library;

        const processorResponse = await fetch(processorUrl);
        if (!processorResponse.ok) {
            throw new Error(`Unable to load audio processor: ${processorResponse.status}`);
        }

        const processorBlob = new Blob([await processorResponse.text()], {
            type: "application/javascript"
        });
        const processorBlobUrl = URL.createObjectURL(processorBlob);
        try {
            await audioContext.audioWorklet.addModule(processorBlobUrl);
        } finally {
            URL.revokeObjectURL(processorBlobUrl);
        }

        const soundfontResponse = await fetch(soundfontUrl);
        if (!soundfontResponse.ok) {
            throw new Error(`Unable to load SoundFont: ${soundfontResponse.status}`);
        }

        const nextSynth = new WorkletSynthesizer(audioContext);
        await nextSynth.soundBankManager.addSoundBank(await soundfontResponse.arrayBuffer(), "main");
        await nextSynth.isReady;

        analyser = audioContext.createAnalyser();
        analyser.fftSize = 1024;
        volumeNode = audioContext.createGain();
        nextSynth.connect(analyser);
        analyser.connect(volumeNode);
        volumeNode.connect(audioContext.destination);
        nextSynth.programChange(0, 0);
        synth = nextSynth;

        return true;
    })().catch(error => {
        initialization = undefined;
        audioContext?.close();
        audioContext = undefined;
        analyser = undefined;
        volumeNode = undefined;
        synth = undefined;
        throw error;
    });

    return initialization;
}

export function noteOn(midi, velocity = 100) {
    if (!synth) return;
    const note = Math.max(0, Math.min(127, Math.round(midi)));
    const noteVelocity = Math.max(1, Math.min(127, Math.round(velocity)));
    synth.noteOn(0, note, noteVelocity);
    activeNotes.add(note);
}

export function noteOff(midi) {
    if (!synth) return;
    const note = Math.max(0, Math.min(127, Math.round(midi)));
    synth.noteOff(0, note);
    activeNotes.delete(note);
}

export function allNotesOff() {
    if (!synth) return;
    activeNotes.forEach(note => synth.noteOff(0, note));
    activeNotes.clear();
    synth.controllerChange(0, 123, 0);
}

export function setVolume(value) {
    if (!volumeNode) return;
    volumeNode.gain.value = Math.max(0, Math.min(1, Number(value) || 0));
}

export function setController(cc, value) {
    if (!synth) return;
    const controller = Math.max(0, Math.min(127, Math.round(cc)));
    const controllerValue = Math.max(0, Math.min(127, Math.round(value)));
    synth.controllerChange(0, controller, controllerValue);
}

export function getAudioContext() {
    return audioContext;
}

export function getAnalyser() {
    return analyser;
}

export function getOutputNode() {
    return volumeNode;
}

export function isReady() {
    return Boolean(synth && audioContext && audioContext.state !== "closed");
}