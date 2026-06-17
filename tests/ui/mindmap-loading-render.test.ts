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

  it("renders the circular progress ring driven by state.progress", () => {
    // progress=0 → 进度环全空，dashoffset 等于周长（≈194.78）。
    const empty = renderMindMapLoadingShell({
      title: "t",
      stage: "s",
      message: "m",
      progress: 0,
      logs: [],
      showDebug: false,
    });
    expect(empty).toContain('class="zmm-loading-progress"');
    expect(empty).toContain("stroke-dashoffset: 194.78");

    // progress=1 → 进度环满圈，dashoffset 为 0。
    const full = renderMindMapLoadingShell({
      title: "t",
      stage: "s",
      message: "m",
      progress: 1,
      logs: [],
      showDebug: false,
    });
    expect(full).toContain("stroke-dashoffset: 0.00");

    // progress=0.5 → dashoffset 约为周长一半（≈97.39）。
    const half = renderMindMapLoadingShell({
      title: "t",
      stage: "s",
      message: "m",
      progress: 0.5,
      logs: [],
      showDebug: false,
    });
    expect(half).toContain("stroke-dashoffset: 97.39");

    // 进度环用 SVG circle，带 track 底环。
    expect(half).toContain('<svg class="zmm-loading-spinner"');
    expect(half).toContain('class="zmm-loading-track"');
  });

  it("clamps out-of-range progress values into the ring geometry", () => {
    const overflow = renderMindMapLoadingShell({
      title: "t",
      stage: "s",
      message: "m",
      progress: 1.5,
      logs: [],
      showDebug: false,
    });
    expect(overflow).toContain("stroke-dashoffset: 0.00");

    const negative = renderMindMapLoadingShell({
      title: "t",
      stage: "s",
      message: "m",
      progress: -0.3,
      logs: [],
      showDebug: false,
    });
    expect(negative).toContain("stroke-dashoffset: 194.78");
  });
});
