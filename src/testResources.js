import { createPlayer } from "./game/player.js";
import {
    addResource,
    spendResource,
    hasEnoughResources
} from "./game/resources.js";

const player = createPlayer(1);

console.log("Inventario inicial:", player.resources);

console.log(addResource(player, "tranquilizerArrow", 3));
console.log("Flechas actuales:", player.resources.tranquilizerArrow);

console.log(spendResource(player, "tranquilizerArrow", 1));
console.log("Flechas después de usar una:", player.resources.tranquilizerArrow);

console.log(
    hasEnoughResources(player, {
        wood: 1,
        stone: 1
    })
);