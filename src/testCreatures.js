import { loadCreatures } from "./creatures/loadCreatures.js";

async function main() {

    const creatures = await loadCreatures();

    console.log(creatures);

    // Mostrar la primera criatura
    console.log(creatures[0]);

    // Mostrar su nombre
    console.log(creatures[0].name);

    // Mostrar su producción de carne
    console.log(creatures[0].production[6]);
}

main();