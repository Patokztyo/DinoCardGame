
import Papa from "papaparse";
import { createCraftingItem } from "./baseCraftingItem.js";

export async function loadCraftingData() {

    // Leer el archivo CSV.
    const response = await fetch(`${import.meta.env.BASE_URL}tools/craftingData.csv`);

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
        Polímero: "polymer",
        Baya: "berry",
        Carne: "meat",
        Huevo: "egg"
    };

    // Columnas que representan la producción por turno.
    const productionColumns = {
        MaderaProd: "wood",
        PiedraProd: "stone",
        PielProd: "hide",
        MetalProd: "metal",
        PolímeroProd: "polymer",
        BayaProd: "berry",
        CarneProd: "meat",
        HuevoProd: "egg"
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

        // Construir la producción del objeto.
        const production = {};

        for (const [column, resource] of Object.entries(productionColumns)) {
            const value = row[column];

            // Ignorar recursos sin producción especificada.
            if (value !== "" && value != null) {
                production[resource] = Number(value);
            }
        }

        // Interpretar rareza.
        const rarity =
            row["Rareza"] === "" || row["Rareza"] == null
                ? null
                : Number(row["Rareza"]);

        // Interpretar tipo.
        const type =
            row["Tipo"] === "" || row["Tipo"] == null
                ? null
                : Number(row["Tipo"]);

        // Interpretar ataque.
        const damage =
            row["Ataque"] === "" || row["Ataque"] == null
                ? 0
                : Number(row["Ataque"]);

        // Interpretar cantidad.
        const quantity =
            row["Cantidad"] === "" || row["Cantidad"] == null
                ? 1
                : Number(row["Cantidad"]);

        // Interpretar durabilidad.
        const durability =
            row["Durabilidad"] === "" || row["Durabilidad"] == null
                ? null
                : Number(row["Durabilidad"]);

        // Crear el objeto.
        return createCraftingItem(
            row["Nombre"].trim(),
            cost,
            production,
            rarity,
            type,
            damage,
            quantity,
            durability,
            durability,
            row["Utilidad"]?.trim() ?? ""
        );
    });

    return craftingItems;
}
