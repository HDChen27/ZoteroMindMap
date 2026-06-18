# ZoteroMindMap

ZoteroMindMap 是一个 Zotero 7 插件，用于把文献 PDF 转换为可交互的中文思维导图。它会优先识别主正文 PDF，复用本地解析缓存，用 LLM 提炼论文结构，并在独立画布窗口中展示“创新点、实验方法、主要结论”等节点。

## 功能特点

- 从 Zotero 条目直接打开思维导图，自动选择主正文 PDF，尽量避开补充材料附件。
- 支持 MinerU 解析缓存和思维导图缓存，减少重复解析与重复生成。
- 使用兼容 OpenAI Chat Completions 的 LLM 接口生成中文节点。
- 画布支持拖拽平移、鼠标滚轮缩放、缩略图、右键缩放菜单和节点详情卡片。
- 节点详情展示对应原文片段，并支持中英文原文切换。
- 文献详情以浮动卡片展示，空白画布点击即可收起。

## 安装

1. 打开本仓库的 GitHub Releases。
2. 下载最新版本的 `zotero-mindmap.xpi`。
3. 在 Zotero 中进入 `工具` -> `插件`，点击齿轮按钮，选择 `Install Add-on From File...`。
4. 选择下载的 `.xpi` 文件并重启 Zotero。

要求：

- Zotero 7。
- 已有可读取的 PDF 附件。
- MinerU API Key，用于 PDF 到 Markdown 的解析流程。
- LLM API Key，用于生成思维导图。

## 配置

安装后进入 Zotero 设置中的 `ZoteroMindMap` 面板。

推荐默认参数：

| 参数               | 推荐值                                        |
| ------------------ | --------------------------------------------- |
| API URL            | `https://api.deepseek.com` 或你的兼容接口地址 |
| 模型名称           | `deepseek-v4-pro` 或你的实际模型名            |
| 生成语言           | `中文`                                        |
| 温度               | `0.2` 或 `0.3`                                |
| 最大 Token 数      | `8192`                                        |
| 最大送模字符数     | `12000`                                       |
| 每类最多输出几点   | `4`                                           |
| 每类最多送入证据数 | `5`                                           |

MinerU 页签中填写 MinerU API Key 后，可以先点击测试按钮确认连接。

## 使用

1. 在 Zotero 条目列表中选中一篇文献。
2. 通过条目右键菜单或 `工具` 菜单选择 `Open Mind Map`。
3. 插件会打开独立窗口并显示加载动画；生成完成后自动切换到画布。
4. 在画布中拖拽空白处移动，滚轮缩放，右键空白处打开缩放菜单。
5. 单击叶子节点查看原文详情；单击空白处收起节点详情和文献详情卡片。

## 生成逻辑

插件会按以下顺序处理文献：

1. 定位主正文 PDF 附件。
2. 读取已缓存的解析结果或调用 MinerU 解析 PDF。
3. 整理 Markdown 结构并构造证据片段。
4. 调用 LLM 生成结构化思维导图 JSON。
5. 校验、规范化、补齐节点并写入本地缓存。
6. 在画布窗口渲染导图。

## 本地开发

```bash
npm install
npm test
npm run build
```

常用目录：

- `src/modules/summary/`：PDF 文本整理、LLM prompt、JSON 校验和缓存逻辑。
- `src/modules/ui/`：Zotero 菜单、独立窗口、画布与详情卡片。
- `src/modules/mineru/`：MinerU 请求、解析结果缓存和维护逻辑。
- `tests/`：Vitest 单元测试与 UI 行为测试。

## 发布

当前版本：`0.1.11`

本地构建：

```bash
npm run build
```

正式发布通常由 GitHub Actions 在推送版本 tag 后生成 release 资产。构建产物会输出到 `.scaffold/build/`，其中 `.xpi` 文件可用于手动安装测试。

## License

MIT
