#!/usr/bin/env python3
"""Generate SQL locally; do not commit the generated SQL or password."""
import hashlib, secrets, re
username=input("管理员账号（3-40 个英文字母/数字/._-）：").strip().lower()
if not re.fullmatch(r"[a-z0-9_.-]{3,40}",username): raise SystemExit("账号格式错误")
name=input("管理员显示名称：").strip()
if not name or len(name)>80: raise SystemExit("名称格式错误")
password=secrets.token_hex(20)
salt=secrets.token_hex(16)
digest=hashlib.pbkdf2_hmac("sha256",password.encode(),salt.encode(),100000).hex()
quote=lambda x:"'"+x.replace("'","''")+"'"
sql="INSERT INTO teachers(username,display_name,role,password_salt,password_hash) SELECT "+",".join(map(quote,[username,name,"admin",salt,digest]))+" WHERE NOT EXISTS(SELECT 1 FROM teachers WHERE role='admin');"
print("\n请在 D1 Console 中执行以下 SQL（仅首次初始化）：\n"+sql)
print("\n管理员初始密码（仅此一次显示，请保存于密码管理器）：\n"+password)
print("执行后确认新增一行；如果已经有管理员，此命令不会创建第二个账号。")
