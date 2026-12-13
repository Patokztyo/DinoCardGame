import { addResource, spendResources } from "./resources";
import { applyStatus } from "./statusEffects";
import { random } from "./random.js";

// EVENTO: aplica un estado alterado.
// params: {
//   status: "burn" | "poison" | "stun" | "freeze",
//   amount?: cantidad (solo quemadura/veneno),
//   target?: "self" | "other"   (por defecto "other": el golpeado o el agresor)
//   condition?: condición(es) necesarias (comparan a la portadora con "other")
//   chance?: probabilidad de 0 a 1 (por defecto 1)
//   guaranteed?: condición(es) con las que se ignora la probabilidad
//   bonus?: { condition, multiplier }   multiplica la cantidad si se cumple
// }
function statusTemplate(trigger) {
    return {
        trigger,

        run(ctx, params) {

            const { creature, gameState } = ctx;

            // El "otro": el golpeado (onHit) o el agresor (onHitBy).
            const other = ctx.attacker ?? ctx.victim;
            const target = params.target === "self" ? creature : other;

            // Un jugador no tiene estados: solo criaturas.
            if (!target || target.battlefield) {
                return null;
            }

            const conditionCtx = { ...ctx, other };

            if (!conditionMet(params.condition, conditionCtx)) {
                return null;
            }

            const guaranteed = params.guaranteed !== undefined
                && conditionMet(params.guaranteed, conditionCtx);

            if (!guaranteed && random() >= (params.chance ?? 1)) {
                return null;
            }

            let amount = params.amount ?? 1;

            if (params.bonus && conditionMet(params.bonus.condition, conditionCtx)) {
                amount *= params.bonus.multiplier;
            }

            const targetOwner = gameState?.players.find(player =>
                player.battlefield.includes(target) || player.productionZone.includes(target)
            ) ?? null;

            // Fuera del tablero (por ejemplo, ya en el Cementerio) no recibe estados.
            if (!targetOwner) {
                return null;
            }

            const event = applyStatus(target, params.status, amount, {
                owner: targetOwner,
                source: creature,
                duringCombat: Boolean(gameState?.inCombat),
                immune: teamImmuneTo(targetOwner, params.status)
            });

            return event ? { ...event, trigger } : null;
        }
    };
}

// PASIVA: mientras la portadora esté en la zona indicada, todo su equipo es inmune.
// params: { zone, statuses: ["burn", "freeze"] }
function statusImmunityTemplate() {
    return {
        trigger: null,

        grantsStatusImmunity({ creature, status }, params) {
            return creature.boardZone === params.zone && params.statuses.includes(status);
        }
    };
}

// ¿Alguna criatura del tablero de "owner" protege a su equipo de este estado?
export function teamImmuneTo(owner, status) {

    if (!owner) {
        return false;
    }

    return [...owner.battlefield, ...owner.productionZone].filter(Boolean).some(card =>
        (CREATURE_ABILITIES[card.abilityID] ?? []).some(ability =>
            TEMPLATES[ability.template]?.grantsStatusImmunity?.(
                { creature: card, owner, status },
                ability.params
            )
        )
    );
}

// Entrega una lista de recursos respetando los límites.
// Devuelve solo lo que de verdad se añadió.
function grantResources(owner, list) {

    const gains = [];

    for (const { resource, amount } of list) {

        if (!resource || !amount) {
            continue;
        }

        const { amountAdded } = addResource(owner, resource, amount);

        if (amountAdded > 0) {
            gains.push({ resource, amount: amountAdded });
        }
    }

    return gains;
}

// Plantilla "produce recursos" para cualquier momento (trigger).
function productionTemplate(trigger) {
    return {
        trigger,

        run({ owner, creature, victim }, params) {

            const gains = grantResources(owner, [
                { resource: params.resource, amount: params.amount },
                { resource: params.secondResource, amount: params.secondAmount }
            ]);

            // Nada que mostrar si todo estaba al máximo.
            if (gains.length === 0) {
                return null;
            }

            return {
                type: "production",
                trigger,
                playerId: owner.id,
                creature,   // quién tiene la habilidad
                victim,     // a quién golpeó o derrotó
                gains       // [{ resource, amount }, ...]
            };
        }
    };
}

// Plantilla PASIVA: no tiene trigger, se consulta al calcular el ataque.
// "+X Ataque por cada copia de esta criatura en el Campo de Batalla."
function attackPerCopyTemplate() {
    return {
        trigger: null,

        // Devuelve cuánto Ataque extra aporta la habilidad.
        modifyAttack({ owner, creature }, params) {

            // Por defecto cuenta copias de la propia criatura.
            const name = params.name ?? creature.name;

            const copies = owner.battlefield.filter(
                card => card && card.name === name
            ).length;

            return copies * params.bonus;
        }
    };
}

// PASIVA: "+X de una estadística por cada ronda en una zona".
// params: { stat: "attack" | "production", zone, amount }
function growthPerRoundTemplate() {

    // Fabrica el gancho de una estadística concreta.
    const bonusFor = (stat) => ({ creature }, params) => {

        if (params.stat !== stat || creature.boardZone !== params.zone) {
            return 0;
        }

        return (creature.roundsInZone ?? 0) * params.amount;
    };

    return {
        trigger: null,
        modifyAttack: bonusFor("attack"),
        modifyProduction: bonusFor("production"),
    };
}

// EVENTO: al final de cada ronda cambia la Salud actual de la criatura.
// params: { zone: "battlefield" | "productionZone" | "any", amount }
function healthPerRoundTemplate() {
    return {
        trigger: "onRoundEnd",

        run({ owner, creature }, params) {

            if (params.zone !== "any" && creature.boardZone !== params.zone) {
                return null;
            }

            creature.health = Number(creature.health) + params.amount;

            return {
                type: "health",
                trigger: "onRoundEnd",
                playerId: owner.id,
                creature,
                amount: params.amount
            };
        }
    };
}

// CONDICIONES reutilizables. Cada una recibe el ctx del golpe:
//   creature = quien tiene la habilidad, other = la criatura del otro lado.
// Si el golpe es contra/desde un jugador, other es null y casi todas dan false.
const CONDITIONS = {
    lowerRarity:      ({ creature, other }) => other != null && other.rarity < creature.rarity,
    higherRarity:      ({ creature, other }) => other != null && other.rarity > creature.rarity,
    sameRarity:       ({ creature, other }) => other != null && other.rarity === creature.rarity,
    isTerrestrial:        ({ other }) => other != null && other.type === "Terrestre",
    isAerial:        ({ other }) => other != null && other.type === "Aéreo",
    isAquatic:        ({ other }) => other != null && other.type === "Acuático",
    isHerbivore:      ({ other }) => other != null && other.diet === 0,
    isCarnivore:      ({ other }) => other != null && other.diet === 1,
    isOmnivore:      ({ other }) => other != null && other.diet === 2,
    isOvivorous:      ({ other }) => other != null && other.diet === 3,
    isDesert:      ({ other }) => other != null && other.habitat === "Desierto",
    isBeach:      ({ other }) => other != null && other.habitat === "Playa",
    isRedwood:      ({ other }) => other != null && other.habitat === "Secuoyas",
    isMountain:      ({ other }) => other != null && other.habitat === "Montaña",
    isOcean:      ({ other }) => other != null && other.habitat === "Océano",
    isSwamp:      ({ other }) => other != null && other.habitat === "Pantano",
    isPlains:      ({ other }) => other != null && other.habitat === "Pradera",
    isTundra:      ({ other }) => other != null && other.habitat === "Tundra",
    isGlaciar:      ({ other }) => other != null && other.habitat === "Glaciar",
    isJungle:      ({ other }) => other != null && other.habitat === "Jungla",
    isRiver:      ({ other }) => other != null && other.habitat === "Río",
    inProductionZone: ({ creature }) => creature.boardZone === "productionZone",
    inBattlefield: ({ creature }) => creature.boardZone === "battlefield",
    willAttack: ({ creature, engaged }) => engaged?.willAttack.has(creature) ?? false,
    willBeHit:  ({ creature, engaged }) => engaged?.willBeHit.has(creature) ?? false,
    willFight:  ({ creature, engaged }) =>
        Boolean(engaged && (engaged.willAttack.has(creature) || engaged.willBeHit.has(creature))),
    evenRound: ({ gameState }) => ((gameState?.roundNumber ?? 0) % 2) === 1,   // "Ronda N" par
};

// Sin condición (undefined) siempre se cumple.
const conditionMet = (names, ctx) =>
    [].concat(names ?? []).every(name => Boolean(CONDITIONS[name]?.(ctx)));

// PASIVA: "+X% de daño infligido" (opcionalmente con condición).
// params: { percent, condition? }
function damageDealtTemplate() {
    return {
        trigger: null,
        modifyDamageDealt(ctx, params) {
            return conditionMet(params.condition, ctx) ? params.percent : 0;
        }
    };
}

// PASIVA: "-X% de daño recibido" (opcionalmente con condición).
// params: { percent, condition? }
function damageTakenTemplate() {
    return {
        trigger: null,
        modifyDamageTaken(ctx, params) {
            return conditionMet(params.condition, ctx) ? params.percent : 0;
        }
    };
}

// PASIVA: reduce un monto fijo el daño que reciben las ALIADAS
// mientras esta criatura esté en la zona indicada.
// params: { zone, amount }
function allyFlatReductionTemplate() {
    return {
        trigger: null,
        modifyAllyDamageFlat({ creature }, params) {
            return creature.boardZone === params.zone ? params.amount : 0;
        }
    };
}

// PASIVA: "+X de una estadística por cada copia de esta criatura".
// params: { attack?, health?, scope?: "battlefield" | "board", name? }
function perCopyTemplate() {

    const countCopies = (owner, name, scope) => {
        const cards = scope === "board"
            ? [...owner.battlefield, ...owner.productionZone]
            : owner.battlefield;

        return cards.filter(card => card && card.name === name).length;
    };

    const bonusFor = (stat) => ({ owner, creature }, params) => {

        const amount = params[stat] ?? 0;

        if (!amount) {
            return 0;
        }

        const name = params.name ?? creature.name;

        return countCopies(owner, name, params.scope ?? "battlefield") * amount;
    };

    return {
        trigger: null,
        modifyAttack: bonusFor("attack"),
        modifyHealth: bonusFor("health"),
    };
}

// Registro de bonos de una criatura, separado por origen.
//   permanent: mejoras que se quedan en la carta (copyBoostOnEnter)
//   aura:      mejoras que dependen de otra criatura (allyAura)
// Para un tipo nuevo de bono, añade aquí otro cubo.
export function getBonuses(creature) {

    creature.bonuses ??= {
        permanent: { attack: 0, health: 0 },
        aura:      { attack: 0, health: 0 }
    };

    creature.bonuses.temporary ??= { attack: 0, health: 0 };

    return creature.bonuses;
}

// Ataque extra que dura solo el combate actual.
export const getTemporaryAttack = (creature) =>
    creature.bonuses?.temporary?.attack ?? 0;

// Al terminar el combate, las mejoras temporales se van.
export function clearTemporaryBonuses(creature) {
    if (creature.bonuses?.temporary) {
        creature.bonuses.temporary = { attack: 0, health: 0 };
    }
}

// Al terminar el combate, las mejoras temporales se van.
// Devuelve los cambios aplicados (o null si no había nada).
export function expireTemporaryBonuses(creature) {

    const temporary = creature.bonuses?.temporary;

    if (!temporary || (!temporary.attack && !temporary.health)) {
        return null;
    }

    const changes = {};

    if (temporary.attack) {
        changes.attack = -temporary.attack;
    }

    if (temporary.health) {

        const before = Number(creature.health);
        const floor = healthFloor(creature, getBonuses(creature).aura.health);

        // Si ya estaba en el piso (o por debajo), no cambia.
        const after = before <= floor
            ? before
            : Math.max(before - temporary.health, floor);

        creature.health = after;

        if (after !== before) {
            changes.health = after - before;
        }
    }

    creature.bonuses.temporary = { attack: 0, health: 0 };

    return Object.keys(changes).length > 0 ? changes : null;
}

// Salud máxima que puede conservar una criatura cuando pierde bonos de aura:
// su base + las mejoras permanentes + lo que le siga dando el aura.
function healthCap(creature, auraHealth) {
    return (creature.baseHealth ?? Number(creature.health))
        + getBonuses(creature).permanent.health
        + auraHealth;
}

// Salud mínima a la que puede bajar una criatura al perder bonos de aura:
// su base + las mejoras permanentes + lo que le siga dando el aura.
function healthFloor(creature, auraHealth) {
    return (creature.baseHealth ?? Number(creature.health))
        + getBonuses(creature).permanent.health
        + auraHealth;
}

// EVENTO: al entrar una criatura al tablero, TODAS las copias de su nombre
// (las que ya estaban y la nueva) ganan estadísticas guardadas en la carta.
// params: { attack?, health?, name? }
function copyBoostOnEnterTemplate() {
    return {
        trigger: "onEnterBoard",

        run({ owner, creature }, params) {

            const name = params.name ?? creature.name;

            // Copias que ya estaban (en cualquier zona del tablero).
            const others = [...owner.battlefield, ...owner.productionZone]
                .filter(card => card && card !== creature && card.name === name);

            if (others.length === 0) {
                return null;
            }

            const events = [];

            // Sube las estadísticas de una carta "times" veces el bono.
            const boost = (target, times) => {

                const changes = {};

                for (const stat of ["attack", "health"]) {

                    const amount = (params[stat] ?? 0) * times;

                    if (!amount) {
                        continue;
                    }

                    target[stat] = Number(target[stat]) + amount;
                    getBonuses(target).permanent[stat] += amount;
                    changes[stat] = amount;
                }

                events.push({
                    type: "stats",
                    trigger: "onEnterBoard",
                    playerId: owner.id,
                    creature: target,
                    changes
                });
            };

            others.forEach(card => boost(card, 1));   // cada copia previa: +1
            boost(creature, others.length);           // la nueva: +1 por copia previa

            return events;   // varias criaturas cambian, así que devuelve una lista
        }
    };
}

// AURA: mientras esta criatura esté en la zona indicada, las aliadas
// cuyo nombre esté en "targets" reciben el bono.
// params: { zone, targets: [nombres], attack?, health? }
function allyAuraTemplate() {
    return {
        trigger: null,

        // ¿Cuánto aporta esta criatura (creature) a la aliada "target"?
        aura({ creature, target }, params) {

            if (creature.boardZone !== params.zone) {
                return null;
            }

            if (params.targets === "allies") {

                // Todas las aliadas menos ella misma.
                if (target === creature) {
                    return null;
                }

            } else if (!params.targets.includes(target.name)) {
                return null;
            }

            return { attack: params.attack ?? 0, health: params.health ?? 0 };
        }
    };
}

// Aplica estadísticas a una carta.
// temporary: solo dura el combate (por ahora únicamente Ataque).
// Aplica estadísticas a una carta. temporary: solo dura el combate.
function boostCreature(target, stats, temporary = false) {

    const changes = {};

    for (const stat of ["attack", "health"]) {

        const amount = stats[stat] ?? 0;

        if (!amount) {
            continue;
        }

        if (temporary) {

            getBonuses(target).temporary[stat] += amount;

            // El Ataque temporal lo suma effectiveAttack; la Salud sí se guarda
            // en la carta para que pueda absorber daño.
            if (stat === "health") {
                target.health = Number(target.health) + amount;
            }

        } else {

            target[stat] = Number(target[stat]) + amount;
            getBonuses(target).permanent[stat] += amount;
        }

        changes[stat] = amount;
    }

    return changes;
}

// EVENTO: (opcionalmente paga un costo y) mejora estadísticas.
// params: {
//   cost?: { recurso: cantidad },
//   stats: { attack?, health? },
//   temporary?: true,
//   targets: "self" | "allies",
//   targetZone?, includeSelf?, targetDiet?   (solo con "allies")
//   zone?: zona en la que debe estar la criatura
//   condition?: nombre o lista de nombres de condiciones
// }
function costBoostTemplate(trigger) {
    return {
        trigger,

        run(ctx, params) {

            const { owner, creature, victim } = ctx;

            if (Number(creature.health) <= 0) {
                return null;
            }

            if (params.zone && creature.boardZone !== params.zone) {
                return null;
            }

            if (!conditionMet(params.condition, ctx)) {
                return null;
            }

            const board = [...owner.battlefield, ...owner.productionZone].filter(Boolean);

            // "survives": la portadora debe seguir en el tablero (por ejemplo, al derrotar).
            if (params.survives && !board.includes(creature)) {
                return null;
            }

            const targets = params.targets === "allies"
                ? board.filter(card =>
                    (params.includeSelf || card !== creature) &&
                    Number(card.health) > 0 &&
                    (!params.targetZone || params.targetZone === "any" || card.boardZone === params.targetZone) &&
                    (params.targetDiet === undefined || card.diet === params.targetDiet) &&
                    (params.targetType === undefined || card.type === params.targetType)
                )
                : [creature];

            if (targets.length === 0) {
                return null;
            }

            // Sin recursos suficientes no se activa ni se gasta nada.
            if (params.cost && !spendResources(owner, params.cost)) {
                return null;
            }

            const events = params.cost
                ? [{
                    type: "spend",
                    trigger,
                    playerId: owner.id,
                    creature,
                    source: creature,
                    victim,
                    spent: Object.entries(params.cost).map(([resource, amount]) => ({ resource, amount }))
                }]
                : [];

            for (const target of targets) {

                const changes = boostCreature(target, params.stats, params.temporary);

                if (Object.keys(changes).length === 0) {
                    continue;
                }

                events.push({
                    type: "stats",
                    trigger,
                    playerId: owner.id,
                    creature: target,
                    source: creature,
                    victim,
                    temporary: Boolean(params.temporary),
                    changes
                });
            }

            // Las aliadas pueden reaccionar al gasto de recursos.
            if (params.cost) {

                for (const ally of board) {

                    if (ally === creature) {
                        continue;
                    }

                    const reactions = triggerAbilities(ally, "onAllySpend", {
                        owner,
                        spender: creature,
                        spent: params.cost
                    });

                    events.push(...reactions.map(event => ({ ...event, trigger, source: creature })));
                }
            }

            return events;
        }
    };
}

// REACCIÓN: cuando una aliada gasta cierto recurso, la mejora.
// params: { resource, stats: { attack?, health? } }
function rewardAllySpendTemplate() {
    return {
        trigger: "onAllySpend",

        run({ owner, creature, spender, spent }, params) {

            // Excepto quien tiene la habilidad.
            if (creature === spender || Number(creature.health) <= 0) {
                return null;
            }

            if (!(spent[params.resource] > 0)) {
                return null;
            }

            const changes = boostCreature(spender, params.stats);

            if (Object.keys(changes).length === 0) {
                return null;
            }

            return {
                type: "stats",
                playerId: owner.id,
                creature: spender,
                changes
            };
        }
    };
}

// PASIVA: "Si es la criatura de mayor Rareza en el Campo de Batalla, +X Ataque."
// params: { attack, strict? }   strict: true = debe ser la única con esa Rareza
function rarityLeaderTemplate() {
    return {
        trigger: null,

        modifyAttack({ owner, creature }, params) {

            if (creature.boardZone !== "battlefield") {
                return 0;
            }

            const rivals = owner.battlefield.filter(card =>
                card && card !== creature && Number(card.health) > 0
            );

            const isLeader = rivals.every(card =>
                params.strict
                    ? card.rarity < creature.rarity
                    : card.rarity <= creature.rarity
            );

            return isLeader ? params.attack : 0;
        }
    };
}

// PASIVA: cuando la atacan, devuelve daño fijo al agresor.
// params: { amount }
function reflectDamageTemplate() {
    return {
        trigger: null,
        modifyReflectDamage: (ctx, params) => params.amount
    };
}

// EVENTO: evita que la criatura sea enviada al Cementerio (una sola vez).
// params: { health? }  Salud con la que se queda (por defecto 1).
function preventDeathTemplate() {
    return {
        trigger: "onWouldDie",

        run({ owner, creature }, params) {

            if (creature.deathPrevented) {
                return null;
            }

            creature.deathPrevented = true;
            creature.health = params.health ?? 1;

            return {
                type: "saved",
                trigger: "onWouldDie",
                playerId: owner.id,
                creature,
                health: creature.health
            };
        }
    };
}

const BASIC_RESOURCES = ["wood", "stone", "hide", "metal", "polymer", "berry", "meat", "egg"];

// EVENTO: cada N rondas produce recursos extra al entregar la producción.
// params: { resource, amount, every }
function periodicProductionTemplate() {
    return {
        trigger: "onProduction",

        run({ owner, creature }, params) {

            // Contador propio de la carta (se reinicia al ir al Cementerio).
            creature.productionTicks = (creature.productionTicks ?? 0) + 1;

            if (creature.productionTicks % (params.every ?? 1) !== 0) {
                return null;
            }

            const gains = grantResources(owner, [
                { resource: params.resource, amount: params.amount }
            ]);

            if (gains.length === 0) {
                return null;
            }

            return { type: "production", trigger: "onProduction", playerId: owner.id, creature, gains };
        }
    };
}

// EVENTO: al golpear, roba recursos del más abundante del rival.
// params: { amount }
function stealResourceTemplate() {
    return {
        trigger: "onHit",

        run({ gameState, owner, creature }, params) {

            const enemy = gameState.players.find(player => player !== owner);

            if (!enemy) {
                return null;
            }

            // El más abundante (en empate, el primero del orden).
            let top = null;

            for (const resource of BASIC_RESOURCES) {

                const amount = enemy.resources[resource] ?? 0;

                if (amount > 0 && (!top || amount > top.amount)) {
                    top = { resource, amount };
                }
            }

            if (!top) {
                return null;
            }

            // addResource respeta el límite: solo se quita al rival lo que cupo.
            const { amountAdded } = addResource(owner, top.resource, Math.min(params.amount, top.amount));

            if (!amountAdded) {
                return null;
            }

            enemy.resources[top.resource] -= amountAdded;

            return {
                type: "production",      // el escenario ya sabe mostrarlo
                trigger: "onHit",
                playerId: owner.id,
                creature,
                stolenFrom: enemy.id,
                gains: [{ resource: top.resource, amount: amountAdded }]
            };
        }
    };
}

// PASIVA: ignora el Campo de Batalla enemigo al atacar.
function ignoreBattlefieldTemplate() {
    return { trigger: null, modifyIgnoreBattlefield: () => 1 };
}

// ACTIVA: el jugador la usa. La parte de "mandar al aliado al Cementerio" la hace
// sacrificeAlly() en setupGame.js; esta plantilla solo da la mejora a la portadora.
// params: { stats: { attack?, health? } }   ctx: { owner, target }
function sacrificeAllyTemplate() {
    return {
        trigger: "onActivate",

        run({ owner, creature }, params) {

            if (Number(creature.health) <= 0) {
                return null;
            }

            const changes = boostCreature(creature, params.stats);

            if (Object.keys(changes).length === 0) {
                return null;
            }

            return { type: "stats", trigger: "onActivate", playerId: owner.id, creature, changes };
        }
    };
}

// Carril (índice) que ocupa una criatura en su zona, o -1 si no está en el tablero.
function laneOf(owner, creature) {

    const inBattlefield = owner.battlefield.indexOf(creature);

    return inBattlefield !== -1
        ? inBattlefield
        : owner.productionZone.indexOf(creature);
}

// Intercambia las dos criaturas de un carril: battlefield[lane] <-> productionZone[lane].
// "moved" evita que una criatura cambie de zona dos veces en la misma ronda.
function swapLane(player, lane, moved) {

    const front = player.battlefield[lane];
    const back = player.productionZone[lane];

    if (!front || !back || moved.has(front) || moved.has(back)) {
        return null;
    }

    // Las que ya van a caer no se mueven.
    if (Number(front.health) <= 0 || Number(back.health) <= 0) {
        return null;
    }

    player.battlefield[lane] = back;
    player.productionZone[lane] = front;

    back.boardZone = "battlefield";
    front.boardZone = "productionZone";

    // Cambiaron de zona: reinician su contador de rondas. Va en -1 porque
    // resolveRoundEndEffects les suma 1 al final de esta misma ronda.
    back.roundsInZone = -1;
    front.roundsInZone = -1;

    moved.add(front);
    moved.add(back);

    // front = la que ahora está en Producción; back = la que ahora está en Batalla.
    return { playerId: player.id, lane, nowInBattlefield: back, nowInProduction: front };
}

// EVENTO: al terminar la ronda, intercambia posiciones en su carril.
// params: { ally?: true, enemy?: true }
function laneSwapTemplate() {
    return {
        trigger: "onRoundEnd",

        run({ gameState, owner, creature, moved }, params) {

            const lane = laneOf(owner, creature);

            if (lane === -1 || Number(creature.health) <= 0) {
                return null;
            }

            const swaps = [];

            if (params.ally) {
                swaps.push(swapLane(owner, lane, moved));
            }

            if (params.enemy) {
                const enemy = gameState.players.find(player => player !== owner);

                // Mismo emparejamiento que el combate: 0 con 2, 1 con 1, 2 con 0.
                swaps.push(swapLane(enemy, 2 - lane, moved));
            }

            const done = swaps.filter(Boolean);

            if (done.length === 0) {
                return null;
            }

            const events = [{
                type: "swap",
                trigger: "onRoundEnd",
                playerId: owner.id,
                creature,
                swaps: done
            }];

            // Cambiaron de zona: las auras (Megaraptor, Shastasaurus) se recalculan.
            for (const playerId of new Set(done.map(swap => swap.playerId))) {
                const player = gameState.players.find(p => p.id === playerId);
                events.push(...refreshAuras(player, creature));
            }

            return events;
        }
    };
}

const TEMPLATES = {
    productionOnKill:   productionTemplate("onKill"),
    productionOnHit:    productionTemplate("onHit"),
    attackPerCopy:      attackPerCopyTemplate(),
    growthPerRound:     growthPerRoundTemplate(),
    healthPerRound:     healthPerRoundTemplate(),
    damageDealt:        damageDealtTemplate(),
    damageTaken:        damageTakenTemplate(),
    allyFlatReduction:  allyFlatReductionTemplate(),
    perCopy: perCopyTemplate(),
    copyBoostOnEnter: copyBoostOnEnterTemplate(),
    productionOnDeath: productionTemplate("onDeath"),
    allyAura: allyAuraTemplate(),
    laneSwap: laneSwapTemplate(),
    boostBeforeAttack: costBoostTemplate("onBeforeAttack"),
    boostOnRoundEnd:   costBoostTemplate("onRoundEnd"),
    boostOnCombatStart: costBoostTemplate("onCombatStart"),
    rewardAllySpend:    rewardAllySpendTemplate(),
    rarityLeader:  rarityLeaderTemplate(),
    reflectDamage: reflectDamageTemplate(),
    preventDeath:  preventDeathTemplate(),
    boostOnEnterBoard:  costBoostTemplate("onEnterBoard"),
    periodicProduction: periodicProductionTemplate(),
    stealResource:      stealResourceTemplate(),
    ignoreBattlefield:  ignoreBattlefieldTemplate(),
    sacrificeAlly:      sacrificeAllyTemplate(),
    boostOnKill:           costBoostTemplate("onKill"),
    boostOnDeath:          costBoostTemplate("onDeath"),
    productionOnEnterBoard: productionTemplate("onEnterBoard"),
    statusOnHit:    statusTemplate("onHit"),
    statusOnHitBy:  statusTemplate("onHitBy"),
    statusImmunity: statusImmunityTemplate(),
    statusOnKilledBy: statusTemplate("onKilledBy"),
};

// ---------------------------------------------------------
// 2. ASIGNACIÓN: ID de la criatura (columna ID del CSV)
//    -> lista de habilidades con sus parámetros.
// ---------------------------------------------------------
const CREATURE_ABILITIES = {
//   1: [{ template: "growthPerRound", params: { stat: "production", zone: "productionZone", amount: 1 } }],
  0: [{ template: "productionOnDeath", params: { resource: "meat", amount: 2 } }],                                        // Dodo
  1: [{ template: "productionOnDeath", params: { resource: "hide", amount: 2, secondResource: "meat", secondAmount: 1 } }], // Ovis
  2: [{ template: "statusOnHit", params: { status: "poison", amount: 1 } }],
  3: [{ template: "periodicProduction", params: { resource: "metal", amount: 1, every: 2 } }],
  5: [{ template: "healthPerRound", params: { zone: "any", amount: -1 } }],
  8: [{ template: "copyBoostOnEnter", params: { attack: 1, health: 1 } }],
  9: [{ template: "productionOnHit", params: { resource: "meat",  amount: 1, secondResource: "berry", secondAmount: 1 } }],
  10: [{ template: "productionOnKill", params: { resource: "meat",  amount: 2 } }], // Utahraptor
  12: [{ template: "sacrificeAlly", params: { stats: { attack: 2, health: 1 } } }],
  13: [{ template: "productionOnKill", params: { resource: "metal", amount: 2 } }], // Ankylosaurus
  14: [{ template: "boostOnEnterBoard", params: { targets: "allies", targetZone: "productionZone", stats: { health: 1 } } }],
  15: [{ template: "damageDealt",  params: { percent: 50,  condition: "lowerRarity" } }],
  16: [{ template: "preventDeath", params: { health: 1 } }],
  17: [{ template: "statusOnKilledBy", params: { status: "freeze" } }],
  18: [{ template: "productionOnHit", params: { resource: "wood",  amount: 2, secondResource: "berry", secondAmount: 1 } }],
  19: [{ template: "statusOnHit", params: { status: "stun", chance: 0.5, guaranteed: "isAquatic" } }],
  20: [{ template: "preventDeath", params: { health: 1 } }],
  21: [{ template: "ignoreBattlefield", params: {} }],
  23: [{ template: "stealResource", params: { amount: 2 } }],
  24: [{ template: "statusOnHit", params: { status: "stun", condition: "lowerRarity" } }],
  25: [{ template: "copyBoostOnEnter", params: { attack: 2, health: 0 } }],   // Hyaenodon
  27: [{ template: "copyBoostOnEnter", params: { attack: 2, health: 1 } }],   // Direwolf
  28: [{ template: "rewardAllySpend", params: { resource: "egg", stats: { attack: 1, health: 1 } } }],   // Oviraptor
  29: [{ template: "damageTaken",  params: { percent: 10 } }],
  30: [{ template: "boostBeforeAttack", params: { cost: { egg: 1 }, condition: "willFight", targets: "self", stats: { attack: 1, health: 2 } } }],
  31: [{ template: "damageDealt",  params: { percent: 50,  condition: "isAquatic" } }],
  32: [{ template: "boostOnRoundEnd", params: { cost: { meat: 3 }, zone: "battlefield", targets: "allies", targetZone: "battlefield", includeSelf: true, stats: { health: 2 } } }],
  33: [{ template: "boostBeforeAttack", params: { cost: { egg: 1 }, condition: "willAttack", targets: "self", temporary: true, stats: { attack: 4 } } }],
  34: [{ template: "productionOnDeath", params: { resource: "polymer", amount: 3 } }],
  35: [{ template: "copyBoostOnEnter", params: { attack: 3, health: 2 } }], // Allosaurus
  36: [{ template: "allyFlatReduction", params: { zone: "battlefield", amount: 2 } }],
  37: [{ template: "growthPerRound", params: { stat: "attack", zone: "battlefield", amount: 2 } }],
  38: [{ template: "reflectDamage", params: { amount: 2 } }],
  39: [{ template: "productionOnDeath", params: { resource: "hide", amount: 5, secondResource: "meat", secondAmount: 4 } }],
  40: [{ template: "healthPerRound", params: { zone: "productionZone", amount: 1 } }],
  41: [{ template: "damageTaken",  params: { percent: 50,  condition: "inProductionZone" }}],
  42: [{ template: "boostOnCombatStart", params: { cost: { egg: 3 }, targets: "allies", targetDiet: 3, stats: { attack: 2, health: 3 } } }],   // Gigantoraptor
  44: [{ template: "healthPerRound", params: { zone: "any", amount: -3 } }],
  46: [{ template: "rarityLeader", params: { attack: 6 } }],
  47: [{ template: "damageDealt",  params: { percent: 50,  condition: "sameRarity" } }],
  48: [{ template: "allyAura", params: { zone: "battlefield", targets: "allies", attack: 3, health: 1 } }],
  49: [{ template: "damageTaken",  params: { percent: 25,  condition: "isHerbivore" } }],
  50: [{ template: "boostOnKill", params: { survives: true, targets: "self", stats: { attack: 3, health: 2 } } }],
  51: [{ template: "statusOnHit", params: { status: "burn", amount: 3 } }],
  52: [{ template: "productionOnHit", params: { resource: "meat",  amount: 3, secondResource: "hide", secondAmount: 2 } }],
  53: [{ template: "productionOnEnterBoard", params: { resource: "metal", amount: 1 } }],
  54: [{ template: "boostOnDeath", params: { targets: "allies", targetZone: "any", targetType: "Aéreo", stats: { health: 3 } } }],
  55: [{ template: "boostOnEnterBoard", params: { targets: "allies", targetZone: "any", targetType: "Aéreo", stats: { attack: 2 } } }],
  56: [{ template: "damageDealt",  params: { percent: 250, condition: "isAquatic" } }],
  57: [{ template: "statusOnHit", params: { status: "poison", amount: 3, bonus: { condition: "isTerrestrial", multiplier: 2 } } }],
  58: [{ template: "allyAura", params: { zone: "battlefield", targets: ["Utahraptor", "Microraptor", "Oviraptor", "Gigantoraptor"], attack: 2, health: 2 } }], // Megaraptor
  59: [{ template: "allyAura", params: { zone: "battlefield", targets: ["Ichthyosaurus"], attack: 3, health: 3 } }],                           // Shastasaurus
  60: [{ template: "laneSwap", params: { enemy: true } }],
  61: [{ template: "laneSwap", params: { ally: true } }],
  62: [{ template: "laneSwap", params: { ally: true, enemy: true } }],
  63: [{ template: "damageDealt",  params: { percent: 100, condition: "isDesert" } }],
  64: [{ template: "boostBeforeAttack", params: { condition: ["evenRound", "willAttack"], targets: "self", temporary: true, stats: { attack: 3, health: 2 } } }],
  65: [{ template: "statusOnHitBy", params: { status: "poison", amount: 3 } }],
  67: [{ template: "statusImmunity", params: { zone: "battlefield", statuses: ["burn", "freeze"] } }],

  //Ejemplos de Status
  //  99: [{ template: "statusOnHit", params: { status: "burn", amount: 3 } }],   // "Aplica 3 Quemadura al objetivo"
  //  98: [{ template: "statusOnHit", params: { status: "stun" } }],
};

// ---------------------------------------------------------
// 3. DISPARADOR: ejecuta las habilidades de una criatura
//    que correspondan al evento indicado.
// ---------------------------------------------------------
export function triggerAbilities(creature, trigger, ctx) {

    const events = [];

    for (const ability of CREATURE_ABILITIES[creature.abilityID] ?? []) {

        const template = TEMPLATES[ability.template];

        if (!template || template.trigger !== trigger) {
            continue;
        }

        const event = template.run({ ...ctx, creature }, ability.params);

        if (event) {
            events.push(...[event].flat());   // acepta un evento o una lista
        }
    }

    return events;
}

// Suma lo que aportan las habilidades pasivas de una criatura para un gancho.
function sumPassiveHook(creature, hook, ctx) {

    let total = 0;

    for (const ability of CREATURE_ABILITIES[creature.abilityID] ?? []) {

        const template = TEMPLATES[ability.template];

        if (template?.[hook]) {
            total += template[hook]({ ...ctx, creature }, ability.params);
        }
    }

    return total;
}

// Suma lo que aportan las auras de "source" sobre "target".
function getAuraBonus(source, target, owner) {

    const total = { attack: 0, health: 0 };

    for (const ability of CREATURE_ABILITIES[source.abilityID] ?? []) {

        const bonus = TEMPLATES[ability.template]?.aura?.(
            { creature: source, target, owner },
            ability.params
        );

        if (bonus) {
            total.attack += bonus.attack;
            total.health += bonus.health;
        }
    }

    return total;
}

// Recalcula las auras del tablero de un jugador y aplica solo la diferencia.
// "cause" es la criatura que provocó el cambio (por ejemplo, la que cayó).
export function refreshAuras(owner, cause = null) {

    const events = [];
    const board = [...owner.battlefield, ...owner.productionZone].filter(Boolean);

    for (const target of board) {

        // Las que ya van a caer no se tocan.
        if (Number(target.health) <= 0) {
            continue;
        }

        // Lo que debería tener según las criaturas que hay ahora en el tablero.
        const desired = { attack: 0, health: 0 };

        for (const source of board) {
            const bonus = getAuraBonus(source, target, owner);
            desired.attack += bonus.attack;
            desired.health += bonus.health;
        }

        // Lo que ya tiene aplicado de antes.
        // Lo que ya tiene aplicado de antes.
        const bonuses = getBonuses(target);
        const applied = bonuses.aura;

        const deltaAttack = desired.attack - applied.attack;
        const deltaHealth = desired.health - applied.health;

        if (!deltaAttack && !deltaHealth) {
            continue;
        }

        const changes = {};

        if (deltaAttack) {
            target.attack = Number(target.attack) + deltaAttack;
            changes.attack = deltaAttack;
        }

        if (deltaHealth) {

            const before = Number(target.health);

            // Sube: gana el bono completo. Baja: se resta lo que daba el aura,
            // sin bajar del piso; si ya estaba en el piso o por debajo, no cambia.
            const floor = healthFloor(target, desired.health);

            const after = deltaHealth > 0
                ? before + deltaHealth
                : before <= floor
                    ? before
                    : Math.max(before + deltaHealth, floor);   // deltaHealth es negativo

            target.health = after;

            if (after !== before) {
                changes.health = after - before;
            }
        }

        bonuses.aura = desired;

        if (Object.keys(changes).length > 0) {
            events.push({
                type: "stats",
                trigger: "aura",
                playerId: owner.id,
                creature: target,
                cause,
                changes
            });
        }
    }

    return events;
}

export const getAttackBonus = (creature, ctx) =>
    sumPassiveHook(creature, "modifyAttack", ctx);

export const getHealthBonus = (creature, ctx) =>
    sumPassiveHook(creature, "modifyHealth", ctx);

export const getProductionBonus = (creature, ctx) =>
    sumPassiveHook(creature, "modifyProduction", ctx);

export const getDamageDealtPercent = (creature, ctx) =>
    sumPassiveHook(creature, "modifyDamageDealt", ctx);

export const getDamageTakenPercent = (creature, ctx) =>
    sumPassiveHook(creature, "modifyDamageTaken", ctx);

export const getAllyFlatReduction = (creature, ctx) =>
    sumPassiveHook(creature, "modifyAllyDamageFlat", ctx);

export const getReflectDamage = (creature, ctx) =>
    sumPassiveHook(creature, "modifyReflectDamage", ctx);

export const ignoresBattlefield = (creature, ctx) =>
    sumPassiveHook(creature, "modifyIgnoreBattlefield", ctx) > 0;

export const hasAbilityTemplate = (creature, name) =>
    (CREATURE_ABILITIES[creature.abilityID] ?? []).some(ability => ability.template === name);