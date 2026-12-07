const rarityDistribution = {
    0: 18,
    1: 10,
    2: 6,
    3: 4,
    4: 2
};

export function generateDeck(creatures) {
    const deck = [];

    for (const [rarity, amount] of Object.entries(rarityDistribution)) {

        // Obtener las especies que pertenecen a esta rareza.
        const creaturesOfRarity = creatures.filter(
            creature => creature.rarity === Number(rarity)
        );

        // Comprobar que exista al menos una especie de esa rareza.
        if (creaturesOfRarity.length === 0) {
            throw new Error(
                `No hay criaturas disponibles de rareza ${rarity}`
            );
        }

        // Elegir aleatoriamente tantas cartas como indique la distribución.
        for (let i = 0; i < amount; i++) {
            const randomIndex = Math.floor(
                Math.random() * creaturesOfRarity.length
            );

            const selectedCreature = creaturesOfRarity[randomIndex];

            deck.push({
                ...selectedCreature,
                production: [...selectedCreature.production]
            });
        }
    }

    // Barajar las 40 cartas generadas.
    shuffle(deck);

    return deck;
}

export function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const randomIndex = Math.floor(Math.random() * (i + 1));

        [array[i], array[randomIndex]] =
            [array[randomIndex], array[i]];
    }
}