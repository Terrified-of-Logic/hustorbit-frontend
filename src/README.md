# 实现说明

## 技术栈

- 前端：React 19、Vite 8、TypeScript、Tailwind CSS 4、shadcn/ui、framer-motion
- 规则引擎：纯 TypeScript，`packages/rules`
- 后端：Go、Gin、SQLite
- AI：Go Agent 调用服务端配置的模型，前端只带 Hustorbit JWT
- 内容数据：竞赛、培养方案、推免口径以 JSON 导入，前端不重复实现规则

## 目录

```text
src/
├── apps/web/
│   ├── src/app/          # 会话、API、数据资源、画像候选
│   ├── src/components/   # AppShell、页面骨架、品牌与星轨组件
│   ├── src/pages/        # 落地页、登录、画像、首页、账号
│   ├── src/modules/      # 比赛、课程、学业、组队
│   └── src/lib/          # 格式化工具
├── packages/rules/       # 推荐、资格、加权、推演、进度、复习优先级
├── packages/data/        # 学院、示例竞赛、示例课程、示例政策
├── backend/              # Go API、鉴权、冰岩透传、AI、数据导入
└── data/                 # 可导入的竞赛目录与学业演示样本
```

## 架构

```text
浏览器
  ├── React 页面
  ├── packages/rules（本地计算）
  └── /api/v1
        └── Go 后端
              ├── 账号 / 画像 / 收藏 / 计划 / 成绩 / 场景
              ├── 冰岩开放平台透传 + 缓存
              ├── 内容数据只读托管
              └── AI Agent + 画像候选
```

关键边界：

- 比赛排序、资格判定和推荐理由只在后端 `internal/recommend` 实现一次，首页、列表和详情共用；前端不再重复打分。
- `packages/rules` 负责加权、推演、进度和复习优先级，以及整理服务端给出的比赛结果。
- 冰岩接口是透传层，原样保留上游 snake_case；Hustorbit 自己的接口统一 camelCase。
- 内容数据由 `backend` 的导入命令写入 SQLite。`src/data` 包含可导入的竞赛目录与学业演示样本。

## 主要实现

### 规则引擎

`packages/rules` 负责：

- `presentCompetition` / `competitionStatus` / `buildPrepTimeline`：整理服务端给出的资格、合适度、理由和倒计时，并倒推备战节点。排序本身由后端 `internal/recommend` 统一计算。
- `weightedScore` / `whatIf` / `requiredAverage`：加权、推演、目标反推。
- `curriculumProgress`：按培养方案类别汇总已修、在修、缺口。
- `reviewPriority` / `courseLeverage`：复习优先级和单科提分影响。

规则引擎有独立测试，不依赖 React 或网络。

### 前端

- 登录态存 `localStorage` 的 `hustorbit.token`，启动时用 `GET /me` 恢复。
- API 请求集中在 `apps/web/src/app/api.ts`，错误统一映射成中文提示。
- 页面使用 `PageHeader`、`SectionCard`、`StateBanner`、`EmptyState` 等骨架组件。
- 落地页首屏是 Three.js 星轨场景；工作区保持暖纸表面，不铺暗色。
- `prefers-reduced-motion` 下关闭持续动画。

### 后端

- `POST /auth/register`、`POST /auth/login` 签发 7 天 JWT。
- 画像、收藏、备赛任务、成绩、推演场景、AI 授权均按账号隔离。
- 冰岩 Key 用 AES-256-GCM 加密存储；透传层做缓存、限流和失效处理。
- 内容导入：

```bash
cd backend
go run . import-competitions ../data/competitions
go run . import-academic ../data/academic/physics-pilot.json
```

- 星伴可以按用户授权查询学业页的加权和学分缺口、做指定在修课的分数推演，以及查询原文支持的竞赛认定。备赛草稿使用已核验的官方节点。推演和备赛草稿在对话中确认后保存。
- AI 未配置时，`/ai/chat` 返回 503；其余功能不受影响。

## 本地命令

```bash
cd src
pnpm install --frozen-lockfile
pnpm --filter @hustorbit/web dev
pnpm --filter @hustorbit/web build
pnpm --filter @hustorbit/rules test
```

```bash
cd src/backend
go test ./...
go vet ./...
```

## 已知限制

- 随包数据包含 201 条赛事记录及学业演示样本。数据版本和覆盖范围见 [随仓数据说明](data/README.md)。
- 冰岩连接依赖用户自己的 API Key；未连接时课表、已修、课程搜索和评价不可用。
- 成绩必须手动录入或 CSV 导入；上游没有成绩字段。

联调步骤见 [验收记录](docs/qa/README.md)，接口见 [OpenAPI](docs/openapi.yaml)。
