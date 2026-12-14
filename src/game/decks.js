import { generateDeck, searchForDeck } from "./generateDeck";

// Mazos que el jugador puede preseleccionar en el lobby online.
// Para añadir uno: agrega su id aquí, en server/deckIds.js y en buildDeck.
export const DECK_OPTIONS = [
    { id: "procedural", name: "Procedural" },
    { id: "flyers", name: "Voladores" },
];

// Construye el mazo de un jugador según el id elegido.
// Un id desconocido usa el procedural (nunca deja la partida sin mazo).
export function buildDeck(deckId, creatures) {

    switch (deckId) {

        // case "mi-mazo": return buildMiMazo(creatures);

        case "procedural":
        default:
            return generateDeck(creatures);
        
        case "flyers":
            const deckNames = ["Archaeopteryx", "Dodo", "Ovis", "Phiomia", "Utahraptor", "Compsognathus", "Ichthyornis", "Dimorphodon", "Pteranodon", "Gallimimus", "Kairuku", "Microraptor", "Pelagornis", "Hesperornis", "Argentavis", "Fasolasuchus", "Therizinosaurus", "Yutyrannus"];
            return searchForDeck(creatures, deckNames);
    }
}