import Phaser from "phaser";
import { GameScene } from "./game/scenes/gameScene";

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

    scene: [GameScene]
};

const game = new Phaser.Game(config);
