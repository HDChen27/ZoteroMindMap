# 2026-06-13 Source Location Followup

以下内容来自用户提供的定位到原文重构建议。保留原文，后续相关修复以此为准。

```text
刚才的修复没有真正解决“定位到原文”。

当前实现仍然只把 anchor.pageStart 传给 Zotero Reader，因此最多只能跳到某一页，不能定位到准确句子。并且当前逻辑在 source_text 匹配失败时，会退回到章节第一个有页码的 block，这会制造看似有页码、实际位置错误的锚点。

请暂停其他 UI 修改，专门重构“节点原文锚点 → Zotero Reader 精确定位”链路。

目标：

点击右侧详情卡的“定位到原文”后：

1. 打开正确的 PDF 附件；
2. 跳到正确的 PDF 页；
3. 滚动到对应原文句子或段落；
4. 最好短暂高亮对应区域；
5. 如果只有页码而没有坐标，才降级为页码定位；
6. 不允许静默跳到章节第一段并假装定位成功。

一、不要再只传 pageStart

当前链路大概是：

LLM node
→ markdownSectionId/sourceText
→ sourceBlockId/pageStart
→ Zotero Reader pageIndex

请改为：

LLM node
→ sourceBlockIds / source quote
→ PaperIR block/span
→ SourceAnchor
→ Zotero Reader NavLocation.position

SourceAnchor 建议结构：

type SourceAnchor = {
  attachmentId: number;
  sourceBlockId: string;
  pageIndex: number;          // Zotero 使用 0-based
  pageLabel?: string;
  rects?: number[][];         // [[x1, y1, x2, y2], ...]
  quote: string;
  normalizedQuote?: string;
  sectionId?: string;
  confidence: number;
  matchMethod:
    | "block-id"
    | "exact-quote"
    | "normalized-quote"
    | "fuzzy-quote"
    | "page-only";
};

Mind map leaf node 中保存：

anchor: SourceAnchor

不要再只保存：

pageStart
pageEnd
markdownSectionId

二、LLM 不应该自己猜页码和坐标

LLM prompt 中不要要求模型生成 pageStart、pageEnd 或 bbox。

正确做法：

1. 在送入 LLM 的正文块中给每个 block 一个稳定 ID，例如：

[BLOCK_ID=p12-b034]
正文内容……

2. 要求 LLM 对每个叶子节点返回：

{
  "shortTitle": "TA溶液化学刻蚀制备",
  "sourceBlockIds": ["p12-b034"],
  "sourceQuote": "其中锌阳极在室温下用0.01 M TA溶液……"
}

3. 后端根据 sourceBlockIds 从 PaperIR 中确定：
- attachmentId
- pageIndex
- bbox / rects
- 原文文本

不要让 LLM 直接输出不可信的页码。

三、禁止低质量的章节首块 fallback

当前逻辑：

source_text 匹配失败
→ 返回该章节第一个有页码的 block

请删除这种默认行为，或仅允许作为明确的低置信度 page-only fallback。

规则：

- block-id 精确存在：confidence = 1.0
- quote 精确匹配：confidence >= 0.95
- 规范化匹配：confidence >= 0.85
- fuzzy match：必须达到明确阈值，例如 >= 0.78
- 低于阈值：不要生成伪精确 rects
- 没有可靠匹配时：
  - 可以只跳到章节页；
  - UI/日志标明“仅定位到相关页面”；
  - 不要声称定位到原句。

四、保留并转换 MinerU 坐标

请检查 PaperIR.blocks 当前是否保存：

- page
- bbox
- pageWidth/pageHeight
- text
- line/span 坐标

如果 MinerU 已经返回 bbox，请完整保留，不要在 Markdown 转换时丢失。

建议：

type PaperIRBlock = {
  id: string;
  pageIndex: number;
  text: string;
  bbox?: [number, number, number, number];
  rects?: number[][];
  pageWidth?: number;
  pageHeight?: number;
  sectionId?: string;
};

需要明确检查：

1. MinerU 页码是 1-based 还是 0-based；
2. Zotero Reader 的 pageIndex 必须是 0-based；
3. 不要重复减 1；
4. MinerU bbox 的坐标原点和方向；
5. MinerU bbox 是否为像素坐标、PDF point 或归一化坐标；
6. 是否需要结合 pageWidth/pageHeight 转换成 Zotero PDF rect。

请单独实现：

convertMinerUBBoxToZoteroRects(block): number[][]

不要把坐标转换散落在 UI 代码里。

五、句子级定位不能只依赖段落 bbox

如果 MinerU 的 bbox 对应整个段落，最多只能定位到段落，不能准确高亮其中一句。

请实现两级方案：

方案 A：MinerU 有 line/span bbox

- 根据 sourceQuote 在 block 内的字符范围；
- 找出覆盖这些字符的 line/span；
- 合并其 bbox；
- 生成多个 rects；
- 精确定位对应句子。

方案 B：MinerU 只有 block bbox

- 先跳到对应 block；
- rects 使用 block bbox；
- UI 和日志标记 precision = "block"；
- 不要声称是 sentence-level。

如需真正句子级定位，可在对应 PDF 页读取 PDF.js textContent：

1. 获取 page text items；
2. 规范化拼接文本；
3. 在该页匹配 sourceQuote；
4. 找出匹配文本所覆盖的 text items；
5. 将 text item transform 转为 PDF rects；
6. 合并同一行相邻 rect；
7. 得到句子级 rects。

建议增加：

type AnchorPrecision = "sentence" | "block" | "page";

六、使用 Zotero Reader 的 position 定位

不要再只调用：

Zotero.Reader.open(attachmentId, {
  pageIndex
});

需要传：

const location = {
  pageIndex: anchor.pageIndex,
  position: anchor.rects?.length
    ? {
        pageIndex: anchor.pageIndex,
        rects: anchor.rects
      }
    : undefined
};

await Zotero.Reader.open(attachmentId, location);

或者根据当前 Zotero 版本实际 API：

await Zotero.Reader.open(attachmentId, {
  pageIndex: anchor.pageIndex,
  position: {
    pageIndex: anchor.pageIndex,
    rects: anchor.rects
  }
});

请以项目使用的 Zotero 版本实际签名为准，先检查 Zotero.Reader.open 的第二个参数结构。

如果 Reader 已经打开：
- 获取对应 reader instance；
- 调用其 navigate(location)；
- 不要只 focus 已打开的 reader 而忽略新位置。

七、必须使用 Zotero 内置阅读器

“定位到原文”按钮必须使用 Zotero 内置 PDF Reader。

不要走系统默认外部 PDF 阅读器，因为外部阅读器通常只能接收页码，无法使用 rects 做精确定位。

请检查：
- zotero-open.ts 是否调用了 Zotero.FileHandlers.open；
- 是否受用户 external reader 设置影响；
- 对“定位到原文”动作，应直接调用 Zotero.Reader.open / reader.navigate；
- 普通“打开 PDF”按钮仍可遵循用户默认阅读器设置。

八、临时高亮效果

定位后最好让用户清楚看到句子位置。

优先方案：
- 使用 location.position.rects 导航；
- 调用 Reader 支持的临时 highlightedPosition / navigation highlight；
- 高亮 1.5–3 秒后淡出；
- 不写入 Zotero 数据库；
- 不创建永久批注。

如果现有公开 API 无法做临时高亮：
- 先完成精确滚动；
- 不要自动创建大量永久 Zotero annotations；
- 将临时高亮列为独立 TODO。

除非确认不会污染用户库，否则不要通过创建真实批注来实现临时高亮。

九、重新生成旧缓存

现有 MindMapTree 缓存只有：

pageStart
sourceBlockId
markdownSectionId

没有 rects，因此旧缓存无法自动获得句子级定位。

请更新：

anchorSchemaVersion
promptVersion
mindMapSchemaVersion

旧缓存策略：

- 如果 ParsedDocument / PaperIR 中仍保留 block bbox：
  - 可以在加载缓存时重新补 anchor；
- 如果旧 PaperIR 已丢失 bbox：
  - 标记 anchor 为 page-only；
  - 或重新执行 MinerU 解析；
- 不要把旧 pageStart 当成精确定位结果。

修完后测试时必须重新生成该文献的 mind map 或迁移缓存，否则看不到效果。

十、增加诊断日志

点击“定位到原文”时输出：

nodeId
attachmentId
sourceBlockId
sourceQuote
pageIndex
pageLabel
rects
anchorPrecision
confidence
matchMethod
readerLocation

示例：

[locate-source]
nodeId=leaf-12
sourceBlockId=p4-b18
pageIndex=3
precision=sentence
confidence=0.97
rectCount=2
method=exact-quote

如果降级：

[locate-source]
precision=page
reason=ANCHOR_RECTS_MISSING

十一、测试要求

请补充测试：

1. pageStart=1 正确转为 pageIndex=0；
2. 不发生重复减 1；
3. block-id 精确定位到正确页；
4. 同一句文本在多个页面出现时，根据 block-id 选择正确页；
5. sourceQuote 精确匹配返回正确 block；
6. 模糊匹配低于阈值时不生成伪 rect；
7. MinerU bbox 正确转换为 Zotero rects；
8. 多行句子生成多个 rects；
9. Reader.open 收到 position.pageIndex 和 rects；
10. Reader 已打开时仍会 navigate 到新位置；
11. 外部 reader 设置不会影响“定位到原文”；
12. 旧缓存无 rects 时明确降级为 page-only；
13. 匹配失败时不再退回章节第一个 block。

十二、修改边界

可以修改：

- PaperIR block 类型；
- MinerU → PaperIR 映射；
- llm-tree.ts；
- anchor matcher；
- zotero-open.ts；
- mindmap-view.ts；
- cache schema；
- 相关测试。

不要修改：

- 当前自由画布布局；
- 节点视觉；
- 工具栏和小地图视觉；
- manifest；
- 不要重新加入规则版。

十三、执行顺序

Step 1：打印一个失败节点现有的完整 anchor 数据。
Step 2：确认错误来自页码、block 匹配还是缺失 bbox。
Step 3：保留并转换 MinerU bbox。
Step 4：让 LLM 返回 sourceBlockIds，而不是猜页码。
Step 5：实现 quote → block/span → rects。
Step 6：使用 Zotero Reader position 导航。
Step 7：移除章节首块伪 fallback。
Step 8：迁移或失效旧缓存。
Step 9：补测试并构建。

完成后请输出：

1. 当前定位错误的真正原因；
2. MinerU 是否提供了 block/line bbox；
3. 页码是如何从 MinerU 转成 Zotero pageIndex 的；
4. 是否实现了 sentence/block/page 三档精度；
5. Reader 最终收到的 location 对象示例；
6. 是否使用内置 Zotero Reader；
7. 旧缓存如何处理；
8. npm run build 和测试结果。
```
