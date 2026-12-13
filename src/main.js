import Phaser from "phaser";
import { GameScene } from "./game/scenes/gameScene";
import { MenuScene } from "./game/scenes/menuScene";
import { NameScene } from "./game/scenes/nameScene";
import { OnlineScene } from "./game/scenes/onlineScene";

const config = {
    type: Phaser.AUTO,

    width: 1600,
    height: 900,

    parent: "game-container",

    backgroundColor: "#171923",

    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },

    loader: {
        // En producción: "/NombreDelRepo". En local: "".
        baseURL: import.meta.env.BASE_URL.replace(/\/$/, "")
    },

    scene: [MenuScene, NameScene, OnlineScene, GameScene]
};

const game = new Phaser.Game(config);
