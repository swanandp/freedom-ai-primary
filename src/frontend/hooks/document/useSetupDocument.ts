import { uniqueDocumentIdAtom } from "@frontend/atoms/document";
import {
  DOCUMENT_ID_SETTINGS_KEY,
  LEGACY_DOCUMENT_ID_SETTINGS_KEY,
} from "@frontend/constants/document";
import { hc } from "@frontend/lib/hc";
import { Document } from "@prisma/client";
import { APIResponse } from "@shared/responses";
import { useMutation } from "@tanstack/react-query";
import { useAtom } from "jotai";
import { useCallback } from "react";

const useSetupDocument = () => {
  const [unqiueDocumentId, setUniqueDocumentId] = useAtom(uniqueDocumentIdAtom);
  const mutation = useMutation({
    mutationFn: async () => {
      const document = (await (
        await hc.v1.document.$post()
      ).json()) as APIResponse<Document | undefined>;
      return document;
    },
  });

  const setupDocument = useCallback(async () => {
    if (unqiueDocumentId) {
      return;
    }

    return Word.run(async (context) => {
      try {
        const settings = context.document.settings;
        settings.load("items");
        await context.sync();
        // Check if FreedomAI document ID exists in settings
        const existing =
          settings.items.find(
            (item) => item.key === DOCUMENT_ID_SETTINGS_KEY,
          ) ??
          settings.items.find(
            (item) => item.key === LEGACY_DOCUMENT_ID_SETTINGS_KEY,
          );
        if (existing) {
          setUniqueDocumentId(existing.value);
          return;
        }
        const document = await mutation.mutateAsync();
        if (document && document?.data?.id) {
          // Save the FreedomAI document ID in settings
          settings.add(DOCUMENT_ID_SETTINGS_KEY, document.data.id);

          // Save in-memory settings to document
          Office.context.document.settings.saveAsync((result) => {
            if (result.status === Office.AsyncResultStatus.Succeeded) {
              if (document && document?.data?.id) {
                setUniqueDocumentId(document.data.id);
              }
            } else {
              console.error("Failed to save settings: " + result.error.message);
            }
          });

          // Persist the settings by prompting the user to save the document
          context.document.save(Word.SaveBehavior.prompt);

          await context.sync();
          return;
        }
        throw new Error("Failed to create or retrieve document ID");
      } catch (error) {
        /**
         * @todo handle error properly
         */
        console.error("Failed to initialize document:", error);
      }
    });
  }, [unqiueDocumentId, setUniqueDocumentId, mutation.mutateAsync]);

  return {
    setupDocument,
  };
};

export default useSetupDocument;
