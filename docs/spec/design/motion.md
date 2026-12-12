# Motion Spec

版本：v1.0
日期：2026-12-10
范围：`apps/web` 的转场、入场和交互动效

## 1. 原则

动效只解释“发生了什么变化”，不做装饰。

- 只用 **opacity + translateY**；弹层允许 shadcn 自带的 95% 缩放。
- 一次只动一层：页面进场时，区块不再重复播放大位移。
- 时间短：交互 120–200ms，页面 180ms，区块 360ms。
- 不弹跳、不旋转整块、不做视差、不做滚动劫持。
- 数字和环形进度可以慢一点，因为它们表达的是数值变化。
- `prefers-reduced-motion` 下全部瞬时完成。

## 2. Token

| Token | 值 | 用途 |
| --- | --- | --- |
| `--motion-fast` | 120ms | 按下、颜色、焦点 |
| `--motion-base` | 180ms | 页面进场、聊天消息、浮层 |
| `--motion-enter` | 360ms | 列表/区块入场上限 |
| `--ease-out` | `cubic-bezier(.22,1,.36,1)` | 所有进场和 hover |

Framer 里用同样的数值，不另造曲线。

## 3. 模式

### 页面转场

AppShell 的 `<Outlet />` 按 `location.pathname` 重挂载：

- `opacity 0 → 1`
- `y 6 → 0`
- `180ms`
- 不做 exit，不做横向滑动；避免和浏览器前进/后退抢方向。
- Auth / Onboarding 也用同样的 180ms 淡入，保证从落地页进入时不硬切。

### 区块入场

`Reveal`：

- `opacity 0 → 1`
- `y 10 → 0`
- `360ms`
- `delay` 0–100ms，最多 5 个元素错开。

### 列表 stagger

团队卡片按 index 错开：

- 每项 `30ms`
- 最多前 5 项
- 只做 opacity + y，不做 scale。

### 页头竖条

`PageHeader` 的模块色竖条：

- `opacity 0 → 1`
- `scaleY 0.6 → 1`
- `200ms`
- `transform-origin: top`

### 聊天消息

新消息：

- `opacity 0 → 1`
- `y 6 → 0`
- `180ms`
- 只对新消息生效，不重播旧消息。

### 首屏文字（每次进入落地页）

`LandingHero` 每次 mount 播一次，不做会话级去重：

- 顶部品牌：40ms
- H1 / 副标题：100ms
- 导语：180ms
- CTA：260ms
- 每项 `opacity 0→1`、`y 14→0`，620ms
- 首屏 canvas 场景不参与文字动画

点击“开始”：

- 整块文字先 `opacity 1→0`、`y 0→-8`，240ms；
- 同时一层纸色 curtain `opacity 0→1`，300ms，盖住暗底；
- 320ms 后跳 `/auth`，避免暗底直接切到奶油纸的硬闪；
- 减少动效时跳过退场和 curtain，立即跳转。

### Auth 文字

登录页只做文字和表单块的轻微错开：

- 左侧品牌：Logo 40ms，标题组 100ms，页脚 180ms；
- 右侧：标题 60ms，Tabs 120ms，表单 180ms，返回链接 240ms；
- 每块 `opacity 0→1`、`y 8→0`，180–200ms。

### 交互

| 元素 | 动效 | 时长 |
| --- | --- | --- |
| 按钮 | hover 颜色；按下 `translate-y-px` | 120–180ms |
| 可点卡片 | hover `translate-y-[-2px]` | 200ms |
| 顶部导航 | active 背景 `layoutId` 弹簧 | 420/34 |
| 弹窗/抽屉/下拉 | fade + 95% zoom（shadcn） | 100ms |
| ScoreRing | `stroke-dashoffset` | 500ms |
| 数字 | 滚动到新值 | 400ms |
| 折叠箭头 | `rotate-90` | 150ms |

## 4. 减少动效

两层处理：

1. CSS：`@media (prefers-reduced-motion: reduce)` 把 animation/transition 压到 `0.01ms`。
2. Framer：`useReducedMotion()` 让 `Reveal`、页面转场、聊天、页头竖条、导航弹簧直接跳到终态。

首屏 canvas 场景不在 CSS 范围内；它自己的场景要单独读 `prefers-reduced-motion`。

## 5. 禁止

- 不用 spring 做卡片入场；只有导航 active 背景用。
- 不做 hover scale；hover 只抬 1–2px 或换底色。
- 不做文字逐字出现、打字机、无限循环动画。
- 不做滚动触发的大位移；页面已经进入视口才播。
- 不在同一个页面同时放页面转场、区块 stagger、卡片 hover 三种以上的“大动作”。

## 6. 验收

- `pnpm --filter @hustorbit/web build` 通过。
- `pnpm --filter @hustorbit/web check:type` 通过。
- 系统开启“减少动态效果”后，页面、列表、聊天、页头竖条都不位移。
- 页面切换不出现布局跳动；滚动位置不被强制重置。
