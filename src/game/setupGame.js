import { createPlayer } from "./player";
import { generateDeck } from "./generateDeck";
import { loadCreatures } from "../creatures/loadCreatures";
import { loadCraftingData } from "../tools/loadCraftingData";
import { setupInitialToolbelt } from "./setupToolbelt";
import { addResource } from "./resources";
import { craftItem } from "./crafting";

// Orden de los recursos que producen las criaturas.
const RESOURCE_ORDER = [
    "wood",
    "stone",
    "hide",
    "metal",
    "polymer",
    "berry",
    "meat",
    "egg"
];

// Crear y preparar una nueva partida.
export async function gameStart() {

    // 1. Crear jugadores.
    const player1 = createPlayer(1);
    const player2 = createPlayer(2);

    const players = [player1, player2];

    // 2. Cargar criaturas y objetos fabricables.
    const creatures = await loadCreatures();
    const items = await loadCraftingData();

    // 3. Generar los mazos.
    for (const player of players) {
        player.deck = generateDeck(creatures);

        // Guardar una copia del mazo original.
        player.originalDeck = [...player.deck];
    }

    // 4. Asignar herramientas iniciales.
    for (const player of players) {
        setupInitialToolbelt(player, items);
    }

    // 5. Robar las cinco cartas iniciales.
    for (const player of players) {
        for (let i = 0; i < 5; i++) {
            drawCard(player);
        }
    }

    // 6. Elegir aleatoriamente al jugador inicial.
    const firstPlayerIndex = Math.floor(Math.random() * players.length);

    const gameState = {
        players: players,
        creatures: creatures,
        items: items,
        currentPlayerIndex: firstPlayerIndex,
        currentPlayer: players[firstPlayerIndex],
        turnNumber: 1
    };

    // El primer turno de la partida no roba carta.
    startTurn(gameState.currentPlayer, false);

    return gameState;
}


export function startTurn(player, shouldDrawCard = true) {

    // Robar una carta, excepto cuando se indique lo contrario.
    if (shouldDrawCard) {
        drawCard(player);
    }

    // La producción siempre se entrega al comenzar el turno.
    turnProduction(player);

    // Registrar el turno del jugador.
    player.turn++;

    // Reiniciar el indicador de ataque.
    player.hasAttackedThisTurn = false;
}


// Robar una carta del mazo.
export function drawCard(player) {

    if (player.deck.length === 0) {
        return null;
    }

    const card = player.deck.shift();

    player.hand.push(card);

    return card;
}

// Recalcular la producción total del jugador.
export function calculateProduction(player) {

    // Reiniciar la producción total.
    for (const resource of RESOURCE_ORDER) {
        player.production[resource] = 0;
    }

    // Sumar la producción de cada criatura.
    for (const creature of player.productionZone) {

        RESOURCE_ORDER.forEach((resource, index) => {

            const amount = Number(
                creature.production?.[index] ?? 0
            );

            if (Number.isFinite(amount)) {
                player.production[resource] += amount;
            }
        });
    }

    return player.production;
}


// Entregar los recursos al comienzo del turno.
export function turnProduction(player) {

    // Actualizar la producción total.
    calculateProduction(player);

    // Guardar las cantidades anteriores.
    const previousResources = { ...player.resources };

    // Añadir los recursos respetando sus límites.
    for (const resource of RESOURCE_ORDER) {

        const amount = player.production[resource];

        if (amount > 0) {
            addResource(player, resource, amount);
        }
    }

    // Identificar qué recursos cambiaron.
    const updatedResources = {};

    for (const resource of Object.keys(player.resources)) {

        if (previousResources[resource] !== player.resources[resource]) {
            updatedResources[resource] = player.resources[resource];
        }
    }

    return {
        resources: player.resources,
        updatedResources
    };
}



// Enviar una criatura al cementerio.
export function creatureCardLost(player, zone, space) {

    let targetZone;

    if (zone === "battlefield") {
        targetZone = player.battlefield;
    }
    else if (zone === "productionZone") {
        targetZone = player.productionZone;
    }
    else {
        return {
            success: false,
            message: "La zona indicada no es válida."
        };
    }

    if (!Number.isInteger(space) || space < 0 || space >= targetZone.length) {
        return {
            success: false,
            message: "El espacio seleccionado no es válido."
        };
    }

    const [lostCreature] = targetZone.splice(space, 1);

    player.graveyard.push(lostCreature);

    return {
        success: true,
        creature: lostCreature
    };
}


// Retirar una herramienta que ha perdido toda su durabilidad.
export function toolCardBreaks(player, zone, space = null) {

    if (zone === "toolbelt") {

        if (
            !Number.isInteger(space) ||
            space < 0 ||
            space >= player.toolbelt.length
        ) {
            return {
                success: false,
                message: "El espacio seleccionado no es válido."
            };
        }

        const [brokenTool] = player.toolbelt.splice(space, 1);

        return {
            success: true,
            item: brokenTool
        };
    }

    if (zone === "tamingSlot") {

        if (!player.tamingSlot) {
            return {
                success: false,
                message: "El Espacio de Domesticación está vacío."
            };
        }

        const brokenTool = player.tamingSlot;
        player.tamingSlot = null;

        return {
            success: true,
            item: brokenTool
        };
    }

    return {
        success: false,
        message: "La zona indicada no es válida."
    };
}


// Finalizar el turno y pasar al siguiente jugador.
export function endTurn(gameState) {

    gameState.currentPlayerIndex =
        (gameState.currentPlayerIndex + 1) % gameState.players.length;

    gameState.currentPlayer =
        gameState.players[gameState.currentPlayerIndex];

    gameState.turnNumber++;

    // Los turnos posteriores sí roban una carta.
    startTurn(gameState.currentPlayer, true);

    return gameState;
}


// Fabricar un objeto durante el turno del jugador activo.
export function craftPlayerItem(gameState, itemName, slotIndex = null) {

    // Obtener al jugador cuyo turno está activo.
    const player = gameState.currentPlayer;

    if (!player) {
        return {
            success: false,
            message: "No hay un jugador activo."
        };
    }

    // Buscar el objeto en los datos de fabricación.
    const craftingItem = gameState.items.find(
        item => item.name === itemName
    );

    if (!craftingItem) {
        return {
            success: false,
            message: `No se encontró el objeto ${itemName}.`
        };
    }

    // Delegar toda la lógica de fabricación.
    const result = craftItem(player, craftingItem, slotIndex);

    return result;
}
