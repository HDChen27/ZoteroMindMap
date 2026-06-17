import { describe, expect, it } from "vitest";

import { renderMindMapLoadingShell } from "../../src/modules/ui/mindmap-loading-render";

describe("renderMindMapLoadingShell", () => {
  it("renders a minimal centered loading animation without paper metadata or debug details", () => {
    const html = renderMindMapLoadingShell({
      title: "A detailed paper title should stay hidden",
      stage: "解析 PDF",
      message: "正在读取附件缓存",
      progress: 0.42,
      logs: ["debug line"],
      showDebug: true,
    });

    expect(html).toContain('class="zmm-loading-shell"');
    expect(html).toContain('class="zmm-loading-spinner"');
    expect(html).toContain("正在生成思维导图");
    expect(html).toContain('class="zmm-loading-dots"');
    expect(html).not.toContain("A detailed paper title should stay hidden");
    expect(html).not.toContain("解析 PDF");
    expect(html).not.toContain("正在读取附件缓存");
    expect(html).not.toContain("debug line");
    expect(html).not.toContain("当前阶段");
    expect(html).not.toContain("Open Mind Map");
  });
});
