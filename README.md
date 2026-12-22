# 练迹 · 把每一次发力，都算数

给 iPhone 用的本地优先力量训练记录 PWA。**胸 → 背 → 肩 → 腿 → 休** 按自己的周期走；临时有事请个假，后面的安排自动顺延；每一组都能单独勾选、改重量和次数。

**在线使用：** <https://lovestudyofxiaoming.github.io/lianji/>

<p align="center">
  <img src="./docs/screenshots/today.png" width="31%" alt="今日训练：周期、完成进度与逐组记录" />
  <img src="./docs/screenshots/calendar.png" width="31%" alt="日历：按部位显示安排、请假与完成状态" />
  <img src="./docs/screenshots/trends.png" width="31%" alt="趋势：训练热力、体重曲线与肌群分布" />
</p>

> 截图里的名字、体重和训练量为界面演示数据；首次打开是干净的本机数据。

## 它解决什么

- **周期排期，而不是死背“今天该练什么”**：默认 5 天一轮，可在设置里增删、排序训练日和休息日，可重复同一模板，也可连续排多个休息日。
- **请假自动顺延**：请假日不消耗周期位置，从那天起后面的训练和休息日整体晚一天；取消请假自动恢复。历史记录不受影响。
- **单日换课不加乱周期**：今天器械被占、想换个练法，直接把当天换成另一个模板；它只影响这一天。
- **逐组打卡**：每个动作有目标组数、次数区间和参考重量；每一组都能改重量、改次数、勾选完成；也可以临时加减组、添加动作/自定义动作。
- **组间计时**：完成一组自动开始休息倒计时，可加 30 秒或跳过；锁屏后回来按真实时间继续，不会给休息“续命”。
- **体重与趋势**：按日记录体重（同日复称会覆盖），有 7 次移动均线、目标参考线、30 天变化；另有 12 周热力图、八周训练量、近 28 天肌群分布和 Epley 1RM 估算。
- **OpenGym 只读同步**：用 OpenGym 的 API Token 读入训练记录、体重、模板，以及 `rotation.sequence` / `queue.ids` 周期；写入前先预览，重复同步不重复叠加。
- **DeepSeek 训练复盘**：用自己的 API Key，按 7 / 28 / 90 天生成“做得好的 / 需要留意 / 下周这样做”的复盘；只发送聚合训练数字，不自动调用、不后台上传。
- **iPhone 主屏幕 App**：可安装的 PWA，首次打开后离线也能看计划、打卡和查看记录。
- **数据归自己**：没有账号、追踪脚本、广告；训练和设置默认只存在当前浏览器，可导出/导入完整 JSON 备份。

## iPhone 安装

1. 用 **Safari** 打开 <https://lovestudyofxiaoming.github.io/lianji/>。
2. 点底部 **分享** 按钮。
3. 选 **添加到主屏幕** → **添加**。
4. 之后从主屏幕的全屏图标进入即可；首次加载完成后无需联网也能记录。

## 周期规则与边界

设周期为 `胸 → 背 → 肩 → 腿 → 休`，周期起点是 12 月 22 日：

| 日期 | 正常安排 | 12 月 23 日请假后 |
|---|---|---|
| 12/22 | 胸 | 胸 |
| 12/23 | 背 | **请假**（不消耗周期） |
| 12/24 | 肩 | 背 |
| 12/25 | 腿 | 肩 |
| 12/26 | 休 | 腿 |
| 12/27 | 胸 | 休 |
| 12/28 | 背 | 胸 |

- **休息日也占一天**。请假会把休息日一起往后推。
- **已练过的某一天请假不会删除记录**；不过只要当天已有勾选记录，界面不再建议请假，避免误触。
- **改周期从今天重新起算**：保存时会清除今天及以后的请假、单日换课和空训练草稿；历史训练、体重、模板和 AI 复盘保留。修改前会二次确认。
- **删除模板**：周期里用到它的位置会变成休息日，历史训练里保存的动作快照保留。
- **周期很早以前不要往前补**：补录只针对当前周期起点之后的日期；周期起点之前的日期仍可在“日历 → 打开这天”里补录自由训练。

## 接入 OpenGym

项目按 OpenGym 官方 OpenAPI 1.4.6 的 **Scoped API tokens** 接口实现，不复制它的后端，也不要求额外部署代理。

### 你需要在 OpenGym 里做什么

1. 更新到支持 API tokens 的较新版本（本文按 1.4.6 接口适配）。
2. 登录 OpenGym 网页版 → **Settings → Integrations → API tokens**。
3. 新建一个 Token。只读同步至少给这些类别 **See（只读）**：
   - Workouts
   - Plans & routines
   - Body weight
4. 复制一次性显示的 `ogt_…` Token，在练迹里填 **服务器地址 + Token**。
   - 官方托管：`https://opengym.ch`
   - 自托管：填你自己的 HTTPS 地址（例如 `https://gym.example.com`）。
   - 本机调试才接受 `http://localhost` / `http://127.0.0.1`。

练迹只调用两个只读接口：

- `GET /api/token/me`：确认账号和 Token 权限
- `GET /api/token/data`：读取该 Token 可见的 state 子集

### 同步时会做什么

- 先读取、展示预览，再由你勾选并点 **写入本机**；关闭弹窗不会保存任何 Token。
- 训练记录映射为只读的 `OpenGym` 来源记录：动作中文名优先用 `customEx`，否则用 OpenGym 动作目录的内置中文名映射；未收录的 id 显示为“动作 {id}”。
- 已完成的组会写入；OpenGym 里 `done: false` 的组不导入。`exWeights` 会作为模板的参考重量。
- 同一天已有本机已完成训练时，跳过这天的重复 OpenGym 训练；已导入的 OpenGym 记录再次同步会更新同一条，不会叠加。
- 同一天的体重只保留一条：本机已有就跳过 OpenGym 的；已有 OpenGym 的就跳过；之后手动修改会变成“本机记录”。
- OpenGym 账号单位是 `lb` 时，体重和重量自动换算成 `kg`。
- 周期优先用 `rotation.sequence`（保留 `rest` 和重复模板）；没有时退回 `queue.ids`。勾选“使用 OpenGym 的周期”会**从今天重新起算**并替换本机当前周期；不勾选则保留本机周期。
- 模板只新增，不覆盖本机已有模板（同 id 的旧导入模板保持你编辑后的版本）。

### 这个接口读不到 / 目前不导入什么

- Token 本身看不到了照片、头像、Coaching 对话、进行中的训练或已连接服务；
- 练迹目前不导入 OpenGym 的 `week` 星期计划、`dayPlan` 单日覆盖、围度、备注、programmes；只导入上面列出的训练/体重/模板/rotation 或 queue 周期；
- **不写回 OpenGym**。在练迹里的本机打卡不会同步到 OpenGym，避免两个 App 的并发写入把彼此的记录改坏。
- OpenGym 的 CORS 会反射请求 Origin（见其 OpenAPI 约定）；如果你在反向代理层去掉了 CORS 头，连接会失败并显示网络错误。

> OpenGym 是独立开源项目，本项目与其作者没有关联。接口细节以 [OpenGym 仓库](https://github.com/DuarteSantos8/openGym) 和 [API_TOKENS.md](https://github.com/DuarteSantos8/openGym/blob/main/docs/API_TOKENS.md) 为准；若 OpenGym 以后改了 API，以它的新规范为准。

## 接入 DeepSeek

### 使用

1. 到 [DeepSeek 开放平台](https://platform.deepseek.com/api_keys) 创建 API Key。
2. 练迹 → **设置 → 连接与智能 → DeepSeek**，粘贴 Key，选择 `deepseek-chat` / `deepseek-reasoner`（也支持填写其他兼容模型 ID）。
3. 先点 **测试连接**（只消耗极少 token），成功后保存。
4. 去 **趋势 → DeepSeek 训练复盘**，选 7 / 28 / 90 天，点 **生成复盘**。

### 它会做什么分析

当前版本生成一次结构化训练复盘，包含：

- **一句话结论**：近期节奏、训练量或样本是否足够；
- **做得好的**：引用训练日、组数、容量、体重变化中的具体数字；
- **需要留意**：恢复、肌群均衡、数据缺口、进展停滞等需要关注的点；
- **下周这样做**：3 条尽量带数字依据的行动建议。

发送给模型的只有摘要：训练天数、训练次数、已完成组数、容量、各部位组数、每周节奏、体重首尾与变化、几个估算 1RM。**不发送**：昵称、头像、动作/训练备注、OpenGym Token、API Key 或其他设置。摘要生成逻辑在 `src/lib/stats.ts` 的 `buildDeepSeekSummary`；你可以先在代码里核对它再决定是否使用。

### 密钥与成本

- 这是纯静态站点：**没有也做不到替你在服务器上隐藏 API Key**。Key 保存在当前浏览器的 `localStorage`，由浏览器直接向 `https://api.deepseek.com/chat/completions` 发请求；可以用“移除本机保存的 API Key”立即清除。
- 我们的构建里加了 CSP（只允许自身脚本；连接只允许 HTTPS 等），但这不能替代设备安全。**不要在公共电脑上保存 Key**；若怀疑泄露，去 DeepSeek 控制台撤销。
- 每次点“生成复盘”才发起一次非流式请求，测试连接也会消耗极少量 token；按 DeepSeek 实际计费为准。不开启后台自动请求。
- 如你换了兼容 DeepSeek 的中转地址，可在设置的“接口地址”里修改；测试连接与生成复盘都会使用它。
- 如果 DeepSeek 调整 CORS 策略、账户余额不足或 Key 失效，界面会显示对应的中文错误与重试入口。
- AI 内容可能出错，只作训练参考，不能替代医生或康复师；出现持续疼痛、眩晕、胸闷等情况请先停止训练并寻求专业帮助。

## 数据与隐私

- 本机键：`lianji.state.v1`（`localStorage`）。训练、模板、周期、体重、AI 复盘、OpenGym Token、DeepSeek Key 都存在这一份状态里。
- 清除 Safari 的网站数据、在无痕窗口使用、或更换设备/域名，数据不会自动过去；**请在设置里定期导出备份**，可存到 iCloud Drive 或“文件”App。
- “导入备份”会用备份**替换**当前本机数据，导入前会显示训练/体重/模板/复盘数量并要求确认。
- “清空所有数据”会删除上述全部内容并回到首次欢迎页。
- 本项目没有服务端数据库。跨设备目前只能通过 JSON 备份迁移；没有云同步、Apple Health / HealthKit 写入或读取。

## 技术栈与本地开发

- React 19 + TypeScript + Vite 8
- 自写 CSS 设计系统（无 UI 框架）；Manrope Variable 本地字体（拉丁/数字），中文用系统苹方/宋体
- `lucide-react` 图标
- `vite-plugin-pwa` + Workbox：standalone manifest、iOS touch icon、离线预缓存、自动更新
- 无状态管理库、无图表库、无追踪脚本

```bash
npm ci
npm run dev       # http://127.0.0.1:5173
npm test          # Vitest：32 个单元测试
npm run build     # 类型检查 + 产物到 dist/
npm run preview   # 预览生产构建，默认 http://127.0.0.1:4173
```

环境：Node 22+。`vite.config.ts` 把 `base` 设为 `./`、manifest 的 `start_url/scope` 设为 `./`，所以可以部署到任意仓库子路径，不要求自定义域名。`dist/sw.js` 在首次在线打开后接管页面并预缓存所有静态资源；`index.html` 在构建时注入 CSP。

### 自动部署到 GitHub Pages

工作流在 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)：推到 `main`（或手动 `workflow_dispatch`）后执行 `npm ci → npm test → npm run build → upload-pages-artifact → deploy-pages`。

新仓库首次部署需要：

1. GitHub 仓库 → **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**；
2. 允许 `pages: write` / `id-token: write`（工作流已声明）；
3. 等 `Deploy to GitHub Pages` 工作流变绿，访问 `https://<账号>.github.io/<仓库名>/`。

## 测试与已知边界

已经验证：

- 32 个单元测试：本地日期/月历、周期与请假顺延、单日换课、重新起算、周统计、连续节奏、体重均线、1RM、训练摘要脱敏、备份往返、OpenGym 401/404/429/网络错误、动作与单位映射、重复同步幂等、DeepSeek 请求格式与错误、取消等；
- 生产构建下用 iPhone 视口（393×852，触屏、Asia/Shanghai）实测：训练打卡/改重量/加组、休息计时、完成庆祝、自定义动作与模板、日历请假/取消/换课、体重记录、DeepSeek 模拟响应与 401 重试；
- 模拟 OpenGym `/api/token/me` + `/api/token/data` 完整流程：401 错误、预览、导入 2 次训练/2 条体重/2 个模板/周期、同日去重、二次同步不增加；
- PWA：manifest 可读、Service Worker 接管、断网后重新加载仍能显示今日页；
- 1440px 桌面和 393px 手机均无横向溢出。

尚未做/需要你自己确认的：

- 没有用真实付费 DeepSeek Key 发过计费请求（用拦截的模拟响应验证了协议、错误分支与重试；CORS 预检用 `curl` 核对过 DeepSeek 会反射 GitHub Pages 的 Origin）；
- 没有连接真实 OpenGym 实例（按其 OpenAPI 1.4.6 与官方文档实现，用符合 schema 的模拟服务验证）；不同版本/反向代理配置可能需要微调；
- 只在 Chromium 的 iPhone 视口和桌面 Chromium 中自动化测试；Safari/WebKit 真机上的主屏幕安装、静音键下的提示音、系统字体差异需要你在 iPhone 上确认一下；
- 没有账号/云同步、Apple Health、后台推送提醒；iOS 对网页 PWA 的后台限制较多，提醒更适合后续用快捷指令/日历订阅等方案补。

这个版本刻意把“能自己掌握的数据”放第一位：本地优先、OpenGym 只读、DeepSeek 按需。先把每天的一组练扎实，比接十个服务更重要。

## 许可与致谢

- 代码：[MIT](./LICENSE)
- `src/data/openGymExercises.ts` 动作中文名/部位映射衍生自 [OpenGym](https://github.com/DuarteSantos8/openGym) 的动作目录（项目为 AGPL-3.0-or-later；原始 ExerciseDB 条目按其 NOTICE 为 MIT）。仅用于显示从 OpenGym 导入的动作名称；详见 [NOTICE.md](./NOTICE.md)。
- 字体 [Manrope](https://fontsource.org/fonts/manrope)（SIL OFL 1.1）、图标 [Lucide](https://lucide.dev/)（ISC）。
- 周期排期逻辑、界面、文案和其余代码为本项目原创。DeepSeek 与 OpenGym 的名称和商标归各自权利人所有。
