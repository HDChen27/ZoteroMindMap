# 2026-06-13 MindMap Source Location Handoff

## 目的

这份文档用于在新对话中继续当前 `ZoteroMindMap` 工作，避免重新梳理本轮已经完成的修改。

当前工作围绕两个问题：

1. 右侧详情卡中的“原文内容”太短，经常只有短语，不是整句或整段。
2. “定位到原文”之前只传 `anchor.pageStart` 给 Zotero Reader，最多只能跳页，不能定位到正确句子/段落，而且匹配失败时会退回章节首块，制造伪精确定位。

## 当前代码状态

- 工作分支：`codex/mineru-llm-failure-fix`
- 当前基线 commit：`c02894c3873d65ae6b4cc1cf4db657d65b3c9865`
  - 这是“大改前先 commit”留下的 checkpoint commit
- 当前源码改动尚未提交

## 本轮已完成的核心修改

### 1. 新增 SourceAnchor 解析链路

已新增文件：

- `src/modules/summary/source-anchor.ts`

已实现：

- `SOURCE_ANCHOR_SCHEMA_VERSION = "source-anchor-v2"`
- `resolveSourceAnchor(...)`
- `convertMinerUBBoxToZoteroRects(...)`
- `getMatchedSourceBlock(...)`

行为规则：

- 优先使用 `sourceBlockIds`
- 其次使用 `sourceQuote`
- 匹配顺序：
  - `block-id`
  - `exact-quote`
  - `normalized-quote`
  - `fuzzy-quote`
  - `page-only`
- 模糊匹配阈值：`0.78`
- 低于阈值时：
  - 不生成伪 `rects`
  - 不写伪 `sourceBlockId`
  - 只做 `page-only` 降级

### 2. 扩展 MindMapAnchor / PaperIRBlock 类型

已修改：

- `src/modules/domain/types.ts`

新增的关键字段：

- `PaperIRBlock.pageIndex`
- `PaperIRBlock.pageLabel`
- `PaperIRBlock.rects`
- `PaperIRBlock.pageWidth`
- `PaperIRBlock.pageHeight`
- `MindMapAnchor.sourceBlockIds`
- `MindMapAnchor.pageIndex`
- `MindMapAnchor.pageLabel`
- `MindMapAnchor.rects`
- `MindMapAnchor.quote`
- `MindMapAnchor.normalizedQuote`
- `MindMapAnchor.confidence`
- `MindMapAnchor.matchMethod`
- `MindMapAnchor.precision`
- `MindMapAnchor.anchorSchemaVersion`
- `MindMapTree.source.anchorSchemaVersion`

旧字段仍保留：

- `markdownSectionId`
- `sourceBlockId`
- `pageStart`
- `pageEnd`

这样旧缓存不会立刻崩，但新逻辑不会再把旧 `pageStart` 冒充精确定位。

### 3. LLM 输入、Prompt、归一化已改成 block-aware

已修改：

- `src/modules/summary/llm-input.ts`
- `src/modules/summary/llm-prompt.ts`
- `src/modules/summary/llm-normalize.ts`
- `src/modules/summary/llm-normalize-helpers.ts`

关键变化：

- 输入正文块现在带 `[BLOCK_ID=... PAGE=...]` 标记
- prompt 明确要求返回：
  - `source_block_ids`
  - `source_quote`
- 不再让 LLM 猜页码或 bbox
- normalize 已支持兼容解析：
  - `source_block_ids`
  - `sourceBlockIds`
  - `source_block_id`
  - `sourceBlockId`
  - `source_quote`
  - `sourceQuote`

### 4. 详情卡“原文内容”已改为优先展示完整原文块

已修改：

- `src/modules/summary/llm-tree.ts`

关键变化：

- `LLM_SUMMARY_PROMPT_VERSION` 已从 `llm-v9` 升到 `llm-v10`
- 构树时不再使用旧的 `resolveLeafAnchor`
- 改用 `resolveSourceAnchor(...)`
- 如果 LLM 返回的是短语，但能匹配到正文块：
  - `detail.sourceTextOriginal` 会扩展为完整原文块/完整 quote
  - `detail.sourceTextCn` 也会在短语场景下回退为更完整文本
- 中文完整句子若本身已有句末标点，不会被错误替换

当前启发式：

- 中文少于 10 个字或无句末标点，认为是短语
- 英文少于 9 个词或无句末标点，认为是短语

### 5. “定位到原文”已切到内置 Zotero Reader 精确定位

已修改：

- `src/modules/ui/zotero-open.ts`
- `src/modules/ui/mindmap-view.ts`

新增：

- `buildReaderLocation(anchor)`
- `openSourceAnchorOrSelectItem(...)`
- `formatSourceLocateDiagnostic(...)`

新行为：

- 右侧卡片点击“定位到原文”时，不再调用只传 `page` 的 `openAttachmentOrSelectItem(...)`
- 改为调用 `openSourceAnchorOrSelectItem(...)`
- 优先使用 Zotero 内置 `Reader`
- 若已打开对应 reader，会尝试 `navigate(location)`
- 若未打开，会尝试 `Reader.open(attachmentId, location)`
- 若二参签名失败，会回退尝试旧三参形式
- 若旧缓存没有页码/坐标，也会先打开正确 PDF，而不是只选中文献条目

Reader 最终接收的位置对象形如：

```ts
{
  pageIndex: 3,
  position: {
    pageIndex: 3,
    rects: [[12, 24, 420, 96]]
  }
}
```

### 6. 已增加调试日志

点击“定位到原文”时会输出一行 `[locate-source]` 日志，包含：

- `nodeId`
- `attachmentId`
- `sourceBlockId`
- `sourceQuote`（截断到 80 字）
- `pageIndex`
- `pageLabel`
- `rectCount`
- `anchorPrecision`
- `confidence`
- `method`
- `readerLocation`

## 已补测试

新增测试文件：

- `tests/summary/source-anchor.test.ts`
- `tests/summary/llm-source-detail.test.ts`

修改测试文件：

- `tests/ui/zotero-open.test.ts`
- `tests/summary/open-mindmap-service.test.ts`
- `tests/mineru/cache-maintenance.test.ts`
- `tests/mineru/orchestrator-fixtures.ts`
- `tests/ui/commands.test.ts`
- `tests/ui/mindmap-view.test.ts`

覆盖点包括：

- page 1 正确转为 `pageIndex 0`
- 不重复减 1
- `block-id` 命中正确页
- 重复文本场景下按 `sourceBlockIds` 选对 block
- exact quote 命中
- fuzzy 低于阈值不伪造 rect
- bbox 转 rect
- 短语 source_text 扩展为完整原文块
- Reader 接收 `position.rects`
- 已打开 Reader 时仍 `navigate`
- 旧缓存无位置时仍打开正确 PDF

## 已验证

本轮最终验证结果：

- `npm test` 通过
  - `41` 个测试文件
  - `152` 个测试全部通过
- `npm run build` 通过
- `git diff --check` 通过

## 当前未提交改动

主要源码改动文件：

- `src/modules/domain/types.ts`
- `src/modules/summary/llm-input.ts`
- `src/modules/summary/llm-normalize-helpers.ts`
- `src/modules/summary/llm-normalize.ts`
- `src/modules/summary/llm-prompt.ts`
- `src/modules/summary/llm-tree.ts`
- `src/modules/ui/mindmap-view.ts`
- `src/modules/ui/zotero-open.ts`
- `src/modules/summary/source-anchor.ts`

主要测试改动文件：

- `tests/summary/source-anchor.test.ts`
- `tests/summary/llm-source-detail.test.ts`
- `tests/ui/zotero-open.test.ts`
- `tests/summary/open-mindmap-service.test.ts`
- `tests/mineru/cache-maintenance.test.ts`
- `tests/mineru/orchestrator-fixtures.ts`
- `tests/ui/commands.test.ts`
- `tests/ui/mindmap-view.test.ts`

## 新对话建议先做什么

如果在新对话里继续，建议按这个顺序：

1. 先确认是否需要把当前未提交改动提交成一个新 commit。
2. 安装/加载新 build 的插件版本。
3. 重新生成目标文献的 mind map。
   - 因为 `summaryPromptVersion` 已升级到 `llm-v10`
   - 旧 mindmap cache 会被当作 stale
4. 在 Zotero 中实际点一次右侧卡片的“定位到原文”，看真实 PDF 是否：
   - 打开了正确附件
   - 跳到了正确页
   - 滚到了正确段落
5. 如果仍不够精确，再继续查：
   - 当前 ParsedDocument / PaperIR 是否真的保留了可靠 bbox
   - MinerU ZIP 里是否还有 line/span 级布局信息未接入

## 当前已知边界

- 当前精度主要是 `block` 或 `page`
- 还没有真正做到 PDF text item 级别的 sentence rect 提取
- 也还没有实现临时高亮淡出效果
- 现在的 `convertMinerUBBoxToZoteroRects(...)` 本质上是把已有 block `bbox/rects` 直接传给 Reader
- 如果 ParsedDocument 本身没有更细粒度坐标，就只能做到 block/page 级定位

## 不要误操作的东西

- 不要处理或清理当前工作树里的 `.tmp-*` 未跟踪文件，除非用户明确要求
- 不要回退这次的 prompt version 升级
- 不要再恢复“匹配失败时退回章节第一段并假装成功”的旧逻辑
- 不要把“定位到原文”切回系统外部 PDF 阅读器

## 新对话可直接引用的简短说明

可以直接把下面这段贴给新对话：

```text
继续 E:\\agent\\ZoteroMindMap 当前分支 codex/mineru-llm-failure-fix 的工作。
先阅读 docs/superpowers/plans/2026-06-13-mindmap-source-location-handoff.md。
当前已完成：
1. 详情卡 source_text 短语扩展为完整句/段；
2. SourceAnchor + Zotero Reader rect/pageIndex 定位链路；
3. prompt 升级到 llm-v10，要求 source_block_ids/source_quote；
4. npm test(152) 和 npm run build 都已通过。
接下来优先做真实 Zotero 插件验证或继续提升 sentence-level 定位。
```
