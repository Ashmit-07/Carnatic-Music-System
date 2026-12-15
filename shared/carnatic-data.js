export const SWARA_SEMITONES = Object.freeze({
    S: 0,
    R1: 1,
    R2: 2,
    R3: 3,
    G1: 2,
    G2: 3,
    G3: 4,
    M1: 5,
    M2: 6,
    P: 7,
    D1: 8,
    D2: 9,
    D3: 10,
    N1: 9,
    N2: 10,
    N3: 11
});

const notes = labels => labels.map(swara => ({
    swara,
    semitone: SWARA_SEMITONES[swara]
}));

const raga = (id, name, arohana, metadata, avarohana = [...arohana].reverse()) => ({
    id,
    name,
    arohana: notes(arohana),
    avarohana: notes(avarohana),
    ...metadata
});

export const CARNATIC_RAGAS = Object.freeze([
    raga("bilawal", "Bilawal", ["S", "R2", "G3", "M1", "P", "D2", "N3", "S"], { tradition: "Hindustani", category: "Bilawal thaat" }),
    raga("kalyan", "Kalyani", ["S", "R2", "G3", "M2", "P", "D2", "N3", "S"], { tradition: "Carnatic", category: "Melakarta" }),
    raga("khamaj", "Khamaj", ["S", "R2", "G3", "M1", "P", "D2", "N2", "S"], { tradition: "Hindustani", category: "Khamaj thaat" }),
    raga("bhairav", "Bhairav", ["S", "R1", "G3", "M1", "P", "D1", "N3", "S"], { tradition: "Hindustani", category: "Bhairav thaat" }),
    raga("bhairavi", "Bhairavi", ["S", "R1", "G2", "M1", "P", "D1", "N2", "S"], { tradition: "Hindustani", category: "Bhairavi thaat" }),
    raga("kafi", "Kafi", ["S", "R2", "G2", "M1", "P", "D2", "N2", "S"], { tradition: "Hindustani", category: "Kafi thaat" }),
    raga("asavari", "Asavari", ["S", "R2", "G2", "M1", "P", "D1", "N2", "S"], { tradition: "Hindustani", category: "Asavari thaat" }),
    raga("purvi", "Purvi", ["S", "R1", "G3", "M2", "P", "D1", "N3", "S"], { tradition: "Hindustani", category: "Purvi thaat" }),
    raga("marwa", "Marwa", ["S", "R1", "G3", "M2", "P", "D2", "N3", "S"], { tradition: "Hindustani", category: "Marwa thaat" }),
    raga("todi", "Todi", ["S", "R1", "G2", "M2", "P", "D1", "N3", "S"], { tradition: "Hindustani", category: "Todi thaat" }),
    raga("desh", "Desh", ["S", "R2", "M1", "P", "N2", "S"], { tradition: "Hindustani", category: "Khamaj thaat" }, ["S", "N3", "D2", "P", "M1", "G3", "R2", "S"]),
    raga("shree", "Shree", ["S", "R1", "G3", "M2", "P", "D1", "N3", "S"], { tradition: "Hindustani", category: "Purvi thaat" }),
    raga("bhopali", "Bhopali", ["S", "R2", "G3", "P", "D2", "S"], { tradition: "Hindustani", category: "Kalyan thaat" }),
    raga("malkauns", "Malkauns", ["S", "G2", "M1", "D1", "N2", "S"], { tradition: "Hindustani", category: "Bhairavi thaat" }),
    raga("mayamalavagowla", "Mayamalavagowla", ["S", "R1", "G3", "M1", "P", "D1", "N3", "S"], { tradition: "Carnatic", category: "Melakarta" }),
    raga("hamsadhvani", "Hamsadhvani", ["S", "R2", "G3", "P", "N3", "S"], { tradition: "Carnatic", category: "Janya" }),
    raga("mohanam", "Mohanam", ["S", "R2", "G3", "P", "D2", "S"], { tradition: "Carnatic", category: "Janya" }),
    raga("sankarabharanam", "Sankarabharanam", ["S", "R2", "G3", "M1", "P", "D2", "N3", "S"], { tradition: "Carnatic", category: "Melakarta" }),
    raga("kharaharapriya", "Kharaharapriya", ["S", "R2", "G2", "M1", "P", "D2", "N2", "S"], { tradition: "Carnatic", category: "Melakarta" }),
    raga("abhogi", "Abhogi", ["S", "R2", "G2", "M1", "D2", "S"], { tradition: "Carnatic", category: "Janya" }),
    raga("kamboji", "Kamboji", ["S", "R2", "G3", "M1", "P", "D2", "S"], { tradition: "Carnatic", category: "Janya" }, ["S", "N2", "D2", "P", "M1", "G3", "R2", "S"])
]);

export const CARNATIC_TALAS = Object.freeze([
    { id: "adi", name: "Adi", beatCount: 8, anga: [4, 2, 2] },
    {
        id: "rupaka",
        name: "Rupaka",
        variants: [
            { beatCount: 3, anga: [2, 1] },
            { beatCount: 6, anga: [2, 4] }
        ]
    },
    { id: "misra-chapu", name: "Misra Chapu", beatCount: 7, anga: [3, 2, 2] },
    { id: "khanda-chapu", name: "Khanda Chapu", beatCount: 5, anga: [2, 3] }
]);