import Papa from "papaparse";
import { setCreature } from "./baseCreature.js";

export async function loadCreatures() {

    // 1. Leer el archivo CSV.
    const response = await fetch(
        `${import.meta.env.BASE_URL}creatures/creatureData.csv`
    );

    if (!response.ok) {
        throw new Error("No se pudo cargar creatureData.csv");
    }

    const csvText = await response.text();

    // 2. Convertir el CSV en filas de datos.
    const result = Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: false,

        // Eliminar espacios innecesarios de encabezados y valores.
        transformHeader: header => header.trim().replace(/^\uFEFF/, ""),
        transform: value => value.trim()
    });

    // 3. Comprobar que no existan errores de lectura.
    if (result.errors.length > 0) {
        throw new Error(
            `Error al leer creatureData.csv: ${result.errors[0].message}`
        );
    }

    // 4. Comprobar que existan las columnas necesarias.
    const requiredColumns = [
        "Nombre",
        "Rareza",
        "Dieta",
        "Salud",
        "Ataque",
        "Dormir",
        "Familia",
        "Tipo",
        "Hábitat",
        "Madera",
        "Piedra",
        "Piel",
        "Metal",
        "Polímero",
        "Baya",
        "Carne",
        "Huevo",
        "Habilidad",
        "ID"
    ];

    const availableColumns = result.meta.fields || [];

    const missingColumns = requiredColumns.filter(
        column => !availableColumns.includes(column)
    );

    if (missingColumns.length > 0) {
        throw new Error(
            `Faltan columnas en creatureData.csv: ${missingColumns.join(", ")}`
        );
    }

    // 5. Orden de los recursos de producción.
    const productionResources = [
        "Madera",
        "Piedra",
        "Piel",
        "Metal",
        "Polímero",
        "Baya",
        "Carne",
        "Huevo"
    ];

    // 6. Crear un objeto por cada fila.
    const creatures = result.data.map(row => {

        // Leer los 8 valores de producción.
        const production = productionResources.map(resource => {
            return Number(row[resource] || 0);
        });

        // Crear la criatura utilizando todos sus datos.
        return setCreature(
            row["Nombre"],
            Number(row["Salud"]),
            Number(row["Ataque"]),
            Number(row["Dormir"]),
            Number(row["Rareza"]),
            row["Tipo"],
            row["Hábitat"],
            row["Familia"],
            Number(row["Dieta"]),
            production,
            row["Habilidad"] || "",
            row["ID"]
        );
    });

    return creatures;
}
