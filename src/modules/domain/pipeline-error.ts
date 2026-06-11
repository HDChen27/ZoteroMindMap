export type MindMapPipelineErrorCode =
  | "LLM_CONFIG_MISSING"
  | "LLM_REQUEST_FAILED"
  | "LLM_RESPONSE_EMPTY"
  | "LLM_JSON_PARSE_FAILED"
  | "LLM_SCHEMA_INVALID"
  | "CACHE_SCHEMA_INVALID"
  | "FIGURE_DATA_MISSING";

export class MindMapPipelineError extends Error {
  code: MindMapPipelineErrorCode;
  detail?: string;
  retryable: boolean;

  constructor(
    code: MindMapPipelineErrorCode,
    message: string,
    options: {
      detail?: string;
      retryable?: boolean;
    } = {},
  ) {
    super(message);
    this.name = "MindMapPipelineError";
    this.code = code;
    this.detail = options.detail;
    this.retryable = Boolean(options.retryable);
  }
}

export function isMindMapPipelineError(
  error: unknown,
): error is MindMapPipelineError {
  return error instanceof MindMapPipelineError;
}

export function formatMindMapPipelineError(error: unknown) {
  if (!isMindMapPipelineError(error)) {
    return error instanceof Error ? error.message : "unknown error";
  }
  return error.detail
    ? `${error.code}: ${error.detail}`
    : error.code;
}

export function getMindMapPipelineUserMessage(error: unknown) {
  if (!isMindMapPipelineError(error)) {
    return error instanceof Error ? error.message : "Failed to open mind map";
  }
  return error.message;
}
