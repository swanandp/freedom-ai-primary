import { atomWithReducer } from "jotai/utils";

/**
 * Custom atom factory that only updates when the comparison function indicates values have changed.
 *
 * Based on Jotai's atomWithCompare recipe.
 *
 * @see https://jotai.org/docs/recipes/atom-with-compare
 * @param initialValue - The initial value for the atom
 * @param areEqual - Comparison function that returns true if prev and next are considered equal
 * @returns An atom that only triggers updates when areEqual returns false
 */
export function atomWithCompare<Value>(
  initialValue: Value,
  areEqual: (prev: Value, next: Value) => boolean,
) {
  return atomWithReducer(initialValue, (prev: Value, next: Value) => {
    if (areEqual(prev, next)) {
      return prev;
    }

    return next;
  });
}
