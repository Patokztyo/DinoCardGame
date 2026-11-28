import { addToolToBelt } from "./toolbelt.js";

export function setupInitialToolbelt(player, craftingItems) {
    const stonePickaxe = craftingItems.find(
        item => item.name === "Pico de Piedra"
    );

    const stoneHatchet = craftingItems.find(
        item => item.name === "Hacha de Piedra"
    );

    if (!stonePickaxe || !stoneHatchet) {
        throw new Error(
            "No se encontraron el Pico o el Hacha de Piedra en craftingData.csv"
        );
    }

    const pickaxeResult = addToolToBelt(player, stonePickaxe);
    const hatchetResult = addToolToBelt(player, stoneHatchet);

    if (!pickaxeResult.success || !hatchetResult.success) {
        throw new Error("No se pudieron asignar las herramientas iniciales.");
    }
}