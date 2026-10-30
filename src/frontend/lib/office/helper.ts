import { fromThrowable, fromPromise, ResultAsync, Result } from "neverthrow";
import { OfficeError, OfficeErrorCode } from "@frontend/lib/error";

/**
 * Wraps a context.sync() call in a neverthrow ResultAsync.
 * This allows us to chain Office.js operations in a functional way.
 */
const sync = <T, E = unknown>(
  context: Word.RequestContext,
  errorTransformer?: (error: unknown) => E,
) => {
  return (value: T): ResultAsync<T, E> => {
    // Wrap the context.sync() call in a neverthrow promise.
    return fromPromise(
      context.sync().then(() => value),
      errorTransformer || ((error: unknown) => error as E),
    );
  };
};

/**
 * Wraps an Office.js action in a neverthrow ResultAsync.
 * This allows us to chain Office.js operations in a functional way.
 */
function fromOffice<T, E = unknown>(
  context: Word.RequestContext,
  action: () => T,
  errorTransformer?: (error: unknown) => E,
): ResultAsync<T, E> {
  return fromThrowable(action, errorTransformer)().asyncAndThen(
    sync(context, errorTransformer),
  );
}

/**
 * Simple wrapper around Word.run that provides a cleaner API.
 * Executes the provided function within a Word batch context.
 */
function run<T>(
  operation: (context: Word.RequestContext) => Promise<T>,
): Promise<T> {
  return Word.run(async (context) => await operation(context));
}

/**
 * Wrapper around Word.run that returns a neverthrow ResultAsync.
 * Executes the provided function within a Word context and handles errors gracefully.
 * If the operation returns an Err result, the error is thrown and caught by the wrapper.
 */
function runResult<T, E>(
  operation: (context: Word.RequestContext) => ResultAsync<T, E>,
): ResultAsync<T, OfficeError> {
  return fromPromise(
    Word.run(async (context) => {
      const result = await operation(context);
      if (result.isErr()) {
        throw result.error;
      }
      return result.value;
    }),
    (error) => {
      // Check if error is already a known error type
      if (error instanceof OfficeError) {
        return error;
      }

      // For unknown errors, wrap in OfficeError
      return new OfficeError({
        code: OfficeErrorCode.UNKNOWN,
        message: "Unwrapped error from run",
        cause: error,
      });
    },
  );
}
function* reverse<T>(
  array: Array<T> | { length: number; [n: number]: T },
): Generator<T> {
  for (let index = array.length - 1; index >= 0; index--) {
    yield array[index];
  }
}

function unwrapOrThrow(result: ResultAsync<string[], OfficeError>) {
  return result instanceof ResultAsync
    ? result.then(_unwrapOrThrow)
    : _unwrapOrThrow(result);
}
function _unwrapOrThrow(result: Result<string[], OfficeError>) {
  if (result.isErr()) throw result.error;
  return result.value;
}

export { unwrapOrThrow, run, runResult, sync, fromOffice, reverse };
