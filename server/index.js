import { createServer } from "node:http";
import { Server } from "socket.io";
import { createRoomManager } from "./rooms.js";
import { createGameSession } from "./game.js";
import { DEFAULT_DECK } from "./deckIds.js";

const PORT = Number(process.env.PORT) || 3000;
const MAX_NAME_LENGTH = 12;

// ALLOWED_ORIGINS="https://patokztyo.github.io,http://localhost:5173"
// Sin definir (desarrollo) se aceptan todos los orígenes.
const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",").map(origin => origin.trim())
    : null;

if (!allowedOrigins) {
    console.warn("ALLOWED_ORIGINS no está definido: se aceptan todos los orígenes (solo para desarrollo).");
}

// Respuesta simple para que el hosting pueda comprobar que el servidor vive.
const httpServer = createServer((request, response) => {
    response.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Servidor activo");
});

const io = new Server(httpServer, {
    cors: { origin: allowedOrigins ?? true }
});

const rooms = createRoomManager();

// Nombre seguro: sin caracteres de control y con longitud máxima.
function cleanName(value) {
    const name = String(value ?? "")
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .trim()
        .slice(0, MAX_NAME_LENGTH);

    return name || "Jugador";
}

// Límite de intentos fallidos al unirse (evita adivinar códigos a fuerza bruta).
const failedJoins = new Map();   // socket.id -> { count, resetAt }
const MAX_FAILED_JOINS = 8;
const JOIN_WINDOW_MS = 60_000;

function tooManyFailures(socketId) {
    const entry = failedJoins.get(socketId);
    return Boolean(entry && Date.now() < entry.resetAt && entry.count >= MAX_FAILED_JOINS);
}

function registerFailure(socketId) {

    const entry = failedJoins.get(socketId);

    if (!entry || Date.now() >= entry.resetAt) {
        failedJoins.set(socketId, { count: 1, resetAt: Date.now() + JOIN_WINDOW_MS });
        return;
    }

    entry.count++;
}

// Estado del lobby, enviado a cada jugador con SU propia posición.
// players[0] es el anfitrión (quien creó la sala).
// deckId es solo el del jugador que recibe el mensaje: el del rival no se envía.
function sendLobby(room, onlyPlayerId = null) {

    room.players.forEach((player, index) => {

        if (onlyPlayerId && player.id !== onlyPlayerId) {
            return;
        }

        io.to(player.id).emit("room:lobby", {
            code: room.code,
            youIndex: index,
            deckId: player.deckId ?? DEFAULT_DECK,
            players: room.players.map(other => ({ name: other.name }))
        });
    });
}

// Crea la partida: el servidor solo decide la semilla y quién empieza.
function startGame(room) {

    room.game = createGameSession(
        room.players.map(player => player.id),
        Math.random,
        room.players.map(player => player.deckId ?? DEFAULT_DECK)
    );

    for (const player of room.players) {

        io.to(player.id).emit("game:start", {
            ...room.game.startPayload(player.id),
            roomCode: room.code,
            // players[0] = quien creó la sala, players[1] = quien se unió.
            playerNames: room.players.map(other => other.name)
        });
    }
}

function leaveRoom(socket) {

    const result = rooms.leave(socket.id);

    if (!result) {
        return;
    }

    socket.leave(result.room.code);

    // El invitado salió del lobby: el anfitrión sigue en su sala.
    if (!result.closed) {
        sendLobby(result.room);
        return;
    }

    for (const other of result.others) {
        io.to(other.id).emit("room:opponentLeft");
        io.sockets.sockets.get(other.id)?.leave(result.room.code);
    }
}

io.on("connection", (socket) => {

    // "ack" es la función de respuesta que manda el cliente.
    socket.on("room:create", (payload, ack) => {

        const reply = typeof ack === "function" ? ack : () => {};
        const result = rooms.createRoom(socket.id, cleanName(payload?.name));

        if (!result.ok) {
            reply({ ok: false, error: result.error });
            return;
        }

        socket.join(result.room.code);
        reply({ ok: true, code: result.room.code });

        sendLobby(result.room);
    });

    socket.on("room:join", (payload, ack) => {

        const reply = typeof ack === "function" ? ack : () => {};

        if (tooManyFailures(socket.id)) {
            reply({ ok: false, error: "TOO_MANY" });
            return;
        }

        const result = rooms.joinRoom(socket.id, payload?.code, cleanName(payload?.name));

        if (!result.ok) {
            registerFailure(socket.id);
            reply({ ok: false, error: result.error });
            return;
        }

        socket.join(result.room.code);
        reply({ ok: true, code: result.room.code });

        sendLobby(result.room);
    });

    // Cada jugador elige SU mazo; el rival no ve cuál es.
    socket.on("room:deck", (payload, ack) => {

        const reply = typeof ack === "function" ? ack : () => {};
        const result = rooms.setDeck(socket.id, payload?.deckId);

        if (!result.ok) {
            reply({ ok: false, error: result.error });
            return;
        }

        reply({ ok: true });
        sendLobby(result.room, socket.id);
    });

    // Solo el anfitrión puede iniciar la partida (y solo con rival).
    socket.on("room:start", (payload, ack) => {

        const reply = typeof ack === "function" ? ack : () => {};
        const result = rooms.start(socket.id);

        if (!result.ok) {
            reply({ ok: false, error: result.error });
            return;
        }

        reply({ ok: true });
        startGame(result.room);
    });

    // Cada jugador avisa cuando terminó de cargar la partida.
    socket.on("game:loaded", () => {

        const room = rooms.getRoom(rooms.codeOf(socket.id));

        if (room?.game?.markLoaded(socket.id)) {
            for (const player of room.players) {
                io.to(player.id).emit("game:begin");
            }
        }
    });

    // Una acción del jugador activo: se valida y se reenvía al rival.
    socket.on("game:action", (message) => {

        const room = rooms.getRoom(rooms.codeOf(socket.id));

        if (!room?.game) {
            return;
        }

        const verdict = room.game.acceptAction(socket.id, message);

        if (!verdict.ok) {
            socket.emit("game:rejected", { error: verdict.error });
            return;
        }

        const rival = room.players.find(player => player.id !== socket.id);

        if (rival) {
            io.to(rival.id).emit("game:action", verdict.relay);
        }
    });

    socket.on("room:leave", () => leaveRoom(socket));

    socket.on("disconnect", () => {
        leaveRoom(socket);
        failedJoins.delete(socket.id);
    });
});

// Cada minuto se borran las salas abandonadas.
setInterval(() => {

    for (const room of rooms.sweep()) {
        for (const player of room.players) {
            io.to(player.id).emit("room:expired");
        }
    }
}, 60_000).unref();

httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Servidor escuchando en el puerto ${PORT}`);
});