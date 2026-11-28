
import Papa from "papaparse";
import { createCraftingItem } from "./baseCraftingItem.js";

export async function loadCraftingData() {

    // Leer el archivo CSV.
    const response = await fetch("/src/tools/craftingData.csv");

    if (!response.ok) {
        throw new Error("No se pudo cargar craftingData.csv");
    }

    const csvText = await response.text();

    // Convertir el contenido CSV en filas de datos.
    const result = Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: false
    });

    // Columnas que representan los recursos.
    const resourceColumns = {
        Madera: "wood",
        Piedra: "stone",
        Piel: "hide",
        Metal: "metal",
        Polimero: "polymer",
        Baya: "berry",
        Carne: "meat",
        Huevo: "egg"
    };

    // Convertir cada fila en un objeto de fabricación.
    const craftingItems = result.data.map(row => {

        // Construir los costos del objeto.
        const cost = {};

        for (const [column, resource] of Object.entries(resourceColumns)) {
            const value = row[column];

            cost[resource] =
                value === "" || value == null
                    ? 0
                    : Number(value);
        }

        // Interpretar cantidad y durabilidad.
        const quantity =
            row["Cantidad"] === "" || row["Cantidad"] == null
                ? 1
                : Number(row["Cantidad"]);

        const durability =
            row["Durabilidad"] === "" || row["Durabilidad"] == null
                ? null
                : Number(row["Durabilidad"]);

        const type =
            row["Tipo"] === "" || row["Tipo"] == null
                ? null
                : Number(row["Tipo"]);

        // Crear el objeto.
        return createCraftingItem(
            row["Nombre"].trim(),
            cost,
            type,
            quantity,
            durability,
            row["Utilidad"]?.trim() ?? ""
        );
    });

    return craftingItems;
}
