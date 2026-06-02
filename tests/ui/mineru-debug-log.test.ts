import { describe, expect, it } from "vitest";

import {
  appendManagerLog,
  formatManagerLogs,
} from "../../src/modules/ui/mineru-debug-log";

describe("mineru-debug-log", () => {
  it("appends timestamped log messages", () => {
    const logs = appendManagerLog([], "MinerU v4 上传成功：fetch HTTP 204", {
      timestamp: "2026-06-02T12:00:00.000Z",
    });

    expect(formatManagerLogs(logs)).toBe(
      "[2026-06-02T12:00:00.000Z] MinerU v4 上传成功：fetch HTTP 204",
    );
  });

  it("keeps only the newest entries when the limit is reached", () => {
    const logs = appendManagerLog(["old", "middle"], "new", {
      limit: 2,
      timestamp: "now",
    });

    expect(logs).toEqual(["middle", "[now] new"]);
  });
});
