export function createCraftingItem(
    name,
    cost,
    production,
    rarity,
    type,
    damage,
    quantity,
    durability,
    currentDurability,
    utility
) {
    const item = {
        name: name,
        cost: cost,
        production : production,
        rarity: rarity,
        type: type,
        damage: damage,
        quantity: quantity,
        durability: durability,
        currentDurability: currentDurability,
        utility: utility
    };

    return item;
}
