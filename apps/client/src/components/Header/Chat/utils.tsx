import { db } from "../../../utils/db";

function normalizeCity(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function resolveCity(input: string) {
  const city = normalizeCity(input);
  return await db.cities.where({ city }).toArray();
}
