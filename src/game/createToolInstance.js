export function createToolInstance(craftingItem) {
    return {
        ...craftingItem,
        cost: { ...craftingItem.cost },
        remainingDurability: craftingItem.durability
    };
}