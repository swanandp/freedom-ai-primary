import { atom } from "jotai";
import { atomWithCompare } from "./recipes/atomWithCompare";

export const uniqueDocumentIdAtom = atom<string | null>(null);

/**
 * Atom for storing the current Word document selection context.
 *
 * Uses `atomWithCompare` to prevent unnecessary re-renders when the selection hasn't actually changed.
 * This is critical because we poll the Word selection every 2 seconds, and without custom comparison,
 * every poll would create a new object reference and trigger re-renders even when the text and
 * paragraph IDs are identical.
 *
 * The custom comparison function efficiently compares:
 * 1. Text content (simple string equality)
 * 2. Paragraph IDs array (length + element-wise comparison)
 *
 * @see https://jotai.org/docs/recipes/atom-with-compare
 */
export const selectionContextAtom = atomWithCompare<{
  text: string;
  paragraphIds: string[];
} | null>(null, (prev, next) => {
  // Return true if values are considered equal (no update needed)
  if (prev === next) return true;
  if (!prev || !next) return false;

  // Compare text content
  if (prev.text !== next.text) {
    // console.log("Selection changed:", prev.text, "→", next.text);
    return false;
  }

  // Compare paragraph IDs efficiently
  if (prev.paragraphIds.length !== next.paragraphIds.length) {
    // console.log(
    //   "Selection changed: paragraph count",
    //   prev.paragraphIds.length,
    //   "→",
    //   next.paragraphIds.length,
    // );
    return false;
  }

  const idsChanged = !prev.paragraphIds.every(
    (id, i) => id === next.paragraphIds[i],
  );

  if (idsChanged) {
    // console.log("Selection changed: paragraph IDs changed");
    return false;
  }

  return true;
});
