const DEFAULT_LOG_LIMIT = 200;

export function appendManagerLog(
  logs: string[],
  message: string,
  options: {
    limit?: number;
    timestamp?: string;
  } = {},
) {
  const timestamp = options.timestamp || new Date().toISOString();
  const next = [...logs, `[${timestamp}] ${message}`];
  return next.slice(-(options.limit || DEFAULT_LOG_LIMIT));
}

export function formatManagerLogs(logs: string[]) {
  return logs.join("\n");
}
