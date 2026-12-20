import { once } from "node:events";
import { createReadStream, createWriteStream } from "node:fs";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import Papa from "papaparse";

import { TCity } from "@weather-sphere/types";
import { findTimezone } from "../index.ts";

const repoRoot = new URL("../../../../../", import.meta.url);
const inputFile = new URL("data/worldcities.csv", repoRoot);
const outputFile = new URL("apps/client/public/data/cities.v1.ndjson", repoRoot);

(async () => {
  await mkdir(dirname(fileURLToPath(outputFile)), { recursive: true });

  const input = createReadStream(inputFile, { encoding: "utf8" });
  const parser = Papa.parse(Papa.NODE_STREAM_INPUT, {
    header: true,
    skipEmptyLines: "greedy",
  });
  const writer = createWriteStream(outputFile, { encoding: "utf8" });

  try {
    input.pipe(parser);

    for await (const city of parser as AsyncIterable<TCity>) {
      const result = {
        ...city,
        timezone: findTimezone(+city.lat, +city.lng),
      };

      if (!writer.write(`${JSON.stringify(result)}\n`)) {
        await once(writer, "drain");
      }
    }
    writer.end();
    await once(writer, "finish");

    console.log(`Generated cities: ${fileURLToPath(outputFile)}`);
  } catch (error: unknown) {
    writer.destroy(error as Error);
    throw error;
  }
})();
