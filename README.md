# Xiang's World · 顾湘的世界

A personal website shaped like my little house: click things in the room to see what I made.
Plain HTML + ES modules + three.js (no build step). Hosted on GitHub Pages.

## 本地预览

双击 `start-preview.bat`，或者：

```
python serve.py 5174
```

然后打开 http://localhost:5174/

## 内容放在哪里

- 没连数据库时：`content/*.json` + 浏览器里的修改（发布台 → 发布 → 写入文件）。
- 连上 Supabase 后：所有内容在数据库里，手机上登录发布台就能写、传照片、音频和视频，保存后所有人马上看到。

## 连接 Supabase（手机编辑、访客便签、预约要用）

1. 在 supabase.com 新建一个项目（免费版就够）。
2. 打开 SQL Editor，把 `supabase/schema.sql` 全部粘贴进去，点 Run。
3. Authentication → URL Configuration：Site URL 填网站地址，Redirect URLs 加上同一个地址。
4. Project Settings → API：把 Project URL 和 anon public key 填进 `js/config.js`。
5. 推送到 GitHub，等一分钟网站更新。
6. 在网站地址后面加 `?me`，点「我」→ 发登录链接 → 在邮箱里点开 → 进入发布台 → 「发布」→「导入到数据库」。

## 文件

| | |
|---|---|
| `index.html`, `js/main.js` | 3D 小屋主页面 |
| `js/world.js`, `js/studio.js`, `js/office.js`, `js/avatar.js`, `js/kit.js` | 建模 |
| `js/ui.js`, `js/panels/*` | 点开物件后的面板 |
| `js/content.js`, `js/cloud.js`, `js/config.js` | 数据（本地文件 / Supabase） |
| `js/i18n.js` | 中英文 |
| `admin.html`, `js/admin/*`, `js/post-form.js` | 发布台 |
| `ideas.html` | 精神世界（想法库） |
| `card.html` | 名片页（二维码落地页） |
