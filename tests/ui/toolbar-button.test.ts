import { afterEach, describe, expect, it, vi } from "vitest";

const openMindMapForItem = vi.fn();

vi.mock("../../src/modules/ui/commands", () => ({
  openMindMapForItem,
}));

type CommandListener = () => void;

class FakeButton {
  id = "";
  className = "";
  attributes = new Map<string, string>();
  listeners = new Map<string, CommandListener>();
  parent: FakeToolbar | null = null;

  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }

  getAttribute(name: string) {
    return this.attributes.get(name);
  }

  addEventListener(name: string, listener: CommandListener) {
    this.listeners.set(name, listener);
  }

  dispatch(name: string) {
    this.listeners.get(name)?.();
  }

  remove() {
    this.parent?.removeChild(this);
  }
}

class FakeLink {
  id = "";
  attributes = new Map<string, string>();

  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
}

class FakeSpacer {
  readonly tagName = "spacer";
}

class FakeToolbar {
  id = "zotero-items-toolbar";
  children: Array<FakeButton | FakeSpacer> = [new FakeSpacer()];

  querySelector(selector: string) {
    if (selector === 'spacer[flex="1"]') {
      return this.children.find((child) => child instanceof FakeSpacer) || null;
    }
    return null;
  }

  insertBefore(
    node: FakeButton,
    referenceNode: FakeButton | FakeSpacer | null,
  ) {
    node.parent = this;
    const index = referenceNode ? this.children.indexOf(referenceNode) : -1;
    if (index < 0) {
      this.children.push(node);
      return;
    }
    this.children.splice(index, 0, node);
  }

  removeChild(node: FakeButton) {
    const index = this.children.indexOf(node);
    if (index >= 0) {
      this.children.splice(index, 1);
      node.parent = null;
    }
  }
}

class FakeDocument {
  readonly documentElement = {
    appendChild: (node: FakeLink) => {
      this.links.push(node);
    },
  };
  private readonly links: FakeLink[] = [];

  constructor(private readonly toolbar: FakeToolbar) {}

  getElementById(id: string) {
    if (id === this.toolbar.id) {
      return this.toolbar;
    }
    const link = this.links.find((item) => item.id === id);
    if (link) {
      return link;
    }
    return (
      this.toolbar.children.find(
        (child) => child instanceof FakeButton && child.id === id,
      ) || null
    );
  }

  createXULElement(tagName: string) {
    if (tagName !== "toolbarbutton") {
      throw new Error(`Unexpected tag: ${tagName}`);
    }
    return new FakeButton();
  }

  createElement(tagName: string) {
    if (tagName !== "link") {
      throw new Error(`Unexpected tag: ${tagName}`);
    }
    return new FakeLink();
  }
}

function createWindow(selectedItemId?: number) {
  const toolbar = new FakeToolbar();
  const document = new FakeDocument(toolbar);
  return {
    toolbar,
    win: {
      document,
      ZoteroPane: {
        getSelectedItems: () =>
          selectedItemId ? [{ id: selectedItemId }] : [],
      },
    } as unknown as Window,
  };
}

describe("toolbar-button", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("mounts one button before the flexible spacer", async () => {
    vi.stubGlobal("Zotero", {
      getActiveZoteroPane: vi.fn(),
    });

    const { mountMindMapToolbarButton } =
      await import("../../src/modules/ui/toolbar-button");
    const { toolbar, win } = createWindow(12);

    mountMindMapToolbarButton(win);
    mountMindMapToolbarButton(win);

    expect(toolbar.children).toHaveLength(2);
    expect(toolbar.children[0]).toBeInstanceOf(FakeButton);
    expect(toolbar.children[1]).toBeInstanceOf(FakeSpacer);
    const button = toolbar.children[0] as FakeButton;
    expect(button.id).toBe("zoteromindmap-tb-open");
    expect(button.getAttribute("tooltiptext")).toBe("Open Mind Map");
  });

  it("opens the currently selected item when the button is clicked", async () => {
    vi.stubGlobal("Zotero", {
      getActiveZoteroPane: vi.fn(),
    });

    const { mountMindMapToolbarButton } =
      await import("../../src/modules/ui/toolbar-button");
    const { toolbar, win } = createWindow(27);

    mountMindMapToolbarButton(win);
    const button = toolbar.children[0] as FakeButton;
    button.dispatch("command");

    expect(openMindMapForItem).toHaveBeenCalledWith(27);
  });

  it("removes the mounted button on unmount", async () => {
    vi.stubGlobal("Zotero", {
      getActiveZoteroPane: vi.fn(),
    });

    const { mountMindMapToolbarButton, unmountMindMapToolbarButton } =
      await import("../../src/modules/ui/toolbar-button");
    const { toolbar, win } = createWindow(3);

    mountMindMapToolbarButton(win);
    unmountMindMapToolbarButton(win);

    expect(toolbar.children).toHaveLength(1);
    expect(toolbar.children[0]).toBeInstanceOf(FakeSpacer);
  });
});
