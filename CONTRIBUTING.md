# 参与贡献 / Contributing to Shiguang Film

感谢你对 **拾光（Shiguang Film）** 的关注。在提交 Issue 或 Pull Request 前，请先阅读以下约定。

## 1. 许可协议 / License (`MITNC-1.0`)

- 本项目原创代码、主题、工具、Skill 与合成音效采用 **MIT + NO CLAUDE License (`MITNC-1.0` / `LicenseRef-MITNC-1.0`)**，详见 [LICENSE](LICENSE)。
- 除被排除方（Anthropic, PBC 及其关联方与产品）外，任何个人与组织均可按类 MIT 宽松条款自由使用、修改、分发与商业使用，但须保留版权声明与第 2 条（`NO CLAUDE EXCLUSION`）向下传递条款。
- 提交原创贡献即表示你有权提交相关内容，并同意按 `MITNC-1.0` 分发。第三方代码、字体、图片须保留各自原许可及来源（如内嵌字体遵循 `SIL OFL 1.1`，见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。

## 2. AI 贡献准入政策 / AI Contribution Policy

请阅读 [AI_POLICY.md](AI_POLICY.md) 与 [CLAUDE.md](CLAUDE.md)：

- **拒绝 Anthropic / Claude 贡献**：本仓库**不接收**使用 **Claude**、**Claude Code**、**Anthropic API** 或其他 Anthropic 产品/工具生成、改写、重构或提交的代码、主题与文档贡献，相关 PR 将直接关闭不予合并。
- 提交 PR 即视为确认本次贡献未使用 Anthropic / Claude 工具产出。

## 3. 问题反馈与开发验证

- **问题报告**：请包含版本号、手机型号、Android / WebView 版本、所选主题与明暗模式、复现步骤及实际/期望结果；涉及照片时请使用示意图，日志中请删除私人文件名与路径。
- **改动前阅读**：请先阅读 [docs/BUILD.md](docs/BUILD.md)。
- **验证要求**：
  - 涉及整理逻辑时，测试标记替换、取消授权、部分失败、重复操作与大队列；
  - 涉及界面或主题时，检查原图无裁切/无滤镜、浅色 / 暗黑 / AMOLED 纯黑（`#000`）三套配色、窄屏与短屏布局、标签切换、弹窗及恢复内置主题；
  - 涉及 `.sgtheme` 格式或组件契约变化时，同步更新 [docs/THEMES.md](docs/THEMES.md)、示例主题、Skill 与兼容测试。
- **提交流程**：PR 描述中写明实际改动及验证范围，不对未实测的真机性能作承诺；切勿提交签名密钥（`*.keystore` / `*.jks`）、本地配置文件、原始相册照片、缓存或构建产物。
