import { Backend, type Message } from "@litert-lm/core";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { useAtomValue } from "jotai";
import { useMemo, useState } from "react";

import { storageAtom } from "../../atoms/opfs";
import LiteRtLM from "../../utils/LiteRtLm";
import { textOf } from "../../utils/LiteRtLm/utils";

const AiTest = () => {
  const [loading, setLoading] = useState({ create: false, start: false });

  const storage = useAtomValue(storageAtom);
  const litert = useMemo(() => new LiteRtLM(), []);

  const deleteEngine = async () => {
    await litert.delete();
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

      await storage.read(options.model, async (file) => {
        return await litert.create({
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
    try {
      setLoading((prev) => ({ ...prev, start: true }));
      const conversation = await litert.startConversation({
        preface: {
          messages: [{ role: "system", content: "You are a helpful assistant" }],
        },
      });

      const t1 = performance.now();

      let responseText = "";
      let lastMessage: Message | null = null;

      for await (const message of conversation.sendMessageStreaming({
        content: "Tell some interesting facts about electronics",
        role: "User",
      })) {
        responseText = responseText + textOf(message);
        lastMessage = message;
      }

      console.log(responseText);

      const genMs = performance.now() - t1;
      const benchmark = await conversation.getBenchmarkInfo();

      console.table([
        {
          step: "sendMessage",
          reason: lastMessage?.finish_reason,
          durationMs: genMs.toFixed(1),
          timeToFirst: benchmark.timeToFirstTokenInSecond.toFixed(1),
          decodeCount: benchmark.lastDecodeTokenCount,
          decodeTime: benchmark.lastDecodeTokensPerSecond.toFixed(1),
          lastPrefill: benchmark.lastPrefillTokenCount,
          lastPrefillTime: benchmark.lastPrefillTokensPerSecond.toFixed(1),
        },
      ]);

      await conversation.delete();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading((prev) => ({ ...prev, start: false }));
    }
  };

  return (
    <Stack sx={{ gap: 1, flexDirection: "row", alignItems: "center" }}>
      <Button disabled={!litert.isReady} size="small" variant="outlined" onClick={deleteEngine}>
        Delete
      </Button>
      <Button
        disabled={!!litert.isReady}
        size="small"
        variant="outlined"
        loading={loading.create}
        onClick={createEngine}
      >
        Create
      </Button>
      <Button
        disabled={!litert.isReady}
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
