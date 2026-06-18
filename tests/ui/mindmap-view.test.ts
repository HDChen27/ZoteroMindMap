import { afterEach, describe, expect, it, vi } from "vitest";
import { LLM_SUMMARY_PROMPT_VERSION } from "../../src/modules/summary/llm-tree";

describe("mindmap-view", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("opens the Zotero window at the medium default size", async () => {
    const open = vi.fn();

    class FakeDialog {
      addCell() {
        return this;
      }

      setDialogData() {
        return this;
      }

      open(...args: unknown[]) {
        open(...args);
      }
    }

    vi.stubGlobal("ztoolkit", {
      Dialog: FakeDialog,
      log: vi.fn(),
    });

    const { createMindMapWindowController } =
      await import("../../src/modules/ui/mindmap-view");

    createMindMapWindowController({
      title: "Paper A",
      showDebug: false,
    });

    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(
      "ZoteroMindMap",
      expect.objectContaining({
        centerscreen: true,
        resizable: true,
        fitContent: false,
        width: 1280,
        height: 820,
        noDialogMode: true,
      }),
    );
    expect(open.mock.calls[0]?.[1]).not.toHaveProperty("minWidth");
    expect(open.mock.calls[0]?.[1]).not.toHaveProperty("minHeight");
  });

  it("logs layoutMs and renderMs when the tree is displayed", async () => {
    const log = vi.fn();
    const root = {
      innerHTML: "",
      dataset: {},
      querySelector: vi.fn().mockReturnValue(null),
      querySelectorAll: vi.fn().mockReturnValue([]),
      addEventListener: vi.fn(),
    };

    class FakeDialog {
      window = {
        document: {
          getElementById: () => root,
        },
      };

      private dialogData: Record<string, () => void> = {};

      addCell() {
        return this;
      }

      setDialogData(data: Record<string, () => void>) {
        this.dialogData = data;
        return this;
      }

      open() {
        this.dialogData.loadCallback?.();
      }
    }

    vi.stubGlobal("ztoolkit", {
      Dialog: FakeDialog,
      log,
    });
    vi.spyOn(Date, "now")
      .mockImplementationOnce(() => 1000)
      .mockImplementationOnce(() => 1008)
      .mockImplementationOnce(() => 1008)
      .mockImplementationOnce(() => 1016);

    const { createMindMapWindowController } =
      await import("../../src/modules/ui/mindmap-view");

    const controller = createMindMapWindowController({
      title: "Paper A",
      showDebug: true,
    });
    controller.showTree({
      version: "1.0",
      generatedAt: "2026-06-13T00:00:00.000Z",
      source: {
        zoteroItemID: 1,
        attachmentItemID: 2,
        summaryMode: "llm",
        summaryLanguage: "zh-CN",
        summaryPromptVersion: LLM_SUMMARY_PROMPT_VERSION,
        summaryModel: "gpt-4.1",
        documentType: "research",
        contentSource: "mineru-markdown",
        paperMeta: {
          title: "Paper A",
          authors: [],
          keywords: [],
          tags: [],
        },
      },
      root: {
        id: "paper-root",
        type: "paper",
        title: "Paper A",
        children: [],
        meta: {
          generatedBy: "llm",
        },
      },
    });

    expect(
      log.mock.calls.some(
        ([scope, message]) =>
          scope === "ZoteroMindMap" &&
          /layoutMs=8 renderMs=\d+/.test(String(message)),
      ),
    ).toBe(true);
  });

  it("pans the canvas back to the right when the right detail card closes via blank click", async () => {
    const eventHandlers: Record<string, (event: any) => void> = {};
    // requestAnimationFrame 同步执行回调；配合递增的 Date.now 让动画一次到位，
    // 这样 animateViewportTo 的 onUpdate 会把目标 viewport 写入 viewState。
    let nowCounter = 1_000_000;
    const dateNowSpy = vi
      .spyOn(Date, "now")
      .mockImplementation(() => (nowCounter += 1000));
    const root = {
      innerHTML: "",
      dataset: {},
      ownerDocument: {
        defaultView: {
          requestAnimationFrame: vi.fn((cb: FrameRequestCallback) => {
            cb(performance.now());
            return 0;
          }),
          cancelAnimationFrame: vi.fn(),
        },
      },
      querySelector: vi.fn().mockReturnValue(null),
      querySelectorAll: vi.fn().mockReturnValue([]),
      addEventListener: vi.fn((name: string, handler: (event: any) => void) => {
        eventHandlers[name] = handler;
      }),
    };

    class FakeDialog {
      window = {
        document: {
          getElementById: () => root,
        },
      };

      private dialogData: Record<string, () => void> = {};

      addCell() {
        return this;
      }

      setDialogData(data: Record<string, () => void>) {
        this.dialogData = data;
        return this;
      }

      open() {
        this.dialogData.loadCallback?.();
      }
    }

    vi.stubGlobal("ztoolkit", {
      Dialog: FakeDialog,
      log: vi.fn(),
    });

    const { createMindMapWindowController } =
      await import("../../src/modules/ui/mindmap-view");
    const {
      getDetailPanDeltaX,
      isNodeDetailOpen,
      setMindMapViewport,
      setPaperDrawerOpen,
      viewState,
    } = await import("../../src/modules/ui/view-state");

    const controller = createMindMapWindowController({
      title: "Paper A",
      showDebug: false,
    });
    controller.showTree({
      version: "1.0",
      generatedAt: "2026-06-13T00:00:00.000Z",
      source: {
        zoteroItemID: 1,
        contentSource: "cached-markdown",
        paperMeta: {
          title: "Paper A",
          authors: [],
          keywords: [],
          tags: [],
        },
      },
      root: {
        id: "paper-root",
        type: "paper",
        title: "Paper A",
        children: [
          {
            id: "cat-1",
            type: "section",
            title: "创新点",
            children: [
              {
                id: "point-1",
                type: "insight",
                title: "Point 1",
                children: [],
              },
            ],
          },
        ],
        meta: {
          generatedBy: "llm",
        },
      },
    });

    // 设一个让内容右沿超出 nodeDetail frame 右沿的视口，确保打开时产生向左平移。
    // 先关掉左卡，使本次只测「右卡单独开 → 关闭回平移」。
    setPaperDrawerOpen(false);
    const beforeOpen = { x: 600, y: 48, scale: 1.33 };
    setMindMapViewport(beforeOpen);

    // 点击 insight 节点 → 打开右侧详情卡片 → 画布向左避让 + 记录 deltaX。
    eventHandlers.click?.({
      target: {
        getAttribute: (name: string) =>
          name === "data-node-id" ? "point-1" : null,
        parentElement: root,
        closest: (selector: string) =>
          selector === "[data-node-id]" ? {} : null,
      },
      preventDefault: vi.fn(),
    });

    expect(isNodeDetailOpen()).toBe(true);
    const deltaX = getDetailPanDeltaX();
    expect(deltaX).not.toBeNull();
    expect(deltaX!).toBeLessThan(0); // 向左避让，位移为负
    expect(viewState.viewport.x).toBeLessThan(beforeOpen.x); // 打开后向左移
    expect(viewState.viewport.scale).toBe(beforeOpen.scale); // 比例不变
    const openedViewportX = viewState.viewport.x;

    // 点击空白处 → 关闭右侧详情卡片 → 画布向右回平移。
    eventHandlers.click?.({
      target: {
        getAttribute: () => null,
        parentElement: root,
        closest: (selector: string) =>
          selector === ".zmm-canvas-shell" ? {} : null,
      },
      preventDefault: vi.fn(),
    });

    expect(isNodeDetailOpen()).toBe(false);
    expect(getDetailPanDeltaX()).toBeNull(); // 已清空
    // 向右回平移：x 增大（撤销当初向左避让的位移量）。
    expect(viewState.viewport.x).toBeGreaterThan(openedViewportX);
    expect(viewState.viewport.scale).toBe(beforeOpen.scale); // 仍然不缩放
    expect(viewState.viewport.y).toBe(beforeOpen.y); // y 不变

    dateNowSpy.mockRestore();
  });

  it("refits the canvas when the left paper drawer closes alone via blank click", async () => {
    const eventHandlers: Record<string, (event: any) => void> = {};
    let nowCounter = 1_000_000;
    const dateNowSpy = vi
      .spyOn(Date, "now")
      .mockImplementation(() => (nowCounter += 1000));
    const root = {
      innerHTML: "",
      dataset: {},
      ownerDocument: {
        defaultView: {
          requestAnimationFrame: vi.fn((cb: FrameRequestCallback) => {
            cb(performance.now());
            return 0;
          }),
          cancelAnimationFrame: vi.fn(),
        },
      },
      querySelector: vi.fn().mockReturnValue(null),
      querySelectorAll: vi.fn().mockReturnValue([]),
      addEventListener: vi.fn((name: string, handler: (event: any) => void) => {
        eventHandlers[name] = handler;
      }),
    };

    class FakeDialog {
      window = {
        document: {
          getElementById: () => root,
        },
      };

      private dialogData: Record<string, () => void> = {};

      addCell() {
        return this;
      }

      setDialogData(data: Record<string, () => void>) {
        this.dialogData = data;
        return this;
      }

      open() {
        this.dialogData.loadCallback?.();
      }
    }

    vi.stubGlobal("ztoolkit", {
      Dialog: FakeDialog,
      log: vi.fn(),
    });

    const { createMindMapWindowController } =
      await import("../../src/modules/ui/mindmap-view");
    const {
      isNodeDetailOpen,
      isPaperDrawerOpen,
      setMindMapViewport,
      viewState,
    } = await import("../../src/modules/ui/view-state");

    const controller = createMindMapWindowController({
      title: "Paper A",
      showDebug: false,
    });
    controller.showTree({
      version: "1.0",
      generatedAt: "2026-06-13T00:00:00.000Z",
      source: {
        zoteroItemID: 1,
        contentSource: "cached-markdown",
        paperMeta: {
          title: "Paper A",
          authors: [],
          keywords: [],
          tags: [],
        },
      },
      root: {
        id: "paper-root",
        type: "paper",
        title: "Paper A",
        children: [
          {
            id: "cat-1",
            type: "section",
            title: "创新点",
            children: [
              {
                id: "point-1",
                type: "insight",
                title: "Point 1",
                children: [],
              },
            ],
          },
        ],
        meta: {
          generatedBy: "llm",
        },
      },
    });

    // 左卡开（showTree 默认开）、右卡关。设一个非 fit 的视口，便于观察 fit 是否触发。
    expect(isPaperDrawerOpen()).toBe(true);
    expect(isNodeDetailOpen()).toBe(false);
    const beforeClose = { x: 900, y: 200, scale: 1.5 };
    setMindMapViewport(beforeClose);

    // 点击空白 → 单独关闭左卡 → 重新 fit（会改 scale 与位置）。
    eventHandlers.click?.({
      target: {
        getAttribute: () => null,
        parentElement: root,
        closest: (selector: string) =>
          selector === ".zmm-canvas-shell" ? {} : null,
      },
      preventDefault: vi.fn(),
    });

    expect(isPaperDrawerOpen()).toBe(false);
    expect(isNodeDetailOpen()).toBe(false);
    // fit 后视口应发生变化（scale 与 x 都会重新计算）。
    expect(viewState.viewport).not.toEqual(beforeClose);
    expect(viewState.viewport.scale).not.toBe(beforeClose.scale);

    dateNowSpy.mockRestore();
  });

  it("closes both cards at once and refits the canvas when both are open", async () => {
    const eventHandlers: Record<string, (event: any) => void> = {};
    let nowCounter = 1_000_000;
    const dateNowSpy = vi
      .spyOn(Date, "now")
      .mockImplementation(() => (nowCounter += 1000));
    const root = {
      innerHTML: "",
      dataset: {},
      ownerDocument: {
        defaultView: {
          requestAnimationFrame: vi.fn((cb: FrameRequestCallback) => {
            cb(performance.now());
            return 0;
          }),
          cancelAnimationFrame: vi.fn(),
        },
      },
      querySelector: vi.fn().mockReturnValue(null),
      querySelectorAll: vi.fn().mockReturnValue([]),
      addEventListener: vi.fn((name: string, handler: (event: any) => void) => {
        eventHandlers[name] = handler;
      }),
    };

    class FakeDialog {
      window = {
        document: {
          getElementById: () => root,
        },
      };

      private dialogData: Record<string, () => void> = {};

      addCell() {
        return this;
      }

      setDialogData(data: Record<string, () => void>) {
        this.dialogData = data;
        return this;
      }

      open() {
        this.dialogData.loadCallback?.();
      }
    }

    vi.stubGlobal("ztoolkit", {
      Dialog: FakeDialog,
      log: vi.fn(),
    });

    const { createMindMapWindowController } =
      await import("../../src/modules/ui/mindmap-view");
    const {
      getDetailPanDeltaX,
      isNodeDetailOpen,
      isPaperDrawerOpen,
      setDetailPanDeltaX,
      setMindMapViewport,
      setNodeDetailOpen,
      viewState,
    } = await import("../../src/modules/ui/view-state");

    const controller = createMindMapWindowController({
      title: "Paper A",
      showDebug: false,
    });
    controller.showTree({
      version: "1.0",
      generatedAt: "2026-06-13T00:00:00.000Z",
      source: {
        zoteroItemID: 1,
        contentSource: "cached-markdown",
        paperMeta: {
          title: "Paper A",
          authors: [],
          keywords: [],
          tags: [],
        },
      },
      root: {
        id: "paper-root",
        type: "paper",
        title: "Paper A",
        children: [
          {
            id: "cat-1",
            type: "section",
            title: "创新点",
            children: [
              {
                id: "point-1",
                type: "insight",
                title: "Point 1",
                children: [],
              },
            ],
          },
        ],
        meta: {
          generatedBy: "llm",
        },
      },
    });

    // 模拟左右双卡同时开，并设一个非平凡视口与残留 deltaX。
    const beforeClose = { x: 320, y: 80, scale: 1.2 };
    setMindMapViewport(beforeClose);
    setNodeDetailOpen(true);
    setDetailPanDeltaX(-150);

    // 点击空白 → 两卡一次性全关，并 fit 到双卡关闭后的完整可视区。
    eventHandlers.click?.({
      target: {
        getAttribute: () => null,
        parentElement: root,
        closest: (selector: string) =>
          selector === ".zmm-canvas-shell" ? {} : null,
      },
      preventDefault: vi.fn(),
    });

    expect(isPaperDrawerOpen()).toBe(false);
    expect(isNodeDetailOpen()).toBe(false);
    expect(getDetailPanDeltaX()).toBeNull(); // 残留 deltaX 被清空
    // 画布重新 fit：viewport 应发生变化（scale 与位置都重新计算）。
    expect(viewState.viewport).not.toEqual(beforeClose);
    expect(viewState.viewport.scale).not.toBe(beforeClose.scale);

    dateNowSpy.mockRestore();
  });

  it("updates the loading progress ring in place instead of rewriting innerHTML", async () => {
    const eventHandlers: Record<string, (event: any) => void> = {};
    let innerHtmlAssignCount = 0;
    let innerHtmlValue = "";
    // 假进度环元素：记录 strokeDashoffset 的写入。
    const ringStyle = { strokeDashoffset: "" };
    const ring = { style: ringStyle };
    const root = {
      get innerHTML() {
        return innerHtmlValue;
      },
      set innerHTML(value: string) {
        innerHtmlAssignCount += 1;
        innerHtmlValue = value;
      },
      dataset: {},
      ownerDocument: {
        defaultView: {
          // rAF 同步执行，让首帧入场动画的目标 offset 立即写入。
          requestAnimationFrame: vi.fn((cb: FrameRequestCallback) => {
            cb(performance.now());
            return 0;
          }),
          cancelAnimationFrame: vi.fn(),
        },
      },
      querySelector: vi.fn((selector: string) =>
        selector === "[data-zmm-progress-ring]" ? ring : null,
      ),
      querySelectorAll: vi.fn().mockReturnValue([]),
      addEventListener: vi.fn((name: string, handler: (event: any) => void) => {
        eventHandlers[name] = handler;
      }),
    };

    class FakeDialog {
      window = {
        document: {
          getElementById: () => root,
        },
      };

      private dialogData: Record<string, () => void> = {};

      addCell() {
        return this;
      }

      setDialogData(data: Record<string, () => void>) {
        this.dialogData = data;
        return this;
      }

      open() {
        this.dialogData.loadCallback?.();
      }
    }

    vi.stubGlobal("ztoolkit", {
      Dialog: FakeDialog,
      log: vi.fn(),
    });

    const { createMindMapWindowController } =
      await import("../../src/modules/ui/mindmap-view");

    const controller = createMindMapWindowController({
      title: "Paper A",
      showDebug: false,
    });

    // 创建时 loadCallback 已全量渲染 loading 页一次。
    const beforeFirst = innerHtmlAssignCount;
    expect(beforeFirst).toBeGreaterThanOrEqual(1);

    // 首次 showLoading（progress 变化）：应局部更新进度环，不重写 innerHTML。
    controller.showLoading({
      stage: "解析 PDF",
      message: "正在读取附件缓存",
      progress: 0.3,
    });
    expect(innerHtmlAssignCount).toBe(beforeFirst); // 未全量重写
    // 进度环 offset 已写入（对应 0.3）。
    expect(ringStyle.strokeDashoffset).not.toBe("");

    const offsetAfterFirst = ringStyle.strokeDashoffset;
    const htmlAfterFirst = innerHtmlValue;

    // 第二次 showLoading（progress 再变化）：仍局部更新，不重写 innerHTML。
    controller.showLoading({
      stage: "生成导图节点",
      message: "正在调用模型",
      progress: 0.72,
    });
    expect(innerHtmlAssignCount).toBe(beforeFirst); // 仍未全量重写
    expect(innerHtmlValue).toBe(htmlAfterFirst); // HTML 结构不变
    // 进度环 offset 已更新为 0.72 对应值（与 0.3 时不同）。
    expect(ringStyle.strokeDashoffset).not.toBe(offsetAfterFirst);
  });

  it("closes the blank-canvas context menu on blank click even when no side panels are open", async () => {
    const eventHandlers: Record<string, (event: any) => void> = {};
    let innerHtmlValue = "";
    const root = {
      get innerHTML() {
        return innerHtmlValue;
      },
      set innerHTML(value: string) {
        innerHtmlValue = value;
      },
      dataset: {},
      ownerDocument: {
        defaultView: {
          requestAnimationFrame: vi.fn((cb: FrameRequestCallback) => {
            cb(performance.now());
            return 0;
          }),
          cancelAnimationFrame: vi.fn(),
        },
      },
      querySelector: vi.fn().mockReturnValue(null),
      querySelectorAll: vi.fn().mockReturnValue([]),
      addEventListener: vi.fn((name: string, handler: (event: any) => void) => {
        eventHandlers[name] = handler;
      }),
      removeEventListener: vi.fn(),
    };

    class FakeDialog {
      window = {
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        document: {
          getElementById: () => root,
        },
      };

      private dialogData: Record<string, () => void> = {};

      addCell() {
        return this;
      }

      setDialogData(data: Record<string, () => void>) {
        this.dialogData = data;
        return this;
      }

      open() {
        this.dialogData.loadCallback?.();
      }
    }

    vi.stubGlobal("ztoolkit", {
      Dialog: FakeDialog,
      log: vi.fn(),
    });

    const { createMindMapWindowController } =
      await import("../../src/modules/ui/mindmap-view");
    const {
      getCanvasContextMenu,
      setCanvasContextMenu,
      setNodeDetailOpen,
      setPaperDrawerOpen,
    } = await import("../../src/modules/ui/view-state");

    const controller = createMindMapWindowController({
      title: "Paper A",
      showDebug: false,
    });
    controller.showTree({
      version: "1.0",
      generatedAt: "2026-06-13T00:00:00.000Z",
      source: {
        zoteroItemID: 1,
        contentSource: "cached-markdown",
        paperMeta: {
          title: "Paper A",
          authors: [],
          keywords: [],
          tags: [],
        },
      },
      root: {
        id: "paper-root",
        type: "paper",
        title: "Paper A",
        children: [],
        meta: {
          generatedBy: "llm",
        },
      },
    });

    setPaperDrawerOpen(false);
    setNodeDetailOpen(false);
    setCanvasContextMenu({ open: true, x: 300, y: 240 });
    controller.log("rerender context menu");
    expect(innerHtmlValue).toContain('class="zmm-canvas-context-menu"');
    expect(innerHtmlValue).toContain('data-open="true"');

    eventHandlers.click?.({
      target: {
        getAttribute: () => null,
        parentElement: root,
        closest: (selector: string) =>
          selector === ".zmm-canvas-shell" ? {} : null,
      },
      preventDefault: vi.fn(),
    });

    expect(getCanvasContextMenu().open).toBe(false);
    expect(innerHtmlValue).toContain('class="zmm-canvas-context-menu"');
    expect(innerHtmlValue).toContain('data-open="false"');
  });

  it("closes the minimap menu on blank click even when no side panels are open", async () => {
    const eventHandlers: Record<string, (event: any) => void> = {};
    let innerHtmlValue = "";
    const root = {
      get innerHTML() {
        return innerHtmlValue;
      },
      set innerHTML(value: string) {
        innerHtmlValue = value;
      },
      dataset: {},
      ownerDocument: {
        defaultView: {
          requestAnimationFrame: vi.fn((cb: FrameRequestCallback) => {
            cb(performance.now());
            return 0;
          }),
          cancelAnimationFrame: vi.fn(),
        },
      },
      querySelector: vi.fn().mockReturnValue(null),
      querySelectorAll: vi.fn().mockReturnValue([]),
      addEventListener: vi.fn((name: string, handler: (event: any) => void) => {
        eventHandlers[name] = handler;
      }),
      removeEventListener: vi.fn(),
    };

    class FakeDialog {
      window = {
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        document: {
          getElementById: () => root,
        },
      };

      private dialogData: Record<string, () => void> = {};

      addCell() {
        return this;
      }

      setDialogData(data: Record<string, () => void>) {
        this.dialogData = data;
        return this;
      }

      open() {
        this.dialogData.loadCallback?.();
      }
    }

    vi.stubGlobal("ztoolkit", {
      Dialog: FakeDialog,
      log: vi.fn(),
    });

    const { createMindMapWindowController } =
      await import("../../src/modules/ui/mindmap-view");
    const {
      isMinimapMenuOpen,
      setMinimapMenuOpen,
      setNodeDetailOpen,
      setPaperDrawerOpen,
    } = await import("../../src/modules/ui/view-state");

    const controller = createMindMapWindowController({
      title: "Paper A",
      showDebug: false,
    });
    controller.showTree({
      version: "1.0",
      generatedAt: "2026-06-13T00:00:00.000Z",
      source: {
        zoteroItemID: 1,
        contentSource: "cached-markdown",
        paperMeta: {
          title: "Paper A",
          authors: [],
          keywords: [],
          tags: [],
        },
      },
      root: {
        id: "paper-root",
        type: "paper",
        title: "Paper A",
        children: [],
        meta: {
          generatedBy: "llm",
        },
      },
    });

    setPaperDrawerOpen(false);
    setNodeDetailOpen(false);
    setMinimapMenuOpen(true);
    controller.log("rerender minimap menu");
    expect(innerHtmlValue).toContain('class="zmm-canvas-minimap-menu"');
    expect(innerHtmlValue).toContain('data-open="true"');

    eventHandlers.click?.({
      target: {
        getAttribute: () => null,
        parentElement: root,
        closest: (selector: string) =>
          selector === ".zmm-canvas-shell" ? {} : null,
      },
      preventDefault: vi.fn(),
    });

    expect(isMinimapMenuOpen()).toBe(false);
    expect(innerHtmlValue).toContain(
      'class="zmm-canvas-minimap-menu" data-open="false"',
    );
  });

  it("recomputes the minimap left offset from drawer overlap on resize", async () => {
    const eventHandlers: Record<string, (event: any) => void> = {};
    let resizeHandler: (() => void) | null = null;
    const stage = {
      clientHeight: 820,
      getBoundingClientRect: vi.fn(() => ({ top: 0 })),
    };
    const drawer = {
      offsetTop: 104,
      offsetHeight: 620,
      getBoundingClientRect: vi.fn(() => ({ top: 104, height: 620 })),
    };
    const minimapStyle = { left: "" };
    const minimap = { style: minimapStyle };
    const root = {
      innerHTML: "",
      dataset: {},
      ownerDocument: {
        defaultView: {
          requestAnimationFrame: vi.fn((cb: FrameRequestCallback) => {
            cb(performance.now());
            return 0;
          }),
          cancelAnimationFrame: vi.fn(),
        },
      },
      querySelector: vi.fn((selector: string) => {
        if (selector === ".zmm-canvas-stage") return stage;
        if (
          selector === '.zmm-left-paper-drawer[data-open="true"]' ||
          selector === ".zmm-left-paper-drawer"
        ) {
          return drawer;
        }
        if (selector === ".zmm-canvas-minimap") return minimap;
        return null;
      }),
      querySelectorAll: vi.fn().mockReturnValue([]),
      addEventListener: vi.fn((name: string, handler: (event: any) => void) => {
        eventHandlers[name] = handler;
      }),
      removeEventListener: vi.fn(),
    };

    class FakeDialog {
      window = {
        addEventListener: vi.fn((name: string, handler: () => void) => {
          if (name === "resize") {
            resizeHandler = handler;
          }
        }),
        removeEventListener: vi.fn(),
        document: {
          getElementById: () => root,
        },
      };

      private dialogData: Record<string, () => void> = {};

      addCell() {
        return this;
      }

      setDialogData(data: Record<string, () => void>) {
        this.dialogData = data;
        return this;
      }

      open() {
        this.dialogData.loadCallback?.();
      }
    }

    vi.stubGlobal("ztoolkit", {
      Dialog: FakeDialog,
      log: vi.fn(),
    });

    const { createMindMapWindowController } =
      await import("../../src/modules/ui/mindmap-view");

    const controller = createMindMapWindowController({
      title: "Paper A",
      showDebug: false,
    });
    controller.showTree({
      version: "1.0",
      generatedAt: "2026-06-13T00:00:00.000Z",
      source: {
        zoteroItemID: 1,
        contentSource: "cached-markdown",
        paperMeta: {
          title: "Paper A",
          authors: [],
          keywords: [],
          tags: [],
        },
      },
      root: {
        id: "paper-root",
        type: "paper",
        title: "Paper A",
        children: [],
        meta: {
          generatedBy: "llm",
        },
      },
    });

    expect(minimapStyle.left).toBe("380px");

    stage.clientHeight = 1200;
    drawer.offsetHeight = 420;
    drawer.getBoundingClientRect = vi.fn(() => ({ top: 104, height: 420 }));
    resizeHandler?.();

    expect(minimapStyle.left).toBe("32px");
  });
});
