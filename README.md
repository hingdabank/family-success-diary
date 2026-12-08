# 家庭共享「成功日记」Web App（大大、小小、九九）

轻量级、暖白手账风、零运维成本的家庭共享网页应用（支持 PWA 添加到手机主屏幕）。

## 1. 立即本地预览（零配置演示模式）

无需安装任何环境：
- 直接双击打开 `index.html`（或用本地静态服务打开），程序检测到 `config.js` 留空后会自动进入 **本地演示模式（`localStorage`）** 并加载内置示例数据。
- 点击「一键直接进入演示体验」（或输入默认演示暗号 `2026`）即可体验全部功能：
  - 顶部一键切换 **大大 / 小小 / 九九** 身份
  - 点击 5 个固定思考提示标签快速填入 + `⚙️ 编辑标签` 自定义
  - 多行输入一键拆分为多条独立成功小事 + 补录历史日期
  - 今日家庭能量进度条 + 双模式月度贡献热力图（点击日期筛选时光流）
  - 夸夸印章连击动效 + 随机「时光胶囊」 + 导出 JSON / CSV / Markdown

---

## 2. 开启全家多端云端同步（Supabase 免费版）

### 第一步：初始化数据库与安全策略
1. 登录 [Supabase](https://supabase.com/) 创建一个免费项目（Region 选离国内较近的 `Northeast Asia (Tokyo)` 或 `Southeast Asia (Singapore)`）。
2. 打开左侧 **SQL Editor** → **New query**。
3. 打开本项目的 `supabase-setup.sql`，将第 17 行的默认暗号 `'2026'` 改为你们一家人的专属暗号（4~8 位数字或字符）。
4. 复制全部 SQL 粘贴到 SQL Editor 并点击 **Run**。

> **安全说明**：脚本会开启所有表的 RLS 且不对外暴露任何直连读写策略，前端所有请求必须通过加密 RPC 函数校验家庭暗号（PIN）后才能操作数据。

### 第二步：填写 `config.js`
1. 在 Supabase 左侧打开 **Project Settings → API**。
2. 复制 **Project URL** 和 **anon / public key**，填入 `config.js`：
   ```js
   window.FAMILY_DIARY_CONFIG = {
     SUPABASE_URL: "https://你的项目id.supabase.co",
     SUPABASE_ANON_KEY: "你的_anon_public_key",
     FAMILY_TITLE: "大大、小小、九九的成功日记",
     DEMO_PIN: "2026"
   };
   ```

---

## 3. 部署到 Cloudflare Pages（免费托管）

本项目为**纯静态零构建结构**，任选以下两种方式之一：

- **方式 A（最简单，30 秒上线）**：
  1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** → **Upload assets**。
  2. 给项目起个名字（如 `family-success-diary`），直接把整个 `family-success-diary` 文件夹拖进去部署即可。
- **方式 B（推荐，配合私有 GitHub 仓库自动更新）**：
  1. 将本目录推送到私有 GitHub 仓库。
  2. 在 Cloudflare Pages 中选择 **Connect to Git**，选中该仓库。
  3. **Build command** 留空，**Build output directory** 填 `/`（根目录），点击部署。

---

## 4. 添加到手机主屏幕（PWA）

- **大大 / 小小 的 iPhone（Safari）**：用 Safari 打开部署好的网址 → 点击底部「分享」按钮 → 选择「**添加到主屏幕**」，桌面上就会出现专属手账图标，打开即全屏无地址栏！
- **九九借手机时**：无需退出登录，直接点顶部大头像秒切到「九九」，点选她的 5 个专属标签，写完点击发布即可。
