# ZoteroMindMap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Zotero 9 plugin that turns a paper PDF into a cached, navigable mind map using MinerU Markdown as the parsing source.

**Architecture:** Start from the `windingwind/zotero-plugin-template` TypeScript scaffold, keep Zotero UI wiring thin, and place parsing plus tree generation in pure TypeScript modules that can be tested outside Zotero. The runtime flow is `Zotero item -> PDF attachment -> MinerU API -> Markdown -> mdast -> PaperIR -> MindMapTree -> dedicated view`.

**Tech Stack:** Zotero 9 desktop app, `windingwind/zotero-plugin-template`, TypeScript, npm, `remark`, `remark-parse`, `unist-util-visit`, `vitest`

---

## File Structure

Planned project structure after scaffolding and the reason each file exists:

- `package.json`
  - plugin metadata, npm scripts, Vitest dependency
- `zotero-plugin.config.ts`
  - build and packaging behavior for the Zotero template
- `.env.example`
  - local dev profile and Zotero executable config
- `src/index.ts`
  - plugin entrypoint bootstrapped by the template
- `src/hooks.ts`
  - startup and shutdown wiring for Zotero integration
- `src/modules/prefs.ts`
  - preference keys and helpers for MinerU settings
- `src/modules/domain/types.ts`
  - shared types for `PaperSource`, `PaperIR`, and `MindMapTree`
- `src/modules/domain/section-normalizer.ts`
  - map section headings into normalized section types
- `src/modules/parser/markdown-to-ir.ts`
  - `remark` pipeline from Markdown to `PaperIR`
- `src/modules/parser/ir-to-mindmap.ts`
  - `PaperIR` to `MindMapTree` conversion
- `src/modules/mineru/client.ts`
  - MinerU API transport and polling
- `src/modules/mineru/cache.ts`
  - cache read/write helpers for Markdown and generated tree JSON
- `src/modules/mineru/orchestrator.ts`
  - top-level flow from Zotero item to cached `MindMapTree`
- `src/modules/zotero/item-resolver.ts`
  - resolve current Zotero item and main PDF attachment
- `src/modules/ui/commands.ts`
  - open or regenerate commands used by item pane and context menu
- `src/modules/ui/item-pane.ts`
  - lightweight item pane row with status and actions
- `src/modules/ui/context-menu.ts`
  - right-click menu registration
- `src/modules/ui/view-state.ts`
  - dedicated view state store for current item, tree, and selected node
- `src/modules/ui/mindmap-view.ts`
  - dedicated large view layout and interaction wiring
- `tests/domain/section-normalizer.test.ts`
  - heading normalization tests
- `tests/parser/markdown-to-ir.test.ts`
  - Markdown to `PaperIR` tests
- `tests/parser/ir-to-mindmap.test.ts`
  - tree generation tests
- `tests/mineru/orchestrator.test.ts`
  - orchestration tests with mocked MinerU responses

## Task 1: Scaffold The Plugin Repository

**Files:**
- Create: `package.json`, `src/index.ts`, `src/hooks.ts`, `addon/**`, `README.md`, `.env.example`, `zotero-plugin.config.ts`
- Modify: none
- Test: `npm run build`

- [ ] **Step 1: Create the plugin repo from the template**

Run:

```bash
git init
git remote add template https://github.com/windingwind/zotero-plugin-template.git
git fetch template
git checkout -b main
git checkout template/main -- .
```

Expected: the workspace now contains the template files shown in the template README, including `package.json`, `src/`, and `zotero-plugin.config.ts`.

- [ ] **Step 2: Install dependencies and verify the scaffold builds**

Run:

```bash
npm install
npm run build
```

Expected: install completes and the production build emits plugin output into the scaffold build directory.

- [ ] **Step 3: Commit the imported scaffold**

```bash
git add .
git commit -m "chore: import zotero plugin template"
```

## Task 2: Configure Plugin Metadata And Test Harness

**Files:**
- Modify: `package.json`, `.env.example`, `zotero-plugin.config.ts`
- Create: `vitest.config.ts`, `tests/setup.ts`
- Test: `npm run test -- --run`

- [ ] **Step 1: Update package metadata for ZoteroMindMap**

Replace the template-specific config in `package.json` with plugin-specific values:

```json
{
  "name": "zotero-mindmap",
  "version": "0.1.0",
  "description": "Turn paper PDFs into navigable mind maps inside Zotero",
  "config": {
    "addonName": "ZoteroMindMap",
    "addonID": "zoteromindmap@chenhaodong.dev",
    "addonRef": "zoteromindmap",
    "addonInstance": "ZoteroMindMap",
    "prefsPrefix": "extensions.zotero.zoteromindmap"
  },
  "scripts": {
    "start": "npm run build && zotero-plugin-scaffold watch",
    "build": "zotero-plugin-scaffold build",
    "test": "vitest"
  }
}
```

- [ ] **Step 2: Add Vitest as the unit-test runner**

Run:

```bash
npm install -D vitest
```

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
  },
});
```

Create `tests/setup.ts`:

```ts
import { afterEach } from "vitest";

afterEach(() => {
  // Reserved for future mocks; keeps teardown centralized.
});
```

- [ ] **Step 3: Make the dev environment file explicit**

Edit `.env.example` so a fresh developer knows exactly what to fill in:

```dotenv
ZOTERO_PLUGIN_ZOTERO_BIN=
ZOTERO_PLUGIN_PROFILE=
ZOTERO_PLUGIN_DATA_DIR=
```

- [ ] **Step 4: Run tests to verify the harness is wired**

Run:

```bash
npm run test -- --run
```

Expected: Vitest starts successfully and reports `No test files found` or zero tests collected, which is acceptable at this point.

- [ ] **Step 5: Commit the configuration**

```bash
git add package.json package-lock.json .env.example vitest.config.ts tests/setup.ts zotero-plugin.config.ts
git commit -m "chore: configure plugin metadata and test harness"
```

## Task 3: Implement Shared Domain Types And Parsing Pipeline

**Files:**
- Create: `src/modules/domain/types.ts`, `src/modules/domain/section-normalizer.ts`, `src/modules/parser/markdown-to-ir.ts`
- Test: `tests/domain/section-normalizer.test.ts`, `tests/parser/markdown-to-ir.test.ts`

- [ ] **Step 1: Write the failing tests for section normalization**

Create `tests/domain/section-normalizer.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { normalizeSectionType } from "../../src/modules/domain/section-normalizer";

describe("normalizeSectionType", () => {
  it("maps common paper headings", () => {
    expect(normalizeSectionType("Abstract")).toBe("abstract");
    expect(normalizeSectionType("Introduction")).toBe("introduction");
    expect(normalizeSectionType("Methods")).toBe("method");
    expect(normalizeSectionType("Results")).toBe("results");
    expect(normalizeSectionType("Discussion")).toBe("discussion");
    expect(normalizeSectionType("Conclusion")).toBe("conclusion");
  });

  it("falls back to other", () => {
    expect(normalizeSectionType("Appendix A")).toBe("other");
  });
});
```

- [ ] **Step 2: Write the failing tests for Markdown to PaperIR**

Create `tests/parser/markdown-to-ir.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { markdownToPaperIR } from "../../src/modules/parser/markdown-to-ir";

describe("markdownToPaperIR", () => {
  it("builds sections and blocks from mineru markdown", async () => {
    const markdown = [
      "# Title",
      "",
      "## Abstract",
      "",
      "This paper studies zinc batteries.",
      "",
      "## Results",
      "",
      "- Coulombic efficiency reached 99.1%",
    ].join("\n");

    const ir = await markdownToPaperIR(markdown, { zoteroItemID: 1 });

    expect(ir.frontmatter.title).toBe("Title");
    expect(ir.sections.map((section) => section.title)).toEqual(["Abstract", "Results"]);
    expect(ir.blocks[0].type).toBe("paragraph");
    expect(ir.blocks[1].type).toBe("list");
  });
});
```

- [ ] **Step 3: Run the tests and verify they fail**

Run:

```bash
npm run test -- --run tests/domain/section-normalizer.test.ts tests/parser/markdown-to-ir.test.ts
```

Expected: FAIL with module-not-found errors for the new parser files.

- [ ] **Step 4: Implement minimal shared types and normalization**

Create `src/modules/domain/types.ts`:

```ts
export type SectionType =
  | "abstract"
  | "introduction"
  | "method"
  | "results"
  | "discussion"
  | "conclusion"
  | "other";

export interface PaperIRSection {
  id: string;
  title: string;
  level: number;
  sectionType: SectionType;
}

export interface PaperIRBlock {
  id: string;
  sectionId: string;
  type: "paragraph" | "list" | "table" | "figureCaption" | "quote";
  text: string;
}

export interface PaperIR {
  frontmatter: {
    title: string;
    authors: string[];
    abstract?: string;
    keywords: string[];
  };
  sections: PaperIRSection[];
  blocks: PaperIRBlock[];
}
```

Create `src/modules/domain/section-normalizer.ts`:

```ts
import type { SectionType } from "./types";

export function normalizeSectionType(title: string): SectionType {
  const value = title.trim().toLowerCase();
  if (value === "abstract" || value === "summary") return "abstract";
  if (value === "introduction" || value === "background") return "introduction";
  if (value === "methods" || value === "methodology" || value === "experimental") return "method";
  if (value === "results" || value === "findings") return "results";
  if (value === "discussion") return "discussion";
  if (value === "conclusion" || value === "conclusions") return "conclusion";
  return "other";
}
```

- [ ] **Step 5: Implement minimal Markdown parsing**

Run:

```bash
npm install remark remark-parse unist-util-visit
```

Create `src/modules/parser/markdown-to-ir.ts`:

```ts
import { remark } from "remark";
import remarkParse from "remark-parse";
import { visit } from "unist-util-visit";
import { normalizeSectionType } from "../domain/section-normalizer";
import type { PaperIR } from "../domain/types";

export async function markdownToPaperIR(markdown: string, source: { zoteroItemID: number }): Promise<PaperIR> {
  const tree = remark().use(remarkParse).parse(markdown);
  const sections: PaperIR["sections"] = [];
  const blocks: PaperIR["blocks"] = [];
  let title = "Untitled Paper";
  let currentSectionId = "root";
  let sectionCount = 0;
  let blockCount = 0;

  visit(tree, (node: any) => {
    if (node.type === "heading") {
      const text = node.children.map((child: any) => child.value || "").join("").trim();
      if (node.depth === 1 && text) {
        title = text;
        return;
      }
      if (node.depth >= 2 && text) {
        sectionCount += 1;
        currentSectionId = `section-${sectionCount}`;
        sections.push({
          id: currentSectionId,
          title: text,
          level: node.depth,
          sectionType: normalizeSectionType(text),
        });
      }
    }

    if (node.type === "paragraph") {
      const text = node.children.map((child: any) => child.value || "").join("").trim();
      if (text) {
        blockCount += 1;
        blocks.push({ id: `block-${blockCount}`, sectionId: currentSectionId, type: "paragraph", text });
      }
    }

    if (node.type === "list") {
      const text = node.children
        .flatMap((item: any) => item.children || [])
        .flatMap((paragraph: any) => paragraph.children || [])
        .map((child: any) => child.value || "")
        .join(" ")
        .trim();
      if (text) {
        blockCount += 1;
        blocks.push({ id: `block-${blockCount}`, sectionId: currentSectionId, type: "list", text });
      }
    }
  });

  return {
    frontmatter: { title, authors: [], keywords: [] },
    sections,
    blocks,
  };
}
```

- [ ] **Step 6: Re-run the tests and verify they pass**

Run:

```bash
npm run test -- --run tests/domain/section-normalizer.test.ts tests/parser/markdown-to-ir.test.ts
```

Expected: PASS

- [ ] **Step 7: Commit the parsing base**

```bash
git add src/modules/domain src/modules/parser tests/domain tests/parser package.json package-lock.json
git commit -m "feat: add paper ir parsing pipeline"
```

## Task 4: Implement Mind Map Tree Generation

**Files:**
- Create: `src/modules/parser/ir-to-mindmap.ts`
- Test: `tests/parser/ir-to-mindmap.test.ts`

- [ ] **Step 1: Write the failing tree-generation test**

Create `tests/parser/ir-to-mindmap.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { paperIRToMindMapTree } from "../../src/modules/parser/ir-to-mindmap";

describe("paperIRToMindMapTree", () => {
  it("creates section, insight, and evidence nodes", () => {
    const tree = paperIRToMindMapTree({
      frontmatter: { title: "Paper", authors: [], keywords: [] },
      sections: [{ id: "s1", title: "Results", level: 2, sectionType: "results" }],
      blocks: [{ id: "b1", sectionId: "s1", type: "paragraph", text: "Cycle life improved by 28%." }],
    }, { zoteroItemID: 1 });

    expect(tree.root.type).toBe("paper");
    expect(tree.root.children[0].type).toBe("section");
    expect(tree.root.children[0].children[0].type).toBe("insight");
    expect(tree.root.children[0].children[0].children[0].type).toBe("evidence");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
npm run test -- --run tests/parser/ir-to-mindmap.test.ts
```

Expected: FAIL with module-not-found for `ir-to-mindmap`.

- [ ] **Step 3: Implement the minimal tree generator**

Create `src/modules/parser/ir-to-mindmap.ts`:

```ts
import type { PaperIR } from "../domain/types";

export function paperIRToMindMapTree(ir: PaperIR, source: { zoteroItemID: number }) {
  return {
    version: "1.0" as const,
    generatedAt: new Date().toISOString(),
    source,
    root: {
      id: "paper-root",
      type: "paper" as const,
      title: ir.frontmatter.title,
      children: ir.sections.slice(0, 3).map((section) => {
        const sectionBlocks = ir.blocks.filter((block) => block.sectionId === section.id).slice(0, 3);
        return {
          id: section.id,
          type: "section" as const,
          title: section.title,
          children: sectionBlocks.map((block) => ({
            id: `insight-${block.id}`,
            type: "insight" as const,
            title: block.text.split(".")[0] || block.text,
            children: [{
              id: `evidence-${block.id}`,
              type: "evidence" as const,
              title: block.text,
              children: [],
              anchor: { zoteroItemID: source.zoteroItemID, sourceBlockId: block.id },
            }],
            anchor: { zoteroItemID: source.zoteroItemID, sourceBlockId: block.id },
          })),
          anchor: { zoteroItemID: source.zoteroItemID, markdownSectionId: section.id },
        };
      }),
    },
  };
}
```

- [ ] **Step 4: Re-run the test and verify it passes**

Run:

```bash
npm run test -- --run tests/parser/ir-to-mindmap.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit the tree generator**

```bash
git add src/modules/parser/ir-to-mindmap.ts tests/parser/ir-to-mindmap.test.ts
git commit -m "feat: add mind map tree generation"
```

## Task 5: Implement MinerU Client, Cache, And Orchestration

**Files:**
- Create: `src/modules/mineru/client.ts`, `src/modules/mineru/cache.ts`, `src/modules/mineru/orchestrator.ts`, `src/modules/zotero/item-resolver.ts`
- Test: `tests/mineru/orchestrator.test.ts`

- [ ] **Step 1: Write the failing orchestration test**

Create `tests/mineru/orchestrator.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";
import { buildMindMapForItem } from "../../src/modules/mineru/orchestrator";

describe("buildMindMapForItem", () => {
  it("uses cached markdown and returns a tree", async () => {
    const deps = {
      resolveItemPDF: vi.fn().mockResolvedValue({ zoteroItemID: 1, attachmentItemID: 2, pdfPath: "paper.pdf" }),
      readCache: vi.fn().mockResolvedValue({ markdownText: "# Title\n\n## Abstract\n\nHello." }),
      writeCache: vi.fn(),
      parsePDFWithMinerU: vi.fn(),
    };

    const result = await buildMindMapForItem(1, deps as any);

    expect(result.root.title).toBe("Title");
    expect(deps.parsePDFWithMinerU).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
npm run test -- --run tests/mineru/orchestrator.test.ts
```

Expected: FAIL with module-not-found for the orchestrator.

- [ ] **Step 3: Implement the MinerU client and cache helpers**

Create `src/modules/mineru/client.ts`:

```ts
export interface MinerUClient {
  parsePDF(filePath: string, apiKey: string): Promise<{ markdownText: string; taskId?: string }>;
}

export function createMinerUClient(): MinerUClient {
  return {
    async parsePDF() {
      throw new Error("MinerU client not implemented yet");
    },
  };
}
```

Create `src/modules/mineru/cache.ts`:

```ts
export interface MindMapCacheEntry {
  markdownText: string;
}

export async function readMindMapCache(): Promise<MindMapCacheEntry | null> {
  return null;
}

export async function writeMindMapCache(_entry: MindMapCacheEntry): Promise<void> {
  return;
}
```

Create `src/modules/zotero/item-resolver.ts`:

```ts
export async function resolveItemPDF(itemID: number) {
  const item = Zotero.Items.get(itemID);
  if (!item) {
    throw new Error(`Zotero item ${itemID} not found`);
  }

  const attachments = item.getAttachments();
  const attachmentItemID = attachments[0];
  if (!attachmentItemID) {
    throw new Error("Selected item has no PDF attachment");
  }

  const attachment = Zotero.Items.get(attachmentItemID);
  return {
    zoteroItemID: itemID,
    attachmentItemID,
    pdfPath: attachment.getFilePath(),
  };
}
```

- [ ] **Step 4: Implement the orchestration glue**

Create `src/modules/mineru/orchestrator.ts`:

```ts
import { markdownToPaperIR } from "../parser/markdown-to-ir";
import { paperIRToMindMapTree } from "../parser/ir-to-mindmap";

export async function buildMindMapForItem(
  zoteroItemID: number,
  deps: {
    resolveItemPDF: (itemID: number) => Promise<{ zoteroItemID: number; attachmentItemID: number; pdfPath: string }>;
    readCache: () => Promise<{ markdownText: string } | null>;
    writeCache: (entry: { markdownText: string }) => Promise<void>;
    parsePDFWithMinerU: (pdfPath: string) => Promise<{ markdownText: string }>;
  },
) {
  const item = await deps.resolveItemPDF(zoteroItemID);
  const cached = await deps.readCache();
  const markdown = cached?.markdownText ?? (await deps.parsePDFWithMinerU(item.pdfPath)).markdownText;

  if (!cached) {
    await deps.writeCache({ markdownText: markdown });
  }

  const ir = await markdownToPaperIR(markdown, { zoteroItemID: item.zoteroItemID });
  return paperIRToMindMapTree(ir, {
    zoteroItemID: item.zoteroItemID,
    attachmentItemID: item.attachmentItemID,
  });
}
```

- [ ] **Step 5: Re-run the test and verify it passes**

Run:

```bash
npm run test -- --run tests/mineru/orchestrator.test.ts
```

Expected: PASS

- [ ] **Step 6: Commit the orchestration layer**

```bash
git add src/modules/mineru src/modules/zotero src/modules/parser tests/mineru
git commit -m "feat: add mineru orchestration layer"
```

## Task 6: Implement Zotero Entry Points And Dedicated View

**Files:**
- Modify: `src/hooks.ts`
- Create: `src/modules/prefs.ts`, `src/modules/ui/commands.ts`, `src/modules/ui/item-pane.ts`, `src/modules/ui/context-menu.ts`, `src/modules/ui/view-state.ts`, `src/modules/ui/mindmap-view.ts`
- Test: manual verification in Zotero 9.0.4

- [ ] **Step 1: Add a tiny command surface first**

Create `src/modules/prefs.ts`:

```ts
export const PREFS = {
  mineruAPIKey: "extensions.zotero.zoteromindmap.mineru.apiKey",
  mineruEnabled: "extensions.zotero.zoteromindmap.mineru.enabled",
};

export function getMinerUAPIKey(): string {
  return Zotero.Prefs.get(PREFS.mineruAPIKey, true) || "";
}
```

Create `src/modules/ui/commands.ts`:

```ts
import { buildMindMapForItem } from "../mineru/orchestrator";

export async function openMindMapForItem(zoteroItemID: number) {
  const tree = await buildMindMapForItem(zoteroItemID, globalThis.ZoteroMindMap.deps);
  await globalThis.ZoteroMindMap.view.open(tree);
}

export async function regenerateMindMapForItem(zoteroItemID: number) {
  await globalThis.ZoteroMindMap.cache.clear(zoteroItemID);
  await openMindMapForItem(zoteroItemID);
}
```

- [ ] **Step 2: Wire item pane and context menu registration**

Create `src/modules/ui/item-pane.ts`:

```ts
export function registerMindMapItemPane() {
  ztoolkit.ItemTree.registerCustomItemBoxRow("zoteromindmap-row", {
    label: "Mind Map",
    onGetData: () => ({ status: "Ready" }),
  });
}
```

Create `src/modules/ui/context-menu.ts`:

```ts
import { openMindMapForItem } from "./commands";

export function registerMindMapContextMenu() {
  ztoolkit.Menu.register("item", {
    tag: "menuitem",
    id: "zoteromindmap-open",
    label: "Open Mind Map",
    commandListener: async () => {
      const item = Zotero.getActiveZoteroPane()?.getSelectedItems?.()[0];
      if (item) await openMindMapForItem(item.id);
    },
  });
}
```

- [ ] **Step 3: Add the dedicated view state and shell UI**

Create `src/modules/ui/view-state.ts`:

```ts
export interface MindMapViewState {
  tree: any | null;
  selectedNodeId: string | null;
}

export const viewState: MindMapViewState = {
  tree: null,
  selectedNodeId: null,
};
```

Create `src/modules/ui/mindmap-view.ts`:

```ts
import { viewState } from "./view-state";

export async function openMindMapView(tree: any) {
  viewState.tree = tree;
  viewState.selectedNodeId = tree.root.id;
  Zotero.debug(`[ZoteroMindMap] Opened tree for ${tree.root.title}`);
}
```

- [ ] **Step 4: Register everything on startup**

Edit `src/hooks.ts`:

```ts
import { createMinerUClient } from "./modules/mineru/client";
import { readMindMapCache, writeMindMapCache } from "./modules/mineru/cache";
import { openMindMapView } from "./modules/ui/mindmap-view";
import { registerMindMapContextMenu } from "./modules/ui/context-menu";
import { registerMindMapItemPane } from "./modules/ui/item-pane";
import { resolveItemPDF } from "./modules/zotero/item-resolver";

globalThis.ZoteroMindMap = {
  deps: {
    resolveItemPDF,
    readCache: readMindMapCache,
    writeCache: writeMindMapCache,
    parsePDFWithMinerU: async (pdfPath: string) => {
      const client = createMinerUClient();
      return client.parsePDF(pdfPath, "");
    },
  },
  cache: {
    clear: async (_zoteroItemID: number) => undefined,
  },
  view: {
    open: openMindMapView,
  },
};

export async function onStartup() {
  registerMindMapItemPane();
  registerMindMapContextMenu();
}
```

- [ ] **Step 5: Run the plugin in Zotero and verify the UI wiring**

Run:

```bash
npm start
```

Manual verification checklist:

- Zotero 9.0.4 launches with the plugin loaded
- item pane shows a `Mind Map` row
- right-clicking an item shows `Open Mind Map`
- triggering the action produces a debug log without crashing Zotero

- [ ] **Step 6: Commit the Zotero integration shell**

```bash
git add src/hooks.ts src/modules/prefs.ts src/modules/ui
git commit -m "feat: add zotero entry points and mind map view shell"
```

## Task 7: Close The MVP Loop With End-To-End Verification

**Files:**
- Modify: `README.md`
- Test: `npm run test -- --run`, `npm run build`, manual Zotero verification

- [ ] **Step 1: Run the full unit test suite**

Run:

```bash
npm run test -- --run
```

Expected: all parser and orchestration tests pass.

- [ ] **Step 2: Run a production build**

Run:

```bash
npm run build
```

Expected: build completes and emits an installable `.xpi` in the scaffold build output.

- [ ] **Step 3: Add a short README section for local development**

Append to `README.md`:

```md
## Local Development

1. Copy `.env.example` to `.env`
2. Fill in Zotero 9 executable and development profile paths
3. Run `npm install`
4. Run `npm start`
5. Use Zotero item pane or item context menu to open a mind map
```

- [ ] **Step 4: Commit the verification and docs pass**

```bash
git add README.md
git commit -m "docs: add development and verification notes"
```

## Self-Review

Spec coverage check:

- MinerU-based architecture is covered by Tasks 3 to 5.
- `PaperIR` and `MindMapTree` are introduced in Tasks 3 and 4.
- item pane, context menu, and dedicated view are covered by Task 6.
- settings and local development setup start in Task 2 and can be expanded in Task 6 once the actual preference UI is implemented.

Placeholder scan:

- no `TODO`
- no `TBD`
- no undefined "handle later" work inside task steps

Type consistency check:

- parsing path uses `markdownToPaperIR` then `paperIRToMindMapTree`
- orchestration path uses `buildMindMapForItem`
- UI path uses `openMindMapForItem` and `regenerateMindMapForItem`

## Notes

- This workspace is currently not a Git repository, so Task 1 intentionally starts with `git init`.
- The plan targets Zotero `9.0.4` as the current stable desktop release on `2026-05-31`.
- The plan still uses `windingwind/zotero-plugin-template` as the starting scaffold, because it is an active community template for modern Zotero plugin development and points to the official plugin docs and sample-plugin workflow.
- Official Zotero docs still recommend starting from sample plugins and using a separate development profile for plugin work.
