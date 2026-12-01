import Phaser from "phaser";
import { createPlayer } from "../player.js";
import { RESOURCE_LIMITS } from "../resources.js";
import { loadCraftingData } from "../../tools/loadCraftingData.js";
import { loadCreatures } from "../../creatures/loadCreatures.js";
import { generateDeck } from "../generateDeck.js";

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
        this.load.image("Omnívoro", "/assets/resources/Omnivorous.png");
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
        this.load.image("Salud", "/assets/attributes/Health.png");
        this.load.image("Ataque", "/assets/attributes/Damage.png");
        this.load.image("Fondo Herbívoro", "/assets/backgrounds/Rainforest.jpg");
        this.load.image("Fondo Carnívoro", "/assets/backgrounds/Plains.png");
        this.load.image("Fondo Omnívoro", "/assets/backgrounds/Meadow.jpg");
        this.load.image("Fondo Ovívoro", "/assets/backgrounds/Mountain.jpg");
    }

    create() {
        // Crear los dos jugadores de prueba.
        this.player1 = createPlayer(1);
        this.player2 = createPlayer(2);

        this.creatures = [];

        loadCreatures()
            .then(creatures => {
                this.creatures = creatures;

                this.player1.deck = generateDeck(this.creatures);
                this.player2.deck = generateDeck(this.creatures);

                // Registrar una imagen para cada criatura.
                this.creatures.forEach(creature => {
                    const imagePath = `/assets/creatures/${creature.name}.png`;

                    // Evitar registrar una imagen que ya esté cargada.
                    if (!this.textures.exists(creature.name)) {
                        this.load.image(creature.name, imagePath);
                    }
                });

                // Cuando termine la carga de imágenes, dibujar la carta de prueba.
                this.load.once("complete", () => {
                    const sampleCreature = this.creatures.find(
                        creature => creature.name === "Kairuku"
                    );

                    if (sampleCreature) {
                        this.drawCreatureCard(sampleCreature, 800, 450);
                    }
                });

                // Iniciar la carga de las imágenes que acabamos de registrar.
                this.load.start();
            })
            .catch(error => {
                console.error("Error al cargar las criaturas:", error);
            });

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

    drawCreatureCard(creature, x, y) {
        const width = 215;
        const height = 300;

        const rarityFrameColors = {
            0: 0xffffff, // Común: blanco
            1: 0x60F048, // Poco común: verde
            2: 0x3BA1FF, // Raro: azul
            3: 0xa335ee, // Épico: morado
            4: 0xFFE200  // Legendario: naranja
        }

        const rarityBackgroundColors = {
            0: 0xA3A3A3, // Común: blanco
            1: 0x5DCF48, // Poco común: verde
            2: 0x2677B5, // Raro: azul
            3: 0x701DAB, // Épico: morado
            4: 0xEDA413  // Legendario: naranja
        }

        const rarityFrameColor = rarityFrameColors[creature.rarity] ?? 0x78839c;
        const rarityBackgroundColor = rarityBackgroundColors[creature.rarity] ?? 0x252a38;

        // Marco de la carta.
        const frame = this.add.rectangle(
            x, y,
            width, height,
            rarityBackgroundColor
        ).setStrokeStyle(2, rarityFrameColor);

        // Nombre.
        const nameText = this.add.text(
            x, y - 135,
            creature.name,
            {
                fontSize: "22px",
                color: "#ffffff",
                fontStyle: "bold",
                align: "center",
                wordWrap: { width: width - 16 }
            }
        ).setOrigin(0.5);

        const cardTypeText = this.add.text(
            x, y - 116,
            "Criatura",
            {
                fontSize: "12px",
                color: "#ffffff",
                fontStyle: "bold",
                align: "center",
                wordWrap: { width: width - 16 }
            }
        ).setOrigin(0.5);

        // Fondo de la ilustración según la dieta de la criatura.
        const dietBackgrounds = {
            0: "Fondo Herbívoro",
            1: "Fondo Carnívoro",
            2: "Fondo Omnívoro",
            3: "Fondo Ovívoro"
        };

        const backgroundKey = dietBackgrounds[creature.diet];

        // Crear la imagen en el mismo lugar que tenía artBackground.
        const artImage = this.add.image(
            x, y - 55,
            backgroundKey
        );

        // Mantener la proporción y hacer que quepa dentro de 190 x 102.
        const artWidth = 190;
        const artHeight = 102;

        artImage.setDisplaySize(artWidth, artHeight);

        const creatureImage = this.add.image(
            x,
            y - 55,
            creature.name
        );

        const scale = Math.min(
            (artWidth - 10) / creatureImage.width,
            (artHeight - 10) / creatureImage.height
        );

        creatureImage.setScale(scale);

        // Borde por encima de la imagen, con el color de rareza.
        const artBorder = this.add.rectangle(
            x, y - 55,
            artWidth, artHeight,
            0x000000,
            0
        ).setStrokeStyle(1, rarityFrameColor);

        const propertiesBackground = this.add.rectangle(
            x, y + 66, 190, 140, 
            0x171923
        ).setStrokeStyle(1, rarityFrameColor);

        const healthIcon = this.add.image(
            x - 60, y + 15, "Salud"
        ).setDisplaySize(40,40);

        const healthText = this.add.text(
            x - 33, y + 15,
            `${creature.health}`,
            {
                fontSize: "22px",
                color: "#ffffff"
            }
        ).setOrigin(0.5);

        const attackIcon = this.add.image(
            x + 45, y + 15, "Ataque"
        ).setDisplaySize(30,30);

        const attackText = this.add.text(
            x + 68, y + 15,
            `${creature.attack}`,
            {
                fontSize: "22px",
                color: "#ffffff"
            }
        ).setOrigin(0.5);

        //Mostrar imágen del tipo de dieta.
        let dietName = "";
        switch(creature.diet) {
            case 0:
                dietName = "Bayas";
                break;
            case 1:
                dietName = "Carne";
                break;
            case 2:
                dietName = "Omnívoro";
                break;
            case 3:
                dietName = "Huevo";
                break;
            default:
                dietName = "Desconocido";
                break;
        };

        const dietIcon = this.add.image(
            x, y - 5, dietName
        ).setDisplaySize(28,28);

        const dietBackground = this.add.circle(
            x, y - 5,
            22, 0x171923
        ).setStrokeStyle(1, rarityFrameColor);

        // Habilidad.
        const ability = creature.abilityText?.trim()
            ? creature.abilityText
            : "Sin habilidad";

        const abilityText = this.add.text(
            x, y + 65,
            ability,
            {
                fontSize: "11px",
                color: "#ffffff",
                align: "center",
                wordWrap: { width: width - 25 }
            }
        ).setOrigin(0.5);

        // Recursos que corresponden a cada posición de creature.production.
        // El orden debe coincidir con el arreglo creado en loadCreatures().
        const productionResources = [
            "Madera",
            "Piedra",
            "Piel",
            "Metal",
            "Polímero",
            "Bayas",
            "Carne",
            "Huevo"
        ];

        // Guardaremos aquí las imágenes y cantidades para agregarlas a la carta.
        const productionElements = [];

        const producedResources = creature.production
            .map((amount, index) => ({
                name: productionResources[index],
                amount: amount
            }))
            .filter(resource => resource.amount > 0);

        // Espacio entre cada recurso mostrado.
        const itemSpacing = 42;

        // Calcular el punto inicial para que los recursos queden centrados.
        const startX = x - ((producedResources.length - 1) * itemSpacing) / 2;

        producedResources.forEach((resource, index) => {
            const resourceX = startX + index * itemSpacing;
            const resourceY = y + 115;

            const resourceImage = this.add.image(
                resourceX - 7,
                resourceY,
                resource.name
            ).setDisplaySize(24, 24);

            const resourceAmount = this.add.text(
                resourceX + 8,
                resourceY,
                String(resource.amount),
                {
                    fontSize: "14px",
                    color: "#ffffff",
                    fontStyle: "bold"
                }
            ).setOrigin(0, 0.5);

            productionElements.push(resourceImage, resourceAmount);
        });

        // Agregar los elementos a una lista permite organizarlos después.
        return this.add.container(0, 0, [
            frame,
            nameText,
            cardTypeText,
            artImage,
            creatureImage,
            artBorder,
            propertiesBackground,
            healthIcon,
            healthText,
            attackIcon,
            attackText,
            dietBackground,
            dietIcon,
            abilityText,
            ...productionElements
        ]);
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
        this.drawDeckPanel(this.player2, 1520, 330, "Jugador 2");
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
        this.drawDeckPanel(this.player1, 80, 570, "Jugador 1");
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

    drawDeckPanel(player, x, y, playerName) {
        const panel = this.add.rectangle(
            x, y,
            72, 90,
            0x252a38
        ).setStrokeStyle(1, 0x78839c);

        const label = this.add.text(
            x, y,
            `MAZO\n${player.deck.length}`,
            {
                fontSize: "12px",
                color: "#ffffff",
                align: "center"
            }
        ).setOrigin(0.5);

        panel.setInteractive({ useHandCursor: true });
        label.setInteractive({ useHandCursor: true });

        panel.on("pointerdown", () => {
            this.showDeckPopup(player, playerName);
        });

        label.on("pointerdown", () => {
            this.showDeckPopup(player, playerName);
        });
    }

    showDeckPopup(player, playerName) {
        // Cerrar la ventana anterior, si existe.
        if (this.deckPopup) {
            this.deckPopup.destroy();
        }

        const popup = this.add.container(0, 0);
        this.deckPopup = popup;

        // Fondo de la ventana.
        const background = this.add.rectangle(
            800, 450,
            1600, 900,
            0x171923,
            0.98
        ).setStrokeStyle(2, 0x78839c);

        popup.add(background);

        // Área visible donde aparecerán las cartas.
        const viewX = 50;
        const viewY = 90;
        const viewWidth = 1500;
        const viewHeight = 720;

        // Contenedor que moveremos al desplazar el mazo.
        const cardsContainer = this.add.container(0, 0);
        popup.add(cardsContainer);

        // Crear las cartas en una cuadrícula de 6 columnas.
        const columns = 6;
        const cardWidth = 215;
        const cardHeight = 300;
        const horizontalGap = 20;
        const verticalGap = 15;

        const totalGridWidth =
            columns * cardWidth + (columns - 1) * horizontalGap;

        const startX = (1600 - totalGridWidth) / 2 + cardWidth / 2;
        const startY = viewY + cardHeight / 2;

        // Agrupar las cartas repetidas por nombre.
        const groupedDeck = new Map();

        player.deck.forEach(creature => {
            if (groupedDeck.has(creature.name)) {
                groupedDeck.get(creature.name).count++;
            } else {
                groupedDeck.set(creature.name, {
                    creature: creature,
                    count: 1
                });
            }
        });

        // Obtener una lista de cartas únicas.
        const uniqueCards = Array.from(groupedDeck.values());

        // Orden seleccionado por defecto.
        let sortMode = "Rareza";

        // Ordenar las cartas según la opción seleccionada.
        const getSortedCards = () => {
            const sortedCards = [...uniqueCards];

            switch (sortMode) {
                case "Rareza":
                    sortedCards.sort((a, b) =>
                        b.creature.rarity - a.creature.rarity ||
                        a.creature.name.localeCompare(b.creature.name, "es")
                    );
                    break;

                case "Alfabéticamente":
                    sortedCards.sort((a, b) =>
                        a.creature.name.localeCompare(b.creature.name, "es")
                    );
                    break;

                case "Cantidad":
                    sortedCards.sort((a, b) =>
                        b.count - a.count ||
                        a.creature.name.localeCompare(b.creature.name, "es")
                    );
                    break;
            }

            return sortedCards;
        };

        // Dibujar las cartas según el orden seleccionado.
        const renderCards = () => {
            // Eliminar las cartas anteriores.
            cardsContainer.removeAll(true);

            const sortedCards = getSortedCards();

            sortedCards.forEach((entry, index) => {
                const creature = entry.creature;
                const count = entry.count;

                const column = index % columns;
                const row = Math.floor(index / columns);

                const x = startX + column * (cardWidth + horizontalGap);
                const y = startY + row * (cardHeight + verticalGap);

                const card = this.drawCreatureCard(creature, x, y);

                // Mostrar el multiplicador si hay cartas repetidas.
                if (count > 1) {
                    const multiplierBackground = this.add.rectangle(
                        x + 84,
                        y + 136,
                        48,
                        28,
                        0x171923
                    ).setStrokeStyle(1, 0xffffff);

                    const multiplierText = this.add.text(
                        x + 84,
                        y + 136,
                        `x${count}`,
                        {
                            fontSize: "16px",
                            color: "#ffffff",
                            fontStyle: "bold",
                            align: "center"
                        }
                    ).setOrigin(0.5);

                    card.add([multiplierBackground, multiplierText]);
                }

                cardsContainer.add(card);
            });
        };

        // Dibujar las cartas inicialmente.
        renderCards();

        // Máscara: solo se ve lo que queda dentro del área de la ventana.
        const maskShape = this.make.graphics();
        maskShape.fillStyle(0xffffff);
        maskShape.fillRect(viewX, viewY, viewWidth, viewHeight);

        const mask = maskShape.createGeometryMask();
        cardsContainer.setMask(mask);

        // Calcular cuánto contenido hay y cuánto se puede desplazar.
        const rows = Math.ceil(player.deck.length / columns);
        const contentHeight =
            rows * cardHeight + (rows - 1) * verticalGap;

        const maxScroll = Math.max(0, contentHeight - viewHeight);
        let scrollY = 0;

        // Capturar la rueda del mouse sobre el área de cartas.
        const scrollArea = this.add.rectangle(
            viewX + viewWidth / 2,
            viewY + viewHeight / 2,
            viewWidth,
            viewHeight,
            0xffffff,
            0
        ).setInteractive();

        popup.add(scrollArea);

        // Fondo del encabezado, por encima de las cartas.
        const titleBackground = this.add.rectangle(
            800, 45,
            650, 50,
            0x171923
        );

        popup.add(titleBackground);

        // Encabezado, por encima de su fondo.
        const title = this.add.text(
            800, 45,
            `${playerName} — MAZO (${player.deck.length} cartas)`,
            {
                fontSize: "22px",
                color: "#ffffff",
                fontStyle: "bold",
                align: "center"
            }
        ).setOrigin(0.5);

        popup.add(title);

        // Botón para abrir las opciones de ordenamiento.
        const sortButtonBackground = this.add.rectangle(
            1180, 45,
            46, 46,
            0x252a38
        ).setStrokeStyle(1, 0x78839c)
        .setInteractive({ useHandCursor: true });

        const sortButtonText = this.add.text(
            1180, 45,
            "☰",
            {
                fontSize: "25px",
                color: "#ffffff",
                fontStyle: "bold"
            }
        ).setOrigin(0.5);

        popup.add(sortButtonBackground);
        popup.add(sortButtonText);

        // Menú desplegable de ordenamiento.
        let sortMenu = null;

        sortButtonBackground.on("pointerdown", () => {

            // Si el menú ya está abierto, cerrarlo.
            if (sortMenu) {
                sortMenu.destroy();
                sortMenu = null;
                return;
            }

            sortMenu = this.add.container(0, 0);
            popup.add(sortMenu);

            // Fondo del menú.
            const menuBackground = this.add.rectangle(
                1180, 135,
                190, 160,
                0x171923
            ).setStrokeStyle(1, 0x78839c);

            sortMenu.add(menuBackground);

            // Opciones disponibles.
            const sortOptions = [
                "Rareza",
                "Alfabéticamente",
                "Cantidad"
            ];

            sortOptions.forEach((option, index) => {
                const optionY = 87 + index * 48;

                const optionBackground = this.add.rectangle(
                    1180, optionY,
                    178, 42,
                    sortMode === option ? 0x343b4c : 0x252a38
                ).setInteractive({ useHandCursor: true });

                const optionText = this.add.text(
                    1180, optionY,
                    option,
                    {
                        fontSize: "15px",
                        color: "#ffffff",
                        fontStyle: sortMode === option ? "bold" : "normal"
                    }
                ).setOrigin(0.5);

                sortMenu.add(optionBackground);
                sortMenu.add(optionText);

                optionBackground.on("pointerdown", () => {
                    // Cambiar el orden seleccionado.
                    sortMode = option;

                    // Cerrar el menú.
                    sortMenu.destroy();
                    sortMenu = null;

                    // Volver a dibujar las cartas.
                    renderCards();
                });
            });
        });

        scrollArea.on("wheel", (pointer, deltaX, deltaY) => {
            scrollY = Phaser.Math.Clamp(
                scrollY + deltaY,
                0,
                maxScroll
            );

            cardsContainer.y = -scrollY;
        });

        // Fondo del botón para que se distinga del contenido.
        const closeButtonBackground = this.add.rectangle(
            800, 855,
            150, 45,
            0x171923
        ).setStrokeStyle(1, 0x78839c);

        popup.add(closeButtonBackground);

        // Botón para cerrar.
        const closeButton = this.add.text(
            800, 855,
            "[ Cerrar ]",
            {
                fontSize: "24px",
                color: "#ff9999"
            }
        ).setOrigin(0.5).setInteractive({ useHandCursor: true });

        closeButton.on("pointerdown", () => {
            popup.destroy();
            maskShape.destroy();
            this.deckPopup = null;
        });

        popup.add(closeButton);
    }
}