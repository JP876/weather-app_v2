import { withFetch } from "@weather-sphere/utils";

async function* readNdjson<T>(url: string, init?: RequestInit): AsyncGenerator<T> {
  const [error, response] = await withFetch(url, init);
  if (error) {
    throw new Error(`Error type: ${error.type}. Could not load cities: ${error.error.message}`);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error(`Reader not found`);
  }

  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });

      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (line.trim()) yield JSON.parse(line) as T;
      }
      if (done) break;
    }

    // The last line may not end with a newline.
    if (buffer.trim()) yield JSON.parse(buffer) as T;
  } finally {
    reader.releaseLock();
  }
}

export default readNdjson;
