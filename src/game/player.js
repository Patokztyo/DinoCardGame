export function createPlayer(id) {
    return {
        id: id,
        health: 10,

        resources: {
            //Materiales
            wood: 5,
            stone: 5,
            hide: 5,
            metal: 0,
            polymer: 0,
            berry: 2,
            meat: 2,
            egg: 0,

            // Munición
            tranquilizerArrow: 0,
            tranquilizerDart: 0,

            // Consumibles
            medicine: 0,
            vegetableCake: 0,
            meatCake: 0,
        },

        deck: [],
        hand: [],

        battlefield: [],
        productionZone: [],
        graveyard: [],

        toolbelt: [],
        tamingSlot: null,

        hasAttackedThisTurn: false
    };
}