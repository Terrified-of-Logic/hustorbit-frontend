# Hustorbit Design Spec

版本：v1.0
日期：2026-12-09
状态：定稿，可直接进入实现
范围：`apps/web` 与本地 `design/` 下的概念稿；本目录是定稿，`design/` 只做过程存档，不随仓库分发。

## 一句话

主页面是**暖黑底上的少量彩色事件**；工作区是**暖奶油纸上的少量彩色定位**。星轨不是皮肤，是一套「一个中心、三条环、最多六个节点」的语法，只出现在工作区顶带和备战计划截止星座。

## 六条原则

1. **纸与夜分开**：纸面用康定斯基亮色作品（Composition VIII / Squares / On White II），夜空用 Several Circles。不要用同一套颜色调明度互相反相。
2. **颜色是编码**：比赛钴蓝、课程灰绿、学业梅紫、组队朱红；黄色只做截止/风险/主行动的强调，不做第四个模块色。
3. **一个中心**：每屏只有一个「你/画像」。环表示周期或进度，节点表示一个具体实体。
4. **少而准**：一屏最多一套轨道、三条环、六个节点；列表和详情页不硬塞环。
5. **字体先分级，再谈风格**：8 个字号、4 个字重；mono 只给拉丁和数字，中文走 sans。
6. **不做戏服**：不做全屏星图导航、3D 球体、泛光、玻璃卡、粒子、自定义光标、每卡一环。

## 文件

| 文件 | 内容 |
| --- | --- |
| `color.md` | 康定斯基 / 包豪斯色卡、语义色、对比度、token 迁移 |
| `typography.md` | 字族、字号、字重、行高、字距、mono 规则 |
| `orbit.md` | 星轨语法、组件接口、两个落位、动效与可访问性 |
| `layout.md` | 页面宽度、栅格、间距、形状、表面、导航、断点 |
| `radius.md` | 圆角语义：结构面 0、会话面三档 token、靠边两角、同心圆角 |
| `motion.md` | 转场、入场、hover、reduced motion 的时长与用法 |
| `palette-yellow-red-blue.md` | 从 Kandinsky *Yellow-Red-Blue* 重造的 v1.0 工作区色卡 |
| `components.md` | 工作区全部 UI 组件的清单、状态、尺寸、文案与组合规则 |
| `color-ratio.md` | 工作区像素级色彩占比、按页面/组件预算与验收方法 |
| `ia-disclosure.md` | L0–L3 信息架构、容器选择、展露/折叠与首屏预算 |
| `audit-rules.md` | `design_audit` 的工作区包豪斯规则、参考站点与运行方式 |
| `tokens.css` | 可直接替换的颜色与字体 token |
| `assets/color-system.png` | 色卡，4500×3200 / 240 dpi |
| `assets/hero-concept.png` | 落地页首屏美术概念图，1600×1000 |
| `assets/orbit-hero.png` | 星轨语法首屏 |
| `assets/profile-band.png` | 工作区顶带 |
| `assets/plan-constellation.png` | 备战计划截止星座 |
| `assets/reference/` | 现状缺陷与 orbit-demo 参考 |

## 视觉稿

![色卡](assets/color-system.png)

![落地页首屏概念](assets/hero-concept.png)

![星轨语法首屏](assets/orbit-hero.png)

![工作区顶带](assets/profile-band.png)

![备战计划截止星座](assets/plan-constellation.png)

## 现状与参考

375px 现状：星轨标签压在文字和按钮上，导航被挤成竖排。这是本 spec 要修掉的起点。

![375 现状](assets/reference/current-mobile-hero.png)

orbit-demo 的参考：星图作为一级导航、三颗球三种画法、玻璃卡与泛光。只取「中心—环—节点」的语法，不取材质。

![orbit-demo 星图](assets/reference/orbit-demo-map.png)

## 关键决策

| 日期 | 决策 | 原因 |
| --- | --- | --- |
| 2026-12-09 | 颜色从电光蓝 / 海军蓝 / 冷白，切到康定斯基的暖黑、暖奶油、钴蓝、朱、赭、橄榄、梅 | 主页面参考图是暖黑底的小面积彩色事件；工作区需要亮色作品的暖纸逻辑 |
| 2026-12-09 | 星轨只做两个落位：工作区顶带、备战计划截止星座 | 详情页已有 ScoreRing + countdown + Timeline；每卡一环是重复 |
| 2026-12-09 | 字号收到 8 个，字重收到 4 个；mono 只给拉丁/数字 | 当前 app 11 个字号、概念稿 16 个字号；中文进 mono 会假等宽 |
| 2026-12-09 | 不按「三角黄、方红、圆蓝」重排语义 | 我们已有三角=比赛、方=课程、圆=学业；重排会打断识别，且 IAT 研究不支持普遍对应 |
| 2026-12-09 | 删除 `OrbitScene.tsx` | 死代码，旧色 `#002fa7` 与现行 token 冲突 |
| 2026-12-09 | 首屏定稿为暖黑底 + 圆点/月牙的美术概念图 | 只作为方向稿；生产首屏仍用 SVG 星轨，不引入 Three.js / WebGL |
| 2026-12-10 | 第二纸面从暖棕 `#E9DDCB` 改为《Composition VIII》的灰绿白 `#DCDDC8`；`--ink-3` 加深到 `#65594D` | 70% 暖纸需要冷参照；12px 元信息从 4.62:1 提到 5.79:1，纸-2 上 4.93:1 |
| 2026-12-10 | 动效收口：页面 180ms、区块 360ms、列表 30ms stagger、页头竖条 200ms；只做淡入上移 | 动效只解释状态变化；`prefers-reduced-motion` 全部瞬时 |

## 落地顺序

1. 修缺陷：375 导航、星轨标签压字、顶带裁切、章节数字对比度、导航点击区。
2. 换 token：颜色 + 字体变量；不改组件结构。
3. 做原语：`OrbitRing` / `OrbitSystem`；纯 SVG、无滤镜、无 rAF。
4. 换顶带：只改 `ProfileBand`，192px、可键盘、窄屏降级。
5. 上星座：`PlanPage` 的截止星座；学业学分环可选；详情页不动。

## 评审清单

1. 它回答了什么现有界面回答不了的问题？
2. 弧长、半径、角度有真实数据吗？
3. 去掉它，用户会少知道什么？
4. 它和 ScoreRing、进度条、时间线重复吗？
5. 375px 下怎么降级？
6. 标签有安全区吗？会压字、被裁吗？
7. 颜色来自语义 token，还是新调的？
8. `prefers-reduced-motion` 下停得住吗？
9. 键盘能走到每个可点节点吗？
10. 它让页面更像 Hustorbit，还是更像深色 SaaS 模板？

十个里有一半答不上来，就不要加。

## 非目标

- 不做全屏星图作为一级导航。
- 不做 3D / WebGL / canvas 粒子 / 自定义光标。
- 不做玻璃卡、泛光、渐变球体。
- 不新增组件库或图表依赖。
- 不改比赛/课程/学业/组队的语义形状。

## 和 AGENTS.md 的关系

本目录是定稿 spec。`AGENTS.md` 的「设计规则」已改为引用本目录，旧的 `brand #007cff`、`night #002f5b`、冷纸 `#faf9f7` 与旧字体描述全部作废。两者冲突时，以本目录为准。

`design/` 是本地过程存档（`.gitignore` 已忽略）；要随仓库分发的定稿图和说明放在本目录。
