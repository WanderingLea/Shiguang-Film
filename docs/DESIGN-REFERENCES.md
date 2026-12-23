# 外观考据与改编

## 经典拾光（无酸底片收纳册）

默认主题回归实体 135 胶片底片归档系统的工业结构——以「外册活页硬夹 + 四环拉丝钢 D 型夹具 + 通用多孔热压透明底片分页」为器物原型，避免手账书页化或无序莫兰迪装饰：

- [Print File 档案收纳册与底片页](https://www.printfile.com/)：OB-1 大幅面底片档案夹与 `35-7B` / `35-6B` 无酸聚乙烯（PE）底片袋的多孔装订边、连续超声波热压竖/横封缝及顶部磨砂索引条设计。
- [Paterson 底片归档系统](https://www.patersonphotographic.com/)：活页环夹配合半透底片分页与接触印样（Contact Sheet）成册归档的工作方式。
- [Kenro 无酸底片档案夹](https://www.kenro.co.uk/)：炭黑耐磨硬壳、拉丝金属背脊与 D 型环（使整叠透明底片页平直贴合不卷边）结构参考。

界面按手机竖屏比例重新绘制了 4 枚对齐孔位的 D 型环、左侧通用圆孔+长圆孔热压装订边条及透亮横条插袋，保持深石墨暗房底色与暖琥珀功能点缀；完整拟物皮册则保留在「匠作皮册」重绘预设中。

## 档案馆

这一主题围绕“目录检索 → 接触印样 → 逐张检视 → 归档清单”独立设计。首页是带样张的目录抽屉，开屏是布面档案盒，整理页是独立透射检视台；总览采用可以点选的接触印样，目标相册是分类片袋，设置使用索引分隔页，执行清单按去向排列接触印样。

- [NARA：Photographs](https://www.archives.gov/preservation/holdings-maintenance/photographs)：保存、标注、保护套与查看方式；透明聚酯套可在不取出图像的情况下查看。
- [NEDCC：Film Base Guide](https://www.nedcc.org/assets/media/images/05PH_01FilmBaseGuide.pdf)：片袋、盒/抽屉、架/柜的层级保存方式。
- [美国国会图书馆 LOOK 馆藏调阅](https://guides.loc.gov/kubrick-photographs-look-magazine/searching-viewing)：接触印样、调阅单和按摄影任务组织的馆藏记录。
- [新南威尔士州立图书馆：Caring for photographs](https://www.sl.nsw.gov.au/research-and-collections/building-our-collections/caring-collections/caring-photographs)：纸/塑料套、档案夹及金属档案柜。

这些资料用于器物、材质与工作流程参考。界面不是任何机构实际系统的复制品，不声称照片在应用中的整理等于专业实体藏品保存。没有把实物照片、机构标志或受限馆藏图像放入软件。

## 幻灯观片器

独立纸夹随照片比例适配，在亮起的观片区域中逐张推进；玻璃高光与照片视口分开，主图不变形、不裁切。纸夹圆角、红黑印字和赭黄色条带参考 [Kodachrome 片夹实物扫描](https://www.nesssoftware.com/home/photo/slides/mounts/)，并按移动设备空间做原创改编。应用日期来自照片拍摄元数据，不冒充实体片夹上的冲洗日期。

所有示意图由程序生成；项目界面是原创 CSS/SVG。字形来源见根目录 THIRD_PARTY_NOTICES.md。

### 0.19.0 自适应纸片夹

继续参考上述片夹扫描集中的 Ansco 条纹、Kodachrome 红边、素色及角标布局，原创改编为色带、双线、斜纹、角标、顶签五类印刷图案。没有复用扫描图、厂牌文字或商标；样式按照片身份稳定分配，大图和进度条共用，日期与拍摄参数仍来自照片信息。

配色思路参考 [Material Color Utilities 的图像取色说明](https://github.com/material-foundation/material-color-utilities/blob/main/concepts/color_extraction.md)：对代表色的出现频率、彩度和亮度综合考虑，再生成界面配色。本应用采用自写的 32 × 32 缩略图 RGB 聚类与 HSL 纸色调配，不是 Android Monet / HCT 的完整实现，没有引入其代码或依赖。柔和模式呼应主色；撞色模式将色相转至互补方向；低彩度照片使用中性暖纸。

### 0.20.0 经典片夹复刻

默认恢复原版黄色片夹。动态取色与经典片夹复刻通过两个互斥开关选择，复刻模式不读取照片颜色。

逐一查看 Stephen A. Ness 的实物扫描后，重新绘制以下五款的纸色、印字、边框和条纹。色彩以扫描呈现为参考，不能视为历史出厂色卡：

| 实物版本 | 扫描 | 复刻特征 |
| --- | --- | --- |
| Kodachrome 红边，约 1945–1947 年 | [m16](https://www.nesssoftware.com/home/photo/slides/mounts/m16.jpg) | 米灰纸、胭脂红粗边、上下相反朝向的宽间距大写印字、小直角 |
| Ansco Color 横线，约 1946–1947 年 | [m15](https://www.nesssoftware.com/home/photo/slides/mounts/m15.jpg) | 暖灰纸、砖红细横线、上下留白文字带、反向底字 |
| Kodachrome Slide，1984 年样本 | [m01](https://www.nesssoftware.com/home/photo/slides/mounts/m01.jpg) | 圆角米白纸、暗红标题、下部黄色色块、逐渐加宽的黄条、深色 Kodak 字标区域 |
| Kodachrome Transparency，1971 年样本 | [m04](https://www.nesssoftware.com/home/photo/slides/mounts/m04.jpg) | 米白纸、红色衬线标题、右下弧形红黄角标 |
| Ektachrome Duplicate | [m32](https://www.nesssoftware.com/home/photo/slides/mounts/m32.jpg) | 素白纸、疏排蓝色大写字、反向底字 |

### 蓝灰档案室（现代无酸档案库房）

- **参考实物**：[Hollinger Metal Edge](https://www.hollingermetaledge.com/) 灰蓝无酸金属包边翻转盒、静电粉末喷涂灰蓝钢制档案平柜（配铣削铝合金凹槽拉手与聚酯透明索引窗）、以及博物馆级 5000K 阳极氧化铝磨砂亚克力冷光检视台。
- **结构转化**：以细腻平滑的无酸纸板与粉末涂层金属取代木纹黄铜复古件，保留包边折线、透明束带卡扣、平柜层叠景深、游标尺与物理按键行程，兼顾现代洁净观感与真实可触手感。

这些是适配手机的程序绘制复刻：保留照片完整比例和拍摄元数据，因此片夹外形随图片适配，日期／序号占用独立位置；不在照片上添加复古滤镜、变形或圆角裁切。不是原始扫描贴图，也不宣称毫米级一比一复制。商标说明见 `THIRD_PARTY_NOTICES.md`。
