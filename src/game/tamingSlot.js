import { createToolInstance } from "./createToolInstance.js";

const TAMING_TOOL_TYPE = 1;

export function equipTamingTool(player, craftingItem) {
    if (craftingItem.type !== TAMING_TOOL_TYPE) {
        return {
            success: false,
            // message: `${craftingItem.name} no puede colocarse en el Espacio de Domesticación.`
        };
    }

    player.tamingSlot = createToolInstance(craftingItem);
    player.lastTamingItemName = craftingItem.name;

    return {
        success: true,
        // message: `${craftingItem.name} equipado en el Espacio de Domesticación.`
    };
}

export function removeTamingTool(player) {
    if (player.tamingSlot === null) {
        return {
            success: false,
            message: "El Espacio de Domesticación está vacío."
        };
    }

    const removedTool = player.tamingSlot;
    player.tamingSlot = null;

    return {
        success: true,
        item: removedTool,
        // message: `${removedTool.name} retirado del Espacio de Domesticación.`
    };
}