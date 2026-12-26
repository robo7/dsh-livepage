# 活页 · LivePage

把你的想法变成随时可用的工具。在对话中描述需求，即可创建专属活页。无论是项目看板、业绩日报、交互式图表，还是日常小工具，都能随时打开、按需调整、持续更新，还可以一键分享给同事。

Turn your ideas into tools you can use anytime. Describe what you need in chat to create your own LivePage. Whether it’s a project dashboard, a daily sales report, an interactive chart, or a handy everyday tool, you can open it anytime, customize it as you go, keep it up to date, and share it with colleagues in one click.

## 安装 0.7.0-alpha.5

推荐从 npm 安装：

```sh
dsh plugin --profile web add dsh-livepage
```

也可以[下载安装包](https://github.com/robo7/dsh-livepage/releases/download/v0.7.0-alpha.5/dsh-livepage-0.7.0-alpha.5.tgz)，在下载目录运行：

```sh
dsh plugin --profile web add ./dsh-livepage-0.7.0-alpha.5.tgz
```

面向 DSH Web 0.2.0-rc.2 与 0.2.2-rc.5。使用 Node.js 22.19 和 pnpm。安装后需重启对应的 DSH Web（同时加载新版宿主 `index.js` 路由与客户端 `client.js`）。

## 存储模型：一个全局目录，不按项目选择

插件不再有“项目/工作区”下拉框，所有活页 HTML 与回收站统一存放在一个全局目录：

1. 若显式设置了 `LIVEPAGE_DIR`，使用 `$LIVEPAGE_DIR`（适合自定义位置或测试隔离）。
2. 否则使用 `$DSH_HOME/livepages`（`DSH_HOME` 默认由 DSH 注入到模型 Shell，通常是 `~/.dsh`）。
3. 若两者都没有，使用操作系统用户目录下的 `~/.dsh/livepages`。

因此：

- **在任意项目工作区的会话里**输入 `/livepage` 创建活页，都会写进同一个全局目录；在另一个项目会话里修改同名活页，也会在这个全局目录里产生新版本。
- 打开侧栏「活页」即可看到所有项目的作品，无需先选项目。列表不显示存储路径；文件详情仍可查看和复制全局目录中的作品路径。
- 列表在每次进入、点击刷新、回到浏览器标签页以及列表停留期间每 5 秒自动检查一次全局目录；在任意会话里刚生成的活页会自动收录。
- 「新建活页」「在 DSH 中修改」按钮沿用当前或最近工作区新建工作会话，并预填 `/livepage` 草稿（不自动发送）；「移至回收站」直接在活页页面核对全部版本并确认，列表顶部「回收站」可以恢复，或单项彻底删除（需二次确认，不可恢复）。也可以直接在任意已有会话里输入 `/livepage`。
- 旧版本分散在各项目 `<项目目录>/livepages/` 下的历史文件**不会自动搬迁**；如需纳入全局视图，把这些 `.vN.livepage.html`（连同可选的 `.data.json`）移动到全局目录即可。文件不会从原位置被删除或修改。

## 技能覆盖提醒

DSH 中**项目级同名技能可能覆盖插件内置技能**。如果你的会话恰好开在旧 `dsh-livepage` 仓库根目录，仓库里遗留的项目技能 `.dsh/skills/livepage` 可能生效并写入项目目录。测试全局版时请：

- 在普通项目工作区的会话里使用 `/livepage`；或
- 在 DSH 的技能列表中确认 `livepage` 来自插件（bundled / `dsh-livepage`），而不是项目目录 `.dsh/skills`。

## 开始使用

- 初始有「示例活页」分类，默认内置「活页使用指南」与「工作统计」两张示例活页；已有手动分类和其他作品分类会保留。「活页使用指南」面向新手提供三步上手、可复制的常用 `/livepage` 指令、局域网分享步骤和常见问题；「工作统计」打开详情即自动汇总**全部项目的未归档会话**的文件编辑指标（日期、新增、改写、删除、文档新增、文档改写、文件数、会话数，支持今天、3 天、7 天、14 天、30 天切换）。已归档会话不计入。
- 示例不写入全局目录文件，可在详情菜单单独隐藏，并在「管理分类」中一键恢复。
- 「新建活页」沿用 DSH 当前或最近工作区，创建独立的新会话并预填 `/livepage`，不会覆盖现有会话的草稿。
- 分类现在对全局列表统一生效，可用「管理分类」新建、排序、改名、合并或删除。会话可在 HTML 的 `<meta name="livepage-category" content="分类名">` 中推荐已有分类，缺少声明时由浏览器按名称和关键词匹配。
- 分类、收藏和示例隐藏状态保存在当前浏览器同源下（localStorage 键使用固定 `global` 作用域，并兼容读取 0.7.0-alpha.3 及之前按工作区保存的分类/收藏/本机数据）。新导入的 HTML（单文件 ≤10 MiB）保存到同源 IndexedDB，已有本机导入仍可读取。导入的 HTML 只存在当前浏览器，不写入全局目录，也不能订阅全局 JSON 文件。
- 动态页支持两类订阅。内置示例打开即更新；自建页首次需点击「信任此版本并更新」，同一文件版本和数据源保持不变时，后续打开自动更新。改版、内容修改、全局目录改变后重新确认。暂停只影响当前打开的详情，返回列表后关闭通道，再次打开已信任的活页会自动更新。可在数据状态菜单暂停、恢复或撤销信任；若浏览器安全上下文或本地存储不可用，则每次打开仍需确认：
  - `{"v":1,"source":"json"}`：读取全局目录下 `<作品名>.data.json`（≤256 KiB），每约 2.5 秒定时读取，失败时保留上一次有效数据。
  - `{"v":1,"source":"sessions",...}`：汇总全部未归档会话的指定摘要投影字段。

## 局域网分享

1. 打开活页，调整到想分享的当前页面状态，点击顶部「分享」。
2. 如需要，填一个访问密码（至少 4 个字符），否则留空。点击「生成分享链接」，自动选择本机可用的私有网卡，无需选择网卡或数据源。
3. 复制链接给同一网段的接收者。详情页「分享中」内可停止分享；列表顶部「正在分享」也可以管理所有当前服务。

分享的是启动时当前已渲染的页面内容和当前控件状态。已显示的文字、图表、布局以受控 HTML 视图供访客查看，可滚动、选择及复制文字。原 HTML 脚本、隐藏内容、原始会话/JSON 数据与文件访问权限不会发送给访客；依赖原应用脚本的筛选和编辑操作不会执行，页面状态也不会持续变化。部分复杂蒙版、嵌入内容或无法安全栅格化的媒体可能不纳入快照或提示捕获失败。分享视图的序列化数据上限为 12 MiB（与源 HTML 的 10 MiB 独立），极其复杂的页面仍会受节点、图片和安全渲染限制。

独立分享服务自动绑定一个 RFC1918 私有 IPv4 地址（不监听所有网卡，排除常见 VPN/虚拟网卡），要求访问来自同一子网和正确 Host，使用随机端口与 256 位令牌。可选密码仅由服务器保存随机盐哈希，正确输入后签发短期 HttpOnly 访问 Cookie；口令尝试受每地址及全局频率限制，停止分享会撤销链接和访问 Cookie。访客服务没有 DSH 管理接口，不读取任何其他活页。

这是局域网 HTTP 服务，不适合敏感资料，勿复用重要账号密码；密码不能防止网络窃听。停止后链接失效，但无法收回访问者已经保存的内容。关闭 DSH 也会结束分享服务。

## 宿主只读接口与安全边界

`index.js` 在宿主 `webServer` 上注册了三个**只读 GET** 接口，供浏览器读取全局目录（不再借用某个工作区会话的 `workspaceFiles`）：

- `GET /livepage-api/list`：返回全局目录路径和符合命名规则的 HTML 版本元数据。
- `GET /livepage-api/file?name=<file>`：读取指定 `<名称>.v<N>.livepage.html`（≤10 MiB（10,485,760 字节））。
- `GET /livepage-api/data?base=<name>`：读取并解析全局目录下的 `<作品名>.data.json`（≤256 KiB）。

回收站接口（已登录 DSH 同源操作）：`GET /livepage-api/trash` 查看记录、`GET /livepage-api/trash/inspect?base=<作品名>` 核对全部版本与 revision、`POST /livepage-api/trash/recycle` 确认移入、`POST /livepage-api/trash/restore` 恢复。`GET /livepage-api/trash/purge-inspect?id=<回收编号>` 核对某个回收记录及 revision、`POST /livepage-api/trash/purge` 永久删除指定记录。复用管理脚本的加锁与版本校验；彻底删除仅限回收记录中的 HTML 历史版本，不处理全局目录同名文件或 JSON 数据，同名冲突时拒绝恢复。

额外的分享控制 API（仅原 DSH 登录会话可用）：`GET /livepage-api/shares` 查看本机网络和分享状态，`POST /livepage-api/share/start` / `POST /livepage-api/share/stop` 启动或停止独立监听器。修改操作必须通过 DSH 的连接鉴权、同源 Origin 检查和 JSON 内容类型校验；不使用旧版只读接口的回环降级校验。访客监听器没有上述 API。

安全约束：

- 三个接口在处理任何文件前先调用 `connection.requestRejection`（Host/Origin 防 DNS 重绑定校验 + 登录 Cookie 鉴权）；若宿主无该函数，退化为仅允许本机回环 Host 且 Origin 同源。不支持跨域访问，非 GET 返回 405。
- iframe 沙箱和 CSP 保持原有限制；但允许脚本执行的 iframe 能主动导航自身地址，并在 URL 中携带收到的数据。因此不得自动信任任意来源的 HTML。自建页的授权只针对已确认的具体 HTML 内容和数据源，浏览器内仅存储授权指纹，不保存数据快照。
- 文件名和作品名严格匹配白名单正则（不含 `.`、`/`、空格），拒绝路径穿越；读取时用 `lstat` 校验为普通文件并拒绝符号链接。
- `manage.mjs` 对正式 HTML 版本采用锁目录串行化 + 临时 `.part` 文件 `link` 原子安装；草稿 `.tmp` 从调用方会话当前工作目录读取（允许相对或绝对路径，拒绝符号链接），不会留在项目 `livepages/` 下。陈旧超过 60 秒的空锁目录会自动回收。

## 统计口径与限制

插件在 DSH 宿主内按文件工具成功结果计算会话摘要。每个会话保留最近 31 个有记录的日期，页面按本地自然日筛选（支持 1/3/7/14/30 天），建议宿主和浏览器时区一致。订阅时补读历史会话摘要，只把未归档会话的汇总数值和日期发给示例，文件路径、正文和提示词不传给页面（文件去重仅在宿主内部以不可逆哈希计数）。

统计有差异记录的文本文件，含代码。新建文件按写入行数计数，连续变更块里删增配对作为改写，余量算新增或删除；文档类文件（`.md`、`.txt`、`.rst`、`.adoc`、`.org`、`.tex` 等）的新增与改写行数同步计入「文档新增」「文档改写」。多次编辑逐次计数，同日同会话编辑同一路径的文件去重计入「文件数」，有编辑活动的未归档会话按自然日计入「会话数」。缺少原文的整文件删除、命令行、外部编辑和无法还原差异的工具不纳入。换行符归一化，工具元数据丢失的空行可能影响统计。结果用于观察编辑活动，不能替代完整的文件审计。

## 开发与测试

在仓库根目录执行：

```sh
npm ci --ignore-scripts
node start.cjs
node test.mjs
for f in *-test.cjs *-test.mjs; do node "$f" || exit 1; done
npm pack
```

浏览器测试通过 `playwright-loader.cjs` 查找 `playwright-core`（也可用环境变量 `PLAYWRIGHT_CORE` 指定）并启动本机 Chrome。

## 卸载

```sh
dsh plugin --profile web remove dsh-livepage
```

重启 DSH Web。卸载不会删除全局目录里的活页文件或浏览器本地数据。
