---
name: shiguang-theme-author
description: Create or revise importable Shiguang photo-organizer themes, with a working live preview and an installable .sgtheme package. Use for Shiguang theme design, layout, textures, icons and motion; not for changing media permissions or file-operation logic.
---

# 制作拾光主题

交付真实可导入的主题包，并在制作过程中提供能点击、滑动的预览。允许大幅重新设计风格与页面结构，不把任务缩成换色。

此 Skill 随拾光源码或 Theme Author Kit 分发。先找到包含 `scripts/theme_tool.py` 和 `app/src/main/assets/` 的工具包根目录。核心规范在 [主题格式说明](../../docs/THEMES.md)，示例在 `themes/night-signal/`。读取规范，再根据需要查看实际 CSS、DOM、`paths` 图标表和示例布局。不要臆造主题 API。

## 工作流

1. 确认用户的风格、重点页面和需保留的交互；已有信息足够时直接开始。涉及历史器物时核查实物来源，区分史实与原创改编。保留用户原主题，修改副本。
2. 使用 `python scripts/theme_tool.py init themes/<id> --id <id>` 创建新主题。已经存在的主题直接备份后改，不覆盖初始化。
3. 尽早启动 `python scripts/theme_tool.py serve themes/<id> --port 8770`，给用户本地预览地址。端口占用时选择其他端口，不停止不明服务。工具监听 localhost，保存主题文件后会刷新。
4. 设计 `theme.css` 和必要的 `layout.json/icons.json/motion.json/assets`。`base` 是组件集，不限定视觉。用布局插槽重组原有组件；用 `.sg-` 类创建新装饰和联动动画。主题不执行 JS，不新造业务按钮，不修改原照片、真实数据、系统授权或确认机制。
5. 用浏览器查看预览，而不是只检查文件。切换开屏、首页、整理、处理清单、回收站、设置、整理统计；打开确认弹窗并取消。检查 320×640、390×844、浅色、暗黑、AMOLED；长短相册名、不同图片比例、前后滑动、标记替换、滚动缩略图。主照片保持原色和完整构图，边框文字不要随照片拉伸。
6. 运行 check、生成 preview HTML、pack。将 `.sgtheme` 导入演示界面，确认安装、重启保持、恢复内置主题。不能真机验证时明确写出限制，不能用截图或校验成功替代真机结论。

```text
python scripts/theme_tool.py check themes/<id>
python scripts/theme_tool.py preview themes/<id> --output dist/<id>-preview.html
python scripts/theme_tool.py pack themes/<id> --output dist/<id>.sgtheme
```

交付主题包、离线预览、可编辑主题文件和简短修改说明。预览网页与主题包是不同文件；不要把预览 HTML、源码脚本或隐私照片塞进主题 ZIP。

## 容易忽略的约束

- 相同 ID 表示升级。改编成另一主题时换 ID、name、author 和 CSS 的 `data-imported-theme` 选择器。
- `layout.json` 的 sg-slot 移动原节点，保留事件。未被放置的节点会在末尾保留，因此要主动安排剩余内容；不要以隐藏确认按钮解决排版问题。
- 媒体轨道和虚拟缩略图是有尺寸约定的交互组件；可以重新安排外围、纸夹、透镜、装饰、状态呈现，不拆散 frame 中的照片/参数/播放按钮。不要让玻璃效果盖到照片上。
- 只使用包内资源。下载的纹理、图标、字体要记录来源和许可；不要未经授权照搬实物照片、商标或付费字体。
- 项目、工具和示例主题使用 `MITNC-1.0 (LicenseRef-MITNC-1.0)`。衍生自示例主题时保留其许可及第 2 条排除声明；独立第三方资源保留自己的许可。
- 保持操作反馈、读屏标签、焦点、触摸目标和减少动态效果设置。标签切换更新内容，不给整页套滑动或翻页动画。
- 格式验证与视觉验证都要做。浏览器有错时先修复；不通过就不把包标为可用。
