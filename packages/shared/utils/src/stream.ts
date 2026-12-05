export type TStreamData = ArrayBuffer | Uint8Array<ArrayBuffer> | Blob | ReadableStream<Uint8Array>;

export type TProgressCallback = (loaded: number, total?: number) => void;

export function toStream(data: TStreamData): {
  stream: ReadableStream<Uint8Array>;
  total?: number;
} {
  if (data instanceof ReadableStream) return { stream: data };
  if (data instanceof Blob) return { stream: data.stream(), total: data.size };

  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const CHUNK = 1024 * 1024; // 1 MB slices give steady progress updates
  let offset = 0;

  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.byteLength) return controller.close();
      controller.enqueue(bytes.subarray(offset, offset + CHUNK));
      offset += CHUNK;
    },
  });

  return { stream, total: bytes.byteLength };
}

export function withProgress(
  source: ReadableStream<Uint8Array>,
  total: number | undefined,
  onProgress?: TProgressCallback,
): ReadableStream<Uint8Array> {
  let loaded = 0;
  return source.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        loaded += chunk.byteLength;
        if (onProgress) onProgress(loaded, total);
        controller.enqueue(chunk);
      },
    }),
  );
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);

    let timer: ReturnType<typeof setTimeout>;
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal!.reason);
    };

    timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
