import { atom } from "jotai";

/**
 * Current conversation ID. null means no conversation is selected and new conversation will be created
 */
export const currentConversationAtom = atom<string | null>(null);

/**
 * Selected attachment IDs for the current conversation's chat context.
 */
export const selectedAttachmentIdsAtom = atom<string[]>([]);

/**
 * Tracks the last visited assistant route for navigation purposes. This keeps tab changes in sync with the last visited route.
 * Defaults to /new when no previous route exists.
 */
export const lastAssistantRouteAtom = atom<string>(
  "/home/assistant/conversations/new",
);

/**
 * Selected prompt from prompt suggestions. Used to populate the input field when a suggestion is clicked.
 */
export const selectedPromptAtom = atom<string | null>(null);
