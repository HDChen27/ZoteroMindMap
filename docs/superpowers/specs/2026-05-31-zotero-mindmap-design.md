# ZoteroMindMap Design Spec

- Date: `2026-05-31`
- Status: `draft-approved-in-chat`
- Scope: `MVP`

## 1. Goal

Build a Zotero plugin that converts a paper PDF into a navigable mind map.

The first version focuses on a single-paper workflow:

1. User selects a Zotero item with a PDF attachment.
2. Plugin sends the PDF to MinerU API for parsing.
3. Plugin converts MinerU Markdown into a stable intermediate structure.
4. Plugin transforms that structure into a mind map tree JSON.
5. Plugin opens a dedicated large mind map view for reading and navigation.

The product goal is not to become a full mind map editor in V1. The goal is to help the user quickly understand a paper's structure, key ideas, and supporting evidence, then jump back to the source when needed.

## 2. Product Shape

### 2.1 Entry Points

The plugin exposes two entry points:

- `Item pane` entry
  - Shows mind map status for the current item.
  - Provides actions such as open, regenerate, and view parsing status.
- `Right-click context menu` entry
  - Provides a fast command to generate or open the mind map for the selected item.

### 2.2 Main View

The item pane is only a lightweight entry and status surface.

The actual mind map opens in a dedicated large view. This view is the primary workspace for reading the generated map.

### 2.3 Information Style

The chosen information shape is `hybrid`:

- Upper levels preserve paper section structure.
- Lower levels extract key ideas from each section.

This keeps the map close to the paper while still being useful as a real reading aid.

## 3. External Dependency Strategy

### 3.1 MinerU

The plugin may call MinerU API directly.

MinerU is used as a PDF-to-Markdown parser, not as the final semantic layer. The plugin should treat MinerU output as input material, then normalize it into plugin-owned structures.

Recommended flow:

`Zotero Item -> PDF -> MinerU API -> Markdown -> mdast -> PaperIR -> MindMapTree`

### 3.2 Why Markdown as the Intermediate Asset

MinerU Markdown is preferred over direct PDF text extraction because:

- It preserves more useful structure than raw PDF text streams.
- It is easier to debug when parsing quality is poor.
- It creates a stable base for future AI summarization and export features.

## 4. Architecture

The plugin is divided into three layers.

### 4.1 Zotero Integration Layer

Responsibilities:

- Register item pane UI
- Register right-click menu actions
- Open dedicated mind map view
- Display parsing status, errors, and cache state

### 4.2 Parsing Orchestration Layer

Responsibilities:

- Resolve the main PDF attachment from the Zotero item
- Upload or send the PDF to MinerU API
- Poll parsing task state
- Retrieve Markdown and related metadata
- Cache parsing outputs
- Trigger downstream transformations

### 4.3 Mind Map Semantic Layer

Responsibilities:

- Parse Markdown into `mdast`
- Convert `mdast` into `PaperIR`
- Convert `PaperIR` into `MindMapTree`
- Provide a stable, UI-friendly tree structure

## 5. Data Model

### 5.1 Source Model

`PaperSource` stores raw source-level information:

- `zoteroItemID`
- `attachmentItemID`
- `pdfFileName`
- `mineruTaskId`
- `markdownText`
- `markdownHash`
- asset metadata if MinerU returns figures or related files

### 5.2 Intermediate Representation

`PaperIR` stores normalized paper structure:

- `frontmatter`
  - title
  - authors
  - abstract
  - keywords
- `sections`
  - hierarchical section tree
- `blocks`
  - normalized content blocks under sections

Supported block types in V1:

- `paragraph`
- `list`
- `table`
- `figureCaption`
- `quote`

Each block should carry source anchors when available:

- `blockId`
- `sectionId`
- `pageStart`
- `pageEnd`
- original text
- order index in Markdown

### 5.3 Mind Map Tree

Recommended node types:

- `paper`
- `section`
- `insight`
- `evidence`
- `figure`
- `table`

Recommended shape:

```ts
type MindMapNodeType =
  | "paper"
  | "section"
  | "insight"
  | "evidence"
  | "figure"
  | "table";

interface MindMapAnchor {
  zoteroItemID: number;
  attachmentItemID?: number;
  markdownSectionId?: string;
  sourceBlockId?: string;
  pageStart?: number;
  pageEnd?: number;
}

interface MindMapNode {
  id: string;
  type: MindMapNodeType;
  title: string;
  summary?: string;
  keywords?: string[];
  children: MindMapNode[];
  anchor?: MindMapAnchor;
  meta?: {
    level?: number;
    sectionType?:
      | "abstract"
      | "introduction"
      | "method"
      | "results"
      | "discussion"
      | "conclusion"
      | "other";
    importance?: 1 | 2 | 3;
    generatedBy?: "rule" | "llm" | "hybrid";
  };
}

interface MindMapTree {
  version: "1.0";
  root: MindMapNode;
  generatedAt: string;
  source: {
    zoteroItemID: number;
    attachmentItemID?: number;
    pdfFileName?: string;
    mineruTaskId?: string;
    markdownHash?: string;
  };
}
```

## 6. Transformation Rules

### 6.1 Markdown to mdast

Use `remark` and `remark-parse` to parse Markdown into `mdast`.

This layer only understands document structure. It should not contain domain summarization logic.

### 6.2 mdast to PaperIR

Rules:

- Build section hierarchy from heading levels.
- Group paragraphs, lists, tables, and figure captions under the current section.
- Preserve source order.
- Capture page and block anchors whenever available.

### 6.3 PaperIR to MindMapTree

Rules:

- Create one `paper` root node from the paper title.
- Convert top-level and mid-level sections into `section` nodes.
- Generate `insight` nodes from each section's main content.
- Generate `evidence` nodes from supporting blocks.
- Attach `figure` and `table` nodes only when the source contains clear labels or captions.

### 6.4 Section Normalization

Normalize common paper headings into:

- `abstract`
- `introduction`
- `method`
- `results`
- `discussion`
- `conclusion`
- `other`

This supports consistent ordering, icons, and default expansion behavior in the UI.

### 6.5 Complexity Control

V1 should constrain map density:

- Maximum displayed section depth: `3`
- Maximum `insight` nodes per section: `3`
- Maximum `evidence` nodes per insight: `3`

By default, V1 should ignore:

- references
- acknowledgements
- supplementary material instructions

## 7. LLM Strategy

The recommended strategy is `rules + optional LLM`.

Rules provide structural stability:

- section hierarchy
- block grouping
- anchor preservation
- final parent-child skeleton

LLM, when configured later, may enhance:

- one-line section summaries
- insight extraction
- importance ranking
- evidence compression

V1 should still work without LLM. In that case, the plugin degrades to a more section-oriented mind map.

## 8. Dedicated Mind Map View

### 8.1 Layout

The dedicated view should use a three-area layout:

- left: paper info and section navigation
- center: mind map canvas
- right: node detail panel

### 8.2 Main Behaviors

V1 behaviors:

1. `Open / focus`
   - Open the dedicated view from item pane or context menu.
   - If cache exists, load it directly.
   - If cache does not exist, show parsing state first and switch to the map when ready.

2. `Expand / collapse`
   - section nodes expanded by default
   - first layer of insight nodes expanded by default
   - evidence nodes collapsed by default

3. `Inspect node`
   - click a node to populate the right-side detail panel
   - do not immediately navigate away on single click

4. `Jump back to source`
   - open PDF
   - locate Zotero item
   - view Markdown source or source fragment

5. `Regenerate`
   - explicitly rerun MinerU parsing and downstream tree generation

## 9. Settings

V1 settings should include:

- MinerU API key
- connection test
- enable/disable MinerU parsing
- optional auto-parse for new papers

This follows the same mental model as existing Zotero plugins that expose external AI or parsing services.

## 10. Error Handling

Expected error cases:

- item has no PDF attachment
- MinerU API key missing
- MinerU task failed
- returned Markdown is too noisy to parse cleanly
- cache and source PDF are out of sync

V1 should always surface a readable status in the item pane and dedicated view.

The user should never be left guessing whether the plugin is idle, parsing, failed, or using cached output.

## 11. Out of Scope for V1

The following are explicitly out of scope:

- manual node editing
- freeform drag-based map editing
- multi-paper combined knowledge graphs
- collaboration or sync workflows
- advanced export formats such as XMind
- high-fidelity figure understanding

These may be added later, but they should not shape the V1 architecture in a way that increases early complexity.

## 12. MVP Success Criteria

V1 is successful if a user can:

1. select a Zotero paper with a PDF
2. trigger parsing from Zotero
3. get a readable mind map in a dedicated large view
4. inspect section summaries, key ideas, and supporting evidence
5. jump back to the original paper when needed

## 13. Implementation Notes

- Favor conservative module boundaries so the Zotero integration layer stays thin.
- Keep parsing and tree generation testable outside the UI layer.
- Prefer plugin-owned JSON cache files over UI-only in-memory state.
- Keep each source file under the project rule of roughly `400` lines where practical.
- Keep nesting shallow and split responsibilities early.

## 14. Open Assumptions

Current design assumptions:

- the plugin targets one-paper-at-a-time generation in V1
- MinerU API is available and acceptable as the primary parser
- the dedicated mind map view can be implemented as a Zotero plugin-managed large view rather than only inside the item pane
- LLM enhancement is optional and not required for the first working version
