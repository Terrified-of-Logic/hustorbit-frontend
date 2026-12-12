# 工作区设计审计规则

`design_audit` 在通用规则之外增加一组康定斯基 / 包豪斯工作区规则。  
**只用于 `/app/*` 工作区，不用于落地首屏和登录页**；这两处已经定稿，且首屏有明确的美术例外。

## 参考

- [Bauhaus Archiv](https://www.bauhaus.de/en/)：实测首屏为暖白纸面、单一钴蓝强调、超大字号、非对称构图、硬边矩形；没有装饰性渐变和阴影。
- [Bauhaus Dessau](https://bauhaus-dessau.de/)：实际用了柔和渐变背景和胶囊导航，说明“包豪斯风格网站”并不天然等于平面、直角。因此新增规则是产品约束，不是对包豪斯的泛化模仿。
- [Kandinsky 交互研究](http://design.cs.kyusan-u.ac.jp/socialdesign/?plugin=template&refer=%E6%A3%AE%E5%B1%B1%E6%B5%B7%E8%8E%89/%E6%83%85%E5%A0%B1%E3%83%87%E3%82%B6%E3%82%A4%E3%83%B3%E7%A0%94%E7%A9%B6I)：参考几何形、色块和非对称节奏；其中的声音/动画表达不进入可测量规则。

## 新增规则

| 规则 | 查什么 | 工作区口径 |
|---|---|---|
| `rounded-corners` | 圆角大于 1px | 卡片、按钮、输入框为 0；真正的圆形（头像、状态点）豁免 |
| `shadow-budget` | 超出预算的 box-shadow | 允许 `--shadow-ambient` / `--shadow-overlay`；blur ≤ 32px、alpha ≤ 0.12、offset ≤ 16px、最多 2 层；禁止黑灰重阴影/彩色阴影 |
| `decorative-gradient` | 背景渐变 | 工作区只用平涂色；唯一例外是 `.app-canvas::before` 的环境光地面，首屏 canvas 美术例外 |
| `mono-han` | 中文文本使用 monospace | mono 只给拉丁字母、日期、分数、周次 |
| `han-tracking` | 中文负字距 | 中文标题和正文 tracking 为 0 |
| `min-font-size` | 小于 11px 的文本 | 工作区最小可读字号 11px |
| `font-weight` | 大于 600 的字重 | 工作区只用 300 / 400 / 500 / 600 |

`type-scale` 的上限调整为 8，对应项目的 11 / 12 / 14 / 16 / 20 / 30 / 40 / 56 八档字阶；`neutralSaturation` 提到 0.35，让暖纸、墨色和卡片色进入中性色，不再把纸面本身算成强调色。

## 配置

本机 profile 的 `dsh-design` 配置：

```yaml
config:
  bauhaus: true
  neutralSaturation: 0.35
  maxTypeSizes: 8
  minFontSizePx: 11
  maxFontWeight: 600
  maxShadowBlurPx: 32
  maxShadowAlpha: 0.12
  maxShadowOffsetPx: 16
  maxShadowLayers: 2
```

配置变更会让插件重新加载；重新加载期间 `design_audit` 可能短暂不可用。

## 运行

```text
design_audit target="http://127.0.0.1:5174/.tmp-login.html?to=/app/courses" viewportWidth=390
design_audit target="http://127.0.0.1:5174/.tmp-login.html?to=/app/academic" viewportWidth=390
```

`/.tmp-login.html` 只是本地演示登录入口，审计完成后删除，不进构建。

## 当前基线

- 课程页 390：仅剩既有间距 6 / 10px 和计算宽度 105.6 的提示；圆角、阴影预算、中文 mono、负字距、字重均已通过。
- 学业页 390：仅剩同一条间距提示；字号、色板、圆角、阴影预算、中文 mono、负字距、字重均已通过。
- 落地首屏和登录页不使用 `bauhaus` 配置审计，避免把已定稿的美术例外当成违规。
