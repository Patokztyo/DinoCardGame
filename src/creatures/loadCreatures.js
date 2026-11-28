import Papa from "papaparse";
import { setCreature } from "./baseCreature.js";

export async function loadCreatures() {

    // 1. Leer el archivo CSV
    const response = await fetch(
        "/src/creatures/creatureData.csv"
    );

    if (!response.ok) {
        throw new Error("No se pudo cargar creatureData.csv");
    }

    const csvText = await response.text();

    // 2. Convertir el CSV en filas de datos
    const result = Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: false,
    });

    // 3. Crear un objeto por cada fila
    const creatures = result.data.map(row => {

        // Los 8 valores de producción
        const production = [
            "Madera",
            "Piedra",
            "Piel",
            "Metal",
            "Polimero",
            "Baya",
            "Carne",
            "Huevo"
        ].map(resource => Number(row[resource]));

        // Crear la criatura utilizando tus datos
        return setCreature(
            row["Nombre"],
            Number(row["Salud"]),
            Number(row["Ataque"]),
            Number(row["Dormir"]),
            Number(row["Rareza"]),
            Number(row["Dieta"]),
            production,
            row["Habilidad"]
        );
    });

    return creatures;
}
