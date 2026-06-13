export type LLMBuildMetricName =
  | "promptBuildMs"
  | "llmRequestMs"
  | "llmRepairMs"
  | "normalizeMs"
  | "figureMatchMs";

export interface LLMBuildTelemetry {
  onMetric?: (name: LLMBuildMetricName, value: number) => void;
}

export function createLLMMetricRecorder(telemetry?: LLMBuildTelemetry) {
  const totals: Partial<Record<LLMBuildMetricName, number>> = {};

  const record = (name: LLMBuildMetricName, elapsedMs: number) => {
    const nextValue = (totals[name] || 0) + Math.max(0, elapsedMs);
    totals[name] = nextValue;
    telemetry?.onMetric?.(name, nextValue);
  };

  return {
    measureSync<T>(name: LLMBuildMetricName, work: () => T) {
      const startedAt = Date.now();
      const result = work();
      record(name, Date.now() - startedAt);
      return result;
    },
    async measureAsync<T>(name: LLMBuildMetricName, work: () => Promise<T>) {
      const startedAt = Date.now();
      const result = await work();
      record(name, Date.now() - startedAt);
      return result;
    },
  };
}
