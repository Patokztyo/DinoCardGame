export function setCreature(
    newName,
    newHealth,
    newAttack,
    newTorpor,
    newRarity,
    newDiet,
    newProduction,
    newAbilityText
) {
    let creature = {
        name: newName,
        health: newHealth,
        attack: newAttack,
        torpor: newTorpor,
        rarity: newRarity,
        diet: newDiet,
        production: newProduction,
        abilityText: newAbilityText,
        firstTurn: 0,
    };

    return creature;
}