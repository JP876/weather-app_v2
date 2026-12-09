import { createStore, getDefaultStore, Provider, useAtomValue, useSetAtom } from "jotai";
import { useEffect, useMemo } from "react";

import {
  activeConversationAtom,
  disposeLiteRtLmAtom,
  ensureLiteRtAtom,
} from "../../../atoms/litert";
import { storageAtom } from "../../../atoms/opfs";
import { MODEL_OPTIONS } from "../../../consts";

const model = MODEL_OPTIONS[1];

const TOOL_INSTRUCTIONS = `You can call one tool: get_weather(city: string, days: integer 1-7).
  If the user asks about weather or a forecast, reply with ONLY this JSON:
  {"tool":"get_forecast","args":{"city":"<city>","country":"<ISO 3166-1 alpha-2 or empty>","days":<1-5, default 1>}}
  Otherwise answer normally. Never invent weather data.`;

const ChatEngineProvider = ({ children }: { children: React.ReactNode }) => {
  const storage = useAtomValue(storageAtom, { store: getDefaultStore() });
  const ensureLiteRt = useSetAtom(ensureLiteRtAtom);

  const setActiveConversation = useSetAtom(activeConversationAtom);

  useEffect(() => {
    if (!storage) return;

    const controller = new AbortController();
    const liteRt = ensureLiteRt();

    (async () => {
      try {
        if (!liteRt.isReady) {
          await storage.read(model.name, (file) =>
            liteRt.create(
              {
                model: file,
                mainExecutorSettings: { maxNumTokens: 2048 },
                benchmarkEnabled: true,
              },
              { signal: controller.signal },
            ),
          );
        }
        if (controller.signal.aborted) return;

        const conversation = await liteRt.startConversation({
          preface: {
            messages: [
              { role: "assistant", content: "You are a helpful assistant. " + TOOL_INSTRUCTIONS },
            ],
          },
        });
        if (controller.signal.aborted) {
          await conversation.delete();
          return;
        }
        setActiveConversation(conversation);
      } catch (err) {
        if (!controller.signal.aborted) console.error(err);
      }
    })();

    return () => controller.abort();
  }, [storage]);

  return children;
};

const ChatProvider = ({ children }: { children: React.ReactNode }) => {
  const store = useMemo(() => createStore(), []);

  useEffect(() => {
    return () => {
      // Releases the engine and clears the atom before the store is dropped.
      void store.set(disposeLiteRtLmAtom);
    };
  }, [store]);

  return (
    <Provider store={store}>
      <ChatEngineProvider>{children}</ChatEngineProvider>
    </Provider>
  );
};

export default ChatProvider;
