# ZoteroMindMap Hybrid LLM 接入与设置页方案

更新时间：2026-06-05

## 1. 本文目的

这份文档用于固定当前已经确认的方案，避免后续上下文压缩后丢失关键设计决策。

当前目标不是立刻写代码，而是先明确：

- 设置页要长成什么样
- `规则版 -> Hybrid LLM 增强` 要怎么接
- 第一版只做哪些内容
- 哪些内容明确不做

---

## 2. 已确认范围

### 2.1 设置页范围

设置页只保留两个标签：

- `API 接入点`
- `MinerU`

不做：

- `自定义`
- `Agent`

### 2.2 `API 接入点` 页范围

第一版只做一个固定服务商：

- `DeepSeek`

不做多服务商切换，不做删除/新增 provider，不做多卡片列表。

### 2.3 `MinerU` 页范围

`MinerU` 部分已经完成，不重写逻辑，只做位置调整：

- 把现有 MinerU 设置与 Manage Files 视图整体放进 `MinerU` 标签页

### 2.4 总结链路范围

采用：

- `先规则`
- `后 Hybrid`

即：

1. 先走现有 `MinerU -> Markdown -> PaperIR -> 规则抽取`
2. 再把规则抽出的候选证据交给 LLM 做轻量整理
3. 若 LLM 失败，则自动回退到规则版

---

## 3. 总体方案结论

### 3.1 接法选择

当前已确认采用：

- `接法 2：单接入点抽象 + DeepSeek 预设`

含义：

- 前端只显示一个 `DeepSeek` 配置卡片
- 但后端不要写死成“只能 DeepSeek”
- 后端应抽象成统一的 `LLM Summary Endpoint` / `SummaryClient`
- DeepSeek 只是第一种预设

这样做的原因：

- 第一版 UI 简洁
- 第一版实现范围可控
- 后续如果加入 OpenAI / OpenRouter / 本地兼容端点，不需要推翻后端

---

## 4. 设置页设计

## 4.1 标签结构

顶部标签栏固定为两个标签：

- `API 接入点`
- `MinerU`

要求：

- 视觉风格参考 `llm-for-zotero`
- 但只保留这两个标签
- 不出现 `自定义` 和 `Agent`

---

## 4.2 `API 接入点` 页内容

这一页不放副文案，不放说明段落开头介绍，直接进入配置卡片。

页面主体为一个固定卡片：

- 卡片标题：`DeepSeek`

卡片内部字段：

1. 认证模式
   - 固定值：`API 密钥`

2. 服务商
   - 固定值：`DeepSeek`

3. API URL
   - 默认值：`https://api.deepseek.com`
   - 可编辑

4. API 密钥
   - 密码框
   - 带显隐按钮

5. 模型名称
   - 用户手填
   - 不预置推荐模型
   - 不显示建议文案

6. 测试连接
   - 按钮：`测试`
   - 状态显示在按钮旁
   - 不使用弹窗

7. Hybrid 开关区
   - 开关：`启用 Hybrid 总结增强`
   - 开关：`失败时回退到规则版`

8. 输出与送模限制
   - 每类最多输出几点
   - 每类最多送入多少条候选证据
   - 最大送模字符数
   - 最大输出 token 数
   - 温度

### 4.2.1 明确不做的 UI

第一版不做：

- 多 provider 列表
- 添加 provider
- 删除 provider
- 模型列表下拉选择
- 协议切换器
- 自定义系统提示词编辑器
- Agent 配置项

---

## 4.3 `MinerU` 页内容

这一页直接承接现有成果，不重设计业务逻辑。

包含：

- 是否启用 MinerU
- API 密钥
- 测试连接
- 高级解析过滤器
- 管理文件
- 批量解析 / 修复缓存 / 删除缓存
- 解析状态视图

这里只调整页面挂载位置，不改解析链路设计。

---

## 5. 后端接入方案

## 5.1 总原则

第一版不要让 LLM 接管整篇论文总结。

正确链路应为：

`PDF -> MinerU Markdown -> PaperIR -> 规则抽取 -> Hybrid 轻量增强 -> 展示树`

其中：

- 规则负责“找对内容”
- LLM 负责“把内容压成更像人写的要点”

这比“全文直接扔给模型生成思维导图”更稳。

---

## 5.2 四层结构

### 第一层：解析层

输入：

- Zotero item / attachment

输出：

- MinerU Markdown

现状：

- 已完成

第一版不改：

- `MinerU v1`
- `MinerU v4`
- 缓存管理
- ZIP 解压

### 第二层：规则摘要层

输入：

- Markdown
- `PaperIR`

输出：

- `RuleSummaryBundle`

建议包含：

- `paperMeta`
- `innovationCandidates`
- `methodCandidates`
- `conclusionCandidates`
- `keywords`
- `evidenceRefs`
- `ruleSummaryTree`

职责：

- 先抽出候选证据
- 先生成纯规则版摘要
- 给 Hybrid 提供受控输入

### 第三层：LLM 增强层

输入：

- `RuleSummaryBundle`
- endpoint 配置

输出：

- `HybridSummaryResult`

职责：

- 不读全文
- 只读规则筛好的候选证据
- 输出结构化 JSON

### 第四层：展示层

输入：

- 规则版结果 或 Hybrid 结果

输出：

- 当前 UI 可直接消费的 summary tree

职责：

- 对 UI 屏蔽来源差异
- UI 只关心是“展示树”，不关心后端是规则版还是 Hybrid

---

## 5.3 后端抽象建议

建议新增一个轻量抽象层，而不是直接在 UI 中调用 DeepSeek。

建议概念：

- `SummaryEndpointProfile`
- `SummaryClient`
- `SummaryRequest`
- `SummaryResponse`

第一版只实现一个 profile：

- `DeepSeekPreset`

但接口不要写死为 DeepSeek 专属字段。

建议第一版协议选择：

- `OpenAI Chat Completions compatible`

原因：

- 适合结构化总结场景
- 请求格式轻
- 容易后续兼容 OpenAI / OpenRouter / 本地兼容端点
- 不需要先引入 agent/tool use 复杂度

---

## 6. Hybrid 生成策略

## 6.1 为什么不能直接喂全文

直接喂全文的问题：

- 成本高
- 波动大
- 幻觉风险更高
- 多附件 / 补充信息时更不稳
- 调试困难

所以 Hybrid 只做“最后一公里压缩与改写”。

---

## 6.2 推荐数据流

### 步骤 1：规则候选抽取

从 `PaperIR` 中抽出：

- 创新点候选
- 方法候选
- 结论候选

每类保留若干条高分证据。

### 步骤 2：构造送模包

只把以下信息送给 LLM：

- 标题
- 摘要（可选）
- 规则筛选后的候选片段
- 关键词
- 限定输出格式

不送整篇全文，不送完整章节树。

### 步骤 3：模型输出 JSON

输出格式应严格限制为 JSON。

建议结构：

```json
{
  "innovation": [
    {
      "title": "要点标题",
      "summary": "一句话总结",
      "evidenceRefIds": ["ev1", "ev2"]
    }
  ],
  "method": [
    {
      "title": "方法点标题",
      "summary": "一句话总结",
      "evidenceRefIds": ["ev3"]
    }
  ],
  "conclusion": [
    {
      "title": "结论点标题",
      "summary": "一句话总结",
      "evidenceRefIds": ["ev4"]
    }
  ]
}
```

### 步骤 4：JSON 校验

校验内容：

- 三个一级字段是否存在
- 每类是否为数组
- 每个点是否包含 `title` 和 `summary`
- 数量是否超限

### 步骤 5：回退或落盘

- JSON 合法：生成 Hybrid 展示树并缓存
- JSON 不合法：回退到规则版

---

## 7. 缓存策略

为了方便调试和后续升级，建议把缓存拆成三层。

### 7.1 Markdown 缓存

用途：

- 缓存 MinerU 解析结果

现状：

- 已有

### 7.2 规则摘要缓存

用途：

- 缓存规则抽取候选证据
- 缓存规则版 summary tree

建议包含：

- `ruleSummaryBundle`
- `promptInputPreview`（可选）
- `generatedAt`
- `sourceFingerprint`

### 7.3 Hybrid 摘要缓存

用途：

- 缓存 LLM 结果

建议包含：

- `provider`
- `baseUrl`
- `model`
- `promptVersion`
- `resultJson`
- `generatedAt`
- `fallbackUsed`
- `fallbackReason`

### 7.4 为什么要拆三层

这样做的好处：

- UI 改版时不用重跑 MinerU
- Prompt 改了可以只失效 Hybrid 层
- 规则改了可以只失效规则层和 Hybrid 层
- 排查问题时能明确是：
  - Markdown 有问题
  - 规则抽取有问题
  - LLM 总结有问题

---

## 8. 失败回退策略

第一版 Hybrid 必须保守。

以下情况直接回退规则版：

- 未开启 Hybrid
- API key 为空
- API URL 非法
- 模型名称为空
- 测试连接失败
- 调用超时
- 网络错误
- 返回非 JSON
- JSON 结构非法
- 模型输出类别缺失
- 输出为空

UI 行为：

- 不弹错误框
- 主视图仍然显示规则版
- 可在调试日志中查看失败原因

建议在 UI 上保留一个轻量来源标识：

- `规则版`
- `Hybrid`

---

## 9. 设置项与偏好项建议

建议新增一组与 LLM 总结相关的 prefs。

### 9.1 endpoint 基础项

- `summary.enabled`
- `summary.provider`
- `summary.baseUrl`
- `summary.apiKey`
- `summary.model`

### 9.2 Hybrid 行为项

- `summary.hybridEnabled`
- `summary.fallbackToRule`
- `summary.maxPointsPerCategory`
- `summary.maxEvidencePerCategory`
- `summary.maxInputChars`
- `summary.maxOutputTokens`
- `summary.temperature`

### 9.3 调试项

- `summary.debugLogging`
- `summary.lastTestStatus`
- `summary.lastTestMessage`

---

## 10. 与 `llm-for-zotero` 的借鉴关系

本项目应借鉴 `llm-for-zotero` 的“页面壳”和“provider 卡片组织方式”，但不要整套照搬。

适合借鉴：

- 顶部 tab bar 的视觉结构
- provider 卡片的输入布局
- API key 显隐
- 测试按钮 + 内联状态
- provider preset 思路

不建议直接照搬：

- `自定义`
- `Agent`
- 多 provider section 并存
- 面向 agent/tool use 的复杂协议覆盖层

结论：

- 借 UI 外壳
- 后端按 ZoteroMindMap 自己的 Hybrid 摘要需求重做

---

## 11. 当前第一版明确不做的内容

第一版不做：

- 多 provider
- 自定义协议
- 多模型预设下拉
- Prompt 编辑器
- Agent mode
- 全文直接送模总结
- 用户可配置复杂路由
- 每个附件单独指定不同模型

---

## 12. 推荐实施顺序

### 第一步：设置页改造

- 设置页变为两个标签：
  - `API 接入点`
  - `MinerU`
- 保持 MinerU 页工作不变

### 第二步：prefs 与 endpoint 抽象

- 新增 summary endpoint prefs
- 建立 `SummaryClient` 抽象
- 实现 DeepSeek 预设

### 第三步：测试连接

- 在设置页支持测试 DeepSeek 配置
- 状态内联显示

### 第四步：规则候选包

- 从现有规则版生成 `RuleSummaryBundle`

### 第五步：Hybrid 总结

- 把候选包送给 DeepSeek
- 输出 JSON
- 校验并转树

### 第六步：缓存与回退

- 新增规则层 / Hybrid 层缓存
- 回退策略生效

### 第七步：主视图来源标识

- 在 summary view 中标识当前显示的是：
  - `规则版`
  - `Hybrid`

---

## 13. 当前最终推荐方案

当前推荐方案总结如下：

- 设置页只保留两个标签：`API 接入点`、`MinerU`
- `API 接入点` 第一版只配置 `DeepSeek`
- `API URL` 可编辑
- `模型名称` 用户手填，不给推荐
- 不做副文案
- `MinerU` 原样迁入 `MinerU` 标签页
- 后端采用 `单接入点抽象 + DeepSeek 预设`
- 总结链路采用：
  - `规则抽取`
  - `Hybrid 轻量增强`
  - `失败回退规则版`
- 不让 LLM 接管全文，只处理规则抽取后的候选证据

这就是后续实现阶段应严格遵守的版本边界。
