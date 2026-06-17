# 2026-06-17 画布平移避让与加载页改造交接

## 当前分支与基线

- 分支：`codex/mineru-llm-failure-fix`
- 本轮起点 commit：`c02894c checkpoint llm source location fixes`
- 本轮终点 commit：`fd2aab0 fix: animate loading ring from 0 and fix marquee dots`

本轮共 6 个 commit（`git log c02894c..HEAD` 可查）：

1. `46edf31` checkpoint: backend handoff + source-location + canvas detail-panel pan-avoid
2. `166536a` fix: pan canvas right when right detail card closes
3. `36e0e19` fix: handle left-drawer and dual-card close on blank canvas click
4. `39d4514` fix: refit canvas when closing both cards via blank click
5. `714a71f` feat: circular progress ring and marquee dots on loading page
6. `fd2aab0` fix: animate loading ring from 0 and fix marquee dots

---

## 本轮做了什么

本轮分两块工作：**画布平移避让收尾**和**加载页视觉改造**。前一段由 codex 完成（`46edf31` 把 codex 的全部未提交工作 checkpoint 化），后续 5 个 commit 是本会话针对 codex 遗留问题和新需求做的修复。

---

## 一、画布平移避让收尾（commit 2-4）

### 背景

codex 把"右侧详情卡片打开/关闭"改成"不缩放，只保持当前比例向左平移避让"。但实现只做了打开时的向左避让，删除了关闭路径的平移调用，导致点击空白处收起右侧卡片后画布卡在偏左位置。后续又扩展到左侧卡片和双卡场景。

### 1.1 右侧卡片关闭不平移回去（commit 2 `166536a`）

**Root cause**：codex 在 `mindmap-view.ts` 删除了 `closeNodeDetail` 和 `onBlankCanvasClick` 里的 `animateViewport(...)` 调用。且 `shiftViewportLeftToFitFrameRight`（`canvas-controls.ts:94-109`）是单向的，关闭后 frame 变宽时它返回 viewport 不变，无法自动回退。

**修复**：记录打开时实际向左平移的位移量，关闭时反向施加同样位移。

- `src/modules/ui/view-state.ts`：新增 `detailPanDeltaX: number | null` 字段 + `setDetailPanDeltaX` / `getDetailPanDeltaX` helper
- `src/modules/ui/mindmap-view.ts`：
  - `handleNodeSelection` 打开分支：记录 `deltaX = target.x - fromViewport.x`
  - `handleNodeSelection` 补"从打开切到关闭"分支（选中非详情节点时调用 `closeNodeDetail`）
  - `closeNodeDetail` 重写：关闭时若 `deltaX` 非 0，`animateViewport` 向右移回（`x: current.x - deltaX`，保持 `y` 和 `scale`），然后清空 `deltaX`
  - `onBlankCanvasClick` 复用 `closeNodeDetail`
  - `showTree` 清空 `detailPanDeltaX` 防止跨树残留

**关键设计点**：关闭时以当前实时 viewport 为起点反向移回 deltaX，**保留用户在卡片打开期间的手动拖拽**，而不是跳回打开前快照。只改 x 不缩放，满足 codex"保持当前比例"约束。

### 1.2 左侧卡片与双卡关闭（commit 3 `36e0e19`、commit 4 `39d4514`）

`onBlankCanvasClick` 按卡片状态分三种情况（最终形态）：

| 场景 | 行为 |
|---|---|
| 仅左卡开 → 点空白 | 关左卡 + 重新 fit（会缩放，与工具栏按钮关闭行为一致） |
| 仅右卡开 → 点空白 | 向右回平移避让量（不缩放） |
| 左右双卡都开 → 点空白 | 一次性都关 + 重新 fit（commit 4 从"都关不动"改为"都关 + fit"） |

注意：`getFittedTreeViewport` 内部读 `isPaperDrawerOpen()`/`isNodeDetailOpen()` 计算 frame，所以双卡关闭时必须先 `setPaperDrawerOpen(false)` + `setNodeDetailOpen(false)` 再调用，才能拿到双卡都关后的完整 frame。

工具栏"文献"按钮开/关左卡的行为不变（仍走 `setPaperDrawerVisibility` 的 fit）。

---

## 二、加载页视觉改造（commit 5-6）

### 2.1 圆环进度条 + 跑马灯初步实现（commit 5 `714a71f`）

把加载页圆圈从 CSS border spinner 改成 SVG 圆形进度条，接 `state.progress` 真实数值（之前渲染函数完全没读 progress，数据已在 commands.ts 管线流转但被忽略）。

- `src/modules/ui/mindmap-loading-render.ts`：border spinner → SVG `<circle>` 进度环（74×74，半径 31，周长 ≈194.78），`stroke-dashoffset = 周长 × (1 - progress)`，`transition: stroke-dashoffset 0.4s ease` 平滑过渡 progress 跳变
- 三点从"单点变黑+缩放"改为跑马灯（高光 1→2→3 流动）

### 2.2 两个 bug 的 root cause 修复（commit 6 `fd2aab0`）

**问题 1：进度条一打开就在 3/4 位置，没有从 0 过渡**

Root cause：`render()` 每次 `showLoading` 都用 `root.innerHTML = ...` 全量重写，进度环元素被重新创建，`stroke-dashoffset` 的初始值就是目标值——CSS `transition` 没有前一个状态可过渡，圆环直接显示在目标位置。既无首次入场动画，后续 progress 变化也不平滑。

修复（`mindmap-view.ts`）：
- loading 模式下区分"结构变化"和"仅进度变化"
- 结构变化（首次挂载 / 错误态切换）才全量注入 HTML
- 仅进度变化时，直接找到 `[data-zmm-progress-ring]` 元素局部更新 `stroke-dashoffset`，保留元素身份，让 transition 自然接管 → 后续 progress 递增平滑过渡
- 首次挂载时，进度环初始为空环（CSS 默认 offset=周长），用 `requestAnimationFrame` 在下一帧设目标值 → 触发从 0 入场的动画

新增闭包变量 `loadingDomReady` 和 `lastLoadingHadError` 追踪 DOM 结构状态，决定是全量重写还是局部更新。新增 `applyLoadingProgress(animateFromZero)` 函数封装进度环 offset 设置。

**问题 2：三个点跑马灯没效果，还是三个灰点**

Root cause：`@keyframes` 动画用的是 `background` **简写属性**，CSS 规范中 `background` 简写不是可动画属性（只有 `background-color` 等子属性可动画），颜色不变化。

修复（`mindmap-loading-render.ts`）：
- 点本身设为黑色 `#202124`，`opacity: 0.18`（暗态）
- keyframes 改用 `opacity`（0.18 ↔ 1），规范明确可动画且所有引擎可靠支持
- 三个点错峰 0/200/400ms，高光在 1→2→3 之间流动

### 2.3 附带重构

- 抽出 `progressToDashOffset(progress)` 和 `SPINNER_CIRCUMFERENCE` 导出（`mindmap-loading-render.ts`）
- offset 不再写死在 HTML 里，由 view 层 DOM 操作设置
- 进度环 circle 加 `data-zmm-progress-ring` 属性方便 view 层查找
- 进度环 CSS 默认 `stroke-dashoffset: 194.78`（空环）作为首帧初始态

---

## 关键文件清单

### 源码

- `src/modules/ui/mindmap-view.ts` — render 函数 loading 分支改造、`applyLoadingProgress`、`closeNodeDetail`、`onBlankCanvasClick`、`handleNodeSelection`
- `src/modules/ui/mindmap-loading-render.ts` — SVG 圆环、opacity 跑马灯、`progressToDashOffset` 导出
- `src/modules/ui/view-state.ts` — `detailPanDeltaX` 字段与 getter/setter
- `src/modules/ui/mindmap-view-helpers.ts` — `getRightDetailSafeViewport`（codex 新增，向左避让计算）
- `src/modules/ui/canvas/canvas-controls.ts` — `shiftViewportLeftToFitFrameRight`（codex 新增，单向左移）

### 测试

- `tests/ui/mindmap-view.test.ts` — 新增 4 个用例：右卡关闭回平移、左卡关闭重新 fit、双卡关闭 fit、loading 进度环局部更新
- `tests/ui/mindmap-loading-render.test.ts` — 新增 `progressToDashOffset` 单元测试、SVG 结构断言

---

## 当前验证状态

- `npx vitest run`：**159 个测试全部通过**
- `npm run build`：通过（含 `tsc --noEmit`）
- `git diff --check`：无空白错误

---

## 已知边界与后续 TODO

### 画布平移避让

- 左侧卡片在"点击空白处关闭"时走重新 fit（会缩放）；若后续希望左侧也改成"只平移不缩放"的对称方案，需要为左侧也加 delta 记录机制（当前左侧打开走的是 fit 会改 scale，与右侧只平移不同，所以左侧关闭用 fit 保持一致）
- `getRightDetailSafeViewport` 在内容本来就没超出 frame 时返回 viewport 不变（deltaX=0），关闭时不触发动画——这是正确行为
- 用户手动拖拽画布期间没有"已手动平移"标志位；当前靠"关闭时以实时 viewport 为起点"回避了跳回问题

### 加载页

- 圆环入场动画依赖 `requestAnimationFrame`；若 Zotero 某些环境 rAF 不可用，`applyLoadingProgress` 里有 `setTimeout` fallback
- 跑马灯用 CSS `@keyframes` + `opacity`，在 HTML 命名空间注入下验证可用（与原 border spinner 旋转同环境）
- progress 数值在管线中不是严格单调连续（缓存 miss 时 0.08→0.72 跳跃），靠 `transition: 0.4s ease` 平滑；若觉得跳跃仍明显，可考虑在 commands.ts 细化中间进度值

### 未做的手动验证

建议在 Zotero 里实测：
1. 右卡打开→手动拖拽→点空白关闭，确认向右回平移且比例不变
2. 左卡单独开→点空白关闭，确认重新 fit
3. 双卡同开→点空白，确认都关 + fit
4. 打开未缓存文献，确认圆环从 0 平滑填充、后续阶段递增平滑、三点跑马灯高光流动

---

## 不要做的事

- 不要回退 `detailPanDeltaX` 机制
- 不要把加载页圆环改回 border spinner
- 不要把跑马灯 keyframes 改回 `background` 简写
- 不要改 `addon/manifest.json`
- 不要删除仓库里的 `.tmp-*` 未跟踪文件
- 不要 `git reset`，不要丢弃本轮 commit

---

## 新对话可直接引用的简短说明

```text
继续 E:\agent\ZoteroMindMap 当前分支 codex/mineru-llm-failure-fix 的工作。
先阅读 docs/superpowers/plans/2026-06-17-canvas-pan-and-loading-handoff.md。

本轮已完成：
1. 画布平移避让收尾：右卡关闭向右回平移、左卡关闭重新 fit、双卡关闭都关+fit；
   用 detailPanDeltaX 记录避让位移，关闭时反向施加，保留用户手动拖拽。
2. 加载页改造：CSS border spinner → SVG 圆形进度条（接 state.progress）；
   三点跑马灯改用 opacity（root cause: background 简写不可动画）；
   render 改为 loading 模式局部更新进度环，保留元素身份让 transition 生效，
   首次从空环入场。
3. npm test(159) 和 npm run build 都已通过。

下一步优先做 Zotero 实测验证上述 4 个场景，或继续推进
docs/superpowers/plans/2026-06-13-backend-handoff.md 里未完成的
耗时埋点/并发去重/缓存细化等收尾工作。
```
