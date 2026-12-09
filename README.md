[以下内容由deepseek harness编写]

# dsh-translation-plugin（翻译）

给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）桌面端加一个**左侧栏翻译入口**：左侧栏点「翻译」进入整页翻译面板，支持双向翻译、模型设置与专业名词管理。

## 功能

- **双向翻译**：选好「语种 A / 语种 B」，输入原文点翻译，译文出现在右侧；一键交换语种、清空、复制。
- **12 种语言**：中文、English、日本語、한국어、Français、Deutsch、Español、Русский、Português、Italiano、العربية、Tiếng Việt。
- **自动判向**：原文留空或未指定方向时，按字符区间粗略判断源语言，自动决定翻译方向。
- **模型设置**：支持 DeepSeek、OpenAI、OpenRouter 三个预置 Provider，也可手填任意 OpenAI 兼容的 Base URL、模型名与 API Key；可开关「长思考」（DeepSeek / 兼容推理模型）。
- **专业名词**：维护术语表（原文 ↔ 译文），翻译时随系统提示一起下发，保证术语一致；支持导入 / 导出 JSON。
- **本地配置**：模型、Key、语种、术语表都存在浏览器 `localStorage`，Host 半区无状态，只负责拼提示词并转发一次 chat-completions 请求。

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
2. 第一次使用先在「设置 → 模型设置」里填 API Key（DeepSeek / OpenAI / 自定义 Base URL）；
3. 选语种 A、语种 B，输入原文 → 点「翻译」；
4. 需要固定译法时，在「专业名词」里加术语，或导入已有 JSON。

## 结构

```
dsh-translation-plugin/
├── index.js            # Host 半区：POST /__dsh-translation/api（languages / detect / translate）
├── client.js           # Web Client 半区：sidebar.panellist 图标 + main 翻译页
├── cordis.patch.yml    # bundle patch，把插件插进 profile 层叠
├── locale/zh.json      # 中文文案
├── locale/en.json      # 英文文案
└── icon.svg            # 侧栏图标
```

## 数据与隐私

- API Key 只保存在当前浏览器的 `localStorage`，不写入插件目录、不随包分发；
- Host 半区只向配置的 Base URL 发一次 `POST /chat/completions`，不做任何持久化；
- 请求体上限 2 MB，超限直接拒绝。

## 许可证

[MIT](LICENSE) © 2026 ELMJ
