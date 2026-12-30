# 课堂回声 V2.5 升级与操作指南

适用版本：已完成 001、002 数据库迁移并上线 V2.1 的 class-feedback。无需新建 Cloudflare 项目、数据库、账号、Turnstile 或 AI API。这个包是增量补丁，不能单独当作完整网站部署。

## 1. 新功能一览

- 同一课次多组发布：B/C/D 可任意勾选或一键全选。一次发布建立一个批次 ID，各组课次和评价独立保存。
- 跨组知识点热力图：选中一节课的「查看数据」，即可查看同一发布批次下各组的知识点、明确未理解比例、分子/分母、登记人数与颜色提示。旧课次没有批次 ID，因此只显示原组，不按相似标题猜测合并。
- 自动教学建议：根据有效评价与登记人数生成优先复讲、建议巩固、继续观察、多数已理解、暂无评价的列表。没有调用 AI。红色仍遵循严格超过 50% 的原规则，黄色指参与者中部分理解与未理解合计超过半数。恰好一半不触发该阈值。百分比字段分别标注有效评价比例及全组比例，未评价者并不被算作已理解。
- 复讲效果追踪：关闭原课次后，点击「已复讲 · 开启二次评价」，同一组获得一份复制原知识点的独立课次。每个原课次支持一次二次评价；若该组还有开放课次，需先关闭。对比同一知识点前后未理解比例、样本量和百分点差值；未收集数据以破折号表示。抽样对象可能不同，不能根据差值证明个体改善。
- 老师的回应：教师针对一个课次编辑公开进展（已收到、计划调整、已完成调整），发布或撤回后学生在同一课程/小组选择页面可看到最近 20 条回应，无需有开放课次。学生端选组无需身份认证，因此任何访问者都能选择组别查看公开回应。不得写入姓名、私人问题或其他个人信息。原匿名反馈中的教师私信回复仍使用原查询凭证。
- 双语：课堂理解度学生页和教师页支持完整的主要界面中英文切换。首页、登录、原教师管理和查询回复页通过附加语言脚本切换主要界面文字，无需替换现有 JS。语言保存在当前浏览器，切换会刷新页面，先保存未提交内容。知识点、教师正文、学生问题不翻译。旧接口未覆盖的临时错误、原生浏览器验证提示可能保留原语言，Turnstile 组件语言由服务自身决定。
- 排版：统一卡片和表格间距、教师双列布局、手机单列布局、横向可滚动热力表、清晰的统计卡片与状态颜色。
- 目前保留 AE 专用入口、Benjamin 绑定、B/C/D。新表均通过课程和课次 ID 关联，权限按课程所有者检查。未来新增科目时仍需扩展现有 AE 专用 catalog、教师分配、组别选择和课程管理；本次不会创建其他科目。

## 2. 准备

下载并解压 class-feedback-v2.5-upgrade.zip，文件夹名称为 class-feedback-v2.5-upgrade。若 macOS 解压位置不同，在 Finder 找到文件夹后拖到终端 cd 命令末尾。

已有 GitHub：gyt20110315-cyber/class-feedback
项目目录：class-feedback（仓库内的子目录）
预览分支：teacher-dashboard-v1
正式分支：main
预览域名：https://teacher-dashboard-v1.class-feedback.pages.dev
正式域名：https://class-feedback.pages.dev
预览 D1：class-feedback-preview-db
正式 D1：class-feedback-db
两个环境的 D1 Binding 名均为 DB，分别保留原来的 Turnstile 密钥。

优先使用 Preview 完成全部测试再上线。正式版在这个阶段保持 V2.1。

## 3. 预览数据库迁移（在 Mac 终端）

进入解压目录：

```bash
cd ~/Downloads/class-feedback-v2.5-upgrade
ls migrations
```

应出现 003_lesson_insights.sql。先备份：

```bash
npx wrangler d1 export class-feedback-preview-db --remote --output="$HOME/Downloads/class-feedback-preview-before-v25-$(date +%Y%m%d-%H%M%S).sql"
```

备份含学生反馈、账号哈希等数据，保留在私人本地目录，不上传 GitHub。

确认备份成功，执行：

```bash
npx wrangler d1 execute class-feedback-preview-db --remote --file=./migrations/003_lesson_insights.sql
```

出现 Ok to proceed? 输入 yes。检查：

```bash
npx wrangler d1 execute class-feedback-preview-db --remote --command="SELECT name FROM sqlite_master WHERE type='table' AND name IN ('lesson_publications','lesson_publication_members','lesson_teacher_updates') ORDER BY name;"
```

期望返回 3 行，分别为 lesson_publication_members、lesson_publications、lesson_teacher_updates。
003 只新增表和索引，可重复执行；不移除原表或修改原课次、教师账号、学生反馈。不要重复运行 001 或 002。

## 4. 上传预览分支

### 方法 A：GitHub 网页（适合之前的操作方式）

1. 打开 https://github.com/gyt20110315-cyber/class-feedback
2. 左上选择 teacher-dashboard-v1，确认不是 main。进入仓库的 class-feedback 子目录。
3. Add file → Upload files，把解压文件夹内部的 functions、public、migrations、scripts、tests 以及 README-V2.5.md 拖入上传区，保留路径层级；如果浏览器无法拖入文件夹，则分别进入同名目录上传各文件。不要把解压目录本身放入 class-feedback。
4. 上传预览分支。不需要删除之前任何文件。原来的 admin.js、app.js、receipt.js、schema.sql、001 和 002 均未包含在包中，保持不变。
5. 要使旧三页同时支持双语，还需向原有 HTML 插入一个脚本（下面三处均在原应用脚本之前插入）。在对应文件 GitHub 页面点铅笔编辑，分别提交到 teacher-dashboard-v1。

   - public/index.html：在 `<script src="/app.js"></script>` 前插入 `<script src="/echo-language.js"></script>`
   - public/admin.html：在 `<script type="module" src="/admin.js"></script>` 前插入相同标签
   - public/receipt.html：在 `<script src="/receipt.js"></script>` 前插入相同标签

   若已插入，不要重复。示例：

   ```html
   <script src="/echo-language.js"></script>
   <script src="/app.js"></script>
   ```

   不要覆盖这三个 HTML 文件的其他内容，以保留你之前在 Skydive 中做的修改。
6. GitHub Commit changes，确保选中「直接提交到 teacher-dashboard-v1」。三个 HTML 都要确认保存。

### 方法 B：本地 Git（已有仓库时更方便，任选一种）

在本地已有正常认证的仓库内，检查没有未提交的个人改动：

```bash
git status
git switch teacher-dashboard-v1
git pull --ff-only
```

从仓库根目录执行（若实际解压目录不同，请改路径）：

```bash
PATCH="$HOME/Downloads/class-feedback-v2.5-upgrade"
cp -R "$PATCH/functions/." class-feedback/functions/
cp -R "$PATCH/public/." class-feedback/public/
cp -R "$PATCH/migrations/." class-feedback/migrations/
cp -R "$PATCH/scripts/." class-feedback/scripts/
cp -R "$PATCH/tests/." class-feedback/tests/
cp "$PATCH/README-V2.5.md" class-feedback/
python3 class-feedback/scripts/enable_language.py class-feedback
git diff --stat
git status
```

脚本只在旧三个 HTML 原有脚本前插入语言脚本标签，可重复执行。如果旧 HTML 的 script 标签格式有改动，脚本会不写任何文件并提示，请使用方法 A 手动插入。
检查没有上传密钥、数据库备份或无关文件，然后：

```bash
git add class-feedback/functions class-feedback/public class-feedback/migrations/003_lesson_insights.sql class-feedback/scripts/enable_language.py class-feedback/tests/lesson-v25.mjs class-feedback/tests/lesson-v25-ui.cjs class-feedback/README-V2.5.md
git commit -m "Upgrade Classroom Echo to V2.5"
git push origin teacher-dashboard-v1
```

## 5. Cloudflare 预览验收

打开 Workers & Pages → class-feedback → Deployments。等待最新 Preview 绿色对勾；预览分支为 teacher-dashboard-v1。确认 Preview 使用 class-feedback-preview-db，DB 绑定保留，Turnstile 密钥保留。不要修改正式环境。

访问预览版 /admin，登录管理员或已绑定的 Benjamin 账号。点击「课堂理解度」。若在 Preview 尚未绑定，管理员选择正确的 Benjamin 账户。使用浏览器强制刷新（Mac Chrome：Command+Shift+R）。

建议发布一个模拟课次「V2.5 TEST – Essay Structure」，添加 Thesis Statement、Topic Sentence、Supporting Evidence，勾选 B/C/D。发布会结束这些组原有的开放课次，历史记录保留。只在测试环境使用模拟数据。

学生在独立 Chrome 窗口访问 /lesson-feedback，选择 AE 和某个组；完成 Turnstile，提交评价。换一个独立浏览器配置或匿名窗口测试不同份数。一个浏览器的同一课次重复评价不会新增计数；这不是实名人数。

教师点「查看数据」，检查：
- B/C/D 同批次显示在热力图中，各组数据独立，未评价为灰色/破折号。
- 教学建议按现有红黄规则生成。登记人数 4、明确未理解 2 时恰好 50%，不触发红色；如果 3 人未理解，则触发。
- 结束 B 组原课次，点击「已复讲 · 开启二次评价」。学生端 B 组显示复讲评价，C/D 不受影响。新课次答完后，教师打开原课次或复讲课次，观察前后比例、样本量、百分点变化。
- 在 B 组课次发布「计划调整」，正文使用虚构教学例子。学生选择 B 时能看到，选择 C/D 时不应看到 B 的回应。改为「已完成调整」，再撤回，学生刷新后确认消失。
- 在课堂页面点 English，确认界面切换；转到普通反馈、教师登录、查询回复页面确认语言延续。切回简体中文。测试 iPhone 或 Chrome 手机模拟宽度，确认表格可在自身区域横向滚动、页面没有整体横向溢出。
- 测试旧功能：普通反馈提交、查询凭证、教师后台登录、教师回复和查询。普通未绑定教师无法查看 AE 数据，未登录访问 /api/lesson-insights?id=有效课次ID 应返回登录错误。
- 所有模拟课次结束，且测试回应撤回。不要将预览 DB 导入生产 DB。

## 6. 正式上线

只有预览验收满意后才进行。先备份正式数据库：

```bash
cd ~/Downloads/class-feedback-v2.5-upgrade
npx wrangler d1 export class-feedback-db --remote --output="$HOME/Downloads/class-feedback-production-before-v25-$(date +%Y%m%d-%H%M%S).sql"
npx wrangler d1 execute class-feedback-db --remote --file=./migrations/003_lesson_insights.sql
npx wrangler d1 execute class-feedback-db --remote --command="SELECT name FROM sqlite_master WHERE type='table' AND name IN ('lesson_publications','lesson_publication_members','lesson_teacher_updates') ORDER BY name;"
```

确认 3 张表已出现。核对 Cloudflare 的 Production 绑定 DB → class-feedback-db、正式 Turnstile 密钥、Root directory class-feedback、Build output public、Production branch main。然后打开：

https://github.com/gyt20110315-cyber/class-feedback/compare/main...teacher-dashboard-v1

确认 base: main / compare: teacher-dashboard-v1，检查变更，创建 Pull request，标题 Release V2.5 – Classroom Echo。检查通过且无冲突后 Merge pull request → Confirm merge。保留预览分支。Cloudflare 自动部署完成后查看 Production 绿色对勾并验证正式域名：
- https://class-feedback.pages.dev/
- https://class-feedback.pages.dev/admin
- https://class-feedback.pages.dev/lesson-feedback
- https://class-feedback.pages.dev/lesson-dashboard

如果正式环境 Benjamin 已绑定，原绑定保留，无需重建。正式试验不应打断教师正在使用的课次；在空闲时测试，明确标记测试内容，关闭测试课次。旧数据仍然可在课堂记录查看，旧课次可以发布回应或在关闭后开启复讲，但没有精确批次关联，不会自动合并 B/C/D。

## 7. 故障处理与回滚

- 分析模块提示 503：检查当前环境是否已运行 003，Binding 是否正确，部署是否为对应分支。
- 英文按钮没有出现：确认 echo-language.js 与 lesson-language.js 已上传，旧三页 script 标签已插入，强制刷新。
- 复讲按钮不可用：关闭当前原课次；如果已有复讲或者该课次自身是复讲，系统不会再创建新的复讲；如果另有开放课次，请先结束。
- 热力图只显示一个组：历史课次无批次 ID，或发布时只选择了一个组。请重新发布一个多组选中的新课次进行验证。
- Turnstile 不工作：核对当前环境域名和原有 Site Key/Secret Key，不需要新建验证组件。
- 正式上线有严重问题：从 Cloudflare Deployments 恢复之前确认成功的 Production 部署，并在 GitHub 对应回退该发布提交，防止下次推送重新上线失败版本。新增表允许保留，避免因恢复数据库丢失期间收到的真实反馈。若确实需要恢复 DB，应先备份当前数据库并核对新数据，不直接覆盖。

## 8. 测试结果及边界

本地已将补丁叠加到保存的 V2.0/V2.1 基线，Node 24 + SQLite 模拟 D1 接口测试通过：
- 003 重复运行、原反馈及历史课次保留；
- 原有权限、Turnstile 主机/动作验证与去重；
- 同批次多组、空白样本、跨组隔离；
- 公开回应发布与撤回、越权和跨源请求拒绝；
- 复讲课次重复创建阻止、原知识点复制、两次评价分开统计；
- 普通反馈、查询凭证、教师管理和提交后凭证保留回归测试通过；
- JavaScript 语法检查通过。

实际 Cloudflare Preview 和真人 Turnstile 尚未测试。本地 Chromium 启动器缺失实际浏览器二进制，已提供 Playwright UI 测试但未能执行。可在完整仓库并具备 Node 24 时执行：
```bash
node tests/lesson-v25.mjs
node tests/integration.mjs
node tests/student-ui-regression.mjs
```
可选安装 Playwright 后执行 `node tests/lesson-v25-ui.cjs`。运行 UI 测试前需先用语言安装脚本给旧三页添加 script 标签。请按第 5 节完成真实浏览器验收。
