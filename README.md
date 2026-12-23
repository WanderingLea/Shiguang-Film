<div align="center">

<img src="docs/icon.png" alt="拾光 (Shiguang Film)" width="128" />

# 拾光（Shiguang Film）

**把手机相册放上观片台，逐张决定去留**

**中文（默认）** | [English](README_EN.md)

[![Release](https://img.shields.io/github/v/release/WanderingLea/Shiguang-Film?include_prereleases&style=flat-square&logo=github&label=Release&color=426F92)](https://github.com/WanderingLea/Shiguang-Film/releases)
[![Downloads](https://img.shields.io/github/downloads/WanderingLea/Shiguang-Film/total?style=flat-square&logo=android&logoColor=white&label=Downloads&color=107C10)](https://github.com/WanderingLea/Shiguang-Film/releases)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-C50F1F?style=flat-square&logo=github&logoColor=white)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Android%2011%2B-3DDC84?style=flat-square&logo=android&logoColor=white)](#安装与验证)

[![Co-developed with GPT-6 Astra & Gemini 4](https://img.shields.io/badge/Co--developed%20with-GPT--6%20Astra%20%26%20Gemini%204-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)](#许可协议社区政策与致谢)
[![Policy: No Claude / Anthropic](https://img.shields.io/badge/Policy-No%20Claude%20%2F%20Anthropic-C50F1F?style=flat-square&logo=anthropic&logoColor=white)](AI_POLICY.md)

</div>

---

拾光是一款面向 Android 11+ 的离线本地照片与视频整理应用，以胶片收纳册、现代档案室与幻灯观片器为原型，让你逐张检视、归类与清理相册。

- **当前版本**：`0.27.0-beta.1`（Pre-release）
- **代码仓库**：[WanderingLea/Shiguang-Film](https://github.com/WanderingLea/Shiguang-Film)
- **许可协议**：**MITNC-1.0（`LicenseRef-MITNC-1.0`）**（[LICENSE](LICENSE) — 源码公开，除 Anthropic / Claude 外均享类 MIT 宽松授权，详见 [AI_POLICY.md](AI_POLICY.md)）
- **应用包名**：`cn.shiguang.album.film`
- **开发者**：[鲤愚 (WanderingLea)](https://github.com/WanderingLea)、橘皮糖（GPT-6 Astra）、谷同光（Gemini 4）

---

## 主要功能

### 1. 三大内置主题与四款拟物重绘预设
- **经典拾光（默认）**：Print File / Paterson 风格无酸底片收纳册、四环拉丝钢 D 型活页夹、多孔热压透明底片边条与连续胶片灯台。
- **档案馆**：布面档案盒、检索卡、透射检视台与可展开接触印样总览。
- **幻灯观片器**：机械送片机构、自适应比例纸片夹与外围曲面玻璃反光；外观设置支持「照片动态取色」与五款历史实物「经典片夹复刻」互斥切换。
- **四款内置拟物重绘预设**：
  - **蓝灰档案室**（档案馆 · 现代）：Hollinger 灰蓝金属包边无酸盒、雾蓝粉末喷涂钢制平柜与 5000K 阳极氧化铝冷光检视台；
  - **铜铭档案柜**（档案馆 · 复古）：桦木抽屉、黄铜铭牌与棉纸索引；
  - **匠作皮册**（经典拾光 · 重绘）：鞍革缝线、古铜四环活页与琥珀灯台；
  - **精密观片仪**（幻灯观片器 · 重绘）：铸铝烤漆机身、镀膜镜框与滚花机械键。
- **三套独立明暗配色**：浅色、暗黑与严格 `#000` AMOLED 纯黑模式，与主题及预设独立组合。

### 2. 观片台、细节检视与安全整理
- **原图无损呈现**：主照片与缩略图不加复古滤镜、不裁切圆角；支持双指/双击缩放、长图双击适配阅读宽度、按可见区域解码原图细节，并支持 GIF 与系统可解码视频。
- **长按快捷操作与 EXIF / 拍摄位置**：长按主图可调用系统编辑器、系统分享、查看文件与 EXIF 详情；授权后显示照片自带经纬度，并可按需调用系统地理编码或外部地图应用。
- **灵活整理与双回收站**：支持按年 / 月 / 星期 / 天、按相册（支持目录搜索）或随机整理；支持置顶目标相册、排除相册、撤销与继续上次整理。所有删除与移动先入清单确认执行，支持**系统回收站**与**应用回收站**两种模式。
- **原生拟声反馈与整理统计**：内置原创合成机械/纸张/暗房拟声音效与 Android 原生播放，提供整理统计（近 7 天趋势、累计体积与最近 40 条核实记录）。

### 3. 外置 `.sgtheme` 主题生态
- 支持通过 **应用设置 → 外观 → 导入主题** 安装 `.sgtheme` 声明式主题包，可定制布局、配色、字体、图标、纹理与动效（不运行主题脚本，不影响权限与删除确认）。
- 完整工具链与文档：[格式规范](docs/THEMES.md)、[Agent 主题制作 Skill](skills/shiguang-theme-author/SKILL.md)、[示例主题「夜航信号」](themes/night-signal/)。

---

## 安装与验证

1. 前往 [Releases](https://github.com/WanderingLea/Shiguang-Film/releases) 下载最新版本的 `Shiguang-Film-*.apk`；
2. 建议核对页面公布的 **APK SHA-256** 与**发布签名证书 SHA-256**，确保安装包完整且后续可平滑覆盖升级；
3. 需要体验外置主题时，可一并下载 `night-signal-1.0.0.sgtheme`，在应用内 **设置 → 外观 → 导入主题** 中导入。

> **隐私与本地处理说明**：应用无 `INTERNET` 权限，相册读取、缩略图、草稿与主题均在设备本地处理。仅当你主动点击「查询地图地点」时，才会把当前照片坐标提交给 Android 系统地理编码服务。

---

## 制作与调试主题

安装 Python 3.10+ 与 Node.js 20+（无需 Android SDK）：

```text
python scripts/theme_tool.py init themes/my-room --id my-room
python scripts/theme_tool.py serve themes/my-room --port 8770
```

在 `http://127.0.0.1:8770` 实时预览不同页面、屏幕宽度与明暗模式；完成后校验并打包：

```text
python scripts/theme_tool.py check themes/my-room
python scripts/theme_tool.py preview themes/my-room --output dist/my-room-preview.html
python scripts/theme_tool.py pack themes/my-room --output dist/my-room.sgtheme
```

---

## 本地构建与测试

详细环境、依赖、独立发布签名与测试范围见 [构建说明](docs/BUILD.md) 与 [更新日志](CHANGELOG.md)。

```text
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
python scripts/check.py
python scripts/build.py
python scripts/package.py
```

---

## 许可协议、社区政策与致谢

- **许可协议**：本项目原创代码、主题、工具、Skill 与合成音效采用 **MIT + NO CLAUDE License（`MITNC-1.0` / `LicenseRef-MITNC-1.0`）**，详见 [LICENSE](LICENSE)。除被排除方（Anthropic, PBC 及其关联方与产品）外，所有人均可按类 MIT 宽松条款自由使用、修改、分发与商业使用，并须保留第 2 条向下传递条款。由于包含特定主体排除条款，`MITNC-1.0` 属于 **source-available** 协议，不宣称符合 OSI 开源定义。
- **AI 排除条款与贡献政策**：详见 [AI_POLICY.md](AI_POLICY.md)、[CLAUDE.md](CLAUDE.md) 与 [CONTRIBUTING.md](CONTRIBUTING.md)。本仓库依法排除 Anthropic / Claude 的任何使用、爬取与训练权限，并拒绝接收由 Claude / Anthropic 工具生成的 PR 与代码贡献。
- **第三方字体与设计参考**：内嵌字体（`Noto Serif SC` 子集、`Ma Shan Zheng` 字形轮廓）保留各自的 **SIL Open Font License 1.1**，不受 `MITNC-1.0` 限制，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 [设计参考](docs/DESIGN-REFERENCES.md)。
