import { createPlayer } from "./player";
import { generateDeck } from "./generateDeck";
import { loadCreatures } from "../creatures/loadCreatures";
import { loadCraftingData } from "../tools/loadCraftingData";
import { setupInitialToolbelt } from "./setupToolbelt";
import { addResource } from "./resources";
import { craftItem } from "./crafting";
import { advanceTaming, clearTamingState } from "./taming";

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

const BATTLEFIELD_SLOTS = 3;
const PRODUCTION_ZONE_CAPACITY = 3;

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
        if(player.hand.length < 9) {
            drawCard(player);
        }
    }

    // La producción siempre se entrega al comenzar el turno.
    turnProduction(player);

    // Registrar el turno del jugador.
    player.turn++;

    // Reiniciar el indicador de ataque.
    player.hasAttackedThisTurn = false;
}


export function drawCard(player) {

    if (player.hand.length >= 9) {
        return null;
    }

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

    for (const creature of player.battlefield) {

        if (!creature) {
            continue;
        }

        RESOURCE_ORDER.forEach((resource, index) => {

            const amount = Number(
                creature.production?.[index] ?? 0
            );

            if (Number.isFinite(amount)) {
                player.production[resource] += amount;
            }
        });
    }

    for (const item of player.toolbelt) {

        RESOURCE_ORDER.forEach(resource => {

            const amount = Number(
                item.production?.[resource] ?? 0
            );

            if (Number.isFinite(amount)) {
                player.production[resource] += amount;
            }
        });
    }

    return player.production;
}

//Calcula el daño que hace el jugador cuando este recibe daño
export function calculatePlayerDamage(player) {
    player.damage = 0;

    for (const item of player.toolbelt) {
        if(item.damage != null) {
            player.damage += item.damage;
        }
    }

    return player.damage;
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

    // Reducir la durabilidad de las herramientas.
    for (let i = player.toolbelt.length - 1; i >= 0; i--) {

        const item = player.toolbelt[i];

        if (item.remainingDurability == null) {
            continue;
        }

        item.remainingDurability--;

        if (item.remainingDurability <= 0) {
            player.toolbelt.splice(i, 1);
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
        toolbelt: player.toolbelt,
        resources: player.resources,
        updatedResources
    };
}



// Enviar una criatura al cementerio.
export function creatureCardLost(player, zone, space) {

    if (zone !== "battlefield" && zone !== "productionZone") {
        return {
            success: false,
            message: "La zona indicada no es válida."
        };
    }

    const targetZone = player[zone];

    if (
        !Number.isInteger(space) ||
        space < 0 ||
        space >= targetZone.length ||
        !targetZone[space]
    ) {
        return {
            success: false,
            message: "El espacio seleccionado no es válido."
        };
    }

    let lostCreature;

    if (zone === "battlefield") {
        lostCreature = targetZone[space];
        targetZone[space] = null;
    } else {
        [lostCreature] = targetZone.splice(space, 1);
    }

    player.graveyard.push(lostCreature);

    return {
        success: true,
        creature: lostCreature
    };
}

// Buscar un objetivo dando prioridad al slot opuesto.
function findTargetSlot(zone, preferredSlot) {

    const priority = [
        preferredSlot,
        0,
        1,
        2
    ];

    const checkedSlots = new Set();

    for (const slot of priority) {

        if (checkedSlots.has(slot)) {
            continue;
        }

        checkedSlots.add(slot);

        if (zone[slot]) {
            return slot;
        }
    }

    return -1;
}

// Comprobar que el destino de una criatura esté disponible.
function validateDestination(player, zone, slotIndex) {

    if (zone === "battlefield") {

        if (
            !Number.isInteger(slotIndex) ||
            slotIndex < 0 ||
            slotIndex >= BATTLEFIELD_SLOTS
        ) {
            return { success: false, message: "El espacio seleccionado no es válido." };
        }

        if (player.battlefield[slotIndex]) {
            return { success: false, message: "Ese espacio ya está ocupado." };
        }

        return null;
    }

    if (zone === "productionZone") {

        if (player.productionZone.length >= PRODUCTION_ZONE_CAPACITY) {
            return { success: false, message: "La Zona de Producción está llena." };
        }

        return null;
    }

    return { success: false, message: "La zona indicada no es válida." };
}

// Colocar una criatura ya domesticada en su zona.
function placeCreature(player, creature, zone, slotIndex) {

    if (zone === "battlefield") {
        player.battlefield[slotIndex] = creature;
        return slotIndex;
    }

    player.productionZone.push(creature);
    return player.productionZone.length - 1;
}

// Paso 1: mover una criatura de la mano al Espacio de Domesticación
// e intentar dormirla y alimentarla.
export function startTaming(gameState, handIndex) {

    const player = gameState.currentPlayer;

    if (!player) {
        return { success: false, message: "No hay un jugador activo." };
    }

    if (
        !Number.isInteger(handIndex) ||
        handIndex < 0 ||
        handIndex >= player.hand.length
    ) {
        return { success: false, message: "La carta seleccionada no es válida." };
    }

    if (player.tamingTarget) {
        return {
            success: false,
            message: `Ya estás domesticando a ${player.tamingTarget.name}.`
        };
    }

    const creature = player.hand[handIndex];
    const result = advanceTaming(player, creature);

    // Sin herramienta válida: la carta se queda en la mano.
    if (!result.success) {
        return result;
    }

    player.hand.splice(handIndex, 1);
    player.tamingTarget = creature;

    return result;
}

// Paso 2: continuar con la criatura pendiente
// (más Dormir con una herramienta nueva, o alimentarla).
export function continueTaming(gameState) {

    const player = gameState.currentPlayer;
    const creature = player?.tamingTarget;

    if (!creature) {
        return { success: false, message: "No hay ninguna criatura en domesticación." };
    }

    if (creature.isTamed) {
        return {
            success: false,
            message: `${creature.name} ya está domesticado. Colócalo en el Campo de Batalla o en la Zona de Producción.`
        };
    }

    const wasAsleep = creature.isAsleep === true;
    const result = advanceTaming(player, creature);

    if (!result.success) {
        return result;
    }

    // Ya estaba dormida y sigue sin comida: no avanzó nada.
    if (wasAsleep && result.stage === "hungry") {
        return {
            success: false,
            message: `${creature.name}: ${result.feeding.message}`
        };
    }

    return result;
}

// Paso 3: colocar la criatura ya domesticada en el tablero.
export function placeTamedCreature(gameState, zone, slotIndex = null) {

    const player = gameState.currentPlayer;
    const creature = player?.tamingTarget;

    if (!creature) {
        return { success: false, message: "No hay ninguna criatura en domesticación." };
    }

    if (!creature.isTamed) {
        return {
            success: false,
            message: `${creature.name} aún no está domesticado.`
        };
    }

    const destinationError = validateDestination(player, zone, slotIndex);

    if (destinationError) {
        return destinationError;
    }

    player.tamingTarget = null;
    clearTamingState(creature);

    const placedSlot = placeCreature(player, creature, zone, slotIndex);

    const zoneName = zone === "battlefield"
        ? "al Campo de Batalla"
        : "a la Zona de Producción";

    return {
        success: true,
        placed: true,
        creature,
        zone,
        slotIndex: placedSlot,
        message: `${creature.name} entró ${zoneName}.`
    };
}

// Resolver los enfrentamientos del Campo de Batalla.
export function resolveBattlefieldCombat(gameState) {

    const activePlayer = gameState.currentPlayer;

    if (!activePlayer.battlefield.some(Boolean)) {
        return {
            success: false,
            message: "No tienes criaturas en el Campo de Batalla."
        };
    }

    if (activePlayer.hasAttackedThisTurn) {
        return {
            success: false,
            message: "El jugador ya ha atacado durante este turno."
        };
    }

    const [player1, player2] = gameState.players;

    // Registrar todos los ataques antes de aplicar daños.
    const attacks = [];

    // Daño acumulado que recibirá cada criatura.
    const creatureDamage = new Map();

    // Daño directo acumulado que recibirá cada jugador.
    const playerDamage = new Map();

    // Ambas partes participan en el combate simultáneamente.
    const combatants = [
        { attacker: player1, defender: player2 },
        { attacker: player2, defender: player1 }
    ];

    for (const { attacker, defender } of combatants) {

        for (let slot = 0; slot < 3; slot++) {

            const attackingCreature = attacker.battlefield[slot];

            if (!attackingCreature) {
                continue;
            }

            const attack = Math.max(
                0,
                Number(attackingCreature.attack) || 0
            );

            // 1. Buscar primero en el Campo de Batalla enemigo.
            let targetSlot = findTargetSlot(
                defender.battlefield,
                2 - slot
            );

            let target = null;
            let targetType = null;
            let damage = attack;

            if (targetSlot !== -1) {

                target = defender.battlefield[targetSlot];
                targetType = "battlefield";

            } else {

                // 2. Si no hay enemigos en batalla, buscar en Producción.
                targetSlot = findTargetSlot(
                    defender.productionZone,
                    2 - slot
                );

                if (targetSlot !== -1) {

                    target = defender.productionZone[targetSlot];
                    targetType = "productionZone";

                } else {

                    // 3. Si ambas zonas están vacías, atacar al jugador.
                    target = defender;
                    targetType = "player";

                    damage = Math.ceil(attack * 0.10);
                }
            }

            attacks.push({
                attacker: attackingCreature,
                attackerPlayer: attacker.id,
                attackerSlot: slot,
                target,
                targetType,
                targetSlot: targetType === "player" ? null : targetSlot,
                damage
            });

            // Acumular daño según el tipo de objetivo.
            if (targetType === "player") {

                playerDamage.set(
                    defender,
                    (playerDamage.get(defender) || 0) + damage
                );

            } else {

                creatureDamage.set(
                    target,
                    (creatureDamage.get(target) || 0) + damage
                );
            }
        }
    }

    // Aplicar daño a todas las criaturas simultáneamente.
    for (const [creature, damage] of creatureDamage) {

        creature.health =
            Number(creature.health) - damage;
    }

    // Aplicar daño directo a los jugadores.
    for (const [player, damage] of playerDamage) {

        player.health -= damage;
    }

    // Retirar criaturas derrotadas después de aplicar todo el daño.
    const defeatedCreatures = [];

    for (const player of gameState.players) {

        const zones = [
            {
                name: "battlefield",
                cards: player.battlefield
            },
            {
                name: "productionZone",
                cards: player.productionZone
            }
        ];

        for (const zone of zones) {

            for (let i = zone.cards.length - 1; i >= 0; i--) {

                const creature = zone.cards[i];

                if (
                    creature &&
                    creatureDamage.has(creature) &&
                    creature.health <= 0
                ) {

                    // En el Campo de Batalla el espacio queda vacío,
                    // sin recorrer a las demás criaturas.
                    if (zone.name === "battlefield") {
                        zone.cards[i] = null;
                    } else {
                        zone.cards.splice(i, 1);
                    }
                    player.graveyard.push(creature);

                    defeatedCreatures.push({
                        playerId: player.id,
                        creature,
                        zone: zone.name
                    });
                }
            }
        }
    }

    // Consumir el ataque del jugador activo.
    activePlayer.hasAttackedThisTurn = true;

    return {
        success: true,
        attacks,
        defeatedCreatures,
        playerDamage: Object.fromEntries(
            [...playerDamage].map(([player, damage]) => [
                player.id,
                damage
            ])
        )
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

// Terminar el turno del jugador activo desde la interfaz.
// El combate solo se resuelve a partir del segundo turno de la partida.
export function endPlayerTurn(gameState) {

    let combatResult = null;

    // El combate usa gameState.currentPlayer, así que debe
    // resolverse ANTES de cambiar de jugador.
    if (gameState.turnNumber > 1) {
        combatResult = resolveBattlefieldCombat(gameState);
    }

    endTurn(gameState);

    return {
        gameState,
        combatResult
    };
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
