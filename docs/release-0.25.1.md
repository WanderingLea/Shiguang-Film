# 拾光 0.25.1

版本代码 65。进一步精简「关于拾光」页面的重复文字，优化名牌卡片间距。

- **移除关于页重复短句**：去掉「关于拾光」设置标签下与 Logo 名牌下方重复出现的 `把时光，整理成册。` 说明文字。
- **优化关于卡片排布与居中**：调整 `.about-card` 上边距与 `.about-name` 外边距，并移除多余的 `.about-caption` 样式，使 `拾光` 书法字标在铭牌框内视觉居中、与顶部标签栏间距均衡。

验证范围：通过 `scripts/build.py`（SDK 35 / JDK 17）、`scripts/check.py`（含新增关于页无 `.about-caption` 与 `.setting-intro` 断言及多主题/多视口 Playwright 检查）及 `scripts/package.py` 全量打包校验。
