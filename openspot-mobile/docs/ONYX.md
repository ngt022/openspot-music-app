# Onyx Chapters — OpenSpot 移动端落地说明

> 风格规范原文：[`DESIGN.md`](DESIGN.md)（拉取自 https://stringers.io/styles/cards/onyx-chapters.md）
> 参考图：[`docs/onyx-chapters.jpg`](docs/onyx-chapters.jpg)（https://stringers.io/styles/refs/onyx-chapters.jpg）
> 作用范围：`openspot-mobile`（Expo / React Native，iOS 为主）

这套皮肤把 OpenSpot 从「绿色强调 + 卡片流」换成**纯黑仪表盘**：页面 `#000000`、白色即强调色、
控件是炭灰圆盘与 46pt 方形键、进度一律是缺刻条，颜色只出现在海报与每屏唯一一张 hue card 上。
**所有原有功能一行未改**：搜索（多音源 / 四类结果）、播放（进度 / 音量 / 循环 / 随机 / 分享下载）、
队列拖动与清空、我喜欢、自建歌单、Spotify 导入、离线下载与批量删除、主题 / 语言 / 地区 / 音源切换、
强制更新与 changelog、WebDAV 等设置项全部保留。

## 一、Token 层（唯一来源）

| 文件 | 内容 |
|---|---|
| [`theme/onyx.ts`](theme/onyx.ts) | 四阶明度阶梯、文字三档、间距、圆角、字号、字重，七组内容色相 + `hueFor()` 稳定取色 + `hexToHue()` 收敛外部色、`rail` 缺刻条参数、`useOnyx()` |
| [`constants/Colors.ts`](constants/Colors.ts) | 旧 `Colors.dark/light` 全部映射到 Onyx 阶梯，未重写的组件也立刻落到黑底白字 |
| [`constants/typography.ts`](constants/typography.ts) | 一套 grotesk 全 Heavy 的字号阶梯（hero 64 / page 32 / section 17 / row 16.5 / caps 10.5） |

四阶阶梯（取代阴影与描边）：

| 层 | 深色 | 浅色（次要） | 用途 |
|---|---|---|---|
| Page | `#000000` | `#F2F2F4` | 唯一背景、裸放的标题与图表 |
| Sheet | `#17171A` | `#FFFFFF` | now bar、当前行、stat tile、tab 胶囊、抽屉、滑块 |
| Key | `#2E2E31` | `#E6E6EA` | 圆盘、46pt 方形键、静止柱 |
| Lift | `#3D3C41` | `#D6D6DC` | 未到达的轨道、选中的 tab |
| Accent | `#FFFFFF` | `#111113` | 主圆盘、胶囊按钮、已达进度、当天柱、完成勾 |

## 二、共用控件层

| 文件 | 提供 |
|---|---|
| [`components/onyx/Poster.tsx`](components/onyx/Poster.tsx) | `OnyxPoster`（16:9 平涂海报，四种母题：wave / bars / arcs / steps）、`OnyxThumb`（真实封面优先，回落到代码海报，带时长徽标） |
| [`components/onyx/Controls.tsx`](components/onyx/Controls.tsx) | `NotchedRail`（签名件：4pt 线被 4pt 缝切断，可拖动）、`DottedSlider`（白旋钮 + 点阵）、`Disc` / `SquareKey` / `CapsuleButton` / `PillTag` / `CountPill`、`onyxText()` 文本档位 |
| [`components/onyx/Rows.tsx`](components/onyx/Rows.tsx) | `OverviewHeader` / `CentredHeader` / `SectionHead` / `MediaRow` / `StepRow` / `TallyRow` / `NowBar` / `HueCard` / `StatTile` / `DotRow` / `BarChart` / `BottomDrawer` |
| [`components/onyx/TabCapsule.tsx`](components/onyx/TabCapsule.tsx) | 浮起的 tab 胶囊（6pt 内边距、64×44 槽、选中换 lift 胶囊）+ 144pt 渐隐 |
| [`components/onyx/SearchField.tsx`](components/onyx/SearchField.tsx) | 46pt 搜索胶囊、四格分段控件 |

## 三、屏幕映射（四种原型）

| 屏 | 原型 | 结构 |
|---|---|---|
| [`app/(tabs)/index.tsx`](app/(tabs)/index.tsx) | Summary | 概览头（32/800 + 日期 + 40 圆盘）→ hero 数字（64/800，不足 1 小时只报分钟）→ 7 柱图（当天白）→ 两个 stat tile（Streak 点阵 / Liked 点阵）→ **hue card 短版**「Up next」→ 最近播放 media row（当前行抬到 sheet 带 pill tag）→ 我的歌单 tally row → 榜单 media row；没有历史时给四格海报入口兜底 |
| [`components/FullScreenPlayer.tsx`](components/FullScreenPlayer.tsx) | Focus deck | 居中头 → 16:9 stage（24 圆角、右上 38 键、左下实时位置胶囊）→ 26/800 标题 + 大写副标 → **缺刻进度条**（6 段、可拖）→ 段落导航 « » → 点阵音量滑块 + 4 个方形键 → 圆盘三件套（58 / **88 白** / 58）→ 底部抽屉「Queue · 下一首 · +N」 |
| [`components/Player.tsx`](components/Player.tsx) | Now Bar（每屏顶部） | sheet 面 + 78×44 海报 + 标题/歌手/时间 + 收藏 + 队列 + **38 白圆盘**播放键 + 迷你缺刻条 |
| [`app/(tabs)/search.tsx`](app/(tabs)/search.tsx) + [`components/SearchResults.tsx`](components/SearchResults.tsx) | Queue | 46pt 搜索胶囊 → 四格分段 → media row（132×74 海报 + 标题 + 大写所属 + 元信息 + 时长 badge）；专辑/艺人/歌单走两列海报 |
| [`app/(tabs)/library.tsx`](app/(tabs)/library.tsx) | Item page | 概览头 → 四个方形键（我喜欢 / 新建 / Spotify / 随机）→ 我喜欢 tally row → 已保存 media row → 歌单 media row（96×54）；二级页（我喜欢 / 单曲歌单）用居中头 + stage 海报 + step row |
| [`app/(tabs)/downloads.tsx`](app/(tabs)/downloads.tsx) | Queue | 概览头（4 个圆盘：搜索 / 排序 / 随机 / 全部播放）→ 搜索胶囊 → 排序 sheet → 缺刻条进度 → media row；空屏给一张海报 + 缺刻条 + 胶囊按钮 |
| [`app/(tabs)/settings.tsx`](app/(tabs)/settings.tsx) | Item page | 概览头 → **hue card 全版**（音源 = 条目，38 黑 26% 圆盘 + 36/800 标题 + 46 圆标 + 白胶囊 + 两个黑 30% 键 + 三个 setting tile）→ 外观三个方形键 → 音源 step row → 播放开关方形键 → 版本缺刻条与胶囊 → 社交圆盘 |
| [`app/(tabs)/media/[type]/[id].tsx`](app/(tabs)/media/[type]/[id].tsx) | Item page | 居中头 → stage 海报（保存键 + 类型胶囊）→ 标题/大写统计 → 全部播放 / 随机 → 缺刻条 → media row 列表 |
| [`components/QueueDisplay.tsx`](components/QueueDisplay.tsx) | 抽屉 | 抓手 → 居中头 + 总时长 → 队列位置缺刻条 → 随机/清空胶囊 → 78×44 行，当前行在 sheet |

## 四、纪律（改这个 App 时照这几条）

1. 页面永远 `#000000`，只有「当前的东西」抬到 `#17171A`；一屏灰卡片太多就是做错了。
2. chrome 里色相数 0：不要蓝链接、绿成功、红角标。成功＝白盘黑勾，危险＝炭灰盘。
3. 每屏至少一张海报（16:9 平涂大母题），空屏也算。
4. 白色标记唯一主操作 + 当前/完成数据；一屏最多一个 88 白盘或白胶囊。
5. 名字和数字 700–800，小标签 10.5/700 大写 `#77767B`。
6. 进度只用 `NotchedRail`：不画环、不画仪表盘、不画连续条。
7. 控件是圆盘 / 46 方形键 / 胶囊，`#2E2E31` 底；无阴影、无描边（tab 胶囊 1pt 白 8% 是唯一例外）。
8. 屏幕填到底，导航浮在小胶囊里、压在 144pt 渐隐上；列表底部留 190–200pt 给现在播放条与胶囊。

## 五、验证记录

- `npx tsc --noEmit`：0 error（改动前已有 5 个历史报错，一并清掉）。
- `npx expo export --platform ios`：Hermes 字节码打包成功（约 5.04 MB），全部路由/组件可解析。
- `npx expo export --platform web` 后逐屏截图核对：首页、资料库、设置、搜索、下载的层级、留白、海报与 tab 胶囊均符合规范。
- 修掉的两个真实缺陷：`lib/spotify-import.ts` 顶层 `throw` 会让资料库整屏白屏；`query-string@10`/`expo-asset@58` 与 SDK 53 不兼容导致打包失败。
