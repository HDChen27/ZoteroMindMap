import { describe, expect, it } from "vitest";

import {
  progressToDashOffset,
  renderMindMapLoadingShell,
  SPINNER_CIRCUMFERENCE,
} from "../../src/modules/ui/mindmap-loading-render";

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

  it("renders three stable loading dots with dedicated dual-pair breathing animations", () => {
    const html = renderMindMapLoadingShell({
      title: "t",
      stage: "s",
      message: "m",
      progress: 0.42,
      logs: [],
      showDebug: false,
    });

    expect(html.match(/class="zmm-loading-dot"/g)).toHaveLength(3);
    expect(html).toContain("animation-name: zmm-loading-dot-1;");
    expect(html).toContain("animation-name: zmm-loading-dot-2;");
    expect(html).toContain("animation-name: zmm-loading-dot-3;");
    expect(html).toContain("@keyframes zmm-loading-dot-1");
    expect(html).toContain("@keyframes zmm-loading-dot-2");
    expect(html).toContain("@keyframes zmm-loading-dot-3");
    expect(html).not.toContain("animation-delay:");
    expect(html).not.toContain("transform: scale(");
  });

  it("renders the SVG progress ring without baking the offset into HTML", () => {
    const html = renderMindMapLoadingShell({
      title: "t",
      stage: "s",
      message: "m",
      progress: 0.42,
      logs: [],
      showDebug: false,
    });

    // 进度环用 SVG circle，带 track 底环与 progress 环（后者由 view 层局部更新 offset）。
    expect(html).toContain('<svg class="zmm-loading-spinner"');
    expect(html).toContain('class="zmm-loading-track"');
    expect(html).toContain('class="zmm-loading-progress"');
    expect(html).toContain("data-zmm-progress-ring");
    // 进度环 circle 元素本身不带 inline style（offset 由 view 层 DOM 操作设置以触发 transition）。
    expect(html).not.toMatch(
      /<circle[^>]*data-zmm-progress-ring[^>]*style=/,
    );
  });
});

describe("progressToDashOffset", () => {
  it("maps progress 0..1 to stroke-dashoffset around the ring circumference", () => {
    // progress=0 → 空环，offset 等于周长。
    expect(progressToDashOffset(0)).toBeCloseTo(SPINNER_CIRCUMFERENCE, 2);
    // progress=1 → 满环，offset 为 0。
    expect(progressToDashOffset(1)).toBeCloseTo(0, 2);
    // progress=0.5 → offset 约为周长一半。
    expect(progressToDashOffset(0.5)).toBeCloseTo(
      SPINNER_CIRCUMFERENCE / 2,
      2,
    );
  });

  it("clamps out-of-range progress into the ring geometry", () => {
    expect(progressToDashOffset(1.5)).toBeCloseTo(0, 2);
    expect(progressToDashOffset(-0.3)).toBeCloseTo(SPINNER_CIRCUMFERENCE, 2);
    expect(progressToDashOffset(undefined as unknown as number)).toBeCloseTo(
      SPINNER_CIRCUMFERENCE,
      2,
    );
  });
});
