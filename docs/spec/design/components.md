# Component Spec

版本：v1.0  
范围：`/app/*` 工作区；落地首屏、登录页、BrandPanel 已定稿，只作为视觉参照，不按本文重做  
状态：规范；标 `Fix` 的组件有存量偏差，标 `New` 的是产品后续需要补的组件

## 0. 使用顺序

1. 先看 `color.md`、`typography.md`、`layout.md`；本文只定组件级规则。
2. 新页面先选骨架：`PageHeader` → `SectionCard` → 领域组件，不先写 `div`。
3. 一个工作区只有一个主行动；一个组件只承担一个语义。
4. 组件完成后跑 `design_audit`；工作区不接受圆角、阴影、渐变、中文 mono、中文负字距、700 字重。

## 1. 组件清单

### 1.1 基础原语

| 组件 | 代码 | 状态 | 用途 |
| --- | --- | --- | --- |
| Button | `ui/button` | Fix | 主 / 次 / 幽灵 / 危险操作 |
| Icon Button | `Button size="icon-*"` | Fix | 只有图标的操作；必须有 `aria-label` |
| Input | `ui/input` | Fix | 单行文本、数字、日期、文件 |
| Textarea | `ui/textarea` | Keep | 多行输入、CSV、对话 |
| Select | `ui/select` | Fix | 结构化下拉；长列表才用原生 select |
| Checkbox | 原生 / 后续 `ui/checkbox` | New | 多选、清单勾选、表格选择 |
| Radio Group | 后续 `ui/radio-group` | New | 2–4 个互斥选项 |
| Switch | `ui/switch` | Keep | 即时生效的设置，不用于表单提交 |
| Slider | `ui/slider` | Fix | 目标加权、近似范围；必须显示数值 |
| Label | `ui/label` | Keep | 表单标签；不要用 placeholder 代替 |
| Badge | `ui/badge` | Fix | 状态、等级、计数；不是按钮 |
| Tabs | `ui/tabs` | Fix | 同一对象的不同视图；不是主导航 |
| Card | `ui/card` | Fix | 内容容器；不嵌套卡片 |
| Alert | `ui/alert` | Keep | 只通过 `StateBanner` 使用 |
| Progress | `ui/progress` | Keep | 0–100 的线性进度 |
| Skeleton | `ui/skeleton` | New | 页面/卡片加载占位 |
| Dialog | `ui/dialog` | Fix | 短表单、轻量确认 |
| Alert Dialog | 后续 `ui/alert-dialog` | New | 删除、退出、不可撤销操作 |
| Sheet | `ui/sheet` | Fix | 详情抽屉、移动端筛选/对话 |
| Dropdown Menu | `ui/dropdown-menu` | Fix | 账号菜单、卡片更多操作 |
| Tooltip | 后续 `ui/tooltip` | New | 图标按钮的补充说明 |
| Popover | 后续 `ui/popover` | New | 筛选、快速设置、日期选择 |
| Separator | `ui/separator` | Avoid | 只在菜单分组内使用；页面分隔用间距 |
| Table | 后续 `ui/table` | New | 桌面端结构化数据 |
| Toast | 后续 `ui/sonner` | New | 成功/轻提示；可操作错误留在页面内 |
| Pagination | 后续 `ui/pagination` | New | 表格/搜索结果；信息流优先“加载更多” |

### 1.2 工作区公共组件

| 组件 | 代码 | 状态 | 用途 |
| --- | --- | --- | --- |
| AppShell | `components/AppShell` | Keep | 顶栏、ProfileBand、主区、对话栏、移动导航 |
| TopNav / MobileNav | 同上 | Keep | 一级导航；6 项以内 |
| PageHeader | `components/common` | Keep | 页面标题、说明、右侧主行动 |
| SectionCard | 同上 | Keep | 页面内容分区；唯一标准卡片 |
| AccentGlyph | 同上 | Keep | 三角=比赛、方=课程、圆=学业 |
| Metric | 同上 | Keep | 单个关键数字；不要堆 4 个以上 |
| ScoreRing | 同上 | Keep | 0–100 适合度/完成度；每个实体一个 |
| EmptyState | 同上 | Keep | 空态；标题 + 一句说明 + 一个行动 |
| StateBanner | 同上 | Keep | 信息/警告/错误；错误必须有出路 |
| ReasonList | 同上 | Keep | “为什么是你 / 为什么是现在” |
| DataFreshness | 同上 | Keep | 竞赛数据日期与收录量 |
| SampleTag | 后续 | New | 示例数据显式标记 |
| Reveal / AnimatedNumber | `components/common` | Keep | 入场与数字动画；尊重 reduced motion |
| ProfileBand | `components/ProfileBand` | Keep | 工作区顶带；昵称 + 学业摘要 |
| ProfileFields | `components/ProfileFields` | Keep | 学院/专业/年级/目标 |
| ChatPanel | `components/ChatPanel` | Fix | 对话、来源、候选画像 |

### 1.3 领域组件

| 组件 | 代码 | 状态 | 用途 |
| --- | --- | --- | --- |
| CompetitionCard | `modules/competitions/CompetitionCard` | Keep | 比赛列表卡；蓝色顶边 + 适合度 |
| CompetitionDetail | 同上 | Fix | 右侧 520 抽屉；认定与来源 |
| DeadlineOrbit | 同上 | Keep | 截止星座；只用于备战计划 |
| Timeline | 同上 | Keep | 备战节点；可勾选 |
| PlanGantt | 后续 | New | 真实时间轴/Gantt，替代装饰性径向图 |
| CourseCard | `modules/courses/CourseCard` | Keep | 课程 box；橄榄顶边 + 元信息 |
| GradeImport | `modules/courses/GradeImport` | Fix | CSV 预览/提交；行级错误 |
| CourseResources | 同上 | Keep | 评价、资料、学分核对；抽屉内 |
| SemesterLedger | `modules/academic/SemesterLedger` | Keep | 学期账本；可展开 |
| BonusPanel | 后续 | New | 保研加分；政策来源与缺口 |
| AwardRecord | 后续 | New | 比赛参与/获奖记录 |
| TeamCard / MemberRow | `modules/teams` | Keep | 队伍、成员、共享任务 |
| Avatar | `modules/teams` | Keep | 方形 28px；圆形只给状态点 |

### 1.4 暂不引入

| 组件 | 结论 | 原因 |
| --- | --- | --- |
| Carousel / 轮播 | 不用 | 信息流没有必须自动播放的内容 |
| Command Palette | 暂不用 | 一级导航只有 6 项，没有跨模块搜索需求 |
| Breadcrumb | 不用 | 顶栏一级导航 + 页面标题足够定位 |
| Rich Text Editor | 不用 | 产品只收短文本、CSV 和对话 |
| Chart Library | 暂不用 | 现有 Gantt / 星轨 / Progress 足够；引入前先定义图表规范 |
| Tree / 级联选择 | 不用 | 学院/专业是两级下拉，不需要树 |
| Stepper | 暂不用 | 长表单优先一页分组，不做多步向导 |

### 1.5 已定稿，不按本文改

`LandingHero`、`LandingHeroScene`、`BrandPanel`、`Logo`、`KandinskyArt`、`Auth`、`Landing`。  
它们是展示层，允许首屏美术例外；不要把夜空、3D、渐变带回工作区。

## 2. 所有组件的共同规则

### 2.1 尺寸与间距

- 间距 8px 节奏：8 / 16 / 24 / 32 / 48 / 64；4px 只给图标与文字。
- 桌面控件视觉高度 32；紧凑 28；大号 36；触控目标 44。
- 卡片内边距：页面分区 24；列表 item 12–16。
- 卡片间距 16；章节间距 64；页头与内容 24。
- 圆角 0；开关、slider thumb、头像/状态点可圆。
- 边框 1px `--line`；强分隔 1px `--line-strong`。
- 卡片不各自投影；工作区用 `.app-canvas` 的环境光地面负责受光。
- 阴影只用 `--shadow-overlay`（弹层）；低透明、冷墨色，禁止黑灰重阴影/彩色阴影。

### 2.2 状态

每个交互组件必须定义：

| 状态 | 规则 |
| --- | --- |
| default | 正常可操作 |
| hover | 只变底色或文字色，不位移（卡片可抬升 2px） |
| active | 按下反馈；按钮可 `translate-y-px` |
| focus-visible | 2px 焦点环；键盘可见，鼠标不出现 |
| disabled | 50% 透明度；保留布局；`aria-disabled` 或原生 disabled |
| loading | 按钮保留宽度，文案改“正在…”；页面用 skeleton |
| error | 字段级错误在字段下；页面级错误用 StateBanner |
| empty | 用 EmptyState，不画插画 |
| selected | 底色 + 文字/形状双重提示，不只靠颜色 |

### 2.3 文案

- 按钮用动词：`保存画像`、`加入计划`、`补录成绩`；不要“提交”“确定”单独出现。
- 单句提示不加句号；多句才加。
- 不在组件内解释实现：不写“缓存”“规则引擎”“错误码”。
- 状态徽标用短词：`在修`、`已出分`、`待补录`、`已截止`。
- 错误说人话，并给下一步；没有下一步的错误不要显示“重试”。

### 2.4 可访问性

- 所有图标按钮有 `aria-label`；纯装饰图标 `aria-hidden`。
- 表单 label 与控件 `htmlFor`/`id` 绑定；错误用 `aria-describedby`。
- Tabs 用 `aria-controls`/`aria-expanded`；手风琴用 `aria-expanded`。
- 表格有 `<caption>` 或 `aria-label`；数字列右对齐，表头说明单位。
- 颜色不能单独承担状态；同时给文字、图标或形状。
- 触控目标至少 44×44；小图标用伪元素扩大热区。
- `prefers-reduced-motion` 下所有位移/循环动画停止。

## 3. 操作类

### 3.1 Button

- **变体**：`default` 主行动；`outline` 次行动；`ghost` 三级/图标；`destructive` 删除；`link` 仅文内链接。
- **尺寸**：`sm` 28 用于卡片内；`default` 32 用于页面；`lg` 36 用于表单主行动；`icon` 32。
- **规则**：一个视口只允许一个 `default`；删除用 `destructive` 且配 AlertDialog；加载时保留宽度。
- **禁止**：同一行两个主按钮；用颜色表达“危险”但不写动词；图标按钮无标签。

### 3.2 Link

- 文内链接保留下划线；卡片标题链接不加下划线，但 hover 变品牌色。
- 外链加 `ExternalLink` 图标并 `target="_blank" rel="noreferrer"`。
- 不用链接模拟按钮；不用按钮模拟导航。

### 3.3 Dropdown Menu

- 用于账号、卡片“更多”、排序；不用于一级导航。
- 最多 8 项；破坏性项放最后并用 Separator 隔开。
- 菜单项高度 32；图标 16；键盘上下/A/Enter 必须可用。

## 4. 表单类

### 4.1 FormField

统一结构：

```
Label（14/500）
控件（32 / 44）
帮助文字（12，可选）
错误文字（12，danger）
```

- 标签在上，不右对齐；不要只用 placeholder。
- 必填用 `必填` 文本，不只星号；可选字段不标。
- 字段级校验在 blur 后出现，提交时滚动到第一个错误。
- 多个错误在表单顶部给一条摘要，字段下保留具体错误。

### 4.2 Input / Textarea

- 单行 32；移动端 44；数字/日期加 `tabular`。
- 文本域最小 64；对话输入 2 行；CSV 输入可 8 行。
- 前缀/后缀（单位、分）放在控件内，不放 placeholder。
- 禁用态保留文字对比度，不只降透明度到看不清。

### 4.3 Select

- 结构化选项优先用 `ui/select`；选项超过 50 或需要系统选择器时才用原生 `select`。
- 触发器显示当前值，不显示“请选择”当已选。
- 选项高度 32；分组用 `SelectLabel`；不用多选下拉做筛选，筛选用 chips/popover。
- 空选项用“未设置”，不用空字符串。

### 4.4 Checkbox / Radio / Switch

- Checkbox：多选、清单完成、表格选择；视觉 16，热区 44；必须有 label。
- Radio：2–4 个互斥选项；超过 4 个用 Select。
- Switch：即时生效的设置；表单提交场景不用 Switch。
- 三者都必须有键盘焦点环和 `aria-checked`/原生状态。

### 4.5 Slider

- 只用于近似值（目标加权、时间投入），不用于精确输入；旁边显示数字输入或值。
- 必须有 `aria-label`、min/max、当前值；键盘方向键可调。
- 轨道 4px；thumb 12；不用渐变填充。

### 4.6 File Upload

- 当前 CSV 导入用文件选择；后续统一为“选择文件 / 拖入”双入口。
- 显示格式、必填列、最大条数；选择后先预览，再确认。
- 行级错误列出“第 N 行 + 原因”；有冲突时禁用确认。

### 4.7 Search / FilterBar

- 搜索框在列表上方，宽度不超过 480；有清除按钮。
- 筛选用 chips（已选可移除）或 Popover；移动端收进 Sheet。
- 结果计数与筛选条件同一行；无结果时给“清除筛选”，不只说“没有”。

## 5. 数据展示类

### 5.1 Card / SectionCard

- 唯一标准容器：无边框、0 圆角、无自身阴影，用 `--card` 底色与环境光分层；24 内边距。
- `SectionCard` 有标题（16/500）、可选说明（14/400）、右侧 actions。
- 卡片顶边 2px 只用于模块语义；同一面不再加左/右彩边。
- 不嵌套卡片；卡片内用分隔线或标题分组。
- CourseCard / CompetitionCard 是 item card，内边距 12–16，可 `size="sm"`。

### 5.2 Metric

- 标签 12；数值 40/44 `tabular`；说明 12。
- 一个 Section 最多 3 个 Metric；不要四个并排。
- 数值带单位或后缀；不要只给数字。
- 正负用 `success-ink` / `destructive-ink`，同时给“已超/还差”文字。

### 5.3 ScoreRing

- 尺寸 56 / 线宽 4；只表示 0–100；每个实体一个。
- 中心数字 16；旁边或下方给“适合度”文字；不要只靠颜色。
- 进度环只用于分数/完成度；不要每张卡都放环。

### 5.4 Progress

- 高度 4；轨道 `--muted`，进度用模块色；无文字在条内。
- 必须有 `aria-label`；旁边显示 `x / y` 或百分比。
- 不用 Progress 做加载；加载用 Skeleton。

### 5.5 Badge / Status

- 高度 20；文字 12/500；0 圆角；最多 3 个同时出现。
- 状态徽标用短词；等级/类别可用 outline；计数用 secondary。
- 颜色不能单独承担状态：`已截止` 同时给文字，不只红点。
- Badge 不是按钮；可点击的筛选标签用 chip + Button。

### 5.6 Table / DataTable

- 桌面：表头 12/500，行高 44，数字右对齐，行间只用 1px 线。
- 手机：转成卡片；不要横向滚动做主要数据。
- 排序/筛选/分页放在表格上方；空态用 EmptyState。
- 行操作最多 2 个直接按钮，其余进 DropdownMenu。
- 批量选择时显示 BulkBar，说明已选数量和主行动。

### 5.7 Timeline / Gantt

- Timeline：节点 12px，线 1px；日期 12 tabular；完成态用文字 + 划线，不只变色。
- Gantt：行高 32，日宽 24；今天线 2px；任务条 12px；标签在条外，避免截断。
- 移动端 Gantt 横向滚动，首列固定；不把 12 个月压进 375。
- 装饰性径向图不再作为计划主视图。

### 5.8 EmptyState / StateBanner / Skeleton

- EmptyState：标题 + 一句说明 + 一个行动；居中；不画插画。
- StateBanner：`info` / `warning` / `error`；错误必须有重试或替代路径；不用 success banner，成功用 toast/文案。
- Skeleton：形状与最终内容一致；页面级加载用 2–4 个块，不用全屏 spinner。
- 加载超过 300ms 才显示 skeleton；短请求不闪。

## 6. 导航与浮层

### 6.1 Tabs

- 用于同一对象的不同视图：`本学期 / 已结束 / 未来课程`。
- 页面级用 line 变体；筛选型用 segmented；不把 Tabs 当一级导航。
- 标签带计数时，计数用 12 tabular，不与标签同权重。
- 键盘左右切换；状态尽量进 URL（至少列表 tab）。

### 6.2 TopNav / MobileNav

- 桌面高 56；移动 52；一级导航 6 项以内。
- 当前项黑底白字（桌面）；移动端用底色块 + 12px 标签。
- 移动端 6 列底部导航；每项最小 56 高；不竖排、不横向挤压。
- 账号/退出进 DropdownMenu；不在顶栏放第二个主按钮。

### 6.3 Dialog / AlertDialog / Sheet

- Dialog：短表单/轻确认，最大 480；标题 + 说明 + 内容 + 底部按钮。
- AlertDialog：删除、退出、不可撤销；主按钮用 destructive；必须说明后果。
- Sheet：详情/筛选/对话；右侧 520；移动端全屏；标题和关闭可见。
- 不使用嵌套 Dialog；浮层内不再开浮层。
- 打开时焦点进入标题/第一个字段；Esc 关闭；关闭后焦点回到触发元素。

### 6.4 Tooltip / Popover / Toast

- Tooltip：只给图标按钮补充说明；不承载必读信息；不 interactive；300ms 出现。
- Popover：筛选、快速设置；点击外部/Esc 关闭；内容不超过 320 宽。
- Toast：成功/轻提示，4 秒消失；有 action 时最多一个；错误需要决策时留在页面内。

## 7. 领域组件

### 7.1 ProfileBand

- 夜空带；昵称 12 meta，学院/年级/兴趣 20/400；右侧三段摘要。
- 学业目标显示“目标 88.0 已超 0.8 / 差 0.8”，方向不能错。
- 星轨只在这里和截止星座；一个中心、最多三环、六节点。
- 不改首屏/登录的夜空规则；工作区顶带不扩散。

### 7.2 CourseCard

- 2px 灰绿顶边；标题 16/500；meta 12；操作区最多 2 个主操作 + 更多。
- 显示课程名、学分、类别、学期/成绩、所属模块；缺成绩用 warning 顶边 + 补录。
- 4 个按钮并排是过渡态；后续收敛为“评价/成绩”+ 更多。

### 7.3 SemesterLedger

- 全宽 SectionCard；行高 44；学期名 + 门数/学分 + 学期加权。
- 展开显示课程、类别、学分、成绩；挂科用 destructive-ink。
- 只有已出分且计入加权的课程进账本；口径说明只写一次。

### 7.4 CompetitionCard / CompetitionDetail

- 蓝色顶边；等级 Badge + 类别 + 主办方；适合度环只给个性化列表。
- 主行动“加入计划/已在计划”；详情用 Sheet 520。
- 认定状态用 `规则列明 / 满足条件 / 明确排除 / 待核实`；来源链接必须有。
- 不使用“你不能报”这种排除式文案；改写“当前条件不满足”。

### 7.5 AwardRecord / BonusPanel（New）

- AwardRecord：比赛名、年份、奖项、角色、认定状态、证据链接；空态指向比赛页。
- BonusPanel：只展示已核实的学院政策；未接入时明确“还没接入细则”，不估算。
- 加分不并入课程加权；两项数字并排时写清口径。

### 7.6 TeamCard / Avatar

- 成员头像 28 方形；昵称 14；学院/年级 12；队长/我 用文字。
- 共享时间线用 Progress + 可勾选 Timeline；任务一行一个，不超过 3 个直接操作。
- 示例队伍必须有“示例”标记；不要用真实姓名。

### 7.7 ChatPanel

- 桌面 360 侧栏；移动 Sheet 全屏；标题“对话”。
- 用户气泡主色，助手气泡 muted；无尾巴、无阴影、0 圆角（气泡可 0）。
- 来源列在回答下方，外链过滤；候选画像入口在标题下。
- 输入 2 行；Enter 发送，Shift+Enter 换行；进行中显示停止。
- 空态给 2–4 个示例问题，不写长篇说明。

## 8. 页面组合

- **列表页**：PageHeader → 筛选/计数 → SectionCard/卡片网格 → 空态。
- **详情页**：Sheet 或 PageHeader + 2–3 SectionCard；来源/认定单独一节。
- **表单页**：PageHeader → 一个 SectionCard → 主行动在底部；错误摘要置顶。
- **仪表盘**：PageHeader → 3 Metric 总览 → 1–2 个主 SectionCard；不要 6 个同权重卡片。
- **移动端**：单列；导航在底部；表格转卡片；筛选进 Sheet；按钮热区 44。

## 9. 审计清单

- 圆角 0（开关/圆点/slider 除外）；只用环境光阴影；工作区无渐变。
- 字阶只用 11/12/14/16/20/30/40/56；字重 300/400/500/600。
- 中文不用 mono；中文 tracking 0。
- 一个视口一个主按钮；一个 Section 最多 3 Metric。
- 所有图标按钮有标签；所有输入有 label；所有错误有下一步。
- 375 无横向溢出；触控目标 ≥44。
- `pnpm --filter @hustorbit/web build` 与 `check:type` 通过。
- 改动后跑 `design_audit`；工作区配置见 `audit-rules.md`。

## 10. 迁移优先级

1. 统一 `Badge`、`Dialog`、`Sheet`、`DropdownMenu` 的 0 圆角/无阴影；这些原语会污染所有页面。
2. 抽 `FormField`，收掉各页面重复的 label/error 结构。
3. 抽 `DataTable` / `FilterBar` / `BulkBar`，先服务课程与比赛。
4. 做 `PlanGantt`，替换装饰性径向图。
5. 做 `AwardRecord` / `BonusPanel`，接比赛履历与学院政策。
6. 最后再收 `CourseCard` 的 4 按钮为 2 + 更多。
