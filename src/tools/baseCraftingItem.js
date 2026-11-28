export function createCraftingItem(
    name,
    cost,
    type,
    quantity,
    durability,
    utility
) {
    const item = {
        name: name,
        cost: cost,
        type: type,
        quantity: quantity,
        durability: durability,
        utility: utility
    };

    return item;
}
