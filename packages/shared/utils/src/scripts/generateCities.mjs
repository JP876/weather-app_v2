import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { readCSVFile, findTimezone, withCatch } from "../index.ts";

const repoRoot = new URL("../../../../../", import.meta.url);
const inputFile = new URL("data/worldcities.csv", repoRoot);
const outputFile = new URL("apps/client/public/data/cities.v1.json", repoRoot);

(async () => {
  const csv = await readFile(inputFile, "utf-8");
  const [parsedError, parsed] = await withCatch(
    readCSVFile(csv, { header: true, skipEmptyLines: "greedy" }),
  );

  if (parsedError || parsed.errors.length > 0) {
    throw new Error((parsed.errors || []).map((err) => err?.message).join("\n"));
  }

  const results = parsed.data.map((city) => ({
    ...city,
    timezone: findTimezone(+city.lat, +city.lng),
  }));

  await mkdir(dirname(fileURLToPath(outputFile)), { recursive: true });
  await writeFile(outputFile, `${JSON.stringify(results)}\n`, "utf-8");

  console.log(`Generated ${results.length} cities: ${fileURLToPath(outputFile)}`);
})();
