# Pure LLM Summary Chain Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:test-driven-development` before implementation and `superpowers:verification-before-completion` before claiming success.

**Goal:** Replace the current `规则树 -> Hybrid 增强` summary path with a pure LLM summary chain while keeping MinerU parsing, Markdown caching, PaperIR organization, and the current mind map UI.

**Non-goals:** This change does not redesign the mind map UI, does not remove MinerU, and does not delete the rule pipeline yet. The rule pipeline remains as a fallback until the pure LLM path is stable.

**Content contract:** Follow [E:\agent\ZoteroMindMap\docs\mindmap-summary-spec.md](E:\agent\ZoteroMindMap\docs\mindmap-summary-spec.md) as the single source of truth. The generated structure must:

- classify the paper as `Research Article` or `Review`
- for `Research Article`, output:
  - `创新点`
  - `实验方法`
  - `主要结论`
- for `Review`, output:
  - `主题`
  - `当前问题`
  - `展望`
- keep each point short, non-repetitive, and suitable for quick scanning

---

## Current Architecture

Current runtime:

`PDF -> MinerU Markdown -> PaperIR -> 规则树 -> Hybrid 增强 -> MindMapTree -> UI`

Target runtime:

`PDF -> MinerU Markdown -> PaperIR -> LLM 输入包 -> 纯 LLM 结构化树 -> MindMapTree -> UI`

---

## Design Decisions

### Keep

- `src/modules/mineru/*`
- `src/modules/parser/markdown-to-ir.ts`
- `src/modules/summary/endpoint.ts`
- `src/modules/ui/mindmap-render.ts`
- existing MinerU caches and attachment resolution

### Replace or downgrade

- `src/modules/parser/paper-semantic-summary.ts`
  - keep only as fallback support if needed
- `src/modules/summary/hybrid.ts`
  - stop using it as the main generation path
- orchestrator summary branch
  - route by summary mode instead of always building the rule tree first

### New modules

- `src/modules/summary/llm-input.ts`
  - build a structured input package from metadata + PaperIR
- `src/modules/summary/llm-prompt.ts`
  - prompt templates for `Research Article` and `Review`
- `src/modules/summary/llm-tree.ts`
  - call the model, validate JSON, and convert it into `MindMapTree`
- `src/modules/summary/llm-schema.ts`
  - runtime guards for the LLM JSON payload

If any module exceeds 400 lines, split it immediately.

---

## Preference Model Changes

### Keep

- API URL
- API Key
- model name
- generation language
- temperature
- max output tokens

### Rename or repurpose

- `summaryHybridEnabled`
  - replace with `summaryLLMEnabled` or `summaryMode`
- `summaryFallbackToRule`
  - keep as fallback behavior during migration

### Add cache-sensitive fields

The cached tree metadata must include:

- `summaryMode`
- `summaryLanguage`
- `summaryModel`
- `summaryPromptVersion`
- `documentType`

This avoids stale English output after switching to Chinese and prevents old Hybrid caches from being reused as pure LLM output.

---

## LLM Generation Strategy

### Step 1: Paper type classification

Before generating the final tree, classify the paper as:

- `research`
- `review`

The classification can use a lightweight heuristic plus LLM confirmation if needed, but the final summary path is still pure LLM in the sense that semantic extraction is not delegated to the rule pipeline.

### Step 2: Input shaping

Build an input package from:

- title
- authors
- journal
- year
- keywords
- tags
- abstract
- normalized section list
- selected section snippets

### Step 3: Pure structured generation

The model must return strict JSON only. No prose wrappers.

#### Research schema

- `paperSummary`
- `innovation.points[]`
- `methods.points[]`
- `conclusion.points[]`

#### Review schema

- `paperSummary`
- `topic.points[]`
- `problems.points[]`
- `outlook.points[]`

Each point must be short:

- `title`: short label
- `summary`: one sentence only

The prompt must explicitly forbid:

- repeating the same fact across sections
- long paragraph summaries
- copying attachment titles like `Full Text PDF`
- outputting background information as innovation by default

---

## UI Expectations

The UI should keep the current layout but adapt labels by document type.

### Research labels

- `创新点`
- `实验方法`
- `主要结论`

### Review labels

- `主题`
- `当前问题`
- `展望`

### Source tag

Replace `Hybrid` with `LLM` for pure model output.

---

## Migration Plan

## Task 1: Introduce a pure LLM summary mode

**Files:**
- Modify: `src/modules/prefs.ts`
- Modify: settings UI files that read summary prefs
- Test: preference serialization and default value tests

- [ ] Add a new summary mode flag for pure LLM generation.
- [ ] Keep fallback-to-rule during the migration window.
- [ ] Make language and model changes invalidate old summary caches.

## Task 2: Build the LLM input package

**Files:**
- Create: `src/modules/summary/llm-input.ts`
- Test: `tests/summary/llm-input.test.ts`

- [ ] Convert `PaperIR + metadata` into a stable model input payload.
- [ ] Normalize section selection so long documents do not flood the prompt.
- [ ] Preserve enough evidence for `实验方法` extraction.

## Task 3: Add document-type-aware prompt generation

**Files:**
- Create: `src/modules/summary/llm-prompt.ts`
- Create: `src/modules/summary/llm-schema.ts`
- Test: `tests/summary/llm-prompt.test.ts`
- Test: `tests/summary/llm-schema.test.ts`

- [ ] Define strict JSON schemas for research and review output.
- [ ] Create Chinese and English prompt variants.
- [ ] Encode no-duplication and short-output constraints into the prompts.

## Task 4: Implement the pure LLM tree builder

**Files:**
- Create: `src/modules/summary/llm-tree.ts`
- Modify: `src/modules/summary/endpoint.ts` only if transport helpers are missing
- Test: `tests/summary/llm-tree.test.ts`

- [ ] Call the model with the structured prompt.
- [ ] Validate returned JSON.
- [ ] Convert the JSON into `MindMapTree`.
- [ ] Stamp cache metadata with mode, language, model, prompt version, and document type.

## Task 5: Switch orchestrator routing

**Files:**
- Modify: `src/modules/mineru/orchestrator.ts`
- Test: `tests/mineru/orchestrator.test.ts`

- [ ] Route summary generation by mode.
- [ ] Use pure LLM as the primary path when enabled.
- [ ] Keep rule fallback only when allowed and when the LLM path fails.
- [ ] Ensure selecting a title item and selecting its PDF attachment share the same summary semantics.

## Task 6: Update rendering labels

**Files:**
- Modify: `src/modules/ui/mindmap-render.ts`
- Test: rendering tests if present, otherwise orchestrator snapshot tests

- [ ] Show `LLM` as the source badge.
- [ ] Render research or review section labels correctly.
- [ ] Keep left-side metadata stable when the source is an attachment.

---

## Verification Checklist

- `npm run build`
- `npm run test -- --run`
- Manual checks in Zotero:
  - open from parent item title
  - open from PDF attachment
  - Chinese output when language is Chinese
  - English output when language is English
  - review paper produces `主题 / 当前问题 / 展望`
  - research paper produces `创新点 / 实验方法 / 主要结论`
  - no old Hybrid badge remains in the pure LLM path

---

## Rollout Notes

- During migration, do not delete the rule pipeline yet.
- Land the pure LLM path first.
- Make it the default only after verification is stable on both parent-item and attachment entry paths.
