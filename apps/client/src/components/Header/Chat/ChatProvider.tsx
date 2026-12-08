import { getDefaultStore, Provider, useAtomValue, useSetAtom } from "jotai";
import { useEffect } from "react";

import { storageAtom } from "../../../atoms/opfs";
import { activeConversationAtom, liteRtLmAtom } from "../../../atoms/litert";
import { MODEL_OPTIONS } from "../../../consts";

const model = MODEL_OPTIONS[1];

const ChatEngineProvider = ({ children }: { children: React.ReactNode }) => {
  const storage = useAtomValue(storageAtom, { store: getDefaultStore() });
  const liteRt = useAtomValue(liteRtLmAtom);

  const setActiveConversation = useSetAtom(activeConversationAtom);

  useEffect(() => {
    if (storage) {
      (async () => {
        await storage.read(model.name, async (file) => {
          return await liteRt.create({
            model: file,
            mainExecutorSettings: { maxNumTokens: 2048 },
            benchmarkEnabled: true,
          });
        });

        const conversation = await liteRt.startConversation({
          preface: {
            messages: [{ role: "assistant", content: "You are a helpful assistant" }],
          },
        });
        setActiveConversation(conversation);
      })();
    }

    return () => {
      liteRt.delete();
    };
  }, [storage]);

  return children;
};

const ChatProvider = ({ children }: { children: React.ReactNode }) => {
  return (
    <Provider>
      <ChatEngineProvider>{children}</ChatEngineProvider>
    </Provider>
  );
};

export default ChatProvider;
