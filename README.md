<p align="center"><img src="icon.svg" width="68" alt=""></p>
<h1 align="center">活页 · LivePage</h1>
<p align="center"><strong>把你的想法变成随时可用的工具。</strong><br>
Turn your ideas into tools you can use anytime.</p>

<p align="center"><a href="#支持版本">支持版本</a>　·　<a href="#快速开始">快速开始</a>　·　<a href="#使用示例">使用示例</a>　·　<a href="#功能展示">功能展示</a>　·　<a href="docs/guide.md">使用手册</a></p>

在 DeepSeek Harness（DSH Web）里，用一句话生成能反复使用的交互式 HTML 页面。比如“做一张业绩日报，按机构筛选，标出离目标还差多少”。明天从侧栏打开，换一组数据就能接着用。

![经营月报的交互式图表，按机构筛选每日业绩、目标差距和排名](docs/images/workspace.png)

**从对话到项目看板**　输入 `/livepage` 描述需求，再用对话增加筛选、换图表。每次改版都会保留历史版本。

**从会话到工作周报**　在「工作统计」里选好项目，生成本周进展和待跟进事项，核对后可编辑或另存为活页。

**从个人使用到局域网分享**　同事打开链接就能独立筛选。分享前请检查完整页面和数据范围，详见[保存与分享](#保存与分享)。

![活页库里的工作统计、报表、演示文稿和灵感中心](docs/images/library.png)

<sub>截图使用模拟数据。工作统计与活页灵感中心为内置示例，其他页面为演示作品。</sub>

<details>
<summary>English · Quick start</summary>

Create interactive HTML pages in DeepSeek Harness (DSH Web). Build a project dashboard or daily sales report in chat, then reopen it from the sidebar. Turn project conversations into a weekly report, revisit earlier versions of a page or share it over your local network. Supported metrics keep updating while DSH runs, even with the author’s browser closed.

Version 0.7.0-rc.3 adds right-sidebar viewing with live version sync and lightweight page state persistence (`LivePage.state`), verified via automated unit/browser tests and loaded on DSH Web 0.2.2-rc.5 on macOS. Interactive sharing sends the full page, including hidden HTML. Check the data and file scope before creating a link. Restart DSH Web after installation.

Try this prompt in a conversation.

```text
/livepage Build a release checklist for API verification, mobile layout testing, and rollback preparation. Show progress as I check each item.
```

</details>

## 支持版本

**当前版本为 0.7.0-rc.3。** 本版新增右侧边栏伴随打开（支持边聊边改、自动展开与追新、接管 `.livepage.html` 并兼容 `dsh-better-sidebar`）与轻量状态持久化（`LivePage.state`）。已在 macOS 通过全部单元测试、Chrome 浏览器回归测试及 DSH Web `0.2.2-rc.5` 加载验证；其他宿主版本与 Windows 未单独重测。此前三个宿主的后台分享验收见 [rc.1 验收报告](docs/background-share-validation.md)。

下表是 [0.7.0-alpha.9 的历史兼容基线](docs/compatibility.md)，共 13 个 DSH Web 版本。安装声明沿用该范围；请勿将这 13 版等同于 rc.3 新功能的实测范围（不支持右侧栏的旧版宿主会自动降级为仅左侧主面板）。

| DSH Web | 支持情况 |
| --- | --- |
| `0.2.0-rc.2`、`0.2.2-rc.5` | 保留支持 |
| `0.2.3-alpha.2`、`0.2.3-alpha.3`、`0.2.3-alpha.4` | 支持 |
| `0.3.0-alpha.1`、`0.3.0-rc.1` 至 `0.3.0-rc.5` | 支持，推荐 `0.3.0-rc.5` |
| `0.4.0-alpha.1`、`0.4.0-alpha.2` | 实验性支持 |

`0.2.3-alpha.1` 在测试时因宿主依赖报错，未列入支持范围。验证使用 macOS、Node.js 24.24.0 和 pnpm 11.21.0。详见[兼容性回归记录](docs/compatibility.md)。

## 快速开始

[下载 0.7.0-rc.3 安装包](https://github.com/robo7/dsh-livepage/releases/download/v0.7.0-rc.3/dsh-livepage-0.7.0-rc.3.tgz)，在下载目录运行以下命令。

```sh
dsh plugin --profile web add ./dsh-livepage-0.7.0-rc.3.tgz
```

<details>
<summary>从源码构建安装包</summary>

准备好 Node.js 和 pnpm，克隆或更新仓库，然后在根目录运行以下命令。

```sh
npm ci
npm pack --offline
dsh plugin --profile web add ./dsh-livepage-0.7.0-rc.3.tgz
```

</details>

其他版本见 [GitHub Releases](https://github.com/robo7/dsh-livepage/releases) 和 [npm 版本列表](https://www.npmjs.com/package/dsh-livepage?activeTab=versions)。

**安装后重启 DSH Web**，打开侧栏的「活页」。可以先到「活页灵感中心」试玩六个示例，用「从已有对话生成活页」演练创建、换数据和改版，也可以在任意项目会话中直接发送下面的指令。

```text
/livepage 创建「发版检查板」，列出接口兼容检查、移动端回归、回滚方案演练。
每项都能勾选，顶部显示已完成数量和进度条。
```

打开新生成的活页，勾选一项试试。想继续改版，就在原会话追加一条指令。

```text
/livepage 给「发版检查板」增加负责人和截止日期，支持只看未完成项，保留原来的任务。
```

## 使用示例

下列指令可以直接复制到会话中。实际生成的布局会随模型和输入变化。

### 跟进项目进度

```text
/livepage 做一张「电子投保系统」项目看板。投保表单开发完成 4/4，
核保接口联调完成 6/8，出单流程回归完成 1/5。
按任务总数计算整体进度。点击模块完成一项，支持撤销，完成数不能超过总数。
```

### 复盘每日业绩

```text
/livepage 给寿险团队做一张「业绩日报」。今日承保 16 件，新单首期保费 12.8 万元，
目标 16 万元。显示达成率和近 7 天趋势，历史数据用示例值并标注。
点击模拟承保后增加 1 件、8000 元，保留我填写的跟进备注。
```

### 评审备选方案

```text
/livepage 做一个「方案评审表」，比较自建、采购、混合部署三个方案。
按交付速度、维护成本、扩展性分别打分。允许调整权重并即时更新排名，
显示每项得分对总分的贡献，方便会上解释结果。
```

## 功能展示

### 活页灵感中心

先在示例里切换日月报、选择机构或调整方案，再点「用这个模板创建」，把需求带入新会话。发送前可以编辑创建指令。

![活页灵感中心的六个示例与系统架构地图](docs/images/inspiration.png)

| 交互式 PPT | 系统架构地图 |
| :--- | :--- |
| ![华南区经营复盘演示文稿](docs/images/deck.png) | ![订单系统架构与调用路径](docs/images/architecture.png) |
| 翻到月底推演页，试算回到目标线需要多少增量。 | 从客户端逐步走到订单、库存和支付服务，查看每一步的职责。 |

### 从会话生成工作周报和月报

在「工作统计」中打开「工作汇报」，按周或按月选择项目范围后直接点击生成汇报，生成过程中切换标签、返回活页库或切到其他侧栏页面都不会中断，完成后自动保存并可一键查看；也可以手动补充或编辑条目。周报和月报分别保存草稿，也可以将汇报另存为活页。

<details>
<summary>查看工作周报和月报截图（模拟会话与模型）</summary>

![工作周报，左侧选择项目，右侧核对进展与依据](docs/images/weekly.png)

![工作汇报按月模式，左侧为素材，右侧为进展和待跟进事项](docs/images/report.png)

</details>

## 保存与分享

| 从历史版本继续修改 | 核对分享范围并设置密码 |
| :--- | :--- |
| ![查看演示文稿的历史版本并基于旧版修改](docs/images/history.png) | ![生成链接前核对局域网分享范围并设置可选密码](docs/images/sharing.png) |

- **跨项目打开**　会话创建的活页默认保存在 `~/.dsh/livepages`。切换项目后仍能在侧栏找到。手动导入的 HTML 只保存在当前浏览器。
- **保留历史**　改版会生成新版本。移至回收站后，恢复时会带回全部历史版本。
- **局域网交互分享**　点「分享」核对范围，可设置密码，再生成链接。访客可独立筛选，也可保存完整 HTML、脚本、隐藏内容和内嵌数据。停止分享或退出 DSH 后链接失效，已保存的内容无法收回。
- **数据范围**　工作统计和受信 JSON 可由 DSH 后台同步。普通 JSON 包括未展示和后续新增字段。声明公开指标后，前后台都只同步指定数值，不附带导入文件。字段限制只作用于外部 JSON，分享前请检查 HTML 中的内嵌数据。
- **本地文件**　若弹窗列出原始文件，详情页打开期间的换表也会同步整份文件，包括隐藏工作表。局域网 HTTP 不适合敏感资料。

## 目录结构

```text
├── index.js           # 插件入口：注册会话投影、内置技能与宿主路由
├── config/            # 运行时限额与分享安全白名单（limits.json、share-view-schema.json）
├── server/            # 宿主服务端模块（store、changes、web-auth、recycle、share、share-view、weekly）
├── skill/             # 内置 /livepage 会话技能说明与管理 CLI（SKILL.md、manage.mjs）
├── locale/            # 多语言元数据（zh.json、en.json）
├── src/               # 客户端源码（经 scripts/build.cjs 构建生成 client.js，不提交构建产物）
│   ├── client/        # 侧栏主视图、工作汇报与快照捕获脚本
│   └── templates/     # 内嵌示例活页源码与封面 SVG
├── scripts/           # 客户端构建脚本（build.cjs）
├── docs/              # 使用手册、兼容性说明与演示截图
└── test/              # 自动化测试（unit/、browser/、helpers/）
```

更多说明见[使用手册](docs/guide.md)，包括存储位置、动态数据订阅、统计口径、开发测试与卸载。

---

[npm](https://www.npmjs.com/package/dsh-livepage) · [下载](https://github.com/robo7/dsh-livepage/releases) · [反馈](https://github.com/robo7/dsh-livepage/issues)
