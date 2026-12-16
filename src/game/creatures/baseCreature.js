export function setCreature(
    newName,
    newHealth,
    newAttack,
    newTorpor,
    newRarity,
    newType,
    newHabitat,
    newFamily,
    newDiet,
    newProduction,
    newAbilityText,
    newAbilityID
) {
    const creature = {
        name: newName,
        health: newHealth,
        actualHealth: newHealth,
        attack: newAttack,
        actualAtttack: newAttack,
        torpor: newTorpor,
        rarity: newRarity,
        type: newType,
        habitat: newHabitat,
        family: newFamily,
        diet: newDiet,
        production: newProduction,
        abilityText: newAbilityText,
        abilityID: newAbilityID,
        firstTurn: 0,
    };

    return creature;
}
