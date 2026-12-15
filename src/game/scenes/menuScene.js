import Phaser from "phaser";

export class MenuScene extends Phaser.Scene {

    constructor() {
        super("MenuScene");
    }

    create() {

        this.cameras.main.setBackgroundColor("#171923");

        this.add.text(800, 260, "SELECCIONA MODO DE JUEGO", {
            fontSize: "56px",
            color: "#ffffff",
            fontStyle: "bold"
        }).setOrigin(0.5);

        this.createButton(800, 450, "LOCAL", () => {
            this.scene.start("NameScene");
        });

        this.createButton(800, 550, "ONLINE", () => {
            this.scene.start("OnlineScene");
        });
    }

    createButton(x, y, label, onClick, enabled = true) {

        const button = this.add.rectangle(
            x, y,
            420, 70,
            enabled ? 0x343b4c : 0x252a38
        ).setInteractive({ useHandCursor: true });

        this.add.text(x, y, label, {
            fontSize: "24px",
            color: enabled ? "#ffffff" : "#78839c",
            fontStyle: "bold"
        }).setOrigin(0.5);

        if (enabled) {
            button.on("pointerover", () => button.setFillStyle(0x4a5368));
            button.on("pointerout", () => button.setFillStyle(0x343b4c));
        }

        button.on("pointerdown", onClick);
    }

    showMessage(text) {

        this.message?.destroy();

        this.message = this.add.text(800, 660, text, {
            fontSize: "16px",
            color: "#facc15",
            backgroundColor: "#171923",
            padding: { x: 10, y: 6 }
        }).setOrigin(0.5);

        this.tweens.add({
            targets: this.message,
            alpha: 0,
            delay: 1500,
            duration: 500,
            onComplete: () => this.message?.destroy()
        });
    }
}