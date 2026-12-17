import { random } from "./random.js";

const rarityDistribution = {
    0: 18, // Común
    1: 10, // Poco Común
    2: 6,  // Raro
    3: 4,  // Épico
    4: 2   // Legendario
};

const raritySpeciesLimit = {
    0: 6, // Común
    1: 5, // Poco Común
    2: 3, // Raro
    3: 2, // Épico
    4: 2  // Legendario
};

// const rarityDistribution = {
//     0: 20, // Común
//     1: 16, // Poco Común
//     2: 12,  // Raro
//     3: 8,  // Épico
//     4: 4   // Legendario
// };

// const raritySpeciesLimit = {
//     0: 5, // Común
//     1: 4, // Poco Común
//     2: 4, // Raro
//     3: 4, // Épico
//     4: 2  // Legendario
// };

const resourceNames = [
    "Madera",
    "Piedra",
    "Piel",
    "Metal",
    "Polímero",
    "Baya",
    "Carne",
    "Huevo"
];

// Criaturas que NO pueden aparecer en un mazo procedural
const BANNED_CREATURES = new Set([
    "Gigantophis Enroscado",
    "Compsognathus",
    "Gallimimus",
    "Dunkleosteus",
    "Plesiosaurus",
    "Moschops",
]);

const MAX_ATTEMPTS = 5000;

export function generateDeck(allCreatures) {
    // Quitar las criaturas prohibidas antes de hacer cualquier otra cosa.
    const creatures = allCreatures.filter(
        creature => !BANNED_CREATURES.has(creature.name)
    );

    for (const name of BANNED_CREATURES) {
        if (!allCreatures.some(creature => creature.name === name)) {
            console.warn(`BANNED_CREATURES: no existe ninguna criatura llamada "${name}".`);
        }
    }

    // Comprobar que existan criaturas productoras de todos los recursos.
    for (let i = 0; i < resourceNames.length; i++) {

        const hasProducer = creatures.some(
            creature => Number(creature.production?.[i] ?? 0) > 0
        );

        if (!hasProducer) {
            throw new Error(
                `No existen criaturas que produzcan ${resourceNames[i]}.`
            );
        }
    }

    // Intentar generar un mazo que cumpla todas las reglas.
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {

        const deck = [];

        for (const [rarity, amount] of Object.entries(rarityDistribution)) {

            // Obtener las especies de esta rareza.
            const creaturesOfRarity = creatures.filter(
                creature => creature.rarity === Number(rarity)
            );

            if (creaturesOfRarity.length === 0) {
                throw new Error(
                    `No hay criaturas disponibles de rareza ${rarity}.`
                );
            }

            // Mezclar las especies disponibles.
            shuffle(creaturesOfRarity);

            // Calcular la cantidad máxima de especies
            // que permite repartir las cartas equitativamente.
            const speciesCount = getSpeciesCount(
                amount,
                raritySpeciesLimit[rarity],
                creaturesOfRarity.length
            );

            // Seleccionar las especies aleatoriamente.
            const selectedSpecies = creaturesOfRarity.slice(
                0,
                speciesCount
            );

            // Calcular las cartas que recibirá cada especie.
            const cardsPerSpecies = amount / speciesCount;

            // Agregar las cartas al mazo.
            for (const creature of selectedSpecies) {

                for (let i = 0; i < cardsPerSpecies; i++) {

                    deck.push({
                        ...creature,
                        production: [...creature.production]
                    });
                }
            }
        }

        // Comprobar que el mazo tenga los ocho recursos.
        if (hasAllResources(deck)) {

            // Barajar las 40 cartas.
            shuffle(deck);

            return deck;
        }
    }

    throw new Error(
        `No se pudo generar un mazo con los ocho recursos ` +
        `después de ${MAX_ATTEMPTS} intentos.`
    );
}

// Comprobar que exista al menos una carta productora de cada recurso.
function hasAllResources(deck) {

    for (let resourceIndex = 0; resourceIndex < resourceNames.length; resourceIndex++) {

        const hasProducer = deck.some(
            creature =>
                Number(creature.production?.[resourceIndex] ?? 0) > 0
        );

        if (!hasProducer) {
            return false;
        }
    }

    return true;
}

// Calcular cuántas especies pueden seleccionarse
// manteniendo una distribución equitativa.
function getSpeciesCount(amount, limit, available) {

    const maxSpecies = Math.min(amount, limit, available);

    for (let count = maxSpecies; count >= 1; count--) {

        if (amount % count === 0) {
            return count;
        }
    }

    return 1;
}

export function searchForDeck (creatures, deckNames) {
    const deck = [];

    for(const creatureName of deckNames) {
        for(const creature of creatures) {
            if(creatureName === creature.name) {
                const cardsPerSpecies = rarityDistribution[creature.rarity] / raritySpeciesLimit[creature.rarity];
                for(let i = 0; i < cardsPerSpecies; i++) {
                    deck.push({
                        ...creature,
                        production: [...creature.production]
                    });
                }
            }
        }
    }

    shuffle(deck);

    return deck;
}

// Barajar un arreglo.
export function shuffle(array) {

    for (let i = array.length - 1; i > 0; i--) {

        const randomIndex = Math.floor(
            random() * (i + 1)
        );

        [array[i], array[randomIndex]] =
            [array[randomIndex], array[i]];
    }
}
