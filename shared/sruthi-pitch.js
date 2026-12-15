export const SRUTHI_PITCH_STORAGE_KEY = "sruthi:rootPitchClass";

export function getStoredSruthiPitchClass() {
    try {
        const storedValue = localStorage.getItem(SRUTHI_PITCH_STORAGE_KEY);
        if (storedValue === null || storedValue.trim() === "") return null;
        const value = Number(storedValue);
        return Number.isInteger(value) && value >= 0 && value <= 11 ? value : null;
    } catch (error) {
        console.warn("Unable to read the saved Sruthi pitch:", error);
        return null;
    }
}

export function storeSruthiPitchClass(pitchClass) {
    if (!Number.isInteger(pitchClass) || pitchClass < 0 || pitchClass > 11) return;
    try {
        localStorage.setItem(SRUTHI_PITCH_STORAGE_KEY, String(pitchClass));
    } catch (error) {
        console.warn("Unable to save the Sruthi pitch:", error);
    }
}
