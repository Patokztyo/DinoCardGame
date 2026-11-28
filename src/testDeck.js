import { loadCreatures } from "./creatures/loadCreatures.js";
import { generateDeck } from "./game/generateDeck.js";

async function main() {
    const creatures = await loadCreatures();

    const deck1 = generateDeck(creatures);
    const deck2 = generateDeck(creatures);

    console.log("Mazo 1:", deck1.map(creature => creature.name));
    console.log("Mazo 2:", deck2.map(creature => creature.name));

    console.log("Cantidad de cartas en el mazo 1:", deck1.length);
    console.log("Cantidad de cartas en el mazo 2:", deck2.length);
}

main();