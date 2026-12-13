// Generador de números aleatorios con semilla (mulberry32).
// Con la misma semilla, los dos jugadores obtienen EXACTAMENTE la misma
// secuencia, así que mazos, manos y probabilidades de habilidades coinciden.

let state = 1;

export function setSeed(seed) {
    state = (Number(seed) >>> 0) || 1;
}

// Devuelve un número entre 0 (incluido) y 1 (excluido), como Math.random().
export function random() {
    state = (state + 0x6D2B79F5) >>> 0;

    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}