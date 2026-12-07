export function setCreature(
    newName,
    newHealth,
    newAttack,
    newTorpor,
    newRarity,
    newType,
    newHabitat,
    newDiet,
    newProduction,
    newAbilityText,
    newAbilityID
) {
    const creature = {
        name: newName,
        health: newHealth,
        attack: newAttack,
        torpor: newTorpor,
        rarity: newRarity,
        type: newType,
        habitat: newHabitat,
        diet: newDiet,
        production: newProduction,
        abilityText: newAbilityText,
        abilityID: newAbilityID,
        firstTurn: 0,
    };

    return creature;
}
