import Phaser from "phaser";
import { createPlayer } from "../player.js";
import { RESOURCE_LIMITS } from "../resources.js";
import { loadCraftingData } from "../../tools/loadCraftingData.js";

export class GameScene extends Phaser.Scene {

    constructor() {
        super("GameScene");
    }

    preload() {
        //Imágenes de Recursos
        this.load.image("Madera", "/assets/resources/Wood.png");
        this.load.image("Piedra", "/assets/resources/Stone.png");
        this.load.image("Piel", "/assets/resources/Hide.png");
        this.load.image("Metal", "/assets/resources/Metal.png");
        this.load.image("Polímero", "/assets/resources/Polymer.png");
        this.load.image("Bayas", "/assets/resources/Berry.png");
        this.load.image("Carne", "/assets/resources/Meat.png");
        this.load.image("Huevo", "/assets/resources/Egg.png");
        this.load.image("Dardo Tranquilizante", "/assets/resources/TranquilizerDart.png");
        this.load.image("Flecha Tranquilizante", "/assets/resources/TranquilizerArrow.png");
        this.load.image("Pico de Piedra", "/assets/tools/StonePick.png");
        this.load.image("Hacha de Piedra", "/assets/tools/StoneHatchet.png");
        this.load.image("Hoz de Piedra", "/assets/tools/StoneSickle.png");
        this.load.image("Garrote", "/assets/tools/WoodenClub.png");
        this.load.image("Lanza de Madera", "/assets/tools/Spear.png");
        this.load.image("Caña de Pescar", "/assets/tools/FishingRod.png");
        this.load.image("Arco", "/assets/tools/Bow.png");
        this.load.image("Pico de Metal", "/assets/tools/MetalPick.png");
        this.load.image("Hacha de Metal", "/assets/tools/MetalHatchet.png");
        this.load.image("Hoz de Metal", "/assets/tools/MetalSickle.png");
        this.load.image("Red de Caza", "/assets/tools/HuntNet.png");
        this.load.image("Lanza de Metal", "/assets/tools/Pike.png");
        this.load.image("Ballesta", "/assets/tools/Crossbow.png");
        this.load.image("Rifle Largo", "/assets/tools/LongneckRifle.png");
        this.load.image("Picana Eléctrica", "/assets/tools/ElectricProd.png");
    }

    create() {
        // Crear los dos jugadores de prueba.
        this.player1 = createPlayer(1);
        this.player2 = createPlayer(2);

        this.craftingItems = [];

        loadCraftingData()
            .then(items => {
                this.craftingItems = items;
            })
            .catch(error => {
                console.error("Error al cargar los objetos de fabricación:", error);
            });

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

    drawResourcesPanel(player, x, y, playerName) {
        const panel = this.add.rectangle(
            x, y,
            260, 50,
            0x252a38
        ).setStrokeStyle(1, 0x78839c);

        const label = this.add.text(
            x, y,
            "RECURSOS\nClic para ver cantidades",
            {
                fontSize: "12px",
                color: "#ffffff",
                align: "center"
            }
        ).setOrigin(0.5);

        // Hacer que el panel responda al clic.
        panel.setInteractive({ useHandCursor: true });
        label.setInteractive({ useHandCursor: true });

        panel.on("pointerdown", () => {
            this.showResourcesPopup(player, playerName);
        });

        label.on("pointerdown", () => {
            this.showResourcesPopup(player, playerName);
        });
    }

    drawCraftingPanel(x, y, width, height, player, playerName) {
        const panel = this.add.rectangle(
            x, y,
            width, height,
            0x252a38
        ).setStrokeStyle(1, 0x78839c);

        const label = this.add.text(
            x, y,
            "MENÚ DE FABRICACIÓN",
            {
                fontSize: "12px",
                color: "#ffffff",
                align: "center"
            }
        ).setOrigin(0.5);

        panel.setInteractive({ useHandCursor: true });
        label.setInteractive({ useHandCursor: true });

        panel.on("pointerdown", () => {
            this.showCraftingPopup(player, playerName);
        });

        label.on("pointerdown", () => {
            this.showCraftingPopup(player, playerName);
        });
    }

    showCraftingPopup(player, playerName) {
        // Cerrar la ventana anterior, si existe.
        if (this.craftingPopup) {
            this.craftingPopup.destroy();
        }

        const popup = this.add.container(800, 450);
        this.craftingPopup = popup;

        const background = this.add.rectangle(
            0, 0,
            1000, 800,
            0x171923,
            0.98
        ).setStrokeStyle(2, 0x78839c);

        popup.add(background);

        const title = this.add.text(
            0, -315,
            `${playerName} — MENÚ DE FABRICACIÓN`,
            {
                fontSize: "22px",
                color: "#ffffff",
                fontStyle: "bold"
            }
        ).setOrigin(0.5);

        popup.add(title);

        if (!this.craftingItems || this.craftingItems.length === 0) {
            const loadingText = this.add.text(
                0, 0,
                "Cargando objetos de fabricación...",
                {
                    fontSize: "18px",
                    color: "#ffffff"
                }
            ).setOrigin(0.5);

            popup.add(loadingText);
        } else {
            this.craftingItems.forEach((item, index) => {
                const column = Math.floor(index / 10);
                const row = index % 10;

                const x = column === 0 ? -295 : 45;
                const y = -260 + row * 60;

                const itemImage = this.add.image(
                    x - 30, y, item.name
                ).setDisplaySize(36, 36);

                popup.add(itemImage);

                const resourceImages = {
                    wood: "Madera",
                    stone: "Piedra",
                    hide: "Piel",
                    metal: "Metal",
                    polymer: "Polímero",
                    berry: "Bayas",
                    meat: "Carne",
                    egg: "Huevo"
                };

                let resourceX = x + 5;

                Object.entries(item.cost)
                    .filter(([resource, amount]) => amount > 0)
                    .forEach(([resource, amount]) => {
                        const imageKey = resourceImages[resource];

                        const resourceImage = this.add.image(
                            resourceX, y, imageKey
                        ).setDisplaySize(24, 24);

                        const resourceAmount = this.add.text(
                            resourceX + 17, y,
                            String(amount),
                            {
                                fontSize: "13px",
                                color: "#cbd5e1"
                            }
                        ).setOrigin(0, 0.5);

                        popup.add(resourceImage);
                        popup.add(resourceAmount);

                        resourceX += 65;
                    });
            });
        }

        const closeButton = this.add.text(
            0, 365,
            "[ Cerrar ]",
            {
                fontSize: "16px",
                color: "#ff9999"
            }
        ).setOrigin(0.5).setInteractive({ useHandCursor: true });

        closeButton.on("pointerdown", () => {
            popup.destroy();
            this.craftingPopup = null;
        });

        popup.add(closeButton);
    }

    showResourcesPopup(player, playerName) {
        // Si ya hay una ventana abierta, quitarla antes de crear otra.
        if (this.resourcesPopup) {
            this.resourcesPopup.destroy();
        }

        const popup = this.add.container(800, 450);
        this.resourcesPopup = popup;

        // Fondo de la ventana.
        const background = this.add.rectangle(
            0, 0,
            520, 430,
            0x171923,
            0.98
        ).setStrokeStyle(2, 0x78839c);

        popup.add(background);

        // Título.
        const title = this.add.text(
            0, -185,
            `${playerName} — RECURSOS`,
            {
                fontSize: "22px",
                color: "#ffffff",
                fontStyle: "bold"
            }
        ).setOrigin(0.5);

        popup.add(title);

        // Nombres legibles para mostrar en la ventana.
        const resourceNames = {
            wood: "Madera",
            stone: "Piedra",
            hide: "Piel",
            metal: "Metal",
            polymer: "Polímero",
            berry: "Bayas",
            meat: "Carne",
            egg: "Huevo",
            tranquilizerArrow: "Flecha Tranquilizante",
            tranquilizerDart: "Dardo Tranquilizante",
            //medicine: "Medicamento",
            //vegetableCake: "Pastel vegetal",
            //meatCake: "Pastel de carne"
        };

        const keys = Object.keys(resourceNames);

        keys.forEach((key, index) => {
            const column = index % 2;
            const row = Math.floor(index / 2);

            const textX = column === 0 ? -150 : 80;
            const textY = -130 + row * 60;

            const amount = player.resources[key] ?? 0;
            const limit = RESOURCE_LIMITS[key];

            const image = this.add.image(textX - 15, textY, `${resourceNames[key]}`).setDisplaySize(48, 48);

            const text = this.add.text(
                textX,
                textY,
                `  ${amount} / ${limit}`,
                {
                    fontSize: "22px",
                    color: "#ffffff"
                }
            );

            popup.add(image);
            popup.add(text);
        });

        // Botón para cerrar.
        const closeButton = this.add.text(
            0, 185,
            "[ Cerrar ]",
            {
                fontSize: "16px",
                color: "#ff9999"
            }
        ).setOrigin(0.5).setInteractive({ useHandCursor: true });

        closeButton.on("pointerdown", () => {
            popup.destroy();
            this.resourcesPopup = null;
        });

        popup.add(closeButton);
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
        this.drawCraftingPanel(560, 30, 260, 50, this.player2, "Jugador 2");
        this.drawPanel(800, 30, 180, 50, "SALUD: " + this.player2.health + " / 10");
        this.drawResourcesPanel(this.player2, 1040, 30, "Jugador 2");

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
        //this.drawPanel(560, 870, 260, 50, "RECURSOS");
        this.drawResourcesPanel(this.player1, 560, 870, "Jugador 1");
        this.drawPanel(800, 870, 180, 50, "SALUD: " + this.player1.health + " / 10");
        this.drawCraftingPanel(1040, 870, 260, 50, this.player1, "Jugador 1");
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