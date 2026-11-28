import { loadCraftingData } from "./tools/loadCraftingData.js";
import { createPlayer } from "./game/player.js";
import { setupInitialToolbelt } from "./game/setupToolbelt.js";
import { addToolToBelt, replaceToolInBelt } from "./game/toolbelt.js";

async function main() {
    const craftingItems = await loadCraftingData();

    const player = createPlayer(1);

    setupInitialToolbelt(player, craftingItems);

    console.log("Cinturón inicial:", player.toolbelt);

    const metalPickaxe = craftingItems.find(
        item => item.name === "Pico de Metal"
    );

    // Intentar agregar una herramienta al tercer espacio.
    console.log(addToolToBelt(player, metalPickaxe));
    console.log("Cinturón después de agregar:", player.toolbelt);

    // Reemplazar el Pico de Piedra del primer espacio.
    console.log(replaceToolInBelt(player, 0, metalPickaxe));
    console.log("Cinturón después de reemplazar:", player.toolbelt);
}

main();