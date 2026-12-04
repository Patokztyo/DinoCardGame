import Phaser from "phaser";
import { RESOURCE_LIMITS } from "../resources.js";
import { gameStart, craftPlayerItem } from "../setupGame.js";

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
        this.load.image("Dormir", "/assets/attributes/Torpor.png");
        this.load.image("Fondo Herbívoro", "/assets/backgrounds/Rainforest.jpg");
        this.load.image("Fondo Carnívoro", "/assets/backgrounds/Plains.png");
        this.load.image("Fondo Omnívoro", "/assets/backgrounds/Meadow.jpg");
        this.load.image("Fondo Ovívoro", "/assets/backgrounds/Mountain.jpg");
        this.load.image("Fondo Herramienta", "/assets/backgrounds/WoodTable.jpg");
        this.load.image("Fondo Doma", "/assets/backgrounds/Experimental.jpg");
        this.load.image("Fondo Consumible", "/assets/backgrounds/Kitchen.jpg");
        this.load.image("Desconocido", "/assets/misc/Question.png");
        this.load.image("Fabricación", "/assets/misc/Crafting.png");
        this.load.image("Reverso Carta", "/assets/misc/ReverseCard.png");
    }

    async create() {

        this.cameras.main.setBackgroundColor("#171923");

        try {

            // 1. Inicializar la partida mediante la lógica central.
            this.gameState = await gameStart();

            // 2. Obtener referencias a los jugadores.
            this.player1 = this.gameState.players[0];
            this.player2 = this.gameState.players[1];

            // 3. Obtener los datos cargados.
            this.creatures = this.gameState.creatures;
            this.craftingItems = this.gameState.items;

            // 4. Registrar imágenes de criaturas.
            this.creatures.forEach(creature => {

                if (!this.textures.exists(creature.name)) {

                    const imagePath =
                        `/assets/creatures/${creature.name}.png`;

                    this.load.image(creature.name, imagePath);
                }
            });

            // 5. Registrar imágenes de objetos.
            this.craftingItems.forEach(item => {

                if (!this.textures.exists(item.name)) {

                    const imagePath =
                        `/assets/tools/${item.name}.png`;

                    this.load.image(item.name, imagePath);
                }
            });

            // 6. Esperar a que terminen las cargas adicionales.
            if (this.load.list.size > 0) {

                await new Promise(resolve => {

                    this.load.once("complete", resolve);

                    this.load.start();
                });
            }

            // 7. Dibujar el tablero.
            this.drawPlayer2Board();
            this.drawSharedBattlefield();
            this.drawPlayer1Board();
            this.refreshBoardZones();

            // Título y separación visual.
            this.add.text(800, 450, "CAMPO DE BATALLA", {
                fontSize: "12px",
                color: "#cbd5e1",
                fontStyle: "bold"
            }).setOrigin(0.5);

            console.log("Partida inicializada:", this.gameState);

        }
        catch (error) {

            console.error(
                "Error al inicializar la partida:",
                error
            );

        }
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

        const torporBackground = this.add.rectangle(
            x + 70, y - 15, 50, 22, 
            0x171923
        ).setStrokeStyle(1, rarityFrameColor);

        const torporIcon = this.add.image(
            x + 60, y - 15, "Dormir"
        ).setDisplaySize(18,18);

        const torporText = this.add.text(
            x + 81, y - 15,
            `${creature.torpor}`,
            {
                fontSize: "13px",
                color: "#ffffff"
            }
        ).setOrigin(0.5);

        const dietIcon = this.add.image(
            x, y - 5, dietName
        ).setDisplaySize(30,30);

        const dietBackground = this.add.circle(
            x, y - 5,
            22, 0x171923
        ).setStrokeStyle(1, rarityFrameColor);

        // Habilidad.
        const ability = creature.abilityText?.trim()
            ? creature.abilityText
            : "Sin habilidad";

        const abilityText = this.add.text(
            x, y + 68,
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
            const resourceY = y + 120;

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
            torporBackground,
            torporIcon,
            torporText,
            dietIcon,
            abilityText,
            ...productionElements
        ]);
    }

    drawItemCard(item, x, y) {
        const width = 215;
        const height = 300;

        // Color del marco según el tipo de objeto.
        const itemTypeFrameColors = {
            0: 0xffffff, // Común: blanco
            1: 0x60F048, // Poco común: verde
            2: 0x3BA1FF, // Raro: azul
            3: 0xa335ee, // Épico: morado
            4: 0xFFE200  // Legendario: naranja
        }

        const itemTypeBackgroundColor = {
            0: 0xA3A3A3, // Común: blanco
            1: 0x5DCF48, // Poco común: verde
            2: 0x2677B5, // Raro: azul
            3: 0x701DAB, // Épico: morado
            4: 0xEDA413  // Legendario: naranja
        }

        // Fondo de la ilustración según el tipo de objeto.
        const itemTypeBackgrounds = {
            0: "Fondo Herramienta",
            1: "Fondo Doma",
            2: null,
            3: "Fondo Consumible"
        };

        const frameColorKey = itemTypeFrameColors[item.rarity] ?? 0x78839c;
        const backgroundColorKey = itemTypeBackgroundColor[item.rarity] ?? 0x78839c;
        const backgroundKey = itemTypeBackgrounds[item.type];

        // Marco de la carta.
        const frame = this.add.rectangle(
            x, y,
            width, height,
            backgroundColorKey
        ).setStrokeStyle(2, frameColorKey);

        // Nombre del objeto.
        const nameText = this.add.text(
            x, y - 135,
            item.name,
            {
                fontSize: "22px",
                color: "#ffffff",
                fontStyle: "bold",
                align: "center",
                wordWrap: { width: width - 16 }
            }
        ).setOrigin(0.5);

        // Nombre del tipo.
        const itemTypeNames = {
            0: "Herramienta",
            1: "Domesticación",
            2: "Munición",
            3: "Consumible"
        };

        const cardTypeText = this.add.text(
            x, y - 116,
            itemTypeNames[item.type] ?? "Objeto",
            {
                fontSize: "12px",
                color: "#ffffff",
                fontStyle: "bold",
                align: "center",
                wordWrap: { width: width - 16 }
            }
        ).setOrigin(0.5);

        // Fondo de la ilustración, si ese tipo tiene uno asignado.
        const artWidth = 190;
        const artHeight = 102;

        let artImage = null;

        if (backgroundKey && this.textures.exists(backgroundKey)) {
            artImage = this.add.image(
                x, y - 55,
                backgroundKey
            ).setDisplaySize(artWidth, artHeight);
        }

        // Imagen del objeto.
        let itemImage = null;

        if (this.textures.exists(item.name)) {
            itemImage = this.add.image(
                x, y - 55,
                item.name
            );

            const scale = Math.min(
                (artWidth - 10) / itemImage.width,
                (artHeight - 10) / itemImage.height
            );

            itemImage.setScale(scale);
        } else {
            console.warn(`No se encontró la textura del objeto: ${item.name}`);
        }

        // Borde de la ilustración.
        const artBorder = this.add.rectangle(
            x, y - 55,
            artWidth, artHeight,
            0x000000,
            0
        ).setStrokeStyle(1, frameColorKey);

        // Panel de información.
        const propertiesBackground = this.add.rectangle(
            x, y + 66,
            190, 140,
            0x171923
        ).setStrokeStyle(1, frameColorKey);

        // Utilidad del objeto.
        const utility = item.utility?.trim()
            ? item.utility
            : "Sin utilidad";

        const utilityText = this.add.text(
            x, y + 65,
            utility,
            {
                fontSize: "11px",
                color: "#ffffff",
                align: "center",
                wordWrap: { width: width - 25 }
            }
        ).setOrigin(0.5);

        let attackIcon = null;
        let attackText = null;

        if (item.damage > 0) {
            const iconType = {
                0: "Ataque",
                1: "Dormir"
            };

            const iconSize = {
                0: 30,
                1: 26
            };

            const damageImageKey = iconType[item.type];
            const imageSizeKey = iconSize[item.type];

            attackIcon = this.add.image(
                x - 15, y + 115, damageImageKey
            ).setDisplaySize(imageSizeKey, imageSizeKey);

            attackText = this.add.text(
                x + 15, y + 115,
                `${item.damage}`,
                {
                    fontSize: "20px",
                    color: "#ffffff"
                }
            ).setOrigin(0.5);
        }
        else {
            attackIcon = this.add.image(
                x - 15, y + 115
            ).setDisplaySize(30, 30);

            attackText = this.add.text(
                x + 15, y + 115
            ).setOrigin(0.5);
        };
        
        // Recursos que corresponden a cada clave de item.production.
        const productionResources = {
            wood: "Madera",
            stone: "Piedra",
            hide: "Piel",
            metal: "Metal",
            polymer: "Polímero",
            berry: "Bayas",
            meat: "Carne",
            egg: "Huevo"
        };

        // Aquí guardaremos las imágenes y cantidades producidas.
        const productionElements = [];

        const producedResources = Object.entries(item.production ?? {})
            .map(([resource, amount]) => ({
                name: productionResources[resource],
                amount: Number(amount)
            }))
            .filter(resource =>
                resource.name &&
                Number.isFinite(resource.amount) &&
                resource.amount > 0
            );

        // Espacio entre cada recurso mostrado.
        const itemSpacing = 42;

        // Calcular el punto inicial para centrar los recursos.
        const startX = x - ((producedResources.length - 1) * itemSpacing) / 2;

        producedResources.forEach((resource, index) => {
            const resourceX = startX + index * itemSpacing;
            const resourceY = y + 120;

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


        // Cantidad y durabilidad, si el objeto tiene esos valores.
        const itemStats = [];

        if (item.durability != null && Number(item.durability) > 0) {
            itemStats.push(`${item.currentDurability} / ${item.durability}`);
        }

        const statsText = this.add.text(
            x, y + 22,
            itemStats.join(""),
            {
                fontSize: "14px",
                color: "#ffffff",
                align: "center",
                wordWrap: { width: width - 20 }
            }
        ).setOrigin(0.5);

        console.log(
            item.name,
            "durabilidad actual:", item.currentDurability,
            "durabilidad máxima:", item.durability
        );

        const currentDurability = Number(
            item.currentDurability ?? item.durability
        );

        const maxDurability = Number(item.durability);

        const durabilityBar = Number.isFinite(currentDurability) &&
            Number.isFinite(maxDurability) &&
            maxDurability > 0
                ? drawDurabilityBar(
                    this,
                    x - 90,
                    y + 2,
                    180,
                    10,
                    currentDurability,
                    maxDurability
                )
                : null;

        // Agregar todos los elementos a la carta.
        return this.add.container(0, 0, [
            frame,
            nameText,
            cardTypeText,
            ...(artImage ? [artImage] : []),
            ...(itemImage ? [itemImage] : []),
            artBorder,
            propertiesBackground,
            utilityText,
            statsText,
            attackIcon,
            attackText,
            ...productionElements,
            ...(durabilityBar ? [durabilityBar] : [])
        ]);
    }

    drawPlayerZonePanel(player, x, y, width, height, label, cards, cardType, visualKey, maxSlots) {

        // Eliminar el panel anterior si se necesita actualizar.
        if (player[visualKey]) {
            player[visualKey].destroy();
        }

        const panel = this.add.container(0, 0);
        player[visualKey] = panel;

        // Fondo de la zona.
        const background = this.add.rectangle(
            x, y,
            width, height,
            0x252a38
        ).setStrokeStyle(1, 0x78839c);

        panel.add(background);

        // Título de la zona.
        const title = this.add.text(
            x, y - height / 2 + 15,
            label,
            {
                fontSize: "12px",
                color: "#ffffff",
                align: "center",
                fontStyle: "bold",
                wordWrap: { width: width - 15 }
            }
        ).setOrigin(0.5);

        panel.add(title);

        // Si no hay cartas, dejamos visible únicamente el panel.
        if (!cards || cards.length === 0) {
            return panel;
        }

        const cardScale = 0.28;
        const cardSpacing = maxSlots === 4 ? 65 : 78;

        // Centrar las cartas disponibles en la zona.
        const totalCards = cards.length;

        cards.forEach((card, index) => {

            const cardX = x + (
                index - (totalCards - 1) / 2
            ) * cardSpacing;

            const cardY = y + 13;

            let cardContainer;

            if (cardType === "creature") {
                cardContainer = this.drawCreatureCard(card, 0, 0);
            } else {
                cardContainer = this.drawItemCard(card, 0, 0);
            }

            cardContainer
                .setScale(cardScale)
                .setPosition(cardX, cardY);

            // Las cartas del Jugador 2 se muestran reveladas,
            // pero giradas 180 grados.
            if (player === this.player2) {
                cardContainer.setRotation(
                    Phaser.Math.DegToRad(180)
                );
            }

            panel.add(cardContainer);
        });

        return panel;
    }


    refreshBoardZones() {

        // Jugador 1.
        this.drawPlayerZonePanel(
            this.player1,
            800, 635, 283, 130,
            "ZONA DE PRODUCCIÓN",
            this.player1.productionZone,
            "creature",
            "productionZoneVisual",
            4
        );

        this.drawPlayerZonePanel(
            this.player1,
            450, 635, 283, 130,
            "CINTURÓN DE HERRAMIENTAS",
            this.player1.toolbelt,
            "item",
            "toolbeltVisual",
            3
        );

        this.drawPlayerZonePanel(
            this.player1,
            1150, 635, 283, 130,
            "ESPACIO DE DOMESTICACIÓN",
            this.player1.tamingSlot ? [this.player1.tamingSlot] : [],
            "item",
            "tamingSlotVisual",
            1
        );

        // Jugador 2.
        this.drawPlayerZonePanel(
            this.player2,
            800, 265, 283, 130,
            "ZONA DE PRODUCCIÓN",
            this.player2.productionZone,
            "creature",
            "productionZoneVisual",
            4
        );

        this.drawPlayerZonePanel(
            this.player2,
            450, 265, 283, 130,
            "ESPACIO DE DOMESTICACIÓN",
            this.player2.tamingSlot ? [this.player2.tamingSlot] : [],
            "item",
            "tamingSlotVisual",
            1
        );

        this.drawPlayerZonePanel(
            this.player2,
            1150, 265, 283, 130,
            "CINTURÓN DE HERRAMIENTAS",
            this.player2.toolbelt,
            "item",
            "toolbeltVisual",
            3
        );

        // Campo de batalla.
        this.drawCreatureSlots(this.player2, 650, 390);
        this.drawCreatureSlots(this.player1, 650, 510);
    }
    
    drawResourcesPanel(player, x, y, playerName) {

        // Eliminar el panel anterior si necesitamos actualizarlo.
        if (player.resourcesPanel) {
            player.resourcesPanel.destroy();
        }

        const panel = this.add.container(0, 0);
        player.resourcesPanel = panel;

        // Fondo del panel.
        const background = this.add.rectangle(
            x, y,
            260, 200,
            0x252a38
        ).setStrokeStyle(1, 0x78839c);

        panel.add(background);

        // Título.
        const title = this.add.text(
            x, y - 82,
            `${playerName} — RECURSOS`,
            {
                fontSize: "16px",
                color: "#ffffff",
                fontStyle: "bold"
            }
        ).setOrigin(0.5);

        panel.add(title);

        // Nombre legible y textura de cada recurso.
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
            tranquilizerDart: "Dardo Tranquilizante"
        };

        const keys = Object.keys(resourceNames);

        keys.forEach((key, index) => {

            const column = Math.floor(index / 5);
            const row = index % 5;

            const resourceX = column === 0 ? x - 55 : x + 65;
            const resourceY = y - 45 + row * 30;

            const image = this.add.image(
                resourceX - 30,
                resourceY,
                resourceNames[key]
            ).setDisplaySize(24, 24);

            const amount = player.resources[key] ?? 0;
            const limit = RESOURCE_LIMITS[key] ?? 0;

            const amountText = this.add.text(
                resourceX - 12,
                resourceY,
                `${amount}/${limit}`,
                {
                    fontSize: "14px",
                    color: "#ffffff",
                    fontStyle: "bold"
                }
            ).setOrigin(0, 0.5);

            panel.add(image);
            panel.add(amountText);
        });
    }

    drawCraftingPanel(x, y, width, height, player, playerName) {

        const panel = this.add.rectangle(
            x, y,
            width, height,
            0x252a38
        ).setStrokeStyle(1, 0x78839c);

        // Imagen del botón de fabricación.
        const craftingImage = this.add.image(
            x, y,
            "Fabricación"
        );

        // Ajustar la imagen al tamaño del panel.
        craftingImage.setDisplaySize(
            width - 10,
            height - 10
        );

        // Hacer que ambos elementos respondan al clic.
        panel.setInteractive({ useHandCursor: true });
        craftingImage.setInteractive({ useHandCursor: true });

        panel.on("pointerdown", () => {
            this.showCraftingPopup(player, playerName);
        });

        craftingImage.on("pointerdown", () => {
            this.showCraftingPopup(player, playerName);
        });
    }

    refreshResourcesPanels() {

        this.drawResourcesPanel(
            this.player1,
            145,
            750,
            "Jugador 1"
        );

        this.drawResourcesPanel(
            this.player2,
            1455,
            150,
            "Jugador 2"
        );
    }
    
    showCraftingPopup(player, playerName) {

        // Solo el jugador activo puede fabricar.
        if (player !== this.gameState.currentPlayer) {
            console.warn("No es el turno de este jugador.");
            return;
        }

        // Cerrar la ventana anterior.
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
                "No hay objetos de fabricación disponibles.",
                {
                    fontSize: "18px",
                    color: "#ffffff"
                }
            ).setOrigin(0.5);

            popup.add(loadingText);

        } else {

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

            this.craftingItems.forEach((item, index) => {

                const column = Math.floor(index / 10);
                const row = index % 10;

                const x = column === 0 ? -295 : 45;
                const y = -260 + row * 60;

                // Fondo interactivo de la fila.
                const rowBackground = this.add.rectangle(
                    x + 80, y,
                    320, 52,
                    0x343b4c,
                    0.45
                ).setInteractive({ useHandCursor: true });

                popup.add(rowBackground);

                // Imagen del objeto.
                const imageKey = this.textures.exists(item.name)
                    ? item.name
                    : "Desconocido";

                const itemImage = this.add.image(
                    x - 30, y,
                    imageKey
                ).setDisplaySize(36, 36);

                popup.add(itemImage);

                // Nombre del objeto.
                const itemName = this.add.text(
                    x + 5, y - 14,
                    item.name,
                    {
                        fontSize: "13px",
                        color: "#ffffff",
                        fontStyle: "bold"
                    }
                ).setOrigin(0, 0.5);

                popup.add(itemName);

                // Mostrar los materiales necesarios.
                let resourceX = x + 5;

                Object.entries(item.cost ?? {})
                    .filter(([resource, amount]) =>
                        resourceImages[resource] &&
                        Number(amount) > 0
                    )
                    .forEach(([resource, amount]) => {

                        const imageKey = resourceImages[resource];

                        const resourceImage = this.add.image(
                            resourceX, y + 13,
                            imageKey
                        ).setDisplaySize(20, 20);

                        const resourceAmount = this.add.text(
                            resourceX + 13, y + 13,
                            String(amount),
                            {
                                fontSize: "11px",
                                color: "#cbd5e1"
                            }
                        ).setOrigin(0, 0.5);

                        popup.add(resourceImage);
                        popup.add(resourceAmount);

                        resourceX += 42;
                    });

                // Al seleccionar la fila, intentar fabricar.
                rowBackground.on("pointerdown", () => {
                    this.handleCraftingSelection(item);
                });
            });
        }

        // Botón para cerrar.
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
            this.toolReplacementPopup = null;
        });

        popup.add(closeButton);
    }

    
    handleCraftingSelection(item) {

        const result = craftPlayerItem(
            this.gameState,
            item.name
        );

        // Si el cinturón está lleno, solicitar un reemplazo.
        if (result.requiresSlotChoice) {

            this.showToolReplacementPopup(item);

            return;
        }

        this.handleCraftingResult(result);
    }

    
    showToolReplacementPopup(item) {

        // Eliminar una ventana anterior.
        if (this.toolReplacementPopup) {
            this.toolReplacementPopup.destroy();
        }

        const popup = this.add.container(800, 450);
        this.toolReplacementPopup = popup;

        const background = this.add.rectangle(
            0, 0,
            500, 350,
            0x171923,
            1
        ).setStrokeStyle(2, 0x78839c);

        popup.add(background);

        const title = this.add.text(
            0, -135,
            "CINTURÓN DE HERRAMIENTAS LLENO",
            {
                fontSize: "20px",
                color: "#ffffff",
                fontStyle: "bold"
            }
        ).setOrigin(0.5);

        popup.add(title);

        const description = this.add.text(
            0, -100,
            `Selecciona qué herramienta reemplazar por ${item.name}:`,
            {
                fontSize: "13px",
                color: "#cbd5e1",
                align: "center"
            }
        ).setOrigin(0.5);

        popup.add(description);

        const player = this.gameState.currentPlayer;

        player.toolbelt.forEach((tool, index) => {

            const y = -45 + index * 65;

            const option = this.add.rectangle(
                0, y,
                400, 50,
                0x343b4c
            ).setInteractive({ useHandCursor: true });

            const optionText = this.add.text(
                0, y,
                `${index + 1}. ${tool.name}`,
                {
                    fontSize: "16px",
                    color: "#ffffff"
                }
            ).setOrigin(0.5);

            popup.add(option);
            popup.add(optionText);

            option.on("pointerdown", () => {

                // Intentar fabricar reemplazando la herramienta elegida.
                const result = craftPlayerItem(
                    this.gameState,
                    item.name,
                    index
                );

                popup.destroy();
                this.toolReplacementPopup = null;

                this.handleCraftingResult(result);
            });
        });

        // Cancelar el reemplazo.
        const cancelButton = this.add.text(
            0, 125,
            "[ Cancelar ]",
            {
                fontSize: "16px",
                color: "#ff9999"
            }
        ).setOrigin(0.5).setInteractive({ useHandCursor: true });

        cancelButton.on("pointerdown", () => {

            popup.destroy();
            this.toolReplacementPopup = null;
        });

        popup.add(cancelButton);
    }

    handleCraftingResult(result) {

        if (!this.craftingPopup || !this.craftingPopup.active) {
            return;
        }

        // Eliminar el mensaje anterior.
        if (this.craftingFeedback) {
            this.craftingFeedback.destroy();
        }

        const messageColor = result.success
            ? "#7CFC90"
            : "#ff7777";

        this.craftingFeedback = this.add.text(
            0, 325,
            result.message,
            {
                fontSize: "14px",
                color: messageColor,
                align: "center",
                wordWrap: { width: 850 }
            }
        ).setOrigin(0.5);

        this.craftingPopup.add(this.craftingFeedback);

        if (result.success) {
            this.updateResourceDisplay();

            console.log("Fabricación exitosa:", result);
        } else {
            console.warn("No se pudo fabricar:", result.message);
        }
    }

    //Actualiza todo lo relacionado con los valores mostrados en la interfaz
    updateResourceDisplay() {
        this.refreshResourcesPanels();
        this.refreshBoardZones();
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
        this.add.text(1425, 15, "JUGADOR 2", {
            fontSize: "18px",
            color: "#ffffff",
            fontStyle: "bold"
        });
        this.add.image(1547, 24, "Salud").setDisplaySize(30, 30);
        this.add.text(1565, 17, this.player2.health);

        this.drawResourcesPanel(
            this.player2, 1455, 150, "Jugador 2"
        );

        this.drawCraftingPanel(
            1380, 310, 80, 80, this.player2, "Jugador 2"
        );

        // Mano del jugador 2: cartas ocultas.
        this.drawPanel(
            800, 110, 700, 140,
            `MANO: ${this.player2.hand.length} CARTAS`
        );

        this.drawPlayer2Hand();

        // Cementerio y Mazo en las esquinas.
        this.drawGraveyardPanel(this.player2, 80, 330);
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

        // Fila del jugador 1.
        this.add.text(230, 495, "Jugador 1", {
            fontSize: "12px",
            color: "#cbd5e1"
        }).setOrigin(0, 0.5);
    }

    drawCreatureSlots(player, startX, y) {

        const visualKey = "battlefieldVisual";

        // Eliminar la representación anterior.
        if (!player[visualKey]) {
            player[visualKey] = this.add.container(0, 0);
        } else {
            player[visualKey].removeAll(true);
        }

        const battlefieldContainer = player[visualKey];

        for (let i = 0; i < 3; i++) {

            const x = startX + (i * 150);

            // Fondo del espacio.
            const slotBackground = this.add.rectangle(
                x, y,
                72, 90,
                0x343b4c
            ).setStrokeStyle(2, 0x78839c);

            battlefieldContainer.add(slotBackground);

            const creature = player.battlefield[i];

            if (creature) {

                // Dibujar la criatura.
                const card = this.drawCreatureCard(
                    creature,
                    0,
                    0
                );

                card
                    .setScale(0.28)
                    .setPosition(x, y);

                // Girar las cartas del Jugador 2.
                if (player === this.player2) {
                    card.setRotation(
                        Phaser.Math.DegToRad(180)
                    );
                }

                battlefieldContainer.add(card);

            } else {

                const emptyText = this.add.text(
                    x, y,
                    `Espacio ${i + 1}`,
                    {
                        fontSize: "11px",
                        color: "#ffffff",
                        align: "center"
                    }
                ).setOrigin(0.5);

                battlefieldContainer.add(emptyText);
            }
        }
    }

    // --------------------------------------------------
    // JUGADOR 1: mitad inferior
    // --------------------------------------------------

    drawPlayer1Board() {
        // Identificación del jugador.
        this.add.text(15, 875, "JUGADOR 1", {
            fontSize: "18px",
            color: "#ffffff",
            fontStyle: "bold"
        });
        this.add.image(142, 884, "Salud").setDisplaySize(30, 30);
        this.add.text(160, 877, this.player1.health);

        // Mazo y cementerio en las esquinas superiores de esta mitad.
        this.drawDeckPanel(this.player1, 80, 570, "Jugador 1");
        this.drawGraveyardPanel(this.player1, 1520, 570);

        // Mano del jugador 1.
        this.drawHand();

        // Recursos y fabricación del jugador 1.
        this.drawResourcesPanel(
            this.player1, 145, 750, "Jugador 1"
        );

        this.drawCraftingPanel(
            210, 590, 80, 80, this.player1, "Jugador 1"
        );
    }

    drawPlayer2Hand() {

        // Eliminar la representación anterior si necesitamos redibujar la mano.
        if (this.player2HandContainer) {
            this.player2HandContainer.destroy();
        }

        this.player2HandContainer = this.add.container(0, 0);

        const hand = this.player2.hand;

        // Dimensiones originales de las cartas.
        const cardWidth = 215;
        const cardHeight = 300;

        // Escala y separación entre cartas.
        const cardScale = 0.4;
        const cardSpacing = 90;

        // Calcular la posición inicial para mantener la mano centrada.
        const totalCards = hand.length;

        hand.forEach((card, index) => {

            // Distribuir las cartas simétricamente respecto al centro.
            const x = 800 + (
                index - (totalCards - 1) / 2
            ) * cardSpacing;

            const y = 110;

            // Crear el reverso de la carta.
            const cardBack = this.add.image(
                0,
                0,
                "Reverso Carta"
            );

            // Ajustar la imagen al tamaño de una carta.
            cardBack
                .setDisplaySize(cardWidth, cardHeight)
                .setRotation(Phaser.Math.DegToRad(180));

            // Crear un contenedor para facilitar el escalado.
            const cardContainer = this.add.container(0, 0, [
                cardBack
            ]);

            cardContainer.setScale(cardScale);
            cardContainer.setPosition(x, y);

            this.player2HandContainer.add(cardContainer);
        });
    }
    
    drawHand() {
        // Eliminar la representación anterior si necesitamos redibujar la mano.
        if (this.handContainer) {
            this.handContainer.destroy();
        }

        this.handContainer = this.add.container(0, 0);

        const hand = this.player1.hand;
        const cardScale = 0.4;
        const cardSpacing = 90;

        // Calcular la posición inicial para mantener la mano centrada.
        const totalCards = hand.length;

        hand.forEach((creature, index) => {

            // Distribuir las cartas simétricamente respecto al centro.
            const x = 800 + (
                index - (totalCards - 1) / 2
            ) * cardSpacing;

            const y = 778;

            // Dibujar la carta en el origen para facilitar su escalado.
            const card = this.drawCreatureCard(creature, 0, 0);

            // Reducir la carta completa y colocarla en la mano.
            card.setScale(cardScale);
            card.setPosition(x, y);

            this.handContainer.add(card);
        });
    }

    drawCardStack(player, x, y, width, height, containerName) {

        // Eliminar la representación anterior.
        if (player[containerName]) {
            player[containerName].destroy();
        }

        // El contenedor tendrá como origen el centro del mazo o cementerio.
        const stack = this.add.container(x, y);
        stack.setDepth(1);

        player[containerName] = stack;

        const cardCount = containerName === "deckVisual"
            ? player.deck.length
            : player.graveyard.length;

        if (cardCount === 0) {
            return stack;
        }

        // Determinar si las cartas pertenecen al Jugador 2.
        const rotation = player === this.player2
            ? Phaser.Math.DegToRad(180)
            : 0;

        // Crear tres cartas ligeramente desplazadas para simular una pila.
        const offsets = [
            { x: -3, y: 3 },
            { x: 0, y: 0 },
            { x: 3, y: -3 }
        ];

        offsets.forEach(offset => {

            const cardBack = this.add.image(
                offset.x,
                offset.y,
                "Reverso Carta"
            );

            cardBack
                .setDisplaySize(width - 8, height - 8)
                .setRotation(rotation);

            stack.add(cardBack);
        });

        return stack;
    }

    updateCardContainers() {

        // Actualizar el mazo y cementerio del Jugador 1.
        this.drawCardStack(
            this.player1, 80, 570, 86, 120, "deckVisual"
        );

        this.drawCardStack(
            this.player1, 1520, 570, 86, 120, "graveyardVisual"
        );

        // Actualizar el mazo y cementerio del Jugador 2.
        this.drawCardStack(
            this.player2, 1520, 330, 86, 120, "deckVisual"
        );

        this.drawCardStack(
            this.player2, 80, 330, 86, 120, "graveyardVisual"
        );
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
            86, 120,
            0x252a38
        ).setStrokeStyle(1, 0x78839c);

        panel.setDepth(0);

        // Mostrar el reverso si el mazo contiene cartas.
        this.drawCardStack(
            player,
            x,
            y,
            86,
            120,
            "deckVisual"
        );

        // Texto de cantidad, siempre por encima de las cartas.
        const label = this.add.text(
            x, y + 48,
            `MAZO\n${player.deck.length}`,
            {
                fontSize: "12px",
                color: "#ffffff",
                align: "center",
                backgroundColor: "#171923"
            }
        ).setOrigin(0.5);

        label.setDepth(2);

        panel.setInteractive({ useHandCursor: true });
        label.setInteractive({ useHandCursor: true });

        panel.on("pointerdown", () => {
            this.showDeckPopup(player, playerName);
        });

        label.on("pointerdown", () => {
            this.showDeckPopup(player, playerName);
        });
    }

    drawGraveyardPanel(player, x, y) {

        const panel = this.add.rectangle(
            x, y,
            86, 120,
            0x252a38
        ).setStrokeStyle(1, 0x78839c);

        panel.setDepth(0);

        // Mostrar el reverso si hay cartas en el cementerio.
        this.drawCardStack(
            player,
            x,
            y,
            86,
            120,
            "graveyardVisual"
        );

        const label = this.add.text(
            x, y + 48,
            `CEMENTERIO\n${player.graveyard.length}`,
            {
                fontSize: "11px",
                color: "#ffffff",
                align: "center",
                backgroundColor: "#171923"
            }
        ).setOrigin(0.5);

        label.setDepth(2);

        // Permitir abrir el Cementerio.
        panel.setInteractive({ useHandCursor: true });
        label.setInteractive({ useHandCursor: true });

        panel.on("pointerdown", () => {
            this.showGraveyardPopup(player);
        });

        label.on("pointerdown", () => {
            this.showGraveyardPopup(player);
        });

        return panel;
    }

    showCardCollectionPopup(player, playerName, collectionName) {
        const cards = player[collectionName] ?? [];

        const collectionLabel = collectionName === "deck"
            ? "MAZO"
            : "CEMENTERIO";
        this.showCardCollectionPopup(player, playerName, "deck");
    }

    showGraveyardPopup(player) {
        const playerName = player === this.player1
            ? "Jugador 1"
            : "Jugador 2";

        this.showCardCollectionPopup(player, playerName, "graveyard");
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

        cards.forEach(creature => {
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

        // Calcular el contenido usando las cartas únicas que se dibujan.
        const rows = Math.ceil(uniqueCards.length / columns);
        const contentHeight = rows > 0
            ? rows * cardHeight + (rows - 1) * verticalGap
            : 0;

        const maxScroll = Math.max(0, contentHeight - viewHeight);
        let scrollY = 0;

        // Área que recibe la rueda del mouse.
        const scrollArea = this.add.rectangle(
            viewX + viewWidth / 2,
            viewY + viewHeight / 2,
            viewWidth,
            viewHeight,
            0xffffff,
            0
        ).setInteractive();

        popup.add(scrollArea);

        // Barra de desplazamiento.
        const scrollbarX = 1565;
        const scrollbarWidth = 12;

        const scrollbarTrack = this.add.rectangle(
            scrollbarX,
            viewY + viewHeight / 2,
            scrollbarWidth,
            viewHeight,
            0x252a38
        ).setStrokeStyle(1, 0x78839c);

        popup.add(scrollbarTrack);

        // El pulgar no puede ser más alto que la pista.
        const thumbHeight = contentHeight > 0
            ? Math.min(
                viewHeight,
                Math.max(40, viewHeight * (viewHeight / contentHeight))
            )
            : viewHeight;

        const thumbTravel = viewHeight - thumbHeight;

        const scrollbarThumb = this.add.rectangle(
            scrollbarX,
            viewY + thumbHeight / 2,
            scrollbarWidth,
            thumbHeight,
            0x78839c
        ).setInteractive({ useHandCursor: true });

        popup.add(scrollbarThumb);

        // Actualizar las cartas y la posición de la barra.
        const updateScroll = (newScrollY) => {
            scrollY = Phaser.Math.Clamp(newScrollY, 0, maxScroll);
            cardsContainer.y = -scrollY;

            const ratio = maxScroll > 0 ? scrollY / maxScroll : 0;

            scrollbarThumb.y =
                viewY + thumbHeight / 2 + ratio * thumbTravel;
        };

        // Controlar el arrastre de la barra.
        let isDraggingScrollbar = false;
        let dragOffsetY = 0;

        const onScrollbarPointerMove = (pointer) => {
            if (!isDraggingScrollbar) {
                return;
            }

            const minThumbY = viewY + thumbHeight / 2;
            const maxThumbY = viewY + viewHeight - thumbHeight / 2;

            const newThumbY = Phaser.Math.Clamp(
                pointer.y - dragOffsetY,
                minThumbY,
                maxThumbY
            );

            const ratio = thumbTravel > 0
                ? (newThumbY - minThumbY) / thumbTravel
                : 0;

            updateScroll(ratio * maxScroll);
        };

        const stopScrollbarDrag = () => {
            isDraggingScrollbar = false;
        };

        scrollbarThumb.on("pointerdown", (pointer) => {
            isDraggingScrollbar = true;
            dragOffsetY = pointer.y - scrollbarThumb.y;
        });

        this.input.on("pointermove", onScrollbarPointerMove);
        this.input.on("pointerup", stopScrollbarDrag);
        this.input.on("pointerupoutside", stopScrollbarDrag);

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
            `${playerName} — ${collectionLabel} (${cards.length} cartas)`,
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
            updateScroll(scrollY + deltaY);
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
            this.input.off("pointermove", onScrollbarPointerMove);
            this.input.off("pointerup", stopScrollbarDrag);
            this.input.off("pointerupoutside", stopScrollbarDrag);

            popup.destroy();
            maskShape.destroy();
            this.deckPopup = null;
        });

        popup.add(closeButton);
    }
}

function getDurabilityColor(currentDurability, maxDurability) {
    if (currentDurability <= 1 || currentDurability / maxDurability <= 0.2) {
        return 0xff0000; // Rojo
    }

    if (currentDurability / maxDurability <= 0.5) {
        return 0xffff00; // Amarillo
    }

    return 0x00ff00; // Verde
}

function drawDurabilityBar(scene, x, y, width, height, current, max) {
    if (max == null || max <= 0 || current == null) {
        return null;
    }

    const ratio = Phaser.Math.Clamp(current / max, 0, 1);
    const color = getDurabilityColor(current, max);

    // Crear el gráfico sin agregarlo directamente a la escena.
    const bar = scene.make.graphics({ x: 0, y: 0, add: false });

    // Fondo de la barra.
    bar.fillStyle(0x333333, 1);
    bar.fillRect(x, y, width, height);

    // Durabilidad restante.
    bar.fillStyle(color, 1);
    bar.fillRect(x, y, width * ratio, height);

    return bar;
}