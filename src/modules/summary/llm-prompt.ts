import type { PaperMetadata } from "../zotero/paper-metadata";
import type { SummaryPrefsState } from "../prefs";
import { buildLLMSummaryInput } from "./llm-input";
import type { PaperIR } from "../domain/types";

function normalizeInteger(
  value: string,
  fallback: number,
  min: number,
  max: number,
) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

function buildPaperTextBlock(
  ir: PaperIR,
  metadata: PaperMetadata,
  prefs: SummaryPrefsState,
) {
  const input = buildLLMSummaryInput(ir, metadata, prefs);
  const header = [
    `标题：${input.title}`,
    input.authors.length ? `作者：${input.authors.join(", ")}` : "",
    input.journal ? `期刊：${input.journal}` : "",
    input.year ? `年份：${input.year}` : "",
    input.abstract ? `摘要：${input.abstract}` : "",
    input.keywords.length ? `关键词：${input.keywords.join(" ; ")}` : "",
  ].filter(Boolean);

  const sections = input.sections.map((section) =>
    [`[${section.id}] ${section.title}`, section.snippet]
      .filter(Boolean)
      .join("\n"),
  );

  return [...header, ...sections].join("\n\n");
}

export function buildLLMPrompt(
  ir: PaperIR,
  metadata: PaperMetadata,
  prefs: SummaryPrefsState,
) {
  const input = buildLLMSummaryInput(ir, metadata, prefs);
  const languageRule =
    prefs.language === "en"
      ? "输出语言为英文。即使字段名为 root_summary_cn 和 summary_cn，字段值也必须使用英文。source_text 必须保留论文原文语言，不要翻译；若原文不是中文，source_text_cn 必须提供对应的简体中文翻译。"
      : "输出语言为简体中文。root_summary_cn 和 summary_cn 必须使用简体中文。source_text 必须保留论文原文语言，不要翻译；若原文不是中文，source_text_cn 必须提供对应的简体中文翻译。";

  return [
    "你是一个严谨的学术论文结构化分析助手。你的任务是把输入论文解析为适合 Zotero 插件展示的结构化 JSON。",
    "",
    "你必须严格遵守以下规则：",
    "",
    "1. 只能依据输入论文内容生成结果，不得引入论文外知识，不得猜测。",
    "2. 输出必须是合法 JSON，不要输出 Markdown、解释、注释或多余文本。",
    "3. 第二级节点固定，不允许新增、删除或改名。",
    "4. 根节点下面必须包含多个第二级分类节点；每个第二级分类节点下面必须包含 2 到 4 个第三级叶子节点，禁止只输出分类节点。",
    "5. 每个第三级节点必须有明确原文依据。",
    "6. 第三级节点 shortTitle 必须简短、具体，中文不超过 20 个字，英文不超过 8 个词；20 字限制只作用于第三级节点。",
    "7. 根节点显示完整论文标题，第二级分类显示完整分类名，不要截断根节点或分类节点标题。",
    "8. 不要因为 shortTitle 简化而减少节点数量。",
    "9. 每个第三级节点都必须保留 summary_cn、source_text、source_text_cn（原文不是中文时）、source_section、evidence_type、related_figures、confidence。",
    "9.1 source_text 必须是论文里的完整原句或完整紧邻句组，不得使用省略号，不得截断，不得把 summary_cn 伪装成原文。",
    "9.2 输入正文每个段落都有 [BLOCK_ID=...] 标记；每个第三级节点必须返回 source_block_ids，优先填写最直接支持该节点的 1 个 block id。",
    "9.3 每个第三级节点必须返回 source_quote；source_quote 必须从对应 BLOCK 原文中逐字复制完整句子或完整紧邻句组，不得只给短语。",
    "10. 不要把普通背景、仪器型号、常规测试、作者信息、基金信息、期刊信息、图表编号本身作为节点。",
    "11. 每个第三级节点都要尽量匹配相关图片；只有当图片内容确实与该节点有关时才关联。",
    "12. 不要因为图片编号相近就强行关联图片。",
    "13. 如果没有相关图片，related_figures 返回空数组。",
    "14. 宁可少生成节点，也不要生成低价值节点。",
    `15. ${languageRule}`,
    "",
    "论文类型判断规则：",
    "",
    '- 如果论文主要报道作者自己的实验、计算、模型、数据或方法，判定为 "research_article"。',
    '- 如果论文主要总结已有研究、比较不同路线、讨论挑战和未来方向，判定为 "review"。',
    "- 判断时必须结合摘要、引言末段、正文结构和结论，不能只看标题。",
    "",
    "如果是 research_article，第二级节点固定为：1. 创新点 2. 实验方法 3. 主要结论",
    "如果是 review，第二级节点固定为：1. 主题 2. 当前问题 3. 展望",
    "",
    "第三级节点筛选标准：",
    "",
    "【research_article】",
    "",
    "“创新点”只放：新材料、新结构、新机制、新策略、新体系、新方法；作者明确强调的新发现或首次报道；论文相对于已有工作的核心差异。",
    "“实验方法”只放：直接支撑论文核心结论的制备方法、实验设计、计算方法、表征方法、测试体系；对理解论文结果不可缺少的方法；不要放普通样品封装、普通背景条件、普通表征，除非它们是论文核心变量。",
    "“主要结论”只放：论文证明的主要性能结果；关键机制解释；结构-性能关系；最终科学结论或应用结论。",
    "",
    "【review】",
    "",
    "“主题”只放：综述覆盖的核心研究对象；主要材料体系、技术体系或应用体系；作者组织全文的主线。",
    "“当前问题”只放：综述明确指出的瓶颈、争议、不足或挑战；影响领域发展的关键限制因素。",
    "“展望”只放：作者明确提出的未来方向；设计原则；工程化路线；待解决科学问题。",
    "",
    "每个第三级节点必须包含：",
    "",
    "- shortTitle：第三级节点短标题，中文不超过 20 个字",
    "- title：可选，用于保留更完整的节点标题；如果提供，也必须与原文内容严格对应",
    "- summary_cn：中文或英文解释，用于右侧详情卡片",
    "- source_text：该节点对应的原文内容，必须来自论文",
    "- source_text_cn：如果 source_text 不是中文，这里必须给出对应的简体中文翻译；如果 source_text 本身就是中文，可以省略或与 source_text 相同；同样不得使用省略号或截断句子",
    '- source_block_ids：数组，填写直接支持该节点的 BLOCK_ID，例如 ["p4-b18"]；不要填写页码或坐标',
    "- source_quote：从 source_block_ids 对应正文块中逐字复制的完整原句或完整紧邻句组，不得只给短语",
    "- source_section：原文所在章节，优先使用输入里已有章节标题",
    '- evidence_type：可选值为 "abstract"、"introduction"、"method"、"result"、"discussion"、"conclusion"、"figure_caption"、"review_analysis"、"outlook"',
    "- related_figures：与该节点相关的图片数组",
    "- confidence：0 到 1 的小数",
    "",
    "图片匹配规则：",
    "",
    "- 只有满足以下条件之一，才可以把图片关联到节点：",
    "  1. 图片图注直接描述该节点涉及的材料、方法、结果或机制",
    "  2. 正文中讨论该节点时明确引用该图",
    "  3. 图片展示的是该节点的关键数据、结构、流程、机理或对比结果",
    "- 不要关联：仅出现在附近但内容无关的图片；只含普通实验装置或装饰性示意图的图片；与节点只有宽泛主题关系的图片",
    "",
    "输出 JSON 格式必须如下：",
    "",
    "{",
    '  "paper_type": "research_article 或 review",',
    '  "paper_type_confidence": 0.0,',
    '  "title": "论文标题",',
    '  "root_summary_cn": "一句话概括论文核心内容，不超过 50 字",',
    '  "root": {',
    '    "title": "完整论文标题",',
    '    "children": [',
    "      {",
    '        "title": "固定二级节点名称",',
    '        "children": [',
    "          {",
    '            "shortTitle": "第三级节点短标题",',
    '            "title": "可选的完整节点标题",',
    '            "summary_cn": "该节点对应内容的解释",',
    '            "source_text": "论文原文依据",',
    '            "source_text_cn": "原文不是中文时的简体中文翻译",',
    '            "source_block_ids": ["BLOCK_ID"],',
    '            "source_quote": "从对应 BLOCK 逐字复制的完整原句或完整紧邻句组",',
    '            "source_section": "章节名",',
    '            "evidence_type": "abstract/introduction/method/result/discussion/conclusion/figure_caption/review_analysis/outlook",',
    '            "related_figures": [',
    "              {",
    '                "figure_id": "图片编号，例如 Figure 1",',
    '                "caption": "图片图注",',
    '                "reason": "为什么该图片与该节点相关"',
    "              }",
    "            ],",
    '            "confidence": 0.0',
    "          }",
    "        ]",
    "      }",
    "    ]",
    "  }",
    "}",
    "",
    `节点数量限制：每个第二级节点最多 5 个第三级节点；优先保留 2 到 4 个高价值节点；证据不足时可以少于 2 个，但禁止所有分类 children 都为空数组。当前每类最多 ${normalizeInteger(prefs.maxPointsPerCategory, 4, 2, 5)} 个。`,
    "",
    "现在开始分析以下内容：",
    "",
    "【论文正文开始】",
    buildPaperTextBlock(ir, metadata, prefs),
    "【论文正文结束】",
    "",
    "【图片与图注信息开始】",
    JSON.stringify(input.figures, null, 2),
    "【图片与图注信息结束】",
  ].join("\n");
}

export function buildLLMRepairPrompt(
  originalOutput: string,
  reason: string,
  ir: PaperIR,
  metadata: PaperMetadata,
  prefs: SummaryPrefsState,
) {
  return [
    "你是一个严格的 JSON 修复助手。",
    `修复原因：${reason}`,
    "只能返回合法 JSON，不要输出解释。",
    "保留 paper_type、root_summary_cn 和 root.children 三层结构。",
    "research_article 的二级节点必须固定为：创新点、实验方法、主要结论。",
    "review 的二级节点必须固定为：主题、当前问题、展望。",
    "缺失的二级节点必须补成 children: []。",
    "禁止只返回分类节点；至少一个分类必须包含第三级叶子节点。",
    "第三级节点必须保留 shortTitle、summary_cn、source_text、source_section、evidence_type、related_figures、confidence。",
    "第三级节点必须保留 source_block_ids 和 source_quote；source_block_ids 来自输入正文的 [BLOCK_ID=...]，source_quote 必须从对应 BLOCK 逐字复制完整句子或完整紧邻句组。",
    "source_text、source_text_cn、source_quote 必须是完整句子，不得使用省略号，不得截断。",
    "如果 source_text 不是中文，必须补 source_text_cn。",
    "【论文正文开始】",
    buildPaperTextBlock(ir, metadata, prefs),
    "【论文正文结束】",
    "【图片与图注信息开始】",
    JSON.stringify(buildLLMSummaryInput(ir, metadata, prefs).figures, null, 2),
    "【图片与图注信息结束】",
    "【待修复输出开始】",
    originalOutput,
    "【待修复输出结束】",
  ].join("\n");
}
