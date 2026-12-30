# 课堂回声 V2.0 · AE 课堂理解度模块

## 升级范围
在已有 V1.1 上增量安装。继续沿用同一套教师账号、D1 与 Turnstile 配置。
- 新增课程 AE / Advanced English，B、C、D 三组。通过管理员选择已有 Benjamin 账号，绝不自动创建或覆盖账号，也不假定其用户名。
- 教师可填写一个主题、1–12 个独立知识点/问题，勾选一组或多组；每组独立课次。再次发布同组自动结束上次收集，历史数据保留。
- 学生通过首页“评价本节课理解度”进入，选择 AE 和组别，看到当前课次，对每项选择“理解 / 部分理解 / 还没理解”，可补充匿名文字问题。
- 老师查看每组参加人数（有效评价份数）、每个知识点的三档人数、比例和复讲提醒。组人数可选填：设置后以全组登记人数为阈值分母，否则以本课次有效评价份数为分母；严格大于 50% 才高亮。恰好 50% 不高亮。没有参与的学生不算已理解。另显示参与者比例。
- 匿名不要求学生身份登录；使用单课次独立的浏览器随机凭证去重，不能证明一份评价对应唯一真实学生。不同设备或清除浏览器数据可能重复；报表明确提示，人数超过登记人数会出现核对提示。
- 旧反馈、学生查询凭证和教师后台继续保留；不改现有 app.js、admin.js、基础 schema 或迁移 001。

## 先在预览环境安装

1. 确认使用 `teacher-dashboard-v1`，Preview D1 绑定名 `DB`，数据库为 `class-feedback-preview-db`。保留现有的 Preview Turnstile Site Key 和 Secret Key，不需要创建新 widget。
2. 备份 Preview 数据库，确认 001 已完成。在该 D1 的 Console 内运行本包 `migrations/002_lesson_understanding.sql` 全部内容。也可用本地 Wrangler：
   ```bash
   npx wrangler d1 execute class-feedback-preview-db --remote --file=./migrations/002_lesson_understanding.sql
   ```
   若在 GitHub 仓库根目录执行，路径应为 `./class-feedback/migrations/002_lesson_understanding.sql`。
   此迁移仅创建新表与索引，不改已有表；不必重跑 001。本任务未触碰线上 D1。
3. 解压补丁，在 GitHub 的预览分支进入 **class-feedback** 子目录，将包中 `functions`、`public`、`migrations`、`tests` 和 README 文件放入同名目录。不要上传包的外层目录，也不要覆盖 `app.js`。本包的 `public/index.html` 与 `public/admin.html` 来自旧 V1.1 副本，仅新增入口；如果 Skydive 已对 HTML 另做修改，不要整文件覆盖，改为合并下面三处（其他新增文件直接上传即可）：
   - 在学生首页合适位置新增 `<a href="/lesson-feedback">评价本节课理解度 ↗</a>`。
   - 在教师后台导航的 feedbackNav 后新增 `<a class="nav" id="lessonNav" href="/lesson-dashboard" hidden>课堂理解度</a>`。
   - 在教师后台 `admin.js` 的 module script 后新增 `<script type="module" src="/lesson-nav.js"></script>`。
4. Cloudflare 自动完成 Preview 部署后，进入 **同一个预览域名**的 `/admin`。
5. 使用已有管理员账号登录，侧边栏点击“课堂理解度”，选择准确的 Benjamin 教师账号（下拉框同时显示姓名和用户名）并绑定。退出并使用 Benjamin 已有账号登录，该导航项应该出现。普通未绑定的教师不应看到入口，也不能查看 AE 报表。管理员可绑定并管理该课程。
6. 在 Benjamin 教师端填写 B/C/D 各组实际人数（可先留空），再发布课堂主题、知识点。初次测试只使用虚构教学数据。
7. 在独立学生浏览器打开 `/lesson-feedback`，选择 AE、B/C/D，填写每个知识点，完成现有 Turnstile 验证并提交。教师刷新统计。
8. 真正上线前只在 Preview 验证；确认每组隔离、统计及历史无误后，再单独备份生产 D1、运行 002、核对生产 Turnstile 配置及账号，合并分支并在生产绑定 Benjamin。预览数据库的课程绑定、试验课次不会自动复制到生产。

## 验收
- 管理员绑定现有 Benjamin 账号，非绑定教师访问 /api/lessons?view=teacher 返回 403。
- 选择 B、C、D 同时发布；任一组学生不会看到其他组的课次。
- 知识点完整评价，学生可以不留补充问题；同一浏览器同课次重复提交不增加计数。
- 在同一组测试 3 份不同浏览器评价，2 份未理解、1 份理解；当人数未配置时，未理解比例 66.7%，显示复讲提醒。若登记全组 4 人，2 份未理解只占全组 50%，不触发全组提醒；参与者比例仍显示。
- 新课次自动关闭旧课次；旧数据保留，关闭课次不能继续提交。
- 学生普通反馈、查询凭证、教师回复继续工作。
- 真实 Chrome/手机中检查人机验证和布局。若验证失败，确认当前 URL 在 widget 的允许域名内；保留当前 Preview 环境的真实 Secret。
- 本地执行（Node.js 24）：
  ```bash
  node tests/lesson-integration.mjs
  node tests/integration.mjs
  node tests/student-ui-regression.mjs
  ```
  新接口测试使用 SQLite 和模拟 Siteverify；旧测试已复跑通过。可选真实浏览器模拟测试：在有 Playwright/Chromium 的环境执行 `node tests/lesson-ui.cjs`。本次环境 Chromium 二进制缺失，不能完成浏览器自动化；线上端到端尚未验证。
