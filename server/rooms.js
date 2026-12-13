// Gestor de salas: puro (sin red), para poder probarlo fácilmente.
// Una sala tiene un código de 4 caracteres y hasta 2 jugadores.

// Sin 0/O, 1/I/L para que el código sea fácil de leer y escribir.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 4;

// Una sala que nadie ocupa se borra pasado este tiempo.
export const WAITING_TTL_MS = 10 * 60 * 1000;

export function createRoomManager({ now = Date.now, random = Math.random } = {}) {

    const rooms = new Map();    // código -> sala
    const roomOf = new Map();   // id del jugador -> código

    function generateCode() {

        for (let attempt = 0; attempt < 200; attempt++) {

            let code = "";

            for (let i = 0; i < CODE_LENGTH; i++) {
                code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
            }

            if (!rooms.has(code)) {
                return code;
            }
        }

        return null;
    }

    function createRoom(playerId, name) {

        if (roomOf.has(playerId)) {
            return { ok: false, error: "ALREADY_IN_ROOM" };
        }

        const code = generateCode();

        if (!code) {
            return { ok: false, error: "SERVER_BUSY" };
        }

        const room = {
            code,
            status: "waiting",
            createdAt: now(),
            players: [{ id: playerId, name }]
        };

        rooms.set(code, room);
        roomOf.set(playerId, code);

        return { ok: true, room };
    }

    function joinRoom(playerId, rawCode, name) {

        if (roomOf.has(playerId)) {
            return { ok: false, error: "ALREADY_IN_ROOM" };
        }

        const code = String(rawCode ?? "").trim().toUpperCase();

        if (!/^[A-Z0-9]{4}$/.test(code)) {
            return { ok: false, error: "INVALID_CODE" };
        }

        const room = rooms.get(code);

        if (!room) {
            return { ok: false, error: "NOT_FOUND" };
        }

        if (room.players.length >= 2) {
            return { ok: false, error: "FULL" };
        }

        room.players.push({ id: playerId, name });
        room.status = "ready";
        roomOf.set(playerId, code);

        return { ok: true, room };
    }

    // Un jugador sale (o se desconecta). Por ahora la sala se cierra
    // y se avisa al otro jugador. Devuelve null si no estaba en ninguna.
    function leave(playerId) {

        const code = roomOf.get(playerId);

        if (!code) {
            return null;
        }

        const room = rooms.get(code);
        roomOf.delete(playerId);

        if (!room) {
            return null;
        }

        const others = room.players.filter(player => player.id !== playerId);

        for (const other of others) {
            roomOf.delete(other.id);
        }

        rooms.delete(code);

        return { room, others };
    }

    // Borra las salas que llevan demasiado tiempo esperando rival.
    function sweep() {

        const expired = [];

        for (const room of rooms.values()) {

            if (room.status === "waiting" && now() - room.createdAt > WAITING_TTL_MS) {

                expired.push(room);
                rooms.delete(room.code);

                for (const player of room.players) {
                    roomOf.delete(player.id);
                }
            }
        }

        return expired;
    }

    return {
        createRoom,
        joinRoom,
        leave,
        sweep,
        getRoom: code => rooms.get(code) ?? null,
        codeOf: playerId => roomOf.get(playerId) ?? null,
        size: () => rooms.size
    };
}