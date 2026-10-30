import { atom } from "jotai";

export enum Mode {
  ASSISTANT,
  PLAYBOOK,
  PROOFREAD,
}

export const modeAtom = atom<Mode>(Mode.ASSISTANT);
