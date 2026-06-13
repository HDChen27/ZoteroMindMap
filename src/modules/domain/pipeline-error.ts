export type MindMapPipelineErrorCode =
  | "PARSED_DOCUMENT_NOT_FOUND"
  | "PARSE_CACHE_INVALID"
  | "PDF_ATTACHMENT_NOT_FOUND"
  | "PRIMARY_PDF_SELECTION_FAILED"
  | "PDF_FILE_NOT_FOUND"
  | "PDF_INVALID"
  | "PDF_ENCRYPTED"
  | "MINERU_UPLOAD_FAILED"
  | "MINERU_TASK_FAILED"
  | "MINERU_TIMEOUT"
  | "MINERU_RESULT_EMPTY"
  | "MINERU_ARCHIVE_INVALID"
  | "MINERU_MARKDOWN_MISSING"
  | "MINERU_SCHEMA_INVALID"
  | "CACHE_WRITE_FAILED"
  | "LLM_CONFIG_MISSING"
  | "LLM_REQUEST_FAILED"
  | "LLM_TIMEOUT"
  | "LLM_RESPONSE_EMPTY"
  | "LLM_JSON_PARSE_FAILED"
  | "LLM_SCHEMA_INVALID"
  | "LLM_TREE_INCOMPLETE"
  | "LLM_REPAIR_FAILED"
  | "CACHE_SCHEMA_INVALID"
  | "MINDMAP_CACHE_INCOMPLETE"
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
