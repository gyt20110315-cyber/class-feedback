# 课堂回声

Cloudflare Pages 项目。学生提交至 D1，教师查看接口验证 Cloudflare Access 的签名令牌。

1. 创建 D1 数据库，运行 `schema.sql`。创建 Pages 项目，构建输出目录设为 `public`，`functions` 保留项目根目录。
2. Pages 设置中将 D1 绑定名设为 `DB`。配置 Cloudflare Zero Trust Access，保护 `/admin`、`/admin.html` 和 `/api/admin`，仅允许指定教师邮箱。Access 应用的域名需与 Pages 部署域名对应。
3. 设置生产环境变量 `ACCESS_TEAM_DOMAIN` 为 Zero Trust 团队域名，不含 `https://`，例如 `example.cloudflareaccess.com`。设置 `ACCESS_AUD` 为该 Access 应用的 Application Audience (AUD) 标签。重新部署。
4. 在正式收集数据前，分别验证教师登录、匿名访问后台接口被拒、跨设备提交与读取。提交页应加 Cloudflare Turnstile 或其他服务端防刷措施后再公开。当前项目未实现防刷，生产环境尚需配置。

后台列出最近 500 条。此重建版本使用类别、可选课程和内容三个字段，原项目字段未知。不要将示例凭据和真实学生隐私放入源代码。
