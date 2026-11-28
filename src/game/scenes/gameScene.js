import Phaser from "phaser";
import { createPlayer } from "../player.js";

export class GameScene extends Phaser.Scene {

    constructor() {
        super("GameScene");
    }

    create() {
        // Crear los dos jugadores de prueba.
        this.player1 = createPlayer(1);
        this.player2 = createPlayer(2);

        this.cameras.main.setBackgroundColor("#171923");

        // Dibujar las dos mitades del tablero.
        this.drawPlayer2Board();
        this.drawSharedBattlefield();
        this.drawPlayer1Board();

        // Título y separación visual.
        this.add.text(800, 450, "CAMPO DE BATALLA", {
            fontSize: "12px",
            color: "#cbd5e1",
            fontStyle: "bold"
        }).setOrigin(0.5);
    }

    // --------------------------------------------------
    // JUGADOR 2: mitad superior, vista invertida
    // --------------------------------------------------

    drawPlayer2Board() {
        const color = 0x252a38;

        // Identificación del jugador.
        this.add.text(30, 20, "JUGADOR 2", {
            fontSize: "18px",
            color: "#ffffff",
            fontStyle: "bold"
        });

        // Recursos, salud y fabricación en el borde superior.
        this.drawPanel(560, 30, 260, 50, "MENÚ DE FABRICACIÓN");
        this.drawPanel(800, 30, 180, 50, "SALUD: 10 / 10");
        this.drawPanel(1040, 30, 260, 50, "RECURSOS");

        // Mano del jugador 2: cartas ocultas.
        this.drawPanel(800, 110, 300, 90, "MANO: 5 CARTAS");

        // Zona de Producción, Herramientas y domesticación.
        this.drawPanel(800, 250, 320, 120, "ZONA DE PRODUCCIÓN");
        this.drawPanel(460, 250, 240, 120, "ESPACIO DE DOMESTICACIÓN");
        this.drawPanel(1140, 250, 240, 120, "CINTURÓN DE HERRAMIENTAS");

        // Cementerio y Mazo en las esquinas.
        this.drawPanel(80, 330, 72, 90, "CEMENTERIO");
        this.drawPanel(1520, 330, 72, 90, "MAZO");
    }

    // --------------------------------------------------
    // CAMPO DE BATALLA COMPARTIDO
    // --------------------------------------------------

    drawSharedBattlefield() {
        // Fondo del campo compartido.
        this.add.rectangle(
            800, 450,
            980, 220,
            0x202634
        ).setStrokeStyle(2, 0x78839c);

        // Fila del jugador 2.
        this.add.text(230, 405, "Jugador 2", {
            fontSize: "12px",
            color: "#cbd5e1"
        }).setOrigin(0, 0.5);

        this.drawCreatureSlots(2, 650, 390);

        // Fila del jugador 1.
        this.add.text(230, 495, "Jugador 1", {
            fontSize: "12px",
            color: "#cbd5e1"
        }).setOrigin(0, 0.5);

        this.drawCreatureSlots(1, 650, 510);
    }

    drawCreatureSlots(playerId, startX, y) {
        for (let i = 0; i < 3; i++) {
            const x = startX + (i * 150);

            this.add.rectangle(
                x, y,
                72, 90,
                0x343b4c
            ).setStrokeStyle(2, 0x78839c);

            this.add.text(x, y, `Espacio ${i + 1}`, {
                fontSize: "12px",
                color: "#ffffff"
            }).setOrigin(0.5);
        }
    }

    // --------------------------------------------------
    // JUGADOR 1: mitad inferior
    // --------------------------------------------------

    drawPlayer1Board() {
        // Identificación del jugador.
        this.add.text(30, 850, "JUGADOR 1", {
            fontSize: "18px",
            color: "#ffffff",
            fontStyle: "bold"
        });

        // Mazo y cementerio en las esquinas superiores de esta mitad.
        this.drawPanel(80, 570, 72, 90, "MAZO");
        this.drawPanel(1520, 570, 72, 90, "CEMENTERIO");

        // Zona de producción y Herramientas.
        this.drawPanel(800, 650, 320, 120, "ZONA DE PRODUCCIÓN");
        this.drawPanel(460, 650, 240, 120, "CINTURÓN DE HERRAMIENTAS");
        this.drawPanel(1140, 650, 240, 120, "ESPACIO DE DOMESTICACIÓN");

        // Mano del jugador 1.
        this.drawHand();

        // Recursos, salud y fabricación en el borde inferior.
        this.drawPanel(560, 870, 260, 50, "RECURSOS");
        this.drawPanel(800, 870, 180, 50, "SALUD: 10 / 10");
        this.drawPanel(1040, 870, 260, 50, "MENÚ DE FABRICACIÓN");
    }

    drawHand() {
        // Dibujamos nueve espacios, aunque al inicio tenga cinco cartas.
        for (let i = 0; i < 9; i++) {
            const x = 440 + (i * 90);

            this.add.rectangle(
                x, 790,
                72, 90,
                0x343b4c
            ).setStrokeStyle(2, 0x78839c);

            this.add.text(x, 790, `Carta ${i + 1}`, {
                fontSize: "12px",
                color: "#ffffff"
            }).setOrigin(0.5);
        }
    }

    // --------------------------------------------------
    // ELEMENTO VISUAL REUTILIZABLE
    // --------------------------------------------------

    drawPanel(x, y, width, height, label) {
        this.add.rectangle(
            x, y,
            width, height,
            0x252a38
        ).setStrokeStyle(1, 0x78839c);

        this.add.text(x, y, label, {
            fontSize: "12px",
            color: "#ffffff",
            align: "center",
            wordWrap: {
                width: width - 20
            }
        }).setOrigin(0.5);
    }
}