import { atom } from "jotai";

/**
 * Available history tab types
 */
export enum HistoryTab {
  Assistant = "assistant",
  PlaybookExecutions = "playbook-executions",
}

/**
 * Current active history tab. Persists the last opened tab across sessions.
 * @default HistoryTab.Assistant
 */
export const historyTabAtom = atom<HistoryTab>(HistoryTab.Assistant);
