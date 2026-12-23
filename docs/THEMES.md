# 拾光主题格式 v1

主题文件扩展名是 `.sgtheme`，内容为 ZIP。应用入口为 **应用设置 → 外观 → 导入主题**。导入前展示作者、版本、介绍和可选预览；安装后可以切换、更新同 ID 主题、移除或恢复内置主题。

## 能修改什么

与内置外观一样，主题覆盖开屏、首页、整理、处理清单、回收站、全部设置、整理统计和应用自己的弹窗。开放完整 CSS、页面及组件结构重排、图标、字体/本地纹理、照片外围装饰和动画。

`base` 是可复用的交互组件集，不是配色限制。可以继承 `classic` 的连续胶片、`museum` 的档案检阅或 `viewer` 的独立片夹，再彻底重构外观。主题不用与基础主题相似。`layout.json` 可以把原有组件搬进任意新的静态容器，甚至重排整个页面，而不丢失原有按钮和事件。

边界：不导入 JavaScript，不增加照片读写能力，不改变移动/删除的确认流程，不取代 Android 系统授权窗口。UI 模板只负责展示；业务控件通过插槽复用。不要歪曲、遮挡或裁切主照片，也不要把真实图片当作 UI 纹理。任意 CSS 仍能使界面难用，因此只安装可信作者的主题。

## 包结构

```text
manifest.json       必需，UTF-8
theme.css           必需，UTF-8
layout.json         可选，组件重排
icons.json          可选，24×24 SVG path 字典
motion.json         可选，页面/送片/装饰动画
preview.png         可选，作者提供的预览
LICENSE             建议，主题的许可全文
assets/             可选，png/jpg/jpeg/webp/gif/woff2/ttf
```

这些文件必须在 ZIP 根目录，不能再套一层目录。包及解压后内容各不超过 8 MiB，单文件 4 MiB，最多 128 个条目，应用最多安装 12 个主题。只接受普通 ZIP 的 stored/deflate；加密、多卷和 ZIP64 不支持。工具默认 stored，兼容浏览器和安卓。路径用 ASCII 字母、数字、`_-. /`，禁止绝对路径、反斜杠、空段及 `..`。不包含符号链接、HTML 或脚本文件。

## manifest.json

```json
{
  "format": "shiguang-theme",
  "formatVersion": 1,
  "id": "my-photo-room",
  "name": "我的影像室",
  "version": "1.0.0",
  "author": "作者名称",
  "description": "主题的特点。",
  "base": "viewer",
  "license": "LicenseRef-MITNC-1.0"
}
```

ID 为 3–64 位小写字母/数字/连字符，以字母开头。相同 ID 视为更新，安装前会明确提示。作者要自行更新版本号。主题示例、工具及项目原创部分使用 `MITNC-1.0 (LicenseRef-MITNC-1.0)`；不要移除原有许可、第 2 条排除条款和第三方声明。独立原创主题作者可为自己有权授权的内容选择许可。

## 样式和资源

```css
:root[data-imported-theme=my-photo-room][data-design] {
  --bg: #132632;
  --ink: #f6efd9;
}
:root[data-imported-theme=my-photo-room][data-design] .adaptive-mount {
  background: #f6efd9 url('assets/paper.png');
}
:root[data-imported-theme=my-photo-room][data-theme=black] { --bg: #000; }
```

样式在内置 CSS 之后加载。选择器要考虑原有深浅色规则的优先级。根元素有 `data-theme="light|dark|black"` 和 `data-design="classic|museum|viewer"`；新主题增加 `data-imported-theme`。随时可查看真实 DOM 和内置 CSS，不限于预定义颜色变量。

`url()` 仅引用本包 `assets/` 文件，导入时转换为内存 data URL。禁止外链、`@import`、CSS 转义绕过。字体用 `@font-face` 加 `url('assets/font.woff2')`，同时提供字体许可。动画尊重 `prefers-reduced-motion`，纯黑模式应保留纯黑背景。

## 布局插槽

```json
[
  {
    "screen": "clean",
    "select": ".clean",
    "template": "<div class='sg-console'><sg-slot select=':scope > .top'></sg-slot><sg-slot select='.photo-stage'></sg-slot><div class='sg-controls'><sg-slot select='.actions'></sg-slot><sg-slot select='.album-bar'></sg-slot></div><sg-slot select='.proceed-bar'></sg-slot><sg-slot></sg-slot></div>"
  }
]
```

规则按顺序执行，`screen` 为 `cover/home/clean/review/trash/settings/statistics/dialog/*`，`select` 是相对当前页面或弹窗的 CSS 选择器。目标本身保留，模板替换其子结构。`sg-slot` 把匹配的原有节点移动到插槽，保留事件与数据；无 select 的插槽接纳剩余子节点。未放进任何插槽的内容会保留在模板尾部，不会默默删除业务控件。不要用互相包含的选择器重复提取同一组节点。运行时外面有 `display:contents` 的 `.sg-composition` 标记层，CSS 不要假设所有原节点仍是原父级的直接子元素。

静态标签：`div section header footer aside nav main h1 h2 h3 h4 p span small strong em i b u label hr br img`。属性限 `class/title/role/aria-label/aria-hidden`；`img` 可用本地 `src/alt`。不允许模板新造 `button`、输入框、事件属性、`id`、`data-action`、script、iframe、style；已有控件全部由插槽移入。没有插槽的全新容器只能作为装饰。

`<sg-text name="title"></sg-text>` 可显示当前标题；另有 `position/total/photoName/captureDate/themeName`，文本自动转义。照片缺失的日期会留空，不使用保存时间冒充拍摄时间。弹窗不传入照片上下文。

### 主要组件契约

| 页面 | 可重排的组件 |
| --- | --- |
| 开屏 | `.album-cover`、`.open-album`、标题及封面装饰 |
| 首页 | `.top`、`.cleanup-modes`、`.time-tabs`、`.groups`、`.home-footer`、草稿/继续按钮 |
| 整理 | `.clean`、`.top`、`.photo-stage`、`.filmstrip`、`.album-bar`、`.actions`、`.proceed-bar` |
| 照片轨道 | `.light-surface` → `.slide-rail` → `.slide-frame`；媒体和元数据不要拆出各自 frame |
| 片夹主题 | `.adaptive-mount`、`.film-shooting`、`.film-edge-label`、`.viewer-optics`、`.viewer-feed-window` |
| 缩略图 | `.filmstrip` → `.film-track` → `.thumb`；该轨道由应用虚拟化，不在 layout 里重排轨道内部 |
| 处理/回收站 | `.review-page/.trash-page`、`.review-scroll`、分组标题、`.contact-cell`、底栏 |
| 设置 | `.settings-page`、`.binder-sheet`、`.register-heading`、`.setting-segment`、各内容面板；关于页使用 `.about-card`、`.about-identity`、`.about-record` |
| 弹窗 | `#dialog` 本身及内容；用插槽保留所有确认/取消/输入/视频节点 |

可以重排上述组件之间的结构；不要改动业务 `id/data-*`、轨道帧的身份、视频控件、表单输入或事件语义。保持主照片的原比例、原色和完整内容。不要改变轨道的单帧间距与虚拟缩略图步长；这是组件内部尺寸约定，外围布局没有限制。内置主题也遵守相同的媒体完整性和确认流程约束。

## 图标与动画

`icons.json` 为名称到 SVG path `d` 的映射，viewBox 固定为 `0 0 24 24`。可用名称见 `app.js` 的 `paths`，例如 `folder/trash/check/skip/undo/settings/back/arrow/photo/expand/play`。颜色、粗细及大小用 CSS 定义，不在图标里放脚本或外链。

`motion.json` 示例见 `themes/night-signal/motion.json`。`pageMs/filmMs/coverMs` 为 80–2000 ms；`easing` 支持标准缓动及 cubic-bezier。`transport` 为 `slide/mechanical/fade`。高速连按时应用仍会加速跟随，减少动态效果时直接切换。标签切换只更新内容，不移动整页。

`decorations` 最多 20 项，选择器从 `.sg-` 开始，作用于作者新增的非交互装饰；不作用于媒体、控件或包含它们的容器。每项有 `select/duration/frames`，帧可使用 `transform/opacity/offset`。这可以制作指示灯、抽屉、滑杆等随换片联动的动作，不能让照片本身发生形变。

## 一边制作一边预览

安装 Python 3.10+ 和 Node.js 20+，在工程或主题制作工具包根目录执行：

```text
python scripts/theme_tool.py init themes/my-photo-room --id my-photo-room
python scripts/theme_tool.py serve themes/my-photo-room --port 8770
```

打开 `http://127.0.0.1:8770`。保存主题文件后自动刷新；工具栏可切页面、浅色/暗黑/纯黑、320/390/500 宽度。预览运行真正的应用 UI，支持按钮、滑动、弹窗和演示草稿。只使用程序示意照片，没有 Android 桥接。源码变化需刷新；主题资源变化自动刷新。

```text
python scripts/theme_tool.py check themes/my-photo-room
python scripts/theme_tool.py preview themes/my-photo-room --output dist/my-photo-room-preview.html
python scripts/theme_tool.py pack themes/my-photo-room --output dist/my-photo-room.sgtheme
```

单文件预览可离线直接打开并发给别人查看。`.sgtheme` 是给手机导入的文件，预览 HTML 不放进主题包。打包通过只是格式有效；作者仍需检查六个页面、弹窗、三种明暗模式、不同照片比例、短屏、长相册名、空列表、快速往返、二次确认取消和实际手机显示。配套 [Agent Skill](../skills/shiguang-theme-author/SKILL.md) 可交给 AI 辅助制作。

## 整理统计（0.15.0）

`statistics` 页面可用 `.statistics-page`、`.statistics-grid`、`.statistics-card`、`.statistics-week`、`.statistics-history` 重排；`.statistics-entry` 是首页入口。统计读写由应用控制，主题只改变展示。制作工具的预览页可切换到整理统计。
