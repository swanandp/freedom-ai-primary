interface BaseErrorData {
  code: string;
  message: string;
  metadata?: Record<string, any>;
  cause?: unknown;
}

class BaseError extends Error {
  public readonly code: string;
  public readonly metadata?: Record<string, any>;
  public readonly cause?: unknown;

  constructor(data: BaseErrorData) {
    super(data.message, { cause: data.cause });

    this.name = this.constructor.name;
    this.code = data.code;
    this.metadata = data.metadata;
    this.cause = data.cause;
  }

  /**
   * Serializes the error into a JSON-friendly object.
   * @returns {object} A serializable representation of the error.
   */
  public toJSON(): object {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      metadata: this.metadata, // Assuming metadata is already JSON-friendly
      cause: this.cause ? String(this.cause) : undefined,
    };
  }
}

export enum OfficeErrorCode {
  UNKNOWN = "UNKNOWN",
  CONTEXT_SYNC_FAILED = "CONTEXT_SYNC_FAILED",
  ACTION_FAILED = "ACTION_FAILED",
  FAILED_TO_GET_COMMENTS = "FAILED_TO_GET_COMMENTS",
  FAILED_TO_LOAD_TRACKED_CHANGES = "FAILED_TO_LOAD_TRACKED_CHANGES",
  FAILED_TO_LOAD_TABLE_PARAGRAPH_IDS = "FAILED_TO_LOAD_TABLE_PARAGRAPH_IDS",
  FAILED_TO_REPLACE_PARAGRAPH = "FAILED_TO_REPLACE_PARAGRAPH",
  FAILED_TO_GET_PARAGRAPH_BY_ID = "FAILED_TO_GET_PARAGRAPH_BY_ID",
  FAILED_TO_ADD_COMMENT = "FAILED_TO_ADD_COMMENT",
  FAILED_TO_FIND_TABLE = "FAILED_TO_FIND_TABLE",
}

class OfficeError extends BaseError {
  public readonly type = "office";

  constructor(data: BaseErrorData) {
    super(data);
    this.name = "OfficeError";
  }

  static of(
    code: string,
    message: string,
    metadata?: Record<string, any>,
  ): (cause: unknown) => OfficeError {
    return (cause: unknown) =>
      new OfficeError({
        code,
        message,
        metadata,
        cause,
      });
  }
}

export { BaseError, OfficeError };
