# 课堂回声 V2.1 · 教学建议量表
基于已部署的 AE V2.0。仅更新教师端 JavaScript、教师端 CSS 样式和新建议函数，不需要数据库迁移，不改学生端脚本、现有教师账号、课次或 Turnstile。
## 部署
1. GitHub 切换至 teacher-dashboard-v1 分支，进入 class-feedback/public。
2. 将本包 public 里的三个文件上传到该目录：lesson-teacher.js（覆盖）、lesson.css（覆盖）、lesson-guidance.js（新增）。
   如果现有 lesson.css 或 lesson-teacher.js 已有独立修改，应合并变更而非整文件覆盖。lesson.css 本次仅添加末尾 V2.1 teacher teaching suggestions 样式，且限定为 teacher-page。
3. 提交到预览分支，等待 Cloudflare Preview 自动部署成功。
4. 打开 teacher-dashboard-v1.class-feedback.pages.dev/lesson-dashboard 后强制刷新（Mac Command + Shift + R），选择之前的课次。已有真实评价直接重新计算建议，不需要再提交。
## 规则
- 红色：继续使用 V2.0 后端 needs_review（未理解人数严格超过全组登记人数的 50%；未设置人数则使用有效评价份数）。红色优先于黄色。
- 黄色：未触发红色，部分理解与未理解合计严格超过有效评价份数的 50%。其分母始终明确为有效参与者，不代表全班。
- 绿色：超过半数有效参与者表示理解；不等同于整个班均已掌握。
- 灰色：暂无评价，或恰好各占一半，继续观察。
- 教师端增加两项独立统计：建议优先复讲、建议巩固，并在每个知识点标注对应结论和原因。
## 测试
node tests/lesson-guidance.mjs 通过（无数据、多数理解、部分理解、明确未理解、恰好 50%、红色优先、不同分母）。
原 V2.0 接口、V1.1 原有反馈及学生凭证模拟测试均复跑通过。真实浏览器、部署后 UI 尚待验收。
