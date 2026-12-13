import Phaser from "phaser";
import { getSocket, disconnectSocket, request } from "../network";

const MAX_NAME_LENGTH = 12;
const CODE_LENGTH = 4;

const ERROR_MESSAGES = {
    INVALID_CODE: "El código debe tener 4 caracteres.",
    NOT_FOUND: "No existe ninguna sala con ese código.",
    FULL: "Esa sala ya está llena.",
    ALREADY_IN_ROOM: "Ya estás en una sala.",
    TOO_MANY: "Demasiados intentos fallidos. Espera un momento.",
    SERVER_BUSY: "El servidor está ocupado. Inténtalo en un momento.",
    TIMEOUT: "El servidor no respondió. Inténtalo de nuevo.",
    OFFLINE: "No hay conexión con el servidor."
};

export class OnlineScene extends Phaser.Scene {

    constructor() {
        super("OnlineScene");
    }

    create() {

        this.cameras.main.setBackgroundColor("#171923");

        // Se recuerda el nombre entre visitas a esta pantalla.
        this.name = this.registry.get("onlineName") ?? "";
        this.code = "";
        this.room = null;
        this.busy = false;
        this.connectFailed = false;
        this.cursorOn = true;
        this.view = null;
        this.activeField = null;     // "name" | "code" | null
        this.viewObjects = [];
        this.inputs = [];

        this.add.text(800, 130, "MODO ONLINE", {
            fontSize: "48px",
            color: "#ffffff",
            fontStyle: "bold"
        }).setOrigin(0.5);

        // Mensajes (errores, avisos) y estado de la conexión: siempre visibles.
        this.message = this.add.text(800, 790, "", {
            fontSize: "16px",
            color: "#ff7777",
            align: "center",
            wordWrap: { width: 900 }
        }).setOrigin(0.5);

        this.statusText = this.add.text(800, 860, "", {
            fontSize: "14px"
        }).setOrigin(0.5);

        this.bindSocket();
        this.updateStatus();

        // Cursor parpadeante.
        this.time.addEvent({
            delay: 500,
            loop: true,
            callback: () => {
                this.cursorOn = !this.cursorOn;
                this.refreshInputs();
            }
        });

        this.input.keyboard.addCapture("BACKSPACE");
        this.input.keyboard.on("keydown", this.handleKey, this);

        this.events.once("shutdown", () => this.cleanup());

        this.showView("main");
    }

    // ------------------------------------------------------------------
    // CONEXIÓN
    // ------------------------------------------------------------------

    bindSocket() {

        this.socket = getSocket();

        this.handlers = {

            // El servidor ya decidió semilla y quién empieza: a jugar.
            "game:start": (data) => {
                this.scene.start("GameScene", {
                    playerNames: data.playerNames,
                    online: {
                        socket: this.socket,
                        seed: data.seed,
                        firstPlayerIndex: data.firstPlayerIndex,
                        myIndex: data.youIndex
                    }
                });
            },

            connect: () => {
                this.connectFailed = false;
                this.updateStatus();
            },

            connect_error: () => {
                this.connectFailed = true;
                this.updateStatus();
            },

            disconnect: () => {
                this.updateStatus();

                if (this.room) {
                    this.room = null;
                    this.showView("main");
                    this.setMessage("Se perdió la conexión con el servidor.");
                }
            },

            // Los dos jugadores están en la sala.
            "room:ready": (data) => {
                this.room = data;
                this.showView("ready");
            },

            "room:opponentLeft": () => {
                this.room = null;
                this.showView("main");
                this.setMessage("Tu rival abandonó la sala.");
            },

            "room:expired": () => {
                this.room = null;
                this.showView("main");
                this.setMessage("La sala caducó porque nadie se unió a tiempo.");
            }
        };

        for (const [event, handler] of Object.entries(this.handlers)) {
            this.socket.on(event, handler);
        }
    }

    cleanup() {

        for (const [event, handler] of Object.entries(this.handlers)) {
            this.socket.off(event, handler);
        }

        this.input.keyboard.off("keydown", this.handleKey, this);
        this.input.keyboard.removeCapture("BACKSPACE");
    }

    updateStatus() {

        if (this.socket.connected) {
            this.statusText.setText("● Conectado al servidor").setColor("#7CFC90");
        } else if (this.connectFailed) {
            this.statusText.setText("● No se pudo conectar con el servidor. Reintentando...").setColor("#ff7777");
        } else {
            this.statusText.setText("○ Conectando al servidor...").setColor("#facc15");
        }
    }

    setMessage(text, color = "#ff7777") {
        this.message.setText(text).setColor(color);
    }

    // ------------------------------------------------------------------
    // PANTALLAS
    // ------------------------------------------------------------------

    // Guarda un objeto de la pantalla actual para poder borrarlo al cambiar.
    track(object) {
        this.viewObjects.push(object);
        return object;
    }

    showView(view) {

        this.viewObjects.forEach(object => object.destroy());
        this.viewObjects = [];
        this.inputs = [];
        this.view = view;
        this.activeField = null;

        if (view === "main") this.buildMainView();
        if (view === "join") this.buildJoinView();
        if (view === "waiting") this.buildWaitingView();
        if (view === "ready") this.buildReadyView();

        this.refreshInputs();
    }

    buildMainView() {

        this.activeField = "name";

        this.addLabel(800, 270, "TU NOMBRE");
        this.addInput(330, "name", "Jugador");

        this.addButton(470, "CREAR SALA", true, () => this.createRoom());
        this.addButton(545, "UNIRSE A UNA SALA", true, () => {
            this.setMessage("");
            this.showView("join");
        });
        this.addButton(620, "VOLVER", false, () => this.goToMenu());
    }

    buildJoinView() {

        this.activeField = "code";

        this.addLabel(800, 270, "CÓDIGO DE LA SALA");
        this.addInput(340, "code", "• • • •", { width: 300, fontSize: "44px" });

        this.track(this.add.text(800, 410, "Pídele el código a quien creó la sala.", {
            fontSize: "15px",
            color: "#94a3b8"
        }).setOrigin(0.5));

        this.addButton(500, "UNIRSE", true, () => this.joinRoom());
        this.addButton(575, "VOLVER", false, () => {
            this.setMessage("");
            this.showView("main");
        });
    }

    buildWaitingView() {

        this.addLabel(800, 260, "CÓDIGO DE TU SALA");

        this.track(this.add.text(800, 350, this.room.code, {
            fontSize: "110px",
            color: "#7CFC90",
            fontStyle: "bold"
        }).setOrigin(0.5));

        this.track(this.add.text(800, 440, "Comparte este código con tu rival.", {
            fontSize: "18px",
            color: "#cbd5e1"
        }).setOrigin(0.5));

        const waiting = this.track(this.add.text(800, 490, "Esperando rival...", {
            fontSize: "20px",
            color: "#facc15"
        }).setOrigin(0.5));

        this.tweens.add({
            targets: waiting,
            alpha: { from: 1, to: 0.3 },
            duration: 800,
            yoyo: true,
            repeat: -1
        });

        this.addButton(580, "COPIAR CÓDIGO", true, () => this.copyCode());
        this.addButton(655, "CANCELAR", false, () => this.leaveRoom());
    }

    buildReadyView() {

        this.track(this.add.text(800, 270, "¡RIVAL CONECTADO!", {
            fontSize: "44px",
            color: "#7CFC90",
            fontStyle: "bold"
        }).setOrigin(0.5));

        this.track(this.add.text(800, 370,
            `${this.room.you.name}   vs   ${this.room.opponent.name}`, {
                fontSize: "36px",
                color: "#ffffff",
                fontStyle: "bold"
            }).setOrigin(0.5));

        this.track(this.add.text(800, 450, `Sala ${this.room.code}`, {
            fontSize: "18px",
            color: "#94a3b8"
        }).setOrigin(0.5));

        this.track(this.add.text(800, 530,
            "...", {
                fontSize: "16px",
                color: "#cbd5e1"
            }).setOrigin(0.5));

        this.addButton(630, "SALIR DE LA SALA", false, () => this.leaveRoom());
    }

    // ------------------------------------------------------------------
    // ELEMENTOS REUTILIZABLES
    // ------------------------------------------------------------------

    addLabel(x, y, text) {
        return this.track(this.add.text(x, y, text, {
            fontSize: "14px",
            color: "#94a3b8",
            fontStyle: "bold"
        }).setOrigin(0.5));
    }

    // Campo de texto: field es la propiedad que edita (name o code).
    addInput(y, field, placeholder, { width = 500, fontSize = "24px" } = {}) {

        const box = this.track(this.add.rectangle(800, y, width, 64, 0x252a38)
            .setStrokeStyle(2, 0x7CFC90));

        const text = this.track(this.add.text(800, y, "", {
            fontSize,
            color: "#ffffff",
            fontStyle: "bold"
        }).setOrigin(0.5));

        this.inputs.push({ field, placeholder, box, text });
    }

    addButton(y, label, primary, onClick) {

        const button = this.track(this.add.rectangle(800, y, 340, 56, 0x343b4c)
            .setStrokeStyle(2, primary ? 0x7CFC90 : 0x78839c)
            .setInteractive({ useHandCursor: true }));

        this.track(this.add.text(800, y, label, {
            fontSize: "20px",
            color: "#ffffff",
            fontStyle: "bold"
        }).setOrigin(0.5));

        button.on("pointerover", () => button.setFillStyle(0x4a5368));
        button.on("pointerout", () => button.setFillStyle(0x343b4c));
        button.on("pointerdown", onClick);
    }

    refreshInputs() {

        for (const { field, placeholder, text } of this.inputs) {

            const value = this[field];
            const isActive = this.activeField === field;

            if (value === "" && !(isActive && this.cursorOn)) {
                text.setText(placeholder).setColor("#78839c");
                continue;
            }

            text.setText(value + (isActive && this.cursorOn ? "|" : "")).setColor("#ffffff");
        }
    }

    // ------------------------------------------------------------------
    // TECLADO
    // ------------------------------------------------------------------

    handleKey(event) {

        const field = this.activeField;

        if (!field) {
            return;
        }

        if (event.key === "Enter") {

            if (this.view === "join") {
                this.joinRoom();
            } else if (this.view === "main") {
                this.createRoom();
            }

            return;
        }

        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "v") {
            this.pasteIntoField(field);
            return;
        }

        if (event.key === "Backspace") {
            this[field] = this[field].slice(0, -1);
        }
        else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
            this.typeCharacter(field, event.key);
        }
        else {
            return;
        }

        this.cursorOn = true;
        this.setMessage("");
        this.refreshInputs();
    }

    typeCharacter(field, character) {

        if (field === "name" && this[field].length < MAX_NAME_LENGTH) {
            this.name += character;
        }

        if (field === "code") {

            const letter = character.toUpperCase();

            if (/^[A-Z0-9]$/.test(letter) && this.code.length < CODE_LENGTH) {
                this.code += letter;
            }
        }
    }

    async pasteIntoField(field) {

        try {

            const text = await navigator.clipboard.readText();

            for (const character of text) {
                this.typeCharacter(field, character);
            }

            this.refreshInputs();

        } catch {
            // Sin permiso para leer el portapapeles: se escribe a mano.
        }
    }

    // ------------------------------------------------------------------
    // ACCIONES
    // ------------------------------------------------------------------

    getName() {

        this.registry.set("onlineName", this.name);

        return this.name.trim() || "Jugador";
    }

    async createRoom() {

        if (this.busy) {
            return;
        }

        this.busy = true;
        this.setMessage("Creando sala...", "#cbd5e1");

        const result = await request(this.socket, "room:create", { name: this.getName() });

        this.busy = false;

        if (!this.sys.isActive()) {
            return;
        }

        if (!result.ok) {
            this.setMessage(ERROR_MESSAGES[result.error] ?? "No se pudo crear la sala.");
            return;
        }

        this.setMessage("");
        this.room = { code: result.code };
        this.showView("waiting");
    }

    async joinRoom() {

        if (this.busy) {
            return;
        }

        if (this.code.length !== CODE_LENGTH) {
            this.setMessage(ERROR_MESSAGES.INVALID_CODE);
            return;
        }

        this.busy = true;
        this.setMessage("Uniéndote a la sala...", "#cbd5e1");

        const result = await request(this.socket, "room:join", {
            code: this.code,
            name: this.getName()
        });

        this.busy = false;

        if (!this.sys.isActive()) {
            return;
        }

        // Si todo sale bien, el servidor avisa con "room:ready" y esa
        // pantalla se encarga del resto.
        if (!result.ok) {
            this.setMessage(ERROR_MESSAGES[result.error] ?? "No se pudo unir a la sala.");
            return;
        }

        this.setMessage("");
    }

    leaveRoom() {

        this.socket.emit("room:leave");
        this.room = null;
        this.setMessage("");
        this.showView("main");
    }

    async copyCode() {

        try {
            await navigator.clipboard.writeText(this.room.code);
            this.setMessage("Código copiado.", "#7CFC90");
        } catch {
            this.setMessage("No se pudo copiar. Escríbelo a mano.", "#facc15");
        }
    }

    goToMenu() {

        // Cerrar la conexión también libera la sala en el servidor.
        disconnectSocket();
        this.scene.start("MenuScene");
    }
}