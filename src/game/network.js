import { io } from "socket.io-client";

// Dirección del servidor.
//  - En local: el mismo equipo (o el de tu red) en el puerto 3000.
//  - En producción: se define al compilar con VITE_SERVER_URL.
// Para pruebas: ?server=https://xxxx.trycloudflare.com en la dirección de la página.
const SERVER_URL =
    new URLSearchParams(window.location.search).get("server") ??
    import.meta.env.VITE_SERVER_URL ??
    `http://${window.location.hostname}:3000`;

let socket = null;

// Una sola conexión para todas las escenas.
export function getSocket() {

    if (!socket) {
        socket = io(SERVER_URL, { reconnectionAttempts: 5 });
    }

    return socket;
}

export function disconnectSocket() {

    socket?.disconnect();
    socket = null;
}

// Envía un mensaje y espera la respuesta del servidor (máximo 5 segundos).
// Siempre devuelve { ok, ... }; nunca lanza error.
export function request(socket, event, payload) {

    return new Promise(resolve => {

        if (!socket.connected) {
            resolve({ ok: false, error: "OFFLINE" });
            return;
        }

        socket.timeout(5000).emit(event, payload, (error, response) => {
            resolve(error ? { ok: false, error: "TIMEOUT" } : response);
        });
    });
}