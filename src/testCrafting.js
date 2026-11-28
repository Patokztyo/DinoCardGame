
import { loadCraftingData } from "./tools/loadCraftingData.js";

async function main() {

    const craftingItems = await loadCraftingData();

    console.log("Todos los objetos fabricables:");
    console.log(craftingItems);

    console.log("Primer objeto:");
    console.log(craftingItems[0]);

    console.log("Nombre del primer objeto:");
    console.log(craftingItems[0].name);

    console.log("Costo de madera del primer objeto:");
    console.log(craftingItems[0].cost.wood);

}

main();
