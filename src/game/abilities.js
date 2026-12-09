import { addResource } from "./resources";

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
    sameRarity:       ({ creature, other }) => other != null && other.rarity === creature.rarity,
    isAquatic:        ({ other }) => other != null && other.type === "Acuático",
    isHerbivore:      ({ other }) => other != null && other.diet === 0,
    inProductionZone: ({ creature }) => creature.boardZone === "productionZone",
};

// Sin condición (undefined) siempre se cumple.
const conditionMet = (name, ctx) => !name || Boolean(CONDITIONS[name]?.(ctx));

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

    return creature.bonuses;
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
            const others = [...owner.battlefield.filter(Boolean), ...owner.productionZone]
                .filter(card => card !== creature && card.name === name);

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

            if (!params.targets.includes(target.name)) {
                return null;
            }

            return { attack: params.attack ?? 0, health: params.health ?? 0 };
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
};

// ---------------------------------------------------------
// 2. ASIGNACIÓN: ID de la criatura (columna ID del CSV)
//    -> lista de habilidades con sus parámetros.
// ---------------------------------------------------------
const CREATURE_ABILITIES = {
//   1: [{ template: "growthPerRound", params: { stat: "production", zone: "productionZone", amount: 1 } }],
  0: [{ template: "productionOnDeath", params: { resource: "meat", amount: 2 } }],                                        // Dodo
  1: [{ template: "productionOnDeath", params: { resource: "hide", amount: 2, secondResource: "meat", secondAmount: 1 } }], // Ovis
  5: [{ template: "healthPerRound", params: { zone: "any", amount: -1 } }],
  8: [{ template: "copyBoostOnEnter", params: { attack: 1, health: 1 } }],
  9: [{ template: "productionOnHit", params: { resource: "meat",  amount: 1, secondResource: "berry", secondAmount: 1 } }],
  10: [{ template: "productionOnKill", params: { resource: "meat",  amount: 2 } }], // Utahraptor
  13: [{ template: "productionOnKill", params: { resource: "metal", amount: 2 } }], // Ankylosaurus
  15: [{ template: "damageDealt",  params: { percent: 50,  condition: "lowerRarity" } }],
  18: [{ template: "productionOnHit", params: { resource: "wood",  amount: 2, secondResource: "berry", secondAmount: 1 } }],
  29: [{ template: "damageTaken",  params: { percent: 10 } }],
  31: [{ template: "damageDealt",  params: { percent: 50,  condition: "isAquatic" } }],
  34: [{ template: "productionOnDeath", params: { resource: "polymer", amount: 3 } }],
  35: [{ template: "copyBoostOnEnter", params: { attack: 3, health: 2 } }], // Allosaurus
  36: [{ template: "allyFlatReduction", params: { zone: "battlefield", amount: 2 } }],
  37: [{ template: "growthPerRound", params: { stat: "attack", zone: "battlefield", amount: 2 } }],
  39: [{ template: "productionOnDeath", params: { resource: "hide", amount: 5, secondResource: "meat", secondAmount: 4 } }],
  41: [{ template: "damageTaken",  params: { percent: 50,  condition: "inProductionZone" }}],
  47: [{ template: "damageDealt",  params: { percent: 50,  condition: "sameRarity" } }],
  49: [{ template: "damageTaken",  params: { percent: 25,  condition: "isHerbivore" } }],
  56: [{ template: "damageDealt",  params: { percent: 250, condition: "isAquatic" } }],
  25: [{ template: "copyBoostOnEnter", params: { attack: 2, health: 0 } }],   // Hyaenodon
  27: [{ template: "copyBoostOnEnter", params: { attack: 2, health: 1 } }],   // Direwolf
  40: [{ template: "healthPerRound", params: { zone: "productionZone", amount: 1 } }],
  44: [{ template: "healthPerRound", params: { zone: "any", amount: -4 } }],
  52: [{ template: "productionOnHit", params: { resource: "meat",  amount: 3, secondResource: "hide", secondAmount: 2 } }],
  58: [{ template: "allyAura", params: { zone: "battlefield", targets: ["Utahraptor", "Microraptor", "Oviraptor"], attack: 2, health: 2 } }], // Megaraptor
  59: [{ template: "allyAura", params: { zone: "battlefield", targets: ["Ichthyosaurus"], attack: 3, health: 3 } }],                           // Shastasaurus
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
    const board = [...owner.battlefield.filter(Boolean), ...owner.productionZone];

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