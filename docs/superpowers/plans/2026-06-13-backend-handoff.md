# ZoteroMindMap 后端交接说明（2026-06-13）

## 当前分支

- 分支：`codex/mineru-llm-failure-fix`
- 当前 checkpoint commit：`f2a4d0c chore: checkpoint before backend data pipeline fixes`

## 本轮工作的目标

本轮原计划只处理自由画布的后端与数据链路，不动 UI，不动 `manifest`，不重新加入规则版。

重点目标有三项：

1. 修复第三级/叶子节点无法显示；
2. 多附件时正确选择正文全文 PDF；
3. 降低 `Open Mind Map` 打开耗时，并补阶段日志/缓存/并发控制。

---

## 已完成的修改

### 1. 已确认第三级节点消失的 root cause

已经确认问题不在自由画布渲染层，`tree-to-canvas` 本身支持第三级节点。

真正的根因在上游数据链：

1. LLM 现在返回的是新 schema：
   - `root.title`
   - `root.children[]`
   - `category.children[]`
2. 旧的 normalize 逻辑没有正确消费 `root.children`，导致 `collectSectionPoints()` 取不到叶子节点；
3. `llm-tree.ts` 会固定创建二级分类节点，即使每个分类 `children` 为空，也会继续生成树；
4. 空分类树之前被当成合法结果，还可能被缓存；
5. 画布最后拿到的是：
   - 根节点
   - 创新点 / 实验方法 / 主要结论
   - 但没有第三级叶子节点

结论：

- 不是前端布局丢节点；
- 是 `LLM response -> normalize -> build tree -> cache validation` 这一段把“只有分类、没有叶子”的结果误判成成功。

---

### 2. 已修复新 schema 对第三级节点的 normalize

已修改文件：

- `src/modules/summary/llm-normalize.ts`

已做的事：

1. `LLMSummaryPayload` 增加了 `root?: unknown`；
2. `normalizeLLMSummaryPayload()` 开始读取 `root.title`；
3. 新增了从 `root.children` 提取 section/leaf 的逻辑；
4. `collectSectionPoints()` 已能从 `payload.root` 读取第三级节点；
5. `coercePoint()` 会优先使用叶子节点的 `shortTitle`。

结果：

- 新 schema 下，第三级 leaf 已经能进入 `MindMapTree`。

---

### 3. 已增加“空分类树”判定，避免错误缓存

已修改/新增文件：

- `src/modules/summary/llm-tree-validation.ts`（新增）
- `src/modules/summary/llm-tree.ts`
- `src/modules/summary/open-mindmap-service.ts`

已做的事：

1. 新增树形校验工具：
   - `getMindMapTreeShapeStats(tree)`
   - `hasMindMapLeafNodes(tree)`
   - `validateBuiltTree(tree)`
2. 当整棵树没有任何叶子节点时，抛出：
   - `LLM_TREE_INCOMPLETE`
3. `open-mindmap-service.ts` 在读缓存时，若发现缓存树没有 leaf，会直接判为无效，不再复用；
4. `llm-tree.ts` 在主请求或 repair 结果仍只有分类节点时，不再当作成功。

结果：

- 旧的“只有二级分类”的缓存不会再被直接展示；
- 会重新走 LLM 生成，而不是继续污染自由画布。

---

### 4. 已更新 LLM prompt，明确要求必须输出叶子节点

已修改文件：

- `src/modules/summary/llm-prompt.ts`

已做的事：

1. 明确要求输出固定三层结构：
   - root
   - category
   - leaf
2. 明确禁止“只输出分类节点”；
3. 明确要求：
   - 根节点保留完整论文标题
   - 二级分类名保留完整名称
   - 仅叶子节点受 `shortTitle` 长度限制
4. repair prompt 也同步增强：
   - 要补 children
   - 不能返回 category-only 结构

结果：

- prompt 本身已经朝“必须带叶子节点”的方向约束；
- 现在既有 prompt 约束，也有 normalize/validation 兜底。

---

### 5. 已开始实现“正文全文 PDF 优先选择”

已修改文件：

- `src/modules/zotero/item-resolver.ts`

已做的事：

1. 新增 `selectPrimaryFullTextAttachment(...)`；
2. 增加了优先匹配规则：
   - `Full Text`
   - `Full Text PDF`
   - `Main Article`
   - `Article`
   - `正文`
   - `全文`
3. 增加了降权规则：
   - `Supporting Information`
   - `Supplementary`
   - `Supplement`
   - `SI`
   - `ESI`
   - `Appendix`
   - `Snapshot`
   - `HTML`
   - `cover`
4. 在多个 PDF 存在时，不再简单取数组第一项；
5. 已加入标题/路径 token overlap 打分，用父条目标题做匹配加权；
6. `resolveItemPDF(itemID)` 现在会基于选择结果返回主正文 PDF。

当前状态：

- 选择逻辑已经写好；
- 单元测试已经补上并通过；
- 但“选择原因/被忽略附件/耗时”还没有完整接到 `Open Mind Map` 的日志链里。

---

### 6. 已扩展错误码

已修改文件：

- `src/modules/domain/pipeline-error.ts`

新增/补充的错误码：

- `PARSE_CACHE_INVALID`
- `PRIMARY_PDF_SELECTION_FAILED`
- `LLM_TREE_INCOMPLETE`
- `MINDMAP_CACHE_INCOMPLETE`

作用：

- 后续可以把“找不到 PDF / 主正文选择失败 / LLM 树不完整 / 缓存不完整”从“网络错误”里分开。

---

## 已完成的测试

以下测试本轮已跑通：

1. `npm test -- tests/summary/llm-tree.test.ts`
2. `npm test -- tests/zotero/item-resolver.test.ts`
3. `npm test -- tests/summary/open-mindmap-service.test.ts`

测试覆盖了这些点：

- 新 schema 下第三级 leaf 能进入树；
- 只有分类节点时会触发 repair；
- repair 仍无 leaf 时抛 `LLM_TREE_INCOMPLETE`；
- 多附件时优先选正文 PDF；
- 单附件时直接使用唯一 PDF；
- 无 leaf 的旧缓存会被判无效并重新生成。

注意：

- 本轮**没有**重新跑完整 `npm run build`；
- 本轮**没有**重新跑全量 test；
- 当前只是目标测试通过。

---

## 当前工作树状态

当前已修改但未提交的文件：

- `src/modules/domain/pipeline-error.ts`
- `src/modules/summary/llm-normalize.ts`
- `src/modules/summary/llm-prompt.ts`
- `src/modules/summary/llm-tree.ts`
- `src/modules/summary/open-mindmap-service.ts`
- `src/modules/zotero/item-resolver.ts`
- `tests/summary/llm-tree.test.ts`
- `tests/summary/open-mindmap-service.test.ts`
- `tests/zotero/item-resolver.test.ts`
- `src/modules/summary/llm-tree-validation.ts`（新文件）

此外仓库根目录下还有很多历史 `.tmp-*` 未跟踪文件，本轮没有处理，也不应在新对话里误删。

---

## 还没有完成的事情

### A. 主正文 PDF 选择还没完全接入打开链路日志

还没完成：

1. `openMindMapForItem()` / `commands.ts` 仍然只调用 `resolveItemPDF(...)`；
2. 没有把以下信息打进日志：
   - `itemId`
   - `selectedAttachmentId`
   - `selectedAttachmentTitle`
   - `selectedPdfPath`
   - `otherAttachmentCount`
   - `selectionReason`
3. 也还没有把“ignored attachment: Supporting Information”这种日志补进去。

建议下一步：

- 保留现有 `resolveItemPDF(...)`；
- 新增一个 richer API，比如：
  - `resolvePrimaryItemPDF(...)`
  - 或让 `resolveItemPDF(...)` 返回完整 selection object
- 然后把 `commands.ts` 的打开链路切过去。

---

### B. 耗时埋点还没做

用户要求记录这些阶段耗时：

- `attachmentSelectionMs`
- `cacheReadMs`
- `mineruParseMs`
- `promptBuildMs`
- `llmRequestMs`
- `llmRepairMs`
- `normalizeMs`
- `figureMatchMs`
- `layoutMs`
- `renderMs`
- `totalMs`

当前状态：

- 这些耗时字段都还没实现；
- 也还没有真实阶段进度；
- 暂时还无法给出“1–2 分钟到底耗在哪一段”的精确数据。

建议下一步：

1. 在 `commands.ts`/`open-mindmap-service.ts` 记录：
   - 附件选择
   - 读缓存
   - 总耗时
2. 在 `llm-tree.ts` 记录：
   - prompt 构建
   - 主 LLM 请求
   - repair
   - normalize
   - figure match
3. 在 `mindmap-render.ts` 或视图层记录：
   - layout
   - render

注意：

- `src/modules/summary/llm-tree.ts` 已经比较接近 400 行；
- 继续往里塞逻辑不合适；
- 更好的做法是新增小型 metrics helper 文件。

---

### C. 并发去重只做了一半

当前状态：

- `commands.ts` 里有 `openTaskMap`，key 是 `zoteroItemID + attachmentItemID`；
- 但这个 map 在 `resolveItemPDF(...)` 之后才真正稳定；
- 如果用户在“选附件之前”连续点多次，同一个 item 仍可能重复进入前置流程。

建议下一步：

1. 先按 `itemId` 做更早层的 in-flight 去重；
2. 附件确定后再切到 attachment 级 key；
3. 或者在最外层直接做 item 级 Promise 复用。

---

### D. 旧缓存兼容/失效策略还没完全扫完

虽然已经解决了“空 leaf 缓存继续展示”的问题，但下面这几项还没完全做：

1. 旧规则版缓存彻底排除；
2. `ParsedDocument` 有效但 `MindMapTree` 无效时，确认只重跑 LLM、不重跑 MinerU；
3. `attachmentId + sourceHash + promptVersion + model` 的缓存键语义再核一遍；
4. 不完整旧缓存改报：
   - `MINDMAP_CACHE_INCOMPLETE`
   而不是静默当 null。

---

### E. 还没补的测试

还缺的重点测试：

1. `commands.ts` / 打开链路：
   - 重复点击不会创建两个任务
2. 阶段耗时日志：
   - 至少验证关键字段会输出
3. 主附件选择日志：
   - 选中正文 PDF
   - 忽略 Supporting Information
4. 如果要改 richer resolver：
   - 补对应单测
5. 如加入缓存错误细分：
   - 补 `PARSE_CACHE_INVALID / MINDMAP_CACHE_INCOMPLETE` 测试

---

## 新对话建议的继续顺序

建议严格按这个顺序接着做：

### Step 1

先把“主正文 PDF 选择”完整接进 `Open Mind Map` 链路，并把日志打出来。

目标：

- 解决“多附件时用错正文”的问题；
- 为后面分析耗时提供前置日志。

### Step 2

实现阶段耗时埋点与真实进度。

目标：

- 确认慢点是在：
  - 附件选择
  - 读缓存
  - MinerU
  - LLM
  - repair
  - normalize
  - layout/render

### Step 3

补 item 级并发去重，防止重复点击造成重复 LLM 请求。

### Step 4

把缓存失效语义细化完：

- 不完整树缓存
- 旧规则缓存
- ParsedDocument 有效但导图缓存无效

### Step 5

最后补测试并跑：

- 目标测试
- `npm run build`

---

## 当前不该做的事

新对话里继续时，仍然不要做这些事：

1. 不要重做自由画布 UI；
2. 不要改工具栏视觉；
3. 不要改 minimap 视觉；
4. 不要改左右浮层视觉；
5. 不要修改 `addon/manifest.json`；
6. 不要重新引入规则版；
7. 不要删除仓库里的 `.tmp-*` 文件；
8. 不要 `git reset`，不要丢弃当前未提交修改。

---

## 一句话状态总结

本轮已经把“第三级节点消失”的根因找到并修到了 `normalize + tree validation + cache validation` 这一层，也已经把“正文全文 PDF 优先选择”的核心逻辑写好并补了单测；但日志接线、耗时埋点、并发去重、缓存细化和完整 build/test 还没做完，新对话应从这些收尾工作继续。
