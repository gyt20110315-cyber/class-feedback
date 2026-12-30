#!/usr/bin/env python3
"""Generate rotation SQL locally; copy only onto the intended D1 console."""
import hashlib, secrets, re
username=input("要重置的管理员登录账号：").strip().lower()
if not re.fullmatch(r"[a-z0-9_.-]{3,40}",username):
    raise SystemExit("账号格式错误")
password=secrets.token_hex(20)
salt=secrets.token_hex(16)
digest=hashlib.pbkdf2_hmac("sha256",password.encode(),salt.encode(),100000).hex()
print("\n请仅在目标数据库 Console 执行以下 SQL：")
print(f"UPDATE teachers SET password_salt='{salt}',password_hash='{digest}' WHERE username='{username}' AND role='admin'; DELETE FROM sessions WHERE teacher_id IN (SELECT id FROM teachers WHERE username='{username}' AND role='admin');")
print("\n新密码（请安全保存，不要截图）：\n"+password)
print("旧密码和已有会话将失效；若账号不存在则不修改任何账号。")
