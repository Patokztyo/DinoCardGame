// Sesión de una partida online. Lógica pura (sin red) para poder probarla.
// El servidor NO calcula la partida: decide la semilla y quién empieza,
// comprueba que cada acción llegue del jugador al que le toca y la reenvía.

const ZONES = ["battlefield", "productionZone"];

const isIndex = (value, max) => Number.isInteger(value) && value >= 0 && value < max;
const isZone = value => ZONES.includes(value);
const isPlace = place => Boolean(place) && isZone(place.zone) && isIndex(place.slot, 3);

// Forma válida de cada acción (lo demás se rechaza).
const VALIDATORS = {
    startTaming: a => isIndex(a.handIndex, 12),
    continueTaming: a => isIndex(a.tamingIndex, 2),
    placeTamed: a => isIndex(a.tamingIndex, 2) && isZone(a.zone) && isIndex(a.slotIndex, 3),
    placeFirst: a => isIndex(a.handIndex, 12) && isZone(a.zone) && isIndex(a.slotIndex, 3),
    craft: a => typeof a.itemName === "string" && a.itemName.length > 0 && a.itemName.length <= 60 &&
        (a.slotIndex == null || isIndex(a.slotIndex, 3)),
    sacrifice: a => isPlace(a.carrier) && isPlace(a.target),
    activate: a => isPlace(a.carrier),
    move: a => isPlace(a.from) && isPlace(a.to),
    endTurn: () => true
};

export function createGameSession(playerIds, random = Math.random, decks = playerIds.map(() => "procedural")) {

    const firstPlayerIndex = Math.floor(random() * 2);

    const session = {
        seed: Math.floor(random() * 2 ** 32),
        firstPlayerIndex,
        playerIds,
        decks,

        // Copia del control de turnos de setupGame.js (endPlayerTurn):
        // al terminar la ronda, quien acaba de jugar empieza la siguiente.
        current: firstPlayerIndex,
        roundFirst: firstPlayerIndex,

        loaded: new Set(),
        begun: false
    };

    // Un jugador terminó de cargar. Devuelve true cuando ya pueden empezar los dos.
    function markLoaded(playerId) {

        if (!playerIds.includes(playerId) || session.begun) {
            return false;
        }

        session.loaded.add(playerId);

        if (session.loaded.size === playerIds.length) {
            session.begun = true;
            return true;
        }

        return false;
    }

    // Valida una acción. Si es correcta, avanza el turno cuando corresponde.
    function acceptAction(playerId, message) {

        if (!session.begun) {
            return { ok: false, error: "NOT_STARTED" };
        }

        const index = playerIds.indexOf(playerId);

        if (index === -1 || index !== session.current) {
            return { ok: false, error: "NOT_YOUR_TURN" };
        }

        const action = message?.action;
        const validate = VALIDATORS[action?.type];

        if (!validate || !validate(action)) {
            return { ok: false, error: "INVALID_ACTION" };
        }

        if (action.type === "endTurn") {

            const next = (session.current + 1) % 2;

            if (next === session.roundFirst) {
                session.roundFirst = session.current;   // fin de ronda: repite el mismo jugador
            } else {
                session.current = next;
            }
        }

        // Solo se reenvía lo necesario (nada de campos extra).
        const hash = typeof message.hash === "string" ? message.hash.slice(0, 16) : null;
        const debug = message.debug && typeof message.debug === "object" ? message.debug : undefined;

        return { ok: true, relay: { action, hash, debug } };
    }

    return {
        session,
        markLoaded,
        acceptAction,
        startPayload: playerId => ({
            seed: session.seed,
            firstPlayerIndex: session.firstPlayerIndex,
            // Mazo de cada jugador (ambos navegadores necesitan generar los dos).
            decks: session.decks,
            youIndex: playerIds.indexOf(playerId)
        })
    };
}