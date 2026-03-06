# Talk Lobby

一个基于 `Next.js + Supabase` 的简易多房间聊天室。任何访问页面的人都可以先设置用户名，再创建或进入房间实时聊天。

## 功能

- 大厅页展示全部房间，并按最近活跃时间排序
- 访客无需注册登录，用户名保存在浏览器本地
- 支持创建房间；若房间名已存在，则直接进入已有房间
- 房间页展示最近 50 条历史消息，并实时接收新消息
- 适合部署到 `Vercel`，数据与实时订阅依赖 `Supabase`

## 本地启动

先执行下面的命令安装依赖并启动开发环境：

```bash
npm install
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。

## 环境变量

复制 `.env.example` 为 `.env.local`，填入你的 Supabase 项目配置：

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

这两个值都可以在 Supabase 项目设置页中找到。

## Supabase 建表

1. 在 Supabase 控制台新建项目。
2. 打开 SQL Editor。
3. 执行 [schema.sql](/D:/桌面/talk/supabase/schema.sql) 中的 SQL。
4. 确认 `rooms` 和 `messages` 两张表已创建，并已加入 `supabase_realtime` publication。

## 部署到 Vercel

1. 将仓库推送到 GitHub。
2. 在 Vercel 导入该仓库。
3. 在 Vercel 项目设置中添加：
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. 触发部署。

部署完成后，任何访问站点的用户都可以直接使用聊天室。

## 可用脚本

```bash
npm run dev
npm run build
npm run lint
npm run test
```
