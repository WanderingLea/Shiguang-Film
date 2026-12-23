# 构建与测试

应用支持 Android 11（API 30）及以上；当前 compile/target SDK 为 35。原生层为 Java 17，界面为本地 HTML/CSS/JavaScript，不需要运行服务器。

## 本地构建

安装 JDK 17、Python 3.10+、Android SDK Platform 35 和 Build Tools 35.0.0。将 `java/javac` 放入 PATH，并设置 `ANDROID_HOME` 为 SDK 目录。

```text
python scripts/build.py
```

也可显式指定 `python scripts/build.py --sdk <SDK目录>`。脚本调用官方 SDK 的 aapt2、javac、d8、zipalign 和 apksigner，输出 `dist/Shiguang-Film-0.27.0-beta.1.apk` 与 SHA256。Windows 使用 `.exe/.bat`，Linux/macOS 使用同名可执行文件。

第一次构建会在本机生成 `local-development.keystore`，只用于本地开发，已被忽略，不应上传。不同人的开发证书不同，不能直接覆盖安装他人的签名版本。正式发行请使用独立的外部发布密钥库签名，可通过参数 `--ks` / `--ks-alias` / `--ks-pass` / `--key-pass` 或环境变量 `SHIGUANG_KEYSTORE`、`SHIGUANG_KEY_ALIAS`、`SHIGUANG_KEYSTORE_PASS`、`SHIGUANG_KEY_PASS` 传入；公开源码和 CI 产物不包含维护者私钥。已有用户的升级签名要保持一致。

Android Studio 可以打开本工程。Gradle 配置为 AGP 8.7.3，匹配 Gradle 8.9 和 JDK 17。工程不附 Gradle Wrapper；可使用本地 Gradle 8.9 `gradle assembleDebug`，或采用上面的独立 SDK 构建脚本。

## 检查

安装 Node.js 20+ 和 Python 开发依赖：

```text
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
python scripts/check.py
```

`scripts/check.py` 会构建示例主题、离线预览，运行 Node 业务/主题校验、Java ZIP、统计账本和原图区域坐标校验及隔离浏览器的观片器、长图高清详情、档案馆、任务通知和既有交互检查。测试使用 Pillow 生成示意图，不读手机相册。可用 `SHIGUANG_TEST_BROWSER` 指定本机 Chromium 路径。

```text
python scripts/package.py
```

生成可公开的源码 ZIP、GitHub 准备目录、主题制作工具包、单文件应用演示、示例主题和预览。打包采用文件白名单，不带历史本机日志、旧版本安装包、下载参考图、签名密钥或临时工具缓存。

CI 工作流执行这些命令并上传开发构建产物，不自动创建 Release 或发布仓库。本地通过不代表 GitHub Actions 已在线运行。Android 文件选择器、厂商 WebView、真实照片权限与操作仍需维护者在真机验证后再做正式发布。

依据：[Android Gradle 插件兼容表](https://developer.android.com/build/releases/about-agp)、[Gradle 8.9](https://docs.gradle.org/8.9/release-notes.html)。

统计账本测试需要 org.json 20250517。检查脚本首次从 Maven Central 下载，并校验固定 SHA256；依赖只保存在忽略的测试缓存，不打包进 APK 或公开源码。Android 运行时使用系统自带 org.json。
