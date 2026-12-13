[以下内容由deepseek harness编写]

# dsh-translation-plugin（翻译）

给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）桌面端加一个**左侧栏翻译入口**：左侧栏点「翻译」进入整页翻译面板，支持双向翻译与专业名词管理，模型直接使用 DSH 里已配置好的默认模型。

## 功能

- **双向翻译**：选好「语种 A / 语种 B」，输入原文点翻译，译文出现在右侧；一键交换语种、清空、复制。A 与 B 不允许相同（选到同一个语种会与对方互换，避免「英→英」空转）。
- **12 种语言**：中文、English、日本語、한국어、Français、Deutsch、Español、Русский、Português、Italiano、العربية、Tiếng Việt。
- **自动判向**：按字符区间估算主要语种（非拉丁字符按 2 倍权重，中文短句也能压过夹杂的英文术语），以语种 A 为主时译为 B，其余（含混合文本）译为 A。
- **长文本与中英混排**：翻译指令随原文一起下发，并禁止回显原文；模型若仍返回原文，会自动改用更强硬的指令重试一次，再失败才报错；输出被上限截断时提示分段翻译。
- **零模型配置**：不提供模型 / Provider / API Key 设置，翻译一律走 DSH 当前默认模型（`agentDefaultModel` → `ctx.llm`），设置页只读显示正在使用的 provider / model。
- **专业名词**：维护术语表（原文 ↔ 译文），翻译时随系统提示一起下发，保证术语一致；支持导入 / 导出 JSON。
- **本地配置**：语种与术语表存在浏览器 `localStorage`，Host 半区无状态；旧版本遗留的 provider / model / Base URL / API Key 字段会在打开时被清理。

## 安装

<!-- dsh-plugin-upload:install:start -->

从 npm 下载：

```bash
npm install dsh-translation-plugin
```

在 DSH 中安装并启用（DSH 会通过 npm registry / pnpm 把包装进当前 profile）：

```bash
plugin_manager install_bundle target="dsh-translation-plugin"
plugin_manager set_plugin target="include:dsh-translation-plugin" enabled=true
```

要求 DSH `>=0.2.0`（`engines.dsh`）。

安装后如界面未刷新，重开 DSH 窗口或刷新页面。

npm 页面：<https://www.npmjs.com/package/dsh-translation-plugin>

<!-- dsh-plugin-upload:install:end -->

## 使用

1. 左侧栏点「翻译」；
2. 直接输入原文 → 点「翻译」（不需要任何模型配置，模型跟随 DSH 默认模型）；
3. 选语种 A、语种 B 可改变翻译方向，例如 A=中文、B=English；
4. 需要固定译法时，在「专业名词」里加术语，或导入已有 JSON。

## 结构

```
dsh-translation-plugin/
├── index.js            # Host 半区：POST /__dsh-translation/api（languages / detect / model / translate）
├── client.js           # Web Client 半区：sidebar.panellist 图标 + main 翻译页
├── cordis.patch.yml    # bundle patch，把插件插进 profile 层叠
├── locale/zh.json      # 中文文案
├── locale/en.json      # 英文文案
└── icon.svg            # 侧栏图标
```

## 数据与隐私

- 插件不接触任何 API Key：翻译请求由 DSH 的 `ctx.llm` 以 DSH 默认模型发出；
- Host 半区不含凭据、不做任何持久化，只拼提示词并收集流式输出；
- 请求体上限 4 MB、单次文本上限 20 万字符，超限直接拒绝；单次翻译超时 180 秒。

## 许可证

[MIT](LICENSE) © 2026 ELMJ
