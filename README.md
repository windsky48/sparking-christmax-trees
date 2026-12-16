# 灵光圣诞树 · Sparkling Christmas Tree

用 React、Vite 和 SVG 装扮一棵圣诞树，邀请好友留言。树主人输入管理密码审核后，祝福才会挂到公开树上。后端为 EdgeOne Makers Node.js Cloud Functions。

## 手绘树叶

在首页的「树冠」中选择「手绘树叶」，选好画笔颜色与粗细，在树冠上轻点或拖动上色。支持撤销、清空和取消。点「完成」后可以预览效果，种下圣诞树时保存为 PNG 图层。涂鸦只覆盖树叶，灯串与挂件显示在涂鸦上方。

新树的 `treeConfig.leafDoodleData` 为可选 PNG Data URL，服务端限制图片不超过 50 KB。已有树中的 `treeConfig.leafStrokes` 仍可显示；打开旧树继续编辑并保存时会转为 PNG 图层。没有涂鸦数据的树继续显示预设树叶颜色。

## 本地运行

建议使用 Node.js 22.12+ 或 24 和 npm。在项目根目录执行以下命令。

```bash
npm ci
npm run dev
```

打开 Vite 输出的本地地址。`vite.config.js` 在开发和预览服务中直接调用云函数处理器，本机运行无需云账号。`npm test` 运行接口与组件逻辑测试。`npm run build` 生成 `dist/index.html` 和静态资源，`npm run preview` 可在本机联调生产版前端。

## 上线前先配置持久存储

**多实例环境需要共享存储。** 项目没有预设 EdgeOne KV 绑定。无配置时使用进程内 Map，适合本地测试。进程重启会丢失数据，不同函数实例也可能读不到刚创建的树。正式分享前请配置 Upstash Redis 或实现等价的持久化适配器。

在 Makers 项目的云函数运行环境中设置这些服务端环境变量，启用后重新部署。预览和生产建议使用独立数据库。

| 变量 | 填写内容 |
| --- | --- |
| `STORAGE_DRIVER` | `upstash` |
| `UPSTASH_REDIS_REST_URL` | Upstash 控制台的 HTTPS REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | 同一数据库的可读写 REST Token，需要支持 EVAL |

本地可复制 `.env.example` 为 `.env.local` 后填写并重启开发服务。不要把 Token 放进 `VITE_` 变量、浏览器、源码或 ZIP。明确选择 `upstash` 时配置缺失或服务出错将返回 503。切换存储不会迁移之前的内存数据。

`server/storage.js` 提供 `putTree`、`getTree`、`renameTree`、`getTreeId`、`list`、`submit`、`review`、`listTrees`、`deleteMessage`、`deleteTree` 和 `allowAdminLogin`。接入其他存储时实现同一组方法，并在 `storage(env)` 中按驱动名选择。`submit` 需原子检查树是否存在、按树滚动限流并插入，树不存在返回 `null`，超频返回 `false`；`review` 需保证只处理 `pending`。删除须同时清理数据与索引，并与提交、审核互斥，避免留下孤立留言。当前 Redis 实现用 Lua 保证这些操作不可分割；树列表使用 `SCAN`，兼容历史数据且可能返回空页，游标为 `0` 时才结束。替换存储时应先确认目标存储支持相应的一致性保证。

## 留言删除和网站管理员

树主人在 `/admin/{treeId}` 输入该树的管理密码后，可切换「待审核」「已公开」「已拒绝」列表，并永久删除自己树下的任意留言。待审核留言仍可通过或拒绝，审核规则保持不变。删除需要二次确认，已公开留言删除后会从树上移除。

网站管理员入口为 `/22222/admin`，普通页面不显示入口链接。请在云函数运行环境中设置以下变量并重新部署；本地可写入被 Git 忽略的 `.env.local`，然后重启 Vite。

| 变量 | 填写内容 |
| --- | --- |
| `ADMIN_USERNAME` | 网站管理员用户名 |
| `ADMIN_PASSWORD` | 独立的高强度管理员密码 |

这两个变量只在服务端读取，不要添加 `VITE_` 前缀，也不要写入前端源码或上传包。缺少任一变量时管理员 API 返回 503，树主人功能仍可正常使用。线上必须通过 HTTPS 登录。

登录后可分页浏览树列表，或输入树 ID 查找，查看所有状态的留言并删除单条留言或整棵树。所有网站管理 API 都在服务端验证有效期一小时的签名令牌。令牌仅保存在当前页面内存中，刷新、关闭页面或退出后需重新登录。修改管理员用户名或密码会使旧令牌失效。登录接口全站每分钟最多接受 10 次尝试；达到上限后请等待一分钟。

**删除不可恢复。** 整树删除会同时移除树配置、树主人密码哈希、所有状态的留言及挂件、关联索引和该树留言限流记录。不会删除其他树的数据。独立备份由存储提供方的备份设置管理。用户协议和隐私政策均说明运营者可不事先通知而删除任意树或留言。

## 部署到 EdgeOne Makers

### 方式一 · 上传预构建包

GitHub 仓库只保存源码。克隆后依次运行 `npm ci` 和 `npm run package`，即可在项目根目录生成 `Sparkling-Christmas-Tree.zip` 和 `upload/`。

1. 在 Makers 中选择支持 Cloud Functions 的项目上传方式。上传 ZIP 或 `upload/` 目录里的内容，选择预构建产物，跳过二次构建。仅托管静态资源的服务无法执行 API。
2. 确认上传包最外层包含 `index.html`、`assets/`、`cloud-functions/`、`package.json`、`edgeone.json` 和 `licenses.txt`。不要再包一层 `dist/` 或 `upload/`。
3. 配置上面的共享存储。发布后按下方流程检查深链、函数和存储。若控制台上传入口只接收静态资源，可用下方 Makers CLI 的目录部署方式。

已登录并有部署权限时，可以从源码根目录使用官方 CLI 发布预览。把 `your-project` 替换成自己的项目名。该命令会上传项目。

```bash
npx edgeone@1.7.8 makers deploy ./upload -n your-project -e preview
```

脚本将函数依赖分别打入每个文件，压缩后重新解包检查根入口、文件数量和体积，再从 `upload/` 加载全部 13 个函数，检查创建、改名、提交、查询、审核、树主人删评和管理员登录、删评、删树流程。单文件限制 25 MB，总文件数限制 20000。`upload/` 与 `dist/` 均为生成目录，请在源码里修改。

### 方式二 · 关联 GitHub 仓库构建

在 EdgeOne Makers 中导入 GitHub 仓库 `windsky48/sparking-christmax-trees`，选择 `main` 作为生产分支，项目根目录使用 `./`。在云函数环境中配置共享存储，再启动部署。

将项目根目录作为 Makers 源码根，保留 `cloud-functions/`、`server/`、`shared/`、`src/`、Vite 配置、`package.json` 和锁文件。平台构建时根据根目录的 `edgeone.json` 读取以下设置。

| 设置 | 值 |
| --- | --- |
| 安装命令 | `npm ci` |
| 构建命令 | `npm run build` |
| 输出目录 | `dist` |
| 入口 | 输出目录最外层的 `index.html` |
| 函数 | 源码根目录的 `cloud-functions/`，Node.js 运行时 |

Makers 源码部署会单独处理函数。两种部署方式都保留 `/tree/:id`、`/admin/:id` 和 `/22222/admin` 到 `/index.html` 的重写，`/api/` 由文件路由处理。若直接刷新树页面返回 404，检查重写规则是否随项目生效。若接口返回 HTML，检查项目是否启用云函数以及是否存在覆盖 API 的通配重写。

## 文件与接口

- `src/main.jsx` 负责创建、公开树和树主人管理页面，`src/SiteAdmin.jsx` 负责网站管理员登录和内容管理。`Tree.jsx` 使用 SVG 按配置绘制树。`Doodle.jsx` 处理 Canvas 指针事件和图片导出。`slots.js` 定义 15 个挂载点，按类型分配位置，满页可翻页。
- `shared/treeConfig.js` 定义树形、树叶、树干、树顶、地面、可选范围和 `defaults` 示例。数据库保存树的配置 JSON 和留言记录，图片可用于树叶涂鸦和好友自绘挂件。
- `cloud-functions/api/` 每个文件导出 `onRequest(context)`。`server/handlers.js` 执行业务和权限检查，`server/validation.js` 验证配置、文字和涂鸦。

树名保存在可选的 `treeConfig.name`，创建时可以填写，树主人登录管理页后也可修改。名称会去除首尾空白，最多 40 个 Unicode 码点，不能包含换行或控制字符；留空或历史数据没有名称时，页面显示“圣诞树”。改名只更新名称，保留外观、密码、留言和原链接；存储的 `renameTree` 必须与删除互斥，不能恢复已删除的树。Redis 使用原记录比较后写入，冲突时重试。所有页面左上角的“我也要种树”链接返回 `/` 创建页。

POST 使用 `Content-Type: application/json`。时间字段为 Unix 毫秒。失败响应包含 `error` 字段。

| 方法与路径 | 请求体字段 | 成功结果 |
| --- | --- | --- |
| `POST /api/tree` | `treeConfig`, `password` | 201，`treeId`, `ownerToken` |
| `GET /api/tree/:id` | 无 | `treeConfig`, `messages`，仅包含 `approved` |
| `POST /api/tree/:id/messages` | `content`, `ornamentType`, 可选 `customImageData`, 可选 `authorName` | 201，`id`, `status=pending` |
| `POST /api/tree/:id/pending` | `password` | `messages`，仅包含该树待审留言 |
| `POST /api/message/:id/review` | `password`, `status` 取 `approved` 或 `rejected` | `id`, `status` |
| `POST /api/tree/:id/manage` | `password` | `messages`，该树所有状态的留言 |
| `POST /api/tree/:id/name` | `password`, `name` | `name`，规范化后的树名 |
| `POST /api/message/:id/delete` | 该留言所属树的 `password` | `id`, `deleted=true` |
| `POST /api/site-admin/login` | `username`, `password` | `token`, `expiresAt` |
| `POST /api/site-admin/trees` | `token`, 可选字符串 `cursor` | `trees`（ID 与创建时间）, `cursor` |
| `POST /api/site-admin/tree/:id/messages` | `token` | `tree`（ID 与创建时间）, `messages`（所有状态） |
| `POST /api/site-admin/tree/:id/delete` | `token` | `id`, `deleted=true`，级联删除留言 |
| `POST /api/site-admin/message/:id/delete` | `token` | `id`, `deleted=true` |

密码仅通过 HTTPS 发送到线上函数。使用 Node.js `crypto.scrypt` 和独立随机盐派生密码哈希，使用 `timingSafeEqual` 比对。创建响应携带 `ownerToken` 作为创建凭据，前端不持久化它。管理接口每次都校验密码，凭据不能替代密码。**忘记密码将无法管理**。分享链接不包含凭据。

留言按 Unicode 码点计数，最多 200 字且不能为空白。留言署名 `authorName` 为可选字符串，去除首尾空白后最多 20 个 Unicode 码点，不允许控制字符或换行；留空及旧留言缺少此字段时展示“匿名好友”。署名与留言一起审核，审核通过后才会公开；不需要填写真实姓名，署名不是身份验证。挂件使用 `star`、`ball`、`letter`、`sock` 或 `custom`。选择 `custom` 时要上传 64×64 的非交错 PNG 或 JPEG Base64 Data URL，解码后最多 10240 字节。服务端验证 MIME、Base64 和实际图片，按树每滚动 60 秒最多接收 5 条。参数错误返回 400，密码错误返回 401，树不存在返回 404，重复审核返回 409，超频返回 429。

## 上线验收

1. 在 `/` 选择树形、树叶、树干和装饰，输入密码种树。保存 `/tree/{treeId}`，点击复制并粘贴确认邀请语。剪贴板 API 需要 HTTPS 或本机安全上下文，权限受限时页面提供手动复制。
2. 在另一个浏览器打开链接，试发一条模板，再用涂鸦发一条自写留言。公开页应暂时看不到两条新内容。留言成功后点击「一键复制审核提醒」，将提醒粘贴发给树主人。提醒中包含当前树的 `/admin/{treeId}` 链接，打开后仍需输入管理密码。
3. 在 `/admin/{treeId}` 先输错误密码确认拒绝，再用正确密码查看角标。通过涂鸦，拒绝模板。审核决定提交后无法再次修改。
4. 返回或刷新公开页，点击带光圈的挂件，核对涂鸦和文字。切换浏览器再次访问，确认不同实例能读到同一份数据。
5. 在树主人管理页切换三个状态列表，分别删除测试留言，确认公开树上的已删除留言消失；尝试用其他树密码删除时应被拒绝。
6. 直接打开 `/22222/admin`，验证错误账号密码拒绝登录，用管理员账号登录后查看树、删除测试留言，再删除测试树。刷新公开树链接应返回找不到树，其他树不受影响。确认退出或刷新后需重新登录。
