# ZoteroMindMap MinerU 解析链路复盘

## 1. 我想实现的效果

这个插件当前想实现的目标，不是“把 PDF 打开一下”，而是一条完整、可批量工作的解析链路：

1. 在 Zotero 里识别一个条目下的所有 PDF 附件。
2. 小文件优先走 `MinerU v1 Agent`，因为路径更短、更快。
3. 超过 `v1` 官方限制的大文件，自动切到 `MinerU v4`。
4. 从 MinerU 拿到结构化 Markdown。
5. 用 Markdown 构造论文的树状信息，再生成思维导图视图。
6. 把结果缓存起来，后续重复打开时直接复用。
7. 在设置页的“管理文件”里能看到进度、状态、失败项，并能单独重试。

理想状态下，用户不需要关心 `v1` 还是 `v4`，也不需要手动分辨正文和 SI，插件应该自动判断并走通。

---

## 2. 我是怎么做的

当前实现大致分成三层：

### 2.1 入口层

- 设置页文件管理：`src/modules/ui/mineru-manage-files.ts`
- 单篇右键解析、批量解析、状态展示、调试日志，都在这一层接入。

这一层只负责“调度”，不直接实现解析协议。

### 2.2 解析客户端层

- `src/modules/mineru/client.ts`
- `src/modules/mineru/v4.ts`
- `src/modules/mineru/transfer.ts`
- `src/modules/mineru/zip.ts`

职责如下：

- `client.ts`
  - 先判断文件大小。
  - 小文件走 `v1 Agent API`。
  - 命中大小或页数限制后，切到 `v4`。
- `v4.ts`
  - 创建 batch。
  - 上传 PDF。
  - 轮询解析状态。
  - 下载 `full_zip_url`。
  - 从 ZIP 里提取 `full.md`。
- `transfer.ts`
  - 负责 PUT 上传 PDF。
  - 先尝试 `fetch`，失败后尝试 `Zotero.HTTP.request`。
- `zip.ts`
  - 负责解压 MinerU 返回的 ZIP，并找 `full.md`。

### 2.3 结果构造层

- `src/modules/mineru/orchestrator.ts`
- `src/modules/parser/markdown-to-ir.ts`
- `src/modules/parser/ir-to-mindmap.ts`

这一层负责把 Markdown 转成中间结构，再转成思维导图树。

---

## 3. 已经踩过的坑

这部分是已经踩过、并且基本确认过的问题。

### 3.1 v1 和 v4 不是同一套接口

一开始如果把它们当成同一种返回格式处理，会出错。

- `v1` 返回 `task_id + markdown_url`
- `v4` 返回 `batch_id + file_urls + full_zip_url`

这意味着：

- 轮询地址不同
- 成功态字段不同
- 最终下载物不同

### 3.2 上传成功不一定是 200

MinerU 的上传 URL 本质上更像对象存储预签名 URL，成功时可能返回：

- `200`
- `201`
- `204`

之前代码把上传成功写得过窄，会把 `204` 误判成失败。这个问题已经修过。

### 3.3 `fetch` 在 Zotero 环境下不总是稳定

浏览器里常见的 `fetch`，在 Zotero 插件环境里并不是总能像网页里那样可靠，尤其是：

- PUT 上传大文件
- 下载返回二进制 ZIP

因此后来补了 `Zotero.HTTP.request` fallback。

### 3.4 v4 状态不是线性的

`v4` 不一定直接从 `pending -> running -> done`。

它还可能出现：

- `waiting-file`
- `converting`
- 暂时 404 / 暂无 `extract_result`

如果把这些中间状态当成异常，会误报失败。这个问题也已经按 `llm-for-zotero` 的思路补过。

### 3.5 MinerU 返回的不是单个 Markdown，而是 ZIP

`v4` 最后不是直接给 `markdown_url`，而是 ZIP。

所以这里多了一层潜在故障：

1. ZIP 下载失败
2. ZIP 内容结构变了
3. ZIP 里没有 `full.md`

---

## 4. 当前还没解决的 bug 是什么

当前未解决的问题很明确：

**大文件在走 `MinerU v4` 路径时，仍然存在解析失败。**

已知现象：

- 小文件走 `v1` 已恢复可用。
- 以前能解析的小文件，现在也基本恢复了。
- 失败主要集中在超出 `v1 Agent` 官方限制、被强制切到 `v4` 的大文件。

也就是说，问题已经基本收敛到：

**`v4` 路径仍然不稳定，且失败更偏向真实大文件场景，而不是测试 mock 场景。**

---

## 5. 实际报错出现在哪里

这件事要分“用户看见的报错位置”和“代码真正抛错的位置”两层。

### 5.1 用户界面上

用户看到的报错，主要出现在设置页“管理文件”板块：

- 状态栏：`src/modules/ui/mineru-manage-files.ts`
- 调试日志：`src/modules/ui/mineru-manage-files.ts`

这里会显示类似：

- `解析失败：item=... attachment=... ...`
- 或某一步的 MinerU 调试信息

### 5.2 代码抛错点

真正可能抛出 `v4` 失败的地方，集中在：

#### `src/modules/mineru/v4.ts`

可能抛错的位置包括：

1. 创建任务失败
   - `Failed to create MinerU v4 parse task: HTTP ...`
2. 返回缺少 `batch_id` 或上传 URL
   - `MinerU v4 response is missing batch_id or upload URL`
3. 状态轮询返回业务错误
   - `MinerU v4 task polling failed`
4. 成功态缺少 `full_zip_url`
   - `MinerU v4 task completed without full_zip_url`
5. 状态明确失败
   - `MinerU v4 task failed`
6. 轮询超时
   - `MinerU v4 task polling timed out`

#### `src/modules/mineru/transfer.ts`

可能抛错的位置：

1. `fetch` PUT 上传失败
2. `Zotero.HTTP.request` fallback 也失败
3. 最终抛出：
   - `MinerU file upload failed with HTTP ...`
   - `MinerU file upload failed`

#### `src/modules/mineru/zip.ts`

可能抛错的位置：

1. ZIP 文件不是合法 ZIP
2. ZIP 内没有 `full.md`
3. 当前错误文案：
   - `MinerU ZIP result does not contain full.md. Files: ...`

---

## 6. 哪个文件最可能有问题

如果只选一个“最可能还藏着根问题”的文件，我会优先怀疑：

**`src/modules/mineru/v4.ts`**

原因不是它代码写得最差，而是它承担了最多“和外部服务真实契约对接”的不确定性：

1. 任务创建协议在这里。
2. 轮询协议在这里。
3. 中间状态兼容在这里。
4. ZIP 下载和成功态判断也在这里。

它是整个 `v4` 流程的协议汇合点。

如果要排第二个，我会选：

**`src/modules/mineru/transfer.ts`**

因为大文件比小文件更容易把上传层的问题放大出来。

---

## 7. 根因分析

下面这部分是当前最重要的判断。

### 7.1 已经基本排除的根因

以下几项现在不是主因，或者至少不是唯一主因：

#### 不是“语言参数一定写错了”

`language: "ch"` 这一项可能并不完美，但从现象看：

- 以前很多中文文献可以解析
- 现在小文件也可以解析

这说明语言参数最多是“兼容性风险”，不是当前大文件失败的主导根因。

#### 不是“右键入口或设置页 UI 导致失败”

UI 只是发起解析，不负责 MinerU 协议本身。
所以当前大文件失败，不是设置页导致的。

#### 不是“204 上传状态误判”

这个问题之前存在，但已经修过。
如果现在还有大文件失败，至少说明根因不止这一处。

### 7.2 当前最像根因的方向

我认为当前最可疑的根因有三个，而且它们可能是叠加的。

#### 根因候选 A：`v4` 真实接口契约仍然和当前实现不完全一致

虽然代码已经参考了 `llm-for-zotero`，但仍可能存在下面这些真实差异：

- 某些 batch 状态字段名会变
- 某些大文件任务在更长时间内没有 `extract_result`
- 某些成功态返回的数据结构并不总是 `extract_result[0].full_zip_url`
- 某些失败态错误信息不在 `err_msg`

为什么这个方向最可疑：

- mock 测试都能过
- 小文件链路能过
- 大文件真实场景仍失败

这通常意味着：

**测试覆盖了“预期协议”，但真实服务在边界场景下并不完全遵守这套预期。**

#### 根因候选 B：大文件上传虽然返回成功，但服务端没有真正进入稳定可轮询状态

也就是表面成功、实际没完全落库或没完全注册。

这会表现为：

- 上传返回 2xx
- 但后续长时间 `waiting-file`
- 或一直没有 `extract_result`
- 或轮询结果偶发不可用

为什么这个方向值得怀疑：

- 大文件更容易触发对象存储、服务端异步入队、延迟可见性问题
- `v4.ts` 现在虽然已经对中间状态更宽容，但可能还不够宽容

#### 根因候选 C：最终 ZIP 的内容结构在大文件场景下和小文件不同

例如：

- 返回的是部分结果 ZIP
- 返回文件里主 Markdown 不是 `full.md`
- ZIP 里是别的命名约定
- ZIP 里只有中间产物，没有最终 Markdown

为什么这个方向不能排除：

- 当前提取逻辑只认 `full.md`
- 这个假设对“小文件成功样例”成立，不代表对“大文件真实样例”也成立

### 7.3 我当前最倾向的主根因

如果要我现在下一个最有把握的判断：

**主根因最可能在 `src/modules/mineru/v4.ts` 对真实大文件 `v4` 服务端状态机和结果结构的兼容还不够完整。**

更具体地说，我最怀疑的是：

1. 大文件任务的轮询窗口比当前预期更长，或者中间状态更多。
2. 某些情况下服务端返回的是“暂时不完整的成功态”。
3. 成功后的 ZIP 内容结构，不总是当前代码假设的 `full.md`。

也就是说，问题更像：

**我们现在已经把“明显错误”修掉了，但 `v4` 真实大文件协议的边界条件还没吃透。**

---

## 8. 为什么我现在不建议继续盲改

当前阶段最危险的不是“不会写代码”，而是“没有足够真实失败样本时继续瞎补兼容”。

因为这样很容易发生两件事：

1. 把代码越补越散
2. 仍然没有击中真正的失败边界

所以我现在更认可的做法是：

- 保留现有调试日志
- 用真实失败的大文件跑一次
- 明确抓到失败停在：
  - 创建任务
  - 上传
  - 轮询
  - ZIP 下载
  - ZIP 解压 / `full.md`

只有拿到这一级证据，下一次修 `v4` 才会是“针对根因”，而不是“继续猜”。

---

## 9. 当前结论

一句话总结：

**当前插件的整体目标和小文件链路已经基本成型，但 `MinerU v4` 对真实大文件场景的协议兼容仍不完整，最可疑的问题集中在 `src/modules/mineru/v4.ts`，其次是 `src/modules/mineru/transfer.ts` 和 `src/modules/mineru/zip.ts`。**

再具体一点：

- 功能目标已经明确：全附件解析、自动分流、缓存、思维导图生成。
- 实现架构已经成型：UI 调度层 + MinerU 客户端层 + Markdown/思维导图构造层。
- 已修过若干明显问题：`204` 上传成功、状态中间态、隐藏上传 fallback、调试日志。
- 当前剩余 bug 不是“完全不能解析”，而是：
  - **大文件走 `v4` 时仍有真实场景失败。**
- 最可能根因不是语言参数，而是：
  - **`v4` 真实服务端状态机 / 结果结构 / 大文件边界行为，和当前代码假设仍有差距。**
