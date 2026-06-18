import { afterEach, describe, expect, it } from "vitest";

import { renderMindMapShell } from "../../src/modules/ui/mindmap-render";
import {
  closeCanvasContextMenu,
  setCanvasStageSize,
  selectMindMapNode,
  setNodeDetailOpen,
  setPaperDrawerOpen,
  setMindMapToolMode,
  setMindMapViewport,
  viewState,
} from "../../src/modules/ui/view-state";

afterEach(() => {
  selectMindMapNode(null);
  setNodeDetailOpen(false);
  setPaperDrawerOpen(true);
  setMindMapToolMode("select");
  setMindMapViewport({ x: 0, y: 0, scale: 1 });
  closeCanvasContextMenu();
  setCanvasStageSize({ width: 1280, height: 820 });
});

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
    expect(html).not.toContain('class="zmm-left-drawer-close"');
    expect(html).not.toContain(">Title<");
    expect(html).not.toContain("Main summary");
    expect(html).not.toContain(">Tags<");
    expect(html).not.toContain("Journal: Journal A");
    expect(html).not.toContain("Year: 2026");
    expect(html).not.toContain("Keywords: zinc");
    expect(html).not.toContain("当前节点");
    expect(html).not.toContain("Node Detail");
    expect(html).not.toContain("说明");
    expect(html).not.toContain("Source");
    expect(html).not.toContain("mineru-markdown");

    const journalIndex = html.indexOf("Journal A");
    const yearIndex = html.indexOf("2026");
    const authorIndex = html.indexOf("Author A");

    expect(journalIndex).toBeGreaterThan(-1);
    expect(yearIndex).toBeGreaterThan(journalIndex);
    expect(authorIndex).toBeGreaterThan(yearIndex);
  });

  it("renders a full-window CanvasViewport with floating overlays and hides node detail by default", () => {
    const html = renderMindMapShell({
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
    });

    expect(html).toContain('class="zmm-app-shell"');
    expect(html).toContain('class="zmm-canvas-viewport"');
    expect(html).toContain('class="zmm-left-paper-drawer"');
    expect(html).toContain('class="zmm-node-detail-panel zmm-canvas-detail"');
    expect(html).toContain('data-open="false"');
    expect(html).toContain('class="zmm-paper-drawer-trigger"');
    expect(html).toContain('class="zmm-canvas-minimap"');
    expect(html).toContain('class="zmm-canvas-hint-bar zmm-canvas-statusbar"');
    expect(html).not.toContain('class="zmm-main-canvas-area"');
    expect(html).not.toContain('class="zmm-main-canvas-frame"');
    expect(html).not.toContain(
      "grid-template-columns: minmax(300px, 360px) minmax(0, 1fr) minmax(300px, 360px)",
    );
  });

  it("does not render the removed source header block in the paper drawer", () => {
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

    expect(html).not.toContain("LLM");
    expect(html).not.toContain("基本信息");
    expect(html).not.toContain("Zotero Item 1");
  });

  it("uses a full-screen relative hidden canvas viewport and absolute overlays", () => {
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
    expect(html).toContain(".zmm-canvas-viewport {");
    expect(html).toContain("position: relative;");
    expect(html).toContain("width: 100%;");
    expect(html).toContain("height: 100%;");
    expect(html).toContain(".zmm-left-paper-drawer {");
    expect(html).toContain("left: 24px;");
    expect(html).toContain("top: 104px;");
    expect(html).toContain("width: 320px;");
    expect(html).toContain(".zmm-node-detail-panel,");
    expect(html).toContain("right: 24px;");
    expect(html).toContain("width: 390px;");
    expect(html).toContain(".zmm-paper-drawer-trigger {");
    expect(html).toContain("top: 24px;");
    expect(html).toContain("left: 24px;");
    expect(html).not.toContain(
      "grid-template-columns: minmax(300px, 360px) minmax(0, 1fr) minmax(300px, 360px)",
    );
  });

  it("renders NodeDetailPanel outside CanvasWorld only when a leaf node is selected and detail is open", () => {
    selectMindMapNode("insight-1");
    setNodeDetailOpen(true);

    viewState.tree = {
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
        children: [
          {
            id: "category-1",
            type: "section",
            title: "创新点",
            children: [
              {
                id: "insight-1",
                type: "insight",
                title: "Leaf",
                summary: "Detail",
                detail: {
                  sourceTextOriginal:
                    "This is the original evidence sentence from the paper.",
                  sourceTextCn: "这是对应论文原文的中文翻译。",
                },
                children: [],
                anchor: { zoteroItemID: 1, attachmentItemID: 2, pageStart: 5 },
              },
            ],
            anchor: { zoteroItemID: 1 },
          },
        ],
        anchor: { zoteroItemID: 1 },
        meta: { generatedBy: "rule" },
      },
    };

    const detailHtml = renderMindMapShell(viewState.tree);

    expect(detailHtml).toContain(
      'class="zmm-node-detail-panel zmm-canvas-detail"',
    );
    expect(detailHtml).toContain("原文内容");
    expect(detailHtml).toContain("原文");
    expect(detailHtml).toContain("中文");
    expect(detailHtml).toContain("这是对应论文原文的中文翻译。");
    expect(detailHtml).toContain('data-action="toggle-source-language"');
    expect(detailHtml).not.toContain("<button");
    expect(detailHtml).not.toContain("节点信息");
    expect(detailHtml).not.toContain("备注");
    expect(detailHtml).toContain('class="zmm-canvas-world"');
    expect(detailHtml.indexOf('class="zmm-canvas-world"')).toBeLessThan(
      detailHtml.indexOf('class="zmm-node-detail-panel zmm-canvas-detail"'),
    );
  });

  it("does not open NodeDetailPanel for root or section selection", () => {
    selectMindMapNode("category-1");
    setNodeDetailOpen(false);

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
        children: [
          {
            id: "category-1",
            type: "section",
            title: "创新点",
            children: [
              {
                id: "insight-1",
                type: "insight",
                title: "Leaf",
                children: [],
                anchor: { zoteroItemID: 1 },
              },
            ],
            anchor: { zoteroItemID: 1 },
          },
        ],
        anchor: { zoteroItemID: 1 },
        meta: { generatedBy: "rule" },
      },
    });

    expect(html).toContain('class="zmm-node-detail-panel zmm-canvas-detail"');
    expect(html).toContain('data-open="false"');
  });

  it("keeps the paper drawer trigger at the canvas top-left when the drawer is hidden", () => {
    setPaperDrawerOpen(false);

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

    expect(html).toContain('class="zmm-left-paper-drawer"');
    expect(html).toContain('data-open="false"');
    expect(html).toContain('class="zmm-paper-drawer-trigger"');
    expect(html).toContain('data-action="toggle-paper-drawer"');
    expect(html).toContain("文献详情");
  });

  it("renders a blank-canvas context menu when the context-menu state is open", () => {
    viewState.contextMenu = {
      open: true,
      x: 420,
      y: 280,
    };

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

    expect(html).toContain('class="zmm-canvas-context-menu"');
    expect(html).toContain('data-open="true"');
    expect(html).toContain("left:420px;top:280px;");
    expect(html).toContain(
      'class="zmm-canvas-context-menu-item" data-action="zoom-in"',
    );
    expect(html).toContain(
      'class="zmm-canvas-context-menu-item" data-action="fit"',
    );
  });

  it("passes inline motion styles through to the left drawer, right detail panel, and minimap", () => {
    selectMindMapNode("insight-1");
    setNodeDetailOpen(true);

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
          },
        },
        root: {
          id: "paper-root",
          type: "paper",
          title: "Paper A",
          children: [
            {
              id: "category-1",
              type: "section",
              title: "创新点",
              children: [
                {
                  id: "insight-1",
                  type: "insight",
                  title: "Point 1",
                  children: [],
                },
              ],
            },
          ],
          anchor: { zoteroItemID: 1 },
          meta: { generatedBy: "llm" },
        },
      },
      {
        paperDrawerStyle:
          "opacity:0.5;transform:translateX(-172px);pointer-events:none;",
        nodeDetailStyle:
          "opacity:0.5;transform:translateX(207px);pointer-events:none;",
        minimapStyle: "left:206px;transition:none;",
      },
    );

    expect(html).toContain('class="zmm-left-paper-drawer"');
    expect(html).toContain(
      'style="opacity:0.5;transform:translateX(-172px);pointer-events:none;"',
    );
    expect(html).toContain('class="zmm-node-detail-panel zmm-canvas-detail"');
    expect(html).toContain(
      'style="opacity:0.5;transform:translateX(207px);pointer-events:none;"',
    );
    expect(html).toContain('class="zmm-canvas-minimap"');
    expect(html).toContain('style="left:206px;transition:none;"');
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
    expect(html).toContain(
      "缺乏高电位、高容量、结构稳定的Zn2+嵌入/脱出阴极材料",
    );
    expect(html).toContain("反应机制复杂且存在争议，尚未完全理解");
    expect(html).not.toContain("不应显示的分类摘要");
    expect(html).not.toContain("不应显示的重复句子");
    expect(html).not.toContain("这段详情不应出现在卡片里");
    expect(html).not.toContain("第二段详情也不应出现在卡片里");
    expect(html).toContain('class="zmm-canvas-shell"');
    expect(html).toContain('class="zmm-canvas-node zmm-canvas-node-point');
    expect(html).not.toContain("repeat(2,minmax(0,1fr))");
  });

  it("uses larger node typography and lets detail source text wrap without clipping", () => {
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
        children: [],
        anchor: { zoteroItemID: 1 },
        meta: { generatedBy: "llm" },
      },
    });

    expect(html).toContain(".zmm-canvas-node-title {");
    expect(html).toContain("font-size: 18px;");
    expect(html).toContain(".zmm-canvas-point-title {");
    expect(html).toContain("font-size: 17px;");
    expect(html).toContain(".zmm-canvas-detail-text {");
    expect(html).toContain("white-space: pre-wrap;");
    expect(html).toContain("word-break: break-word;");
    expect(html).toContain("background-color: #ffffff;");
    expect(html).toContain(".zmm-canvas-viewport {");
    expect(html).toContain(
      "background-position: var(--zmm-grid-offset-x, 0px) var(--zmm-grid-offset-y, 0px);",
    );
    expect(html).toContain(
      "background-size: var(--zmm-grid-size, 22px) var(--zmm-grid-size, 22px);",
    );
    expect(html).toContain("--zmm-grid-offset-x:0px");
  });
});
