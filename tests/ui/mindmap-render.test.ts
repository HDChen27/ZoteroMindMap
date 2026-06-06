import { describe, expect, it } from "vitest";

import { renderMindMapShell } from "../../src/modules/ui/mindmap-render";

describe("renderMindMapShell", () => {
  it("renders a two-column semantic summary without the node detail pane", () => {
    const html = renderMindMapShell({
      version: "1.0",
      generatedAt: "2026-06-04T00:00:00.000Z",
      source: {
        zoteroItemID: 1,
        contentSource: "mineru-markdown",
        paperMeta: {
          title: "Paper A",
          authors: ["Author A"],
          year: "2026",
          keywords: ["zinc", "battery"],
          tags: ["锌电", "综述"],
          publicationTitle: "Journal A",
        },
      },
      root: {
        id: "paper-root",
        type: "paper",
        title: "Paper A",
        summary: "Main summary",
        highlights: ["Point 1"],
        keywords: ["zinc"],
        children: [
          {
            id: "category-innovation",
            type: "section",
            title: "创新点",
            summary: "Innovation summary",
            highlights: ["创新点1"],
            children: [],
            meta: { generatedBy: "rule" },
            anchor: { zoteroItemID: 1 },
          },
          {
            id: "category-method",
            type: "section",
            title: "实验方法",
            summary: "Method summary",
            highlights: ["方法1"],
            children: [],
            meta: { generatedBy: "rule" },
            anchor: { zoteroItemID: 1 },
          },
          {
            id: "category-conclusion",
            type: "section",
            title: "主要结论",
            summary: "Conclusion summary",
            highlights: ["结论1"],
            children: [],
            meta: { generatedBy: "rule" },
            anchor: { zoteroItemID: 1 },
          },
        ],
        anchor: { zoteroItemID: 1 },
        meta: { generatedBy: "rule" },
      },
    });

    expect(html).toContain("Author A");
    expect(html).toContain("Journal A");
    expect(html).toContain("2026");
    expect(html).toContain("创新点");
    expect(html).toContain("实验方法");
    expect(html).toContain("主要结论");
    expect(html).toContain("锌电");
    expect(html).toContain("综述");
    expect(html).not.toContain(">Title<");
    expect(html).not.toContain("Main summary");
    expect(html).not.toContain(">Tags<");
    expect(html).not.toContain("Journal: Journal A");
    expect(html).not.toContain("Year: 2026");
    expect(html).not.toContain("Keywords: zinc");
    expect(html).not.toContain("当前节点");
    expect(html).not.toContain("Node Detail");

    const journalIndex = html.indexOf("Journal A");
    const yearIndex = html.indexOf("2026");
    const authorIndex = html.indexOf("Author A");

    expect(journalIndex).toBeGreaterThan(-1);
    expect(yearIndex).toBeGreaterThan(journalIndex);
    expect(authorIndex).toBeGreaterThan(yearIndex);
  });

  it("renders a stable two-column layout without toolbar or drawer state", () => {
    const html = renderMindMapShell(
      {
        version: "1.0",
        generatedAt: "2026-06-04T00:00:00.000Z",
        source: {
          zoteroItemID: 1,
          contentSource: "cached-markdown",
          paperMeta: {
            title: "Paper A",
            authors: ["Author A"],
            keywords: ["zinc"],
            tags: ["锌电"],
          },
        },
        root: {
          id: "paper-root",
          type: "paper",
          title: "Paper A",
          keywords: ["zinc"],
          children: [],
          anchor: { zoteroItemID: 1 },
          meta: { generatedBy: "rule" },
        },
      }
    );

    expect(html).toContain('class="zmm-shell"');
    expect(html).not.toContain("zmm-toolbar");
    expect(html).not.toContain('data-action="toggle-sidebar"');
    expect(html).not.toContain("data-sidebar-open");
  });

  it("shows LLM source label when the tree is model-enhanced", () => {
    const html = renderMindMapShell({
      version: "1.0",
      generatedAt: "2026-06-04T00:00:00.000Z",
      source: {
        zoteroItemID: 1,
        contentSource: "cached-markdown",
        paperMeta: {
          title: "Paper A",
          authors: ["Author A"],
        },
      },
      root: {
        id: "paper-root",
        type: "paper",
        title: "Paper A",
        children: [],
        anchor: { zoteroItemID: 1 },
        meta: { generatedBy: "llm" },
      },
    });

    expect(html).toContain("LLM");
    expect(html).toContain("当前展示 LLM 生成的结构化摘要");
  });

  it("uses a single inner scroll layer without panel overflow from box sizing", () => {
    const html = renderMindMapShell({
      version: "1.0",
      generatedAt: "2026-06-04T00:00:00.000Z",
      source: {
        zoteroItemID: 1,
        contentSource: "cached-markdown",
        paperMeta: {
          title: "Paper A",
          authors: ["Author A"],
        },
      },
      root: {
        id: "paper-root",
        type: "paper",
        title: "Paper A",
        children: [],
        anchor: { zoteroItemID: 1 },
        meta: { generatedBy: "rule" },
      },
    });

    expect(html).toContain("#mindmap-root");
    expect(html).toContain("overflow: hidden;");
    expect(html).toContain(".zmm-shell");
    expect(html).toContain("align-items: stretch;");
    expect(html).toContain(".zmm-panel");
    expect(html).toContain("box-sizing: border-box;");
    expect(html).toContain("align-self: stretch;");
    expect(html).not.toContain(".zmm-panel {\n        box-sizing: border-box;\n        min-width: 0;\n        min-height: 0;\n        height: 100%;");
  });

  it("renders category points as a single-column title-only list", () => {
    const html = renderMindMapShell({
      version: "1.0",
      generatedAt: "2026-06-06T00:00:00.000Z",
      source: {
        zoteroItemID: 1,
        contentSource: "cached-markdown",
        paperMeta: {
          title: "Paper A",
          authors: ["Author A"],
        },
      },
      root: {
        id: "paper-root",
        type: "paper",
        title: "Paper A",
        children: [
          {
            id: "category-problems",
            type: "section",
            title: "当前问题",
            summary: "不应显示的分类摘要",
            highlights: ["不应显示的重复句子"],
            children: [
              {
                id: "insight-1",
                type: "insight",
                title: "缺乏高电位、高容量、结构稳定的Zn2+嵌入/脱出阴极材料",
                summary: "这段详情不应出现在卡片里",
                children: [],
                anchor: { zoteroItemID: 1 },
              },
              {
                id: "insight-2",
                type: "insight",
                title: "反应机制复杂且存在争议，尚未完全理解",
                summary: "第二段详情也不应出现在卡片里",
                children: [],
                anchor: { zoteroItemID: 1 },
              },
            ],
            anchor: { zoteroItemID: 1 },
          },
        ],
        anchor: { zoteroItemID: 1 },
        meta: { generatedBy: "llm" },
      },
    });

    expect(html).toContain("当前问题");
    expect(html).toContain("缺乏高电位、高容量、结构稳定的Zn2+嵌入/脱出阴极材料");
    expect(html).toContain("反应机制复杂且存在争议，尚未完全理解");
    expect(html).not.toContain("不应显示的分类摘要");
    expect(html).not.toContain("不应显示的重复句子");
    expect(html).not.toContain("这段详情不应出现在卡片里");
    expect(html).not.toContain("第二段详情也不应出现在卡片里");
    expect(html).toContain('class="zmm-canvas-shell"');
    expect(html).toContain('class="zmm-canvas-node zmm-canvas-node-point');
    expect(html).not.toContain("repeat(2,minmax(0,1fr))");
  });
});
