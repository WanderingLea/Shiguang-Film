# 拾光架构与性能评估

评估对象：0.21.1，2026-11-06。此次完成源代码检查、虚构大相册的界面测量、MuMu 原生运行检查和官方资料查证；没有迁移应用架构。

**结论：现有架构确实有额外成本，但目前更值得先改数据流和图片通路，再决定是否更换整个界面框架。** 如果准备认真做 iOS，并继续强化三个主题的机械动画和复杂材质，建议把 Flutter 作为第一候选做小范围对照原型；Kotlin Multiplatform＋Compose 是偏重原生整合的另一条可行路线。没有做过相同功能的框架对照实测，因此不能声称换成某个框架就会快多少。

目前不是 Flutter。界面由离线 HTML、CSS 和原生 JavaScript 构成，在 Android WebView 中运行；Java 负责系统相册访问、权限、文件操作、缩略图、高清区域解码、声音和任务持久化。代码包含 19 个 Java 文件、14 个界面 JavaScript 文件；最低 Android 11，当前 targetSdk 为 35。

```mermaid
flowchart LR
  A[系统相册 MediaStore] --> B[Java 查询与索引]
  B -->|全量照片目录| C[JavaScript 状态与页面]
  C --> D[WebView 布局与显示]
  A --> E[Java 解码图片]
  E -->|重新编码的 JPEG 或 PNG| D
  C -->|确认后的操作| F[Java 执行与持久化]
  F --> A
```

**本次测到了什么**

测试使用现有生产界面文件，桌面 Chromium 149、390×844 视口、经典主题、300 个相册和虚构照片元数据。每个项目预热 2 次、采样 9 次，下表为中位数。照片用简单占位图代替；不包含真实照片解码、Android 数据查询、Java 序列化、跨进程传输、磁盘写入或 GPU 绘制时间。

| 照片数 | 全量目录大小，UTF-8 | 目录 JSON 解析 | 首页生成及同步布局 | 相册设置页生成及同步布局 | 已打开的观片页更新及同步布局 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1,000 | 0.43 MB | 0.5 ms | 13.7 ms | 43.1 ms | 2.8 ms |
| 10,000 | 3.99 MB | 5.3 ms | 15.9 ms | 53.4 ms | 4.8 ms |
| 50,000 | 19.89 MB | 31.9 ms | 25.7 ms | 42.5 ms | 3.0 ms |

目录解析是隔离的 `JSON.parse` 测量，用于估计数据量的影响。实际 Android 通过 `evaluateJavascript` 注入对象字面量，不能把这里的时间等同于真实桥接耗时。表中的页面测量已包含自身调用的分组等逻辑，不能将各列简单相加。

观片页在三个数据量下都保持约 190 个 DOM 元素；设置页则有 3,668 个元素，因为 300 个相册全部生成了行。设置页时间随照片总数没有单调增长，说明这里首先需要减少和复用页面节点，不能只归因于照片数量。观片页热更新已受益于窗口化缩略图和节点复用。

另做了浏览器 4 倍 CPU 限速作为压力检查。50,000 张时，目录解析、首页、设置页、观片页更新分别为 160.8、241.0、408.8、22.1 ms；这些数字不代表任何型号手机的性能，也不能据此计算手机帧率。限速结果有较大波动，原始样本已保留，不把 9 个样本包装成可靠的 p95。

一个用于估计分页规模的 500 条元数据包约 0.196 MB，解析中位数 0.3 ms；它不是已经落地的分页方案，也不含构建全局索引的成本。50,000 个队列 ID、5,000 个待处理决定的示例草稿约 4.20 MB，单次 JSON 序列化中位数 11.6 ms。异步写盘可以减少磁盘等待，但不能消除界面线程上的序列化成本。

MuMu Android 15／WebView 110 上完成了正常按钮、标签和三主题前后切片的原生声音验证。采集的宿主进程 PSS 约 73.3 MiB，不包含完整 WebView 渲染进程，不能作为应用总内存。此次没有在努比亚 Z70 Ultra／Android 16 上测量，也没有用真实大图库测量冷热解码；未执行真实照片删除或移动。

**哪些开销来自架构，哪些来自实现**

| 已确认的代码路径 | 影响及判断 | 优先处理办法 |
| --- | --- | --- |
| `MainActivity.refreshLibrary()` → `MediaLibrary.readAll()` → `emit()`；照片目录全部发送给界面 | Java 对象、JSON 文本和 JavaScript 对象同时存在；图库越大，刷新开销越大。这是当前跨层协议设计的成本，不必更换 UI 框架才能解决 | 原生维护索引，先提供分组统计和封面，再按可见范围查询；用稳定 ID 和增量变更更新界面，避免恢复应用时无条件全量传输 |
| `MainActivity.cachedImage()` 先解码，再压成 JPEG／PNG；WebView 再解码显示 | 冷缓存时有额外压缩、拷贝、解码和多层缓存。路径由代码确认，实际占比尚未测量 | 先测缓存命中、解码和压缩时间；统一请求取消与尺寸策略。若仍是热点，优先让高清观片／视频使用原生显示表面，验证与镜片、片夹的层级及手势融合 |
| `engine.js` 的 `eligible()`、`groups()` 与 `app.js` 的首页／设置渲染 | 分组会遍历照片；设置页每次重新算封面、数量并生成所有相册。这是具体实现问题，换框架后照搬仍会慢 | 缓存分组与封面索引；按变化失效；相册列表窗口化；局部更新，避免切换一个开关就重建列表 |
| `app.js` 的 `save()` 序列化整个 state，`DraftWriter` 才异步写入 | 大队列、草稿和历史会增加序列化与存储成本 | 将位置、展示标记、执行草稿分开；事件／增量持久化加定期快照。确认执行前仍必须可靠落盘，不能为快而丢失操作记录 |
| 中央 `app.js` 与 `MainActivity` 同时负责许多功能 | 耦合增加误改、时序和生命周期问题，间接影响流畅与稳定性；文件长本身不等于运行慢 | 拆出媒体仓库、执行协调器、持久化、音效和页面控制器；定义可版本化接口 |
| WebView 引擎与多层拟物材质 | 引擎自身有启动和内存成本，复杂阴影／透明叠层也可能增加绘制负担，但本次没有测出各材质的 GPU 占比 | 用真机追踪定位后，减少动态重绘范围、缓存静态材质；保持可中断动画和及时的按下反馈 |

Android 官方也说明 WebView 有独立引擎、进程和原生内存成本，并提供启动优化方案。这证明存在固定开销，不证明当前所有卡顿都来自 WebView。[WebView 内存与性能说明](https://developer.android.com/develop/ui/views/layout/webapps/webview)、[启动优化](https://developer.android.com/develop/ui/views/layout/webapps/optimize-webview-startup)。

已有优化需要保留：缩略图按滚动窗口加载；观片页更新保留关键节点；高清长图使用有界区域解码；缩略图和大预览分开解码队列；照片任务已有增量结果；草稿与执行日志有持久化。不能在重写时退回“每滑一张就重载图库”。

性能预算目前控制的是编码后图片缓存与预读张数，并非总进程内存，也不会减少全量目录、长时间 JavaScript 工作或系统相册授权时间。继续调高预算不是通用解法。

这次音效故障属于播放策略：普通操作错误地检查铃声静音／振动，试听却绕过。底层本来就使用原生 SoundPool；换框架并不能自动修正这个条件。0.21.1 已统一为媒体音量路径。

**换架构的实际选择**

以下“适合度”是根据本项目现状作出的工程判断，不是框架性能排行。

| 路线 | 对拾光的价值 | 要付出的代价 | 建议 |
| --- | --- | --- | --- |
| 保留 WebView，调整数据与图片通路 | 保留全部主题、CSS 与主题工具，最容易逐步交付；能先解决全量扫描／重建问题 | 仍有引擎、桥接、双端状态和设备 WebView 差异；混合原生图片表面也有布局与手势整合成本 | 当前版本首先做 |
| Flutter＋Android／iOS 原生媒体服务 | 独立渲染体系，适合统一拟物材质、手势和机械动画；Android 与 iOS 可共用大量 UI | HTML／CSS 和 `.sgtheme` 布局不能直接复用；UI 和界面业务逻辑基本需要重写；原生插件、图片区域解码与平台权限仍需自做；包体成本需测量 | 若确定走跨平台，优先做验证原型 |
| Kotlin Multiplatform＋Compose Multiplatform | Android Java 服务可以逐步接入 Kotlin；共享业务和 UI，便于将原生能力保持在清晰的服务层 | JavaScript 逻辑、CSS 主题仍需迁移；iOS 媒体实现需另写，平台体验仍要分别调试 | 原生整合优先时的主要备选 |
| React Native | 可迁移部分纯 JavaScript 业务逻辑，支持 Android／iOS 原生组件 | 不是把现有 HTML／CSS 直接放进去；重型 JS 工作仍可能影响点击和动画；复杂拟物效果还需绘制与动画方案 | 对本项目没有明显低成本优势 |
| Android Compose＋iOS SwiftUI 分别实现 | 系统整合自由度高，可充分使用各平台能力 | 两套 UI 与主题维护，动画和交互一致性成本最高 | 不作为当前首选 |
| Capacitor 等 Web 容器 | 较多复用现有 Web 界面，提供跨平台原生插件入口 | 仍是 Web 界面路线，不会自动消除现有全量传输、重建列表和图片通路问题 | 可评估低成本 iOS 外壳，不当作性能升级 |

Flutter 的自绘引擎、平台通道及嵌入能力来自其[官方架构说明](https://docs.flutter.dev/resources/architectural-overview)；Impeller 预编译着色器以减少运行时相关抖动，但不是所有复杂动画的性能保证，见[渲染引擎说明](https://docs.flutter.dev/perf/impeller)。Kotlin 官方目前把 KMP 和 Compose Multiplatform 的 Android／iOS 均列为 Stable，见[平台状态](https://kotlinlang.org/docs/multiplatform/supported-platforms.html)。React Native 官方明确说明 JS 线程阻塞会影响触摸响应，见[性能说明](https://reactnative.dev/docs/performance)。Capacitor 的复用边界见[官方介绍](https://capacitorjs.com/docs)。

**iOS 需要重新适配的是相册能力，不只是界面**

Android 现有模型把相册绑定到存储卷和目录。iOS PhotoKit 按照片资产和相册集合管理：从相册移除与从图库删除是不同操作。因此 iOS 的“移入”应重新定义成加入目标相册，以及是否从指定来源相册移除，不能照搬文件夹路径变更。Apple 的示例明确区分这两类请求，也演示了缓存缩略图和相册变更观察。[PhotoKit 相册示例](https://developer.apple.com/documentation/photokit/browsing-and-modifying-photo-albums)。

现有应用回收站的“本应用标记隐藏”思路可迁移，但需使用 iOS 稳定资产标识，处理权限收窄、资产变化和 iCloud 尚未下载的情况。“真实目录改名／重命名并移入”也不能承诺原样照搬：Apple 暴露的资源文件名为只读信息，导入新资产的命名选项不是修改既有资源的同一接口。[资源文件名](https://developer.apple.com/documentation/photos/phassetresource/filename)、[创建资源时的文件名](https://developer.apple.com/documentation/photos/phassetresourcecreationoptions/originalfilename)。系统最近删除、彻底删除、云端下载等应在平台能力验证后分别决定支持范围，不能由跨平台框架代为保证。

做 iOS 还需要 Mac／Xcode 的构建与签名环境和真机测试，即便使用 Flutter 也一样。[iOS 开发环境](https://docs.flutter.dev/platform-integration/ios/setup)。Windows 上的 Android 模拟器不能完成这部分验收。

**建议的实施顺序与换架构门槛**

1. 先优化相册设置列表的局部更新／窗口化、首页索引缓存和重复刷新；拆分原生媒体服务接口。保持旧数据和主题格式可读。
2. 为真实图库建立基线：10,000／50,000 条记录、冷热图片缓存、长图、视频、GIF、三主题，测试进入首页、设置、连续切片、缩放、返回前台、批量任务结束。分别记录输入到反馈延迟、帧耗时分位数、解码耗时、任务完成时间、整个应用相关进程的峰值内存和耗电。采用可发布配置和真机追踪；[Android Macrobenchmark](https://developer.android.com/topic/performance/benchmarking/macrobenchmark-overview)可用于页面和滚动场景。
3. 若确定开展跨平台，另建可丢弃的 Flutter 原型，只实现相册列表和最复杂的观片器页面；同一套素材、同等清晰度和同样材质，与优化后的现有版本比较。不要用空白 Flutter 列表对比完整拟物 WebView。Android 媒体服务尽量复用；iOS 先验证读取、相册分类、授权与撤销等关键路径。
4. 只有在重复测量证明热路径有明显改善、主题视觉与全部手势达标、复杂媒体可用、旧草稿可迁移且断电／中断恢复通过后，才分阶段迁移。建议把“目标卡顿场景 p95 至少下降 30%，输入到可见反馈目标低于 100 ms，无标记丢失或重复文件操作”作为候选验收条件；这些是建议门槛，尚未达到或验证。高刷新率应按真机的实际帧预算独立验收。

0.21.1 不包含上述架构改造。此次修复音效并完成评估；保留现有产品后，下一步最有把握的是减少重复扫描与整页重建，而不是直接投入全应用重写。

复现入口：`python scripts/profile_architecture.py`，可用 `SHIGUANG_TEST_BROWSER` 指定已安装的 Chromium。完整原始测量见同目录 `architecture-measurements-2026-11-06.json`；脚本只使用虚构数据，运行结果写到 `app/build/qa-architecture/measurements.json`。
