# 课堂回声 · 教师后台第一阶段

基于原有 Cloudflare Pages + D1 基础项目的增量版本。保留学生页面的类别、课程、反馈内容和提交 URL，新增匿名查询凭证；教师账号由管理员建立，教师只能查看分配给自己的反馈。管理员可查看全部、分配、管理教师账号、更新处理状态；内部备注和学生回复分开存储。

## 文件与部署顺序（已有网站）

**先备份、迁移、初始化、测试，再将 GitHub 主分支更新。不要先提交代码触发生产自动部署。**

1. 确认当前 Cloudflare Pages 的项目根目录仍是 `class-feedback`，输出目录为 `public`，D1 绑定名为 `DB`。不要重新创建数据库。
2. 在 D1 控制台执行只读检查：
   ```sql
   PRAGMA table_info(feedback);
   SELECT COUNT(*) AS old_count FROM feedback;
   ```
   旧表应包含 id、category、subject、message、created_at；如果已有 teacher_id、status、updated_at、tracking_hash 或其他同名新表，暂停并核对，不能盲目重复执行。
3. 在 Cloudflare D1 里备份/导出数据至安全位置（不要上传含学生反馈的备份到 GitHub）。Wrangler 可使用 `npx wrangler d1 export class-feedback-db --remote --output=backup.sql`，前提是已登录正确账号并确认数据库名称。建议在独立测试数据库先演练。
4. 在现有 D1 中运行 `migrations/001_teacher_dashboard.sql` **严格一次**。此脚本仅新增字段、表和索引，未使用 DROP 或 DELETE feedback。通过 D1 Console 或经过核对的 Wrangler 配置执行。遇到任何报错先停止，检查哪些字段已经创建，不要盲目重跑。
5. 再检查 `PRAGMA table_info(feedback);` 和反馈总数，确保历史记录保留。老代码仍可向迁移后的表提交反馈。
6. 在 Mac 的终端进入本项目目录并执行：
   ```bash
   python3 scripts/create_admin.py
   ```
   输入管理员账号、显示名称。脚本生成一段初始化 SQL 与一个强随机密码。只将 SQL 复制到 D1 Console 执行，确认新增一行；妥善保存密码，不要发到聊天、不要提交 SQL 或密码到 GitHub。
7. 在 GitHub 中用本包更新原项目对应的 `class-feedback/` 目录（不能只上传 ZIP，也不要多套一层目录）。建议先创建分支和 Pages 预览部署，绑定独立测试 D1，再合并到 main。生产 D1 要先完成步骤 2–6。
8. 保留已设置的 Cloudflare Access 作为额外防护，先验证其访问范围是否覆盖 `/admin`、`/admin.html`、`/api/admin`。如果旧 Access 会拦截非白名单教师，需要将他们加入白名单；仅在新系统经过真实环境验证并得到学校授权后才考虑调整 Access，不得为了登录临时放开后端。新 API 自己执行账号、会话及角色验证，无需依赖 ACCESS_TEAM_DOMAIN / ACCESS_AUD。
9. 部署完成后访问原网站 `/admin`，使用初始化账号登录；创建一位测试教师并私下交付生成的密码。学生端路径仍是 `/`。教师回复查询位于 `/receipt`。

## 验收

- 学生端提交新测试反馈，获得 64 字符查询凭证，在另一个浏览器可查询状态。
- 管理员登录并分配至测试教师；教师只能查看分配给自己的记录。未分配反馈仅管理员可见。
- 教师更新状态，添加内部备注和学生回复；用学生查询凭证只看到对学生的回复，不看到备注、教师账号甚至原始反馈正文。
- 用第二位教师确认无法查看、改状态、备注或回复第一位教师的反馈。停用教师和重置密码会注销其会话。
- 退出后直接请求 /api/admin 应返回 401（如 Access 启用，还可能先被 Access 拦截）。
- 历史反馈的状态默认待处理，未分配，不存在学生查询码，因此只能加内部备注，不能发送可查询学生回复。
- 教师和管理员密码由程序生成 160-bit 随机值；密码存储为随机盐 PBKDF2-SHA256（100,000 次，兼容 Workers；不允许自行设弱密码），会话使用 256-bit 随机令牌，数据库只保存令牌摘要。8 小时过期，Secure、HttpOnly、SameSite=Strict Cookie。登录 POST 检查同源并限制尝试频率。
- 尚未添加学生提交防刷（原始版本也没有）。正式面向全校前必须配置服务端 Turnstile 或其他限流，测试 Workers Free 的 CPU、D1 配额和实际登录耗时；不要在正式数据上测试恶意流量。学校应确认数据访问权限、反馈处理流程和保留政策。

## 测试

Node.js 24：
```bash
node tests/integration.mjs
```
模拟 D1 接口但使用真实内存 SQLite 与真实 Web Crypto，覆盖迁移、提交、查询、登录、权限隔离、教师管理、回复和备注。不是 Cloudflare 线上集成测试。可选 UI 测试：安装 Playwright 和 Chromium，执行 `node tests/ui.cjs`（可用 CHROMIUM 环境变量指定浏览器可执行文件）。
本次本地接口测试通过；浏览器程序缺失，UI 自动化未完成。部署前必须在 Cloudflare 预览环境中验证。原始 `schema.sql` 是旧版基线，新空数据库应先运行该文件，再运行迁移文件。

官方参考： https://developers.cloudflare.com/d1/best-practices/import-export-data/ 、https://developers.cloudflare.com/pages/functions/bindings/ 。

## V1.1 上线准备补丁（2026-12-30）

只覆盖补丁内的文件，不改数据库结构，不重复运行迁移。学生提交新增 Turnstile 人机验证：
- 学生页从 GET /api/feedback 获取公开 sitekey，随后加载官方组件；未验证禁止提交。
- POST /api/feedback 校验同源、字段、Turnstile Siteverify 的 success、hostname 和 action；验证失败不写 D1，服务不可用时关闭提交。单次凭证由 Cloudflare Siteverify 执行防重放；测试使用模拟验证响应。
- 已修复先清空表单再显示查询凭证的顺序，保留原有回复查询与教师 API。无需新增 D1 表。
- 不把 sitekey/secret 写进 GitHub，两个环境分别设置 TURNSTILE_SITE_KEY（Text）和 TURNSTILE_SECRET_KEY（Secret/Encrypt）。应使用真实 Managed widget，不支持 Cloudflare dummy 测试密钥。推荐分别创建预览和生产 widget。预览使用稳定的分支别名 teacher-dashboard-v1.class-feedback.pages.dev（先在部署详情核实），生产使用 class-feedback.pages.dev；若有实际自定义域名则加入对应 widget 的 Hostname 管理。关闭 Pre-clearance。
- 先设置 Preview 变量后再上传补丁至 teacher-dashboard-v1，重新部署。确认 Preview 的 DB=class-feedback-preview-db；正式 Production 的 DB=class-feedback-db。
- 在预览站验证正常提交、人机验证失败不写数据、凭证查询、教师登录，以及另一教师访问非本人反馈返回 404。也可在预览 Mac 终端执行：curl -i -X POST 'https://teacher-dashboard-v1.class-feedback.pages.dev/api/feedback' -H 'Origin: https://teacher-dashboard-v1.class-feedback.pages.dev' -H 'Content-Type: application/json' --data '{"category":"其他","subject":"防刷测试","message":"不带验证凭证的测试"}'；预期 403 且数据库记录数不增加。若实际别名不同，同时替换两个地址。
- 正式数据库管理员账号此前在聊天分享过密码摘要，建议上线前轮换。解压补丁后本地运行 python3 scripts/rotate_admin.py，输入正式用户名 123，把生成的 SQL 仅在 class-feedback-db 的 Console 执行，保存新密码。不要发送 SQL、密码、含密钥截图。
- 预览测试都通过后，在 Production 配置真实生产 widget 的两个变量、核实 DB 和 Access 策略，再通过 GitHub PR 合并 teacher-dashboard-v1 到 main。正式网站发布后，用独立浏览器测试，确认原有反馈仍在。异常可回滚 Pages 部署，数据库迁移不需要恢复。
- Turnstile 是一道防自动提交措施，不能保证阻止所有滥用；学校正式开放前确认反馈数据访问授权、反馈处理流程及保留政策，并持续监控 D1/Pages 用量。旧预览和历史版本的访问范围也应检查，不能假设其自动受新防刷保护。
- 本地验证：node tests/integration.mjs、node tests/student-ui-regression.mjs 已通过（模拟 Siteverify 和 DOM）；tests/ui.cjs 仍需在有可用 Chromium 的环境运行。真实 Cloudflare Turnstile 和生产环境尚未验证。
