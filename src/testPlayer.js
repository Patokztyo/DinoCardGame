import { createPlayer } from "./game/player.js";

const player = createPlayer(0);

console.log(player);
console.log(player.resources.wood);
console.log(player.health);