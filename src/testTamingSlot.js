import { loadCraftingData } from "./tools/loadCraftingData.js";
import { createPlayer } from "./game/player.js";
import {
    equipTamingTool,
    removeTamingTool
} from "./game/tamingSlot.js";

async function main() {
    const craftingItems = await loadCraftingData();
    const player = createPlayer(1);

    const club = craftingItems.find(item => item.name === "Garrote");
    const arrow = craftingItems.find(
        item => item.name === "Flecha Tranquilizante"
    );

    console.log(equipTamingTool(player, club));
    console.log("Ranura equipada:", player.tamingSlot);

    // Debe fallar porque las flechas tienen Tipo 2.
    console.log(equipTamingTool(player, arrow));

    console.log(removeTamingTool(player));
    console.log("Ranura después de retirar:", player.tamingSlot);
}

main();