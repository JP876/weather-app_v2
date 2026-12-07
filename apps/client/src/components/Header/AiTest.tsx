import { Backend, Engine } from "@litert-lm/core";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { useRef, useState } from "react";
import { useAtomValue } from "jotai";

import { storageAtom } from "../../atoms/opfs";

const AiTest = () => {
  const engineRef = useRef<Engine | null>(null);
  const [loading, setLoading] = useState({ create: false, start: false });

  const storage = useAtomValue(storageAtom);

  const deleteEngine = async () => {
    if (!engineRef.current) return;
    await engineRef.current.delete();
    engineRef.current = null;
    // Rerender component since engine is stored in ref
    setLoading({ create: false, start: false });
  };

  const createEngine = async () => {
    setLoading((prev) => ({ ...prev, create: true }));
    try {
      const backend = Backend.GPU;
      const t0 = performance.now();

      const options = {
        backend: Backend.GPU,
        model: "gemma-4-E2B-it-web.litertlm",
      };

      engineRef.current = await storage.read(options.model, async (file) => {
        return await Engine.create({
          model: file,
          backend,
          mainExecutorSettings: { maxNumTokens: 2048 },
          benchmarkEnabled: true,
        });
      });
      const loadMs = performance.now() - t0;

      console.table([
        {
          step: "Engine.create",
          model: options.model,
          durationMs: loadMs.toFixed(1),
          backend: options.backend === Backend.GPU ? "GPU" : "CPU",
          benchmark: true,
        },
      ]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading((prev) => ({ ...prev, create: false }));
    }
  };

  const startConversation = async () => {
    if (!engineRef.current) {
      console.log("Engine not found");
      return null;
    }

    try {
      setLoading((prev) => ({ ...prev, start: true }));
      const conversation = await engineRef.current.createConversation({
        preface: {
          messages: [{ role: "system", content: "You are a helpful assistant" }],
        },
      });

      const t1 = performance.now();
      const response = await conversation.sendMessage({
        role: "user",
        content: "Start your answer with the word HELLO.",
      });

      const benchmark = await conversation.getBenchmarkInfo();
      const genMs = performance.now() - t1;

      console.table([
        {
          step: "sendMessage",
          reason: response.finish_reason,
          durationMs: genMs.toFixed(1),
          timeToFirst: benchmark.timeToFirstTokenInSecond.toFixed(1),
          decodeCount: benchmark.lastDecodeTokenCount,
          decodeTime: benchmark.lastDecodeTokensPerSecond.toFixed(1),
          lastPrefill: benchmark.lastPrefillTokenCount,
          lastPrefillTime: benchmark.lastPrefillTokensPerSecond.toFixed(1),
        },
      ]);

      console.log(response);
      await conversation.delete();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading((prev) => ({ ...prev, start: false }));
    }
  };

  return (
    <Stack sx={{ gap: 1, flexDirection: "row", alignItems: "center" }}>
      <Button disabled={!engineRef.current} size="small" variant="outlined" onClick={deleteEngine}>
        Delete
      </Button>
      <Button
        disabled={!!engineRef.current}
        size="small"
        variant="outlined"
        loading={loading.create}
        onClick={createEngine}
      >
        Create
      </Button>
      <Button
        disabled={!engineRef.current}
        size="small"
        variant="outlined"
        loading={loading.start}
        onClick={startConversation}
      >
        Start
      </Button>
    </Stack>
  );
};

export default AiTest;
