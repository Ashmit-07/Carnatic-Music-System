import { tamburaFactory } from "./faust-tambura.js";
import { BRIDGE_IR } from "./tanpura-bridge-ir.js";

export const TANPURA_PARAMS = Object.freeze({
    sa: "/Tambura/main/sa",
    volume: "/Tambura/volume",
    highFreqLoss: "/Tambura/main/high_freq_loss",
    jawari: "/Tambura/main/jawari",
    harmonicMotion: "/Tambura/main/harmonic_motion",
    decayTime: "/Tambura/main/decay_time",
    autoPluckRate: "/Tambura/trigger/auto pluck rate",
    enableAutoPluck: "/Tambura/trigger/enable auto pluck"
});

const INITIAL_VALUES = Object.freeze({
    [TANPURA_PARAMS.sa]: 36,
    [TANPURA_PARAMS.highFreqLoss]: 0.35,
    [TANPURA_PARAMS.jawari]: 0.25,
    [TANPURA_PARAMS.harmonicMotion]: 0.08,
    [TANPURA_PARAMS.decayTime]: 14,
    [TANPURA_PARAMS.autoPluckRate]: 0.18
});

let audioContext;
let dspNode;
let masterGain;
let convolver;
let dryGain;
let wetGain;
let outputGain;
let limiter;
let initialization;
const masterLevel = 0.8;
const OUTPUT_GAIN = 2.8;
let masterStopped = false;

async function resumeTanpuraContext() {
    if (audioContext?.state === "suspended") {
        await audioContext.resume();
    }
    if (audioContext?.state !== "running") {
        throw new Error("Audio is blocked. Tap the page and allow sound, then try again.");
    }
}

function restoreMasterGain() {
    if (!audioContext || !masterGain) return;
    const startValue = masterStopped ? 0 : masterGain.gain.value;
    masterStopped = false;
    const now = audioContext.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(startValue, now);
    masterGain.gain.linearRampToValueAtTime(masterLevel, now + 0.03);
}

export function initTanpuraAudio() {
    if (initialization) return initialization;

    initialization = (async () => {
        const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextConstructor) {
            throw new Error("This browser does not support Web Audio.");
        }

        audioContext = new AudioContextConstructor();
        await audioContext.resume();
        if (audioContext.state !== "running") {
            throw new Error("Audio is blocked. Tap the page and allow sound, then try again.");
        }

        dspNode = await tamburaFactory.createTambura(audioContext, 1024);
        if (!dspNode) {
            throw new Error("Unable to initialize the Tambura DSP.");
        }

        convolver = audioContext.createConvolver();
        convolver.normalize = true;
        const impulse = audioContext.createBuffer(1, BRIDGE_IR.length, audioContext.sampleRate);
        impulse.copyToChannel(BRIDGE_IR, 0);
        convolver.buffer = impulse;

        dryGain = audioContext.createGain();
        wetGain = audioContext.createGain();
        masterGain = audioContext.createGain();
        outputGain = audioContext.createGain();
        limiter = audioContext.createDynamicsCompressor();
        dryGain.gain.value = 0.82;
        wetGain.gain.value = 0.22;
        masterGain.gain.value = masterLevel;
        outputGain.gain.value = OUTPUT_GAIN;
        limiter.threshold.value = -1;
        limiter.knee.value = 0;
        limiter.ratio.value = 20;
        limiter.attack.value = 0.01;
        limiter.release.value = 0.3;

        dspNode.connect(dryGain);
        dspNode.connect(convolver);
        convolver.connect(wetGain);
        dryGain.connect(masterGain);
        wetGain.connect(masterGain);
        masterGain.connect(outputGain);
        outputGain.connect(limiter);
        limiter.connect(audioContext.destination);

        Object.entries(INITIAL_VALUES).forEach(([path, value]) => {
            dspNode.setParamValue(path, value);
        });

        return true;
    })().catch(error => {
        initialization = undefined;
        dspNode?.disconnect();
        dspNode = undefined;
        convolver?.disconnect();
        convolver = undefined;
        dryGain?.disconnect();
        dryGain = undefined;
        wetGain?.disconnect();
        wetGain = undefined;
        masterGain?.disconnect();
        masterGain = undefined;
        outputGain?.disconnect();
        outputGain = undefined;
        limiter?.disconnect();
        limiter = undefined;
        if (audioContext && audioContext.state !== "closed") audioContext.close();
        audioContext = undefined;
        throw error;
    });

    return initialization;
}

export async function pluckString(index) {
    await initTanpuraAudio();
    await resumeTanpuraContext();
    const stringIndex = Math.max(0, Math.min(3, Math.round(Number(index) || 0)));
    restoreMasterGain();
    const path = `/Tambura/trigger/pluck${stringIndex}`;
    dspNode.setParamValue(path, 1);
    window.setTimeout(() => {
        if (dspNode) dspNode.setParamValue(path, 0);
    }, 35);
}

export async function setAutoPluck(enabled) {
    await initTanpuraAudio();
    await resumeTanpuraContext();
    if (enabled) restoreMasterGain();
    dspNode.setParamValue(TANPURA_PARAMS.enableAutoPluck, enabled ? 1 : 0);
}

export function stopTanpura() {
    if (dspNode) {
        dspNode.setParamValue(TANPURA_PARAMS.enableAutoPluck, 0);
    }
    if (!audioContext || !masterGain) return;

    masterStopped = true;
    const now = audioContext.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(masterGain.gain.value, now);
    masterGain.gain.linearRampToValueAtTime(0, now + 0.04);
}

export async function setTanpuraParam(path, value) {
    await initTanpuraAudio();
    await resumeTanpuraContext();
    dspNode.setParamValue(path, Number(value));
}

export async function setTanpuraVolume(dbValue) {
    await initTanpuraAudio();
    await resumeTanpuraContext();
    const db = Math.max(-36, Math.min(4, Number(dbValue) || 0));
    dspNode.setParamValue(TANPURA_PARAMS.volume, db);
}
