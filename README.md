# 练迹 · 把每一次发力，都算数

给 iPhone 用的本地优先力量训练记录 PWA。**胸 → 背 → 肩 → 腿 → 休** 按自己的周期走；临时有事请个假，后面的安排自动顺延；点击开始训练后，跟着第一组、休息倒计时和下一组提醒一路练完。

**在线使用：** <https://lovestudyofxiaoming.github.io/lianji/>

<p align="center">
  <img src="./docs/screenshots/today.png" width="24%" alt="今日训练：周期、进度与逐组记录" />
  <img src="./docs/screenshots/workout.png" width="24%" alt="开始训练：当前动作、组数与开始本组" />
  <img src="./docs/screenshots/guide.png" width="24%" alt="动作说明：中文步骤、目标肌群和器械" />
  <img src="./docs/screenshots/trends.png" width="24%" alt="趋势：体重曲线与 DeepSeek 复盘" />
</p>

> 截图里的名字、体重和训练数字是界面演示数据；首次打开是干净的本机数据。

## 这一版做了什么

- **打开直接进今天**：没有欢迎页或引导步骤，首次打开就是今日训练。
- **开始训练引导**：点「开始训练 / 继续训练」进入专门的全屏训练页。页面只盯住当前动作的当前组：填好重量和次数 → 点「开始本组」→ 这一组练完点「结束本组」→ 自动进入休息倒计时。
- **休息结束提醒下一组**：倒计时归零时响一声提示音、轻震（支持的设备），页面顶部出现「休息结束，开始下一组」提示，并显示下一组是哪个动作第几组。也可以「加 30 秒」或「跳过休息」。
- **进度不会丢**：每完成一组就写入训练记录；正在计时的这一组、休息截止时间也会存在当前标签页的 `sessionStorage`，刷新或从后台切回来接着倒计时，不会重新计时。完整练完会看到完成页和本次训练用时。
- **逐组记录**：每个动作有目标组数、次数区间和参考重量；每一组可以改重量、改次数、勾选完成；可以临时加减组、添加动作或自定义动作。
- **动作库与中文步骤**：精选 45 个常用动作，也可以搜索 **1,324 个标准动作**（中文名、部位、器械、目标肌群、中文分步说明）。在今日训练或开始训练页点动作名 / 「怎么练」，就能打开动作说明。
- **周期排期**：默认 5 天一轮，可在设置里增删、排序训练日和休息日；请假自动顺延，单日换课不影响整体周期。
- **体重与 DeepSeek 复盘**：体重趋势有 7 次移动均线、目标参考线、30 天变化；用自己的 DeepSeek API Key 按 7 / 28 / 90 天生成训练复盘，只发送聚合训练数字，不自动调用。
- **iPhone 主屏幕 App**：可安装的 PWA，首次打开后离线也能看计划、打卡和查看记录。
- **数据归自己**：没有账号、追踪脚本、广告；训练和设置默认只存在当前浏览器，可导出/导入 JSON 备份。导出的备份**不会包含 DeepSeek API Key**。

## 开始训练怎么用

1. 在今日页点「开始训练」（之前练过一半就是「继续训练」）。有安排的训练日会带入当天模板；休息日或自由训练也可以开始一场自由训练。
2. 页面会定位到第一个还没完成的动作和组。重量、次数可以先改，点「开始本组」后计时。
3. 这一组做完点「结束本组」，自动进入休息倒计时。倒计时结束后，页面会提醒你下一组；然后再次点「开始本组」。
4. 所有组完成后显示「练完了，收工。」，可以回到今天或当天记录。
5. 中途可以点左上角关闭退出，回今日页后进度还在；下次「继续训练」会从第一组未完成的地方接着来。

> 休息提醒是页面内的声音 + 震动 + 可见提示，不是 iOS 系统推送。页面在后台或锁屏时不会弹出系统通知；回到页面会按真实时间校准，休息已经结束时会直接显示下一组提醒。iOS 对网页后台定时和声音有限制，所以建议练一组就回到页面。

## 动作库与 exercises-dataset

- 数据来源：[hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset)（固定提交 `7455efae41b330c265e7cd4b78dfa848e7ce5ebd`）。
- 取用 **1,324 个动作**的名称、部位、器械、目标肌群、辅助肌群与 **中文分步说明**；目前 1,324 个都有中文步骤。
- 只使用该仓库的**文字数据**（MIT）。它的 GIF 动画和缩略图属于 Gym visual，仓库页面说明媒体复用需另行获得授权；因此本项目**没有打包、外链或展示任何 GIF / 图片媒体**，也请不要把那些媒体直接搬进本项目。
- 中文动作名来自 OpenGym 动作目录的中文词条索引（见 [NOTICE.md](./NOTICE.md)）；英文名、步骤和目标肌群来自 exercises-dataset。成品数据在 `src/data/exerciseCatalog.json`，只在第一次搜索动作或打开「怎么练」时懒加载，不影响首页启动。
- 想重新生成动作目录（可选，需要联网）：

  ```bash
  node scripts/build-exercise-guides.mjs
  ```

  脚本会读取 `scripts/sources/exerciseNames.json` 和固定提交的 exercises-dataset，重新写出 `src/data/exerciseCatalog.json`。

- 自己命名的自定义动作通常没有步骤说明；使用搜索里的标准动作就会带上说明。

## 这一版移除了什么

- **E1 附加分析 UI**：不再展示 12 周热力图、八周训练量柱状图、近 28 天肌群分布、力量估算 / 1RM 排行，以及今日页的连续天数、本周节奏和周统计卡片。趋势页现在只保留体重与 DeepSeek 复盘。DeepSeek 的训练摘要仍会包含部位组数、周节奏和估算 1RM 等聚合数字（见下文，可按需调整）。
- **欢迎 / 首次引导页**：应用直接进入今日页；旧存档里的 `onboarded` 字段会被忽略。
- **OpenGym 接入**：不再连接 OpenGym，不保存 OpenGym Token，也不调用其接口。旧本机存档里来自 OpenGym 的训练/体重记录会继续保留，并按普通本机记录处理。
- **备份里的 API Key**：导出的 JSON 备份会主动清空 DeepSeek Key；恢复备份后需要重新填写 Key。导入前仍会提示将替换当前本机数据。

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
- **已练过的某一天请假不会删除记录**；只要当天已有勾选记录，界面不再建议请假，避免误触。
- **改周期从今天重新起算**：保存时会清除今天及以后的请假、单日换课和空训练草稿；历史训练、体重、模板和 AI 复盘保留。修改前会二次确认。
- **删除模板**：周期里用到它的位置会变成休息日，历史训练里保存的动作快照保留。
- **补录范围**：补录只针对当前周期起点之后的日期；周期起点之前的日期可以在“日历 → 打开这天”里补录自由训练。

## DeepSeek 训练复盘

1. 到 [DeepSeek 开放平台](https://platform.deepseek.com/api_keys) 创建 API Key。
2. 练迹 → **设置 → 智能辅助 → DeepSeek**，粘贴 Key，选择 `deepseek-chat` / `deepseek-reasoner`（也支持填写其他兼容模型 ID）。
3. 先点 **测试连接**（会消耗极少量 token），成功后保存。
4. 去 **趋势 → DeepSeek 训练复盘**，选 7 / 28 / 90 天，点 **生成复盘**。

每次生成一次结构化复盘：一句话结论、做得好的、需要留意的、下周这样做（3 条带数字依据的行动建议）。

发送给模型的只有摘要：统计区间、训练天数/次数、完成组数、总容量、各部位组数、每周节奏、体重首尾与变化、几个估算 1RM。**不发送**：昵称、头像、动作/训练备注、API Key 或其他设置。摘要生成逻辑在 `src/lib/stats.ts` 的 `buildDeepSeekSummary`，可以先核对再决定是否使用。

- 这是纯静态站点：Key 保存在当前浏览器的 `localStorage`，由浏览器直接请求 `https://api.deepseek.com/chat/completions`；没有服务器替你保管 Key。不要在公共电脑保存 Key；怀疑泄露就去 DeepSeek 控制台撤销。
- 只有点「生成复盘」才发起一次非流式请求，测试连接也会消耗极少量 token；按 DeepSeek 实际计费为准。没有后台自动请求。
- 可以修改接口地址使用兼容中转；若 CORS、余额或 Key 有问题，界面会显示对应中文错误与重试入口。
- AI 内容可能出错，只作训练参考，不能替代医生或康复师；持续疼痛、眩晕、胸闷等情况请停止训练并寻求专业帮助。

## 数据与隐私

- 本机键：`lianji.state.v1`（`localStorage`）。训练、模板、周期、体重、AI 复盘和 DeepSeek Key 存在这一份状态里；训练进行中的计时在 `sessionStorage` 的 `lianji.workout-run.*` 里。
- 清除 Safari 的网站数据、在无痕窗口使用、或更换设备/域名，数据不会自动过去；请在设置里定期导出备份，可存到 iCloud Drive 或「文件」App。
- 「导入备份」会用备份**替换**当前本机数据，导入前会显示训练/体重/模板/复盘数量并要求确认。备份不含 DeepSeek Key。
- 「清空所有数据」会删除本机全部记录并回到空白的今日页；顺手清掉当前的计时状态。
- 本项目没有服务端数据库。跨设备只能通过 JSON 备份迁移；没有云同步、Apple Health / HealthKit 读写。

## 技术栈与本地开发

- React 19 + TypeScript + Vite 8
- 自写 CSS 设计系统（无 UI 框架）；Manrope Variable 本地字体（拉丁/数字），中文用系统苹方/宋体
- `lucide-react` 图标；`vite-plugin-pwa` + Workbox：standalone manifest、iOS touch icon、离线预缓存、自动更新
- 无状态管理库、无图表库、无追踪脚本

```bash
npm ci
npm run dev       # http://127.0.0.1:5173
npm test          # Vitest：37 个单元测试
npm run build     # 类型检查 + 产物到 dist/
npm run preview   # 预览生产构建，默认 http://127.0.0.1:4173
```

环境：Node 22+。`vite.config.ts` 把 `base` 设为 `./`、manifest 的 `start_url/scope` 设为 `./`，所以可以部署到任意仓库子路径，不要求自定义域名。`dist/sw.js` 在首次在线打开后接管页面并预缓存静态资源；`index.html` 在构建时注入 CSP。

### 自动部署到 GitHub Pages

工作流在 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)：推到 `main`（或手动 `workflow_dispatch`）后执行 `npm ci → npm test → npm run build → upload-pages-artifact → deploy-pages`。

仓库的 Pages 已启用为 GitHub Actions。首次在新仓库部署时：Settings → Pages → Build and deployment → Source 选 GitHub Actions，允许 `pages: write` / `id-token: write`，等 `Deploy to GitHub Pages` 工作流变绿即可。

## 测试与已知边界

已经验证：

- **37 个单元测试**：本地日期/月历、周期与请假顺延、单日换课、重新起算、体重均线、训练摘要脱敏、备份往返与去 Key、DeepSeek 请求格式与错误/取消、开始训练当前组定位与休息时长、1,324 条动作步骤完整性、45 个自带动作说明覆盖、动作库搜索与排除、无媒体字段等；
- 生产构建下用 iPhone 视口（393×852，触屏、Asia/Shanghai）实测：直接进入今日页、开始第一组 → 结束 → 休息倒计时 → 到点提醒下一组 → 跳过休息/继续 → 完成页、刷新/退出后恢复进度、开始训练页动作说明、在今日页点动作名看说明、搜索标准动作库并添加动作、在动作库新增动作后查看其步骤；
- 趋势页 E1 内容已消失、体重图表正常、设置页没有 OpenGym 入口、DeepSeek 面板仍可打开；
- PWA：manifest 可读、Service Worker 接管、断网后重新加载仍能显示今日页；
- 1440px 桌面和 393px 手机均无横向溢出。

尚未做 / 需要你自己确认的：

- 没有用真实付费 DeepSeek Key 发过计费请求（用拦截的模拟响应验证协议、错误分支与重试；CORS 预检用 `curl` 核对过 DeepSeek 会反射 GitHub Pages 的 Origin）；
- 只在 Chromium 的 iPhone 视口和桌面 Chromium 中自动化测试；Safari/WebKit 真机上的主屏幕安装、静音键下的提示音、震动、系统字体差异需要你在 iPhone 上确认一下；
- 没有账号/云同步、Apple Health、后台推送提醒；iOS 对网页 PWA 的限制意味着休息到点提醒只在页面可运行时可靠。

这个版本刻意把“能自己掌握的数据”放第一位：本地优先、动作说明离线可用、DeepSeek 按需。先把每天的一组练扎实，比接十个服务更重要。

## 许可与致谢

- 本项目代码：[MIT](./LICENSE)
- **exercises-dataset**（文本数据）：<https://github.com/hasaneyldrm/exercises-dataset>，MIT；固定提交见上。未使用其 Gym visual 媒体。
- **OpenGym 动作目录中文词条**：动作中文名索引衍生自 [OpenGym](https://github.com/DuarteSantos8/openGym)（AGPL-3.0-or-later；原始 ExerciseDB 条目为 MIT），当前仅用于 `scripts/sources/exerciseNames.json` 的名称参考与生成动作目录；不再连接 OpenGym，也不包含其后端代码。详见 [NOTICE.md](./NOTICE.md)。
- 字体 [Manrope](https://fontsource.org/fonts/manrope)（SIL OFL 1.1）、图标 [Lucide](https://lucide.dev/)（ISC）。
- 周期排期逻辑、引导训练、界面、文案和其余代码为本项目原创。DeepSeek 与 OpenGym 的名称和商标归各自权利人所有。
