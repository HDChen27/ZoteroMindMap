# ZoteroMindMap Hybrid LLM Settings Design

- Date: `2026-06-05`
- Status: `draft-approved-in-chat`
- Scope: `settings-page + hybrid-summary-backend`

## 1. Goal

Extend ZoteroMindMap from a pure rule-based summary workflow to a `rule-first, hybrid-optional` workflow.

The first iteration does not attempt to turn the plugin into a general multi-provider AI platform. It only adds the minimum settings and backend structure required to:

1. Keep the current rule-based summary path as the default.
2. Add a second summary path that uses an LLM only after rule extraction.
3. Configure that LLM path through a dedicated settings page.
4. Keep MinerU settings and file management intact by moving them under their own tab.

The product goal is controlled enhancement, not full AI takeover.

## 2. Scope

### 2.1 In Scope

- Add a settings tab structure with exactly two tabs:
  - `API 接入点`
  - `MinerU`
- Add a single `DeepSeek` endpoint card under `API 接入点`
- Add a backend abstraction for summary endpoints while exposing only DeepSeek in V1
- Add a hybrid summary flow:
  - rule extraction first
  - LLM refinement second
  - automatic fallback to rule output on failure
- Move the existing MinerU settings UI into the `MinerU` tab without redesigning its behavior

### 2.2 Out of Scope

- Multiple providers in the first UI
- Provider add/remove UI
- `自定义` tab
- `Agent` tab
- Prompt editor
- Full-text LLM summarization
- Per-item provider routing
- Per-attachment model switching

## 3. Product Shape

## 3.1 Settings Navigation

The ZoteroMindMap settings page should become a two-tab page:

- `API 接入点`
- `MinerU`

This follows the visual organization of `llm-for-zotero`, but only keeps the parts relevant to ZoteroMindMap.

## 3.2 `API 接入点` Tab

This tab should not contain a descriptive subtitle or explanatory paragraph above the form.

The page should open directly into a single fixed provider card:

- Card title: `DeepSeek`

Card fields:

1. `认证模式`
   - fixed to `API 密钥`
2. `服务商`
   - fixed to `DeepSeek`
3. `API URL`
   - editable
   - default: `https://api.deepseek.com`
4. `API 密钥`
   - password input
   - eye toggle
5. `模型名称`
   - free-text input
   - no default recommendation text
6. `测试`
   - explicit test button
   - inline result status
   - no popup dialog
7. Hybrid behavior options
   - `启用 Hybrid 总结增强`
   - `失败时回退到规则版`
8. Generation constraints
   - `每类最多输出几点`
   - `每类最多送入多少条候选证据`
   - `最大送模字符数`
   - `最大输出 Token 数`
   - `温度`

## 3.3 `MinerU` Tab

The existing MinerU page should be moved under the `MinerU` tab as-is.

This includes:

- API key configuration
- enable/disable
- test connection
- manage files
- parse/repair/delete cache
- parse status and logs

The purpose of this change is page organization, not MinerU feature redesign.

## 4. Architecture

## 4.1 Principle

The LLM should not summarize the paper from scratch.

The correct flow is:

`PDF -> MinerU Markdown -> PaperIR -> RuleSummaryBundle -> Hybrid LLM refinement -> UI tree`

This keeps responsibility split correctly:

- rules find candidate evidence
- LLM compresses and rewrites into cleaner summary points

## 4.2 Layers

### Layer 1: Parsing Layer

Existing responsibilities remain unchanged:

- resolve Zotero attachments
- parse PDFs through MinerU
- cache Markdown

Output:

- Markdown
- parse metadata

### Layer 2: Rule Summary Layer

This is the new intermediate layer that sits between parsing and presentation.

Input:

- Markdown
- `PaperIR`

Output:

- `RuleSummaryBundle`

Recommended contents:

- paper metadata
- extracted keywords
- innovation candidates
- method candidates
- conclusion candidates
- evidence references
- rule-only summary tree

This layer should already be useful without any LLM.

### Layer 3: Summary Endpoint Layer

This layer abstracts the model call.

It should not be DeepSeek-specific in shape, even though DeepSeek is the only visible provider in V1.

Recommended concepts:

- `SummaryEndpointProfile`
- `SummaryClient`
- `SummaryRequest`
- `SummaryResponse`

The first concrete profile is:

- `DeepSeekPreset`

### Layer 4: Hybrid Refinement Layer

Input:

- `RuleSummaryBundle`
- endpoint configuration

Output:

- structured hybrid summary result

Responsibilities:

- choose what evidence to send
- generate prompt input
- validate structured JSON
- fall back when needed

### Layer 5: View Projection Layer

Input:

- rule-only summary
- or hybrid summary

Output:

- UI-facing summary tree

The UI should not care whether the tree comes from rule mode or hybrid mode, except for a small source indicator.

## 5. Endpoint Strategy

## 5.1 Chosen Strategy

The selected integration strategy is:

- `single endpoint abstraction + DeepSeek preset`

Why:

- the first UI stays simple
- the backend remains extensible
- future providers can be added without redesigning the request layer

## 5.2 Protocol Choice

The first protocol should be:

- `OpenAI Chat Completions compatible`

Reasons:

- sufficient for structured summary generation
- lower complexity than tool-using agent flows
- easier to reuse later for OpenAI / OpenRouter / local compatible endpoints

DeepSeek V1 should therefore be implemented as:

- provider name: `DeepSeek`
- editable base URL
- chat-completions-style request body

## 6. Hybrid Summary Strategy

## 6.1 Why Hybrid Instead of Full LLM

Full LLM summarization is not the right first implementation because it is:

- more expensive
- harder to debug
- more likely to hallucinate
- harder to keep stable across article types

Hybrid is preferred because it constrains the model to a smaller, better-shaped task.

## 6.2 Data Flow

### Step 1: Rule Candidate Extraction

From `PaperIR`, extract scored candidates for:

- innovation
- method
- conclusion

### Step 2: Build Prompt Payload

Only send:

- title
- optional abstract
- selected evidence snippets
- keywords
- output constraints

Do not send the full paper by default.

### Step 3: Force Structured JSON Output

Recommended JSON shape:

```json
{
  "innovation": [
    {
      "title": "point title",
      "summary": "one-sentence summary",
      "evidenceRefIds": ["ev1", "ev2"]
    }
  ],
  "method": [
    {
      "title": "method title",
      "summary": "one-sentence summary",
      "evidenceRefIds": ["ev3"]
    }
  ],
  "conclusion": [
    {
      "title": "conclusion title",
      "summary": "one-sentence summary",
      "evidenceRefIds": ["ev4"]
    }
  ]
}
```

### Step 4: Validate

Validation must confirm:

- all three categories exist
- each category is an array
- each point has `title` and `summary`
- result sizes stay within configured limits

### Step 5: Convert Or Fall Back

- valid JSON -> build hybrid summary tree
- invalid or failed result -> use rule summary tree

## 7. Failure Strategy

Hybrid must be conservative.

Fallback to rule mode when:

- Hybrid is disabled
- API key is missing
- API URL is invalid
- model name is empty
- test connection fails
- network request fails
- timeout occurs
- JSON is malformed
- required categories are missing
- output is empty

UI behavior:

- no blocking popup
- keep rendering the rule summary
- record details in logs
- optionally show a small source label such as `规则版` or `Hybrid`

## 8. Caching Strategy

Three cache layers are recommended.

### 8.1 Markdown Cache

Existing MinerU output cache.

### 8.2 Rule Summary Cache

Stores:

- rule candidate bundle
- rule summary tree
- source fingerprint
- generation timestamp

### 8.3 Hybrid Summary Cache

Stores:

- provider
- base URL
- model
- prompt version
- validated JSON result
- generated timestamp
- fallback flag
- fallback reason

This split is important because it keeps parsing, rule extraction, and LLM refinement independently debuggable.

## 9. Preferences

Recommended new preference groups:

### 9.1 Endpoint Configuration

- `summary.provider`
- `summary.baseUrl`
- `summary.apiKey`
- `summary.model`

### 9.2 Hybrid Behavior

- `summary.hybridEnabled`
- `summary.fallbackToRule`
- `summary.maxPointsPerCategory`
- `summary.maxEvidencePerCategory`
- `summary.maxInputChars`
- `summary.maxOutputTokens`
- `summary.temperature`

### 9.3 Diagnostics

- `summary.debugLogging`
- `summary.lastTestStatus`
- `summary.lastTestMessage`

## 10. UX Rules

The first version should remain intentionally narrow.

Rules:

- no provider marketplace feel
- no agent framing
- no generic AI platform language
- no subtitle above the `API 接入点` page
- no model recommendation copy

This keeps the settings page aligned with the actual plugin purpose: paper summary enhancement.

## 11. References To Existing Work

This design should borrow selectively from `llm-for-zotero`:

Borrow:

- tab bar visual structure
- provider card structure
- API key visibility toggle
- test button and inline status

Do not borrow directly:

- customization page
- agent page
- heavy provider orchestration UI
- complex protocol matrix

## 12. Implementation Sequence

1. Refactor settings page into two tabs
2. Move current MinerU page into the `MinerU` tab
3. Add summary endpoint prefs
4. Add the `DeepSeek` card under `API 接入点`
5. Implement endpoint test connection
6. Add `RuleSummaryBundle`
7. Implement hybrid summary refinement
8. Add hybrid cache
9. Add fallback status indicator in the summary view

## 13. Acceptance Criteria

The design is considered correctly implemented when:

- the settings page shows exactly two tabs
- MinerU behavior still works after relocation
- `API 接入点` shows only the DeepSeek card
- the user can fill API URL, key, and model manually
- test connection works without popup dialogs
- the default summary path still works without any LLM configuration
- hybrid mode can be enabled and safely falls back to rules when model output fails

## 14. Companion Working Note

The informal working note for this spec is:

- `docs/hybrid-llm-settings-plan.md`

That file is allowed to stay more operational and implementation-oriented, while this spec acts as the formal design contract.
