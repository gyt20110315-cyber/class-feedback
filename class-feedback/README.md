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
