import { useMemo, useRef, useState } from "react";
import { Backend, Engine } from "@litert-lm/core";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";

import OpfsStorage from "../../utils/OpfsStorage";

const AiTest = () => {
  const engineRef = useRef<Engine | null>(null);

  const storage = useMemo(() => new OpfsStorage(""), []);
  const [loading, setLoading] = useState({ create: false, start: false });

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
      const backend = Backend.CPU;
      const t0 = performance.now();

      engineRef.current = await storage.read(
        "olmo2-1b.litertlm",
        async (file) => {
          return await Engine.create({
            model: file,
            backend,
            mainExecutorSettings: { maxNumTokens: 192 },
          });
        },
        { folder: "models" },
      );
      const loadMs = performance.now() - t0;

      console.table([
        {
          step: "Engine.create",
          durationMs: loadMs.toFixed(1),
          backend: backend === Backend.GPU ? "GPU" : "CPU",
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
        content: "Write a joke",
      });

      const genMs = performance.now() - t1;

      const generatedTokens = response.executor_stats?.metrics?.plain_steps;
      const tokensPerSecond = generatedTokens ? generatedTokens / (genMs / 1000) : null;

      console.table([
        {
          step: "sendMessage",
          durationMs: genMs.toFixed(1),
          generatedTokens,
          tokensPerSecond: tokensPerSecond?.toFixed(2),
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
