# 第三方声明

项目原创代码、主题、文档和工具使用 **MIT + NO CLAUDE License (`MITNC-1.0` / `LicenseRef-MITNC-1.0`)**，见 [LICENSE](LICENSE)。以下第三方内容保留原许可，不被本项目的 `MITNC-1.0` 条款重新授权或限制。

## Noto Serif SC

执行按钮使用 Noto Serif SC Bold 的字符子集。Copyright 2012 Google Inc. All Rights Reserved. SIL Open Font License 1.1。字体来自 Google Fonts，文件、获取地址和 SHA256 记录在 `app/src/main/assets/fonts/README.txt`；许可全文在 `app/src/main/assets/fonts/OFL-NotoSerifSC.txt`。子集采用独立 CSS 家族名 Shiguang Button Serif。

## Ma Shan Zheng

封面“拾光”字形由 Ma Shan Zheng 字体转换为 SVG 轮廓。Copyright 2018 The Ma Shan Zheng Project Authors. SIL Open Font License 1.1。

官方来源：https://github.com/googlefonts/mashanzheng 和 https://github.com/google/fonts/tree/main/ofl/mashanzheng 。许可全文在 `app/src/main/assets/fonts/OFL-MaShanZheng.txt`。只分发两个字的轮廓，不分发整套字体。可用 `scripts/generate_cover_title.py` 和官方字体重新生成；转换不改变原字体许可。

## 工具与设计参考

Android SDK、JDK、Python、Node、Playwright 和可选 fonttools 是构建/验证环境，不打包到应用。默认生成的相册示意图、程序纸纹和图标绘制代码属于项目原创部分。没有分发第三方参考照片或历史实物扫描。

经典片夹复刻功能以 CSS 重新绘制历史片夹，并使用 Kodachrome、Kodak、Ektachrome、Ansco Color 名称识别对应的实物印刷设计；相关商标属于各自权利人，不因本项目代码许可而获得额外许可，也不表示品牌合作或照片实际使用了这些胶片。参考扫描由 Stephen A. Ness 公布，原始扫描未打包；出处及改编范围见 `docs/DESIGN-REFERENCES.md`。

开始/完成提示音为 `scripts/make_task_sounds.py` 合成的原创 WAV，没有使用第三方采样或音效素材；适用项目的 `MITNC-1.0` 许可。

## 互动音效

`app/src/main/assets/sounds/*.wav` 为拾光原创合成拟声音效，生成器见 `scripts/make_interaction_sounds.py`。没有使用下载的第三方录音或设备品牌音频。材料与操作考据见 `docs/SOUND-MOTION-REFERENCES.md`；音效按本项目 `MITNC-1.0 (LicenseRef-MITNC-1.0)` 许可提供。
