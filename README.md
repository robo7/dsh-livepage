<p align="center"><img src="icon.svg" width="68" alt=""></p>
<h1 align="center">活页 · LivePage</h1>
<p align="center"><strong>把你的想法变成随时可用的工具。</strong><br>
Turn your ideas into tools you can use anytime.</p>

<p align="center"><a href="#支持版本">支持版本</a>　·　<a href="#快速开始">快速开始</a>　·　<a href="#使用示例">使用示例</a>　·　<a href="#功能展示">功能展示</a>　·　<a href="docs/guide.md">使用手册</a></p>

在对话里描述需求，生成一张能点击、能更新的页面。今天做的项目看板，明天从侧栏打开就能接着用。想加筛选、换图表，回到对话里说一句，旧版本也会保留。

<sub>界面展示使用模拟数据。工作统计与活页灵感中心为内置示例，其余四张为演示作品。</sub>

**活页库**　从侧栏打开所有作品，按分类、收藏或关键词找到想用的那一张。

![活页库全景，包含搜索、分类、回收站、导入、新建和六张活页卡片](docs/images/library.png)

**打开一张活页**　以经营月报为例，左侧是日期和机构筛选，右侧展示目标达成率、每日业绩和机构排名。顶部可以切换历史版本、预览手机布局、分享或继续修改。

![华南区经营月报完整工作区，包含版本选择、预览、分享和修改工具栏](docs/images/workspace.png)

<details>
<summary>English · Quick start</summary>

Describe a tool in chat and open it again from the LivePage sidebar. You can revise a page, revisit earlier versions, or share a read-only snapshot over your local network.

LivePage 0.7.0-alpha.10 supports 13 tested DSH Web versions, including 0.3.0-rc.5. Support for 0.4.0-alpha.1 and alpha.2 is experimental. See the [compatibility table](#支持版本). Restart DSH Web after installation.

Try this prompt in a conversation.

```text
/livepage Build a release checklist for API verification, mobile layout testing, and rollback preparation. Show progress as I check each item.
```

</details>

## 支持版本

**活页 0.7.0-alpha.10** 已在以下 13 个 DSH Web 版本完成安装和主要功能回归。

| DSH Web | 支持情况 |
| --- | --- |
| `0.2.0-rc.2`、`0.2.2-rc.5` | 保留支持 |
| `0.2.3-alpha.2`、`0.2.3-alpha.3`、`0.2.3-alpha.4` | 支持 |
| `0.3.0-alpha.1`、`0.3.0-rc.1` 至 `0.3.0-rc.5` | 支持，推荐 `0.3.0-rc.5` |
| `0.4.0-alpha.1`、`0.4.0-alpha.2` | 实验性支持 |

`0.2.3-alpha.1` 在测试时因宿主依赖报错，未列入支持范围。验证使用 macOS、Node.js 24.24.0 和 pnpm 11.21.0。详见[兼容性回归记录](docs/compatibility.md)。

## 快速开始

准备好 Node.js 和 pnpm。新版 DSH 要求 Node.js `^24.22.3 || >=26.13.1`。

下载 [GitHub 安装包](https://github.com/robo7/dsh-livepage/releases/download/v0.7.0-alpha.10/dsh-livepage-0.7.0-alpha.10.tgz)，进入下载目录后运行

```sh
dsh plugin --profile web add ./dsh-livepage-0.7.0-alpha.10.tgz
```

也可以在 [npm 版本列表](https://www.npmjs.com/package/dsh-livepage?activeTab=versions) 确认版本后指定安装

```sh
dsh plugin --profile web add dsh-livepage@0.7.0-alpha.10
```

**安装后重启 DSH Web**，打开侧栏的「活页」。可以先到「活页灵感中心」试玩，也可以在任意项目会话中直接发送下面的指令。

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

![Excel 数据驾驶舱切换到经营月报，显示每日达成情况与机构排名](docs/images/monthly.png)

| 交互式 PPT | 系统架构地图 |
| :--- | :--- |
| ![华南区经营复盘演示文稿](docs/images/deck.png) | ![订单系统架构与调用路径](docs/images/architecture.png) |
| 翻到月底推演页，试算回到目标线需要多少增量。 | 从客户端逐步走到订单、库存和支付服务，查看每一步的职责。 |

### 从会话整理工作汇报

在「工作统计」中打开「工作汇报」，按周或按月选择项目范围后直接点击生成汇报，生成过程中切换标签、返回活页库或切到其他侧栏页面都不会中断，完成后自动保存并可一键查看；也可以手动补充或编辑条目。周报和月报分别保存草稿，也可以将汇报另存为活页。

<details>
<summary>查看工作月报截图（模拟会话与模型）</summary>

![工作汇报按月模式，左侧为素材，右侧为进展和待跟进事项](docs/images/report.png)

</details>

## 保存与分享

- **跨项目打开**　会话创建的活页默认保存在 `~/.dsh/livepages`。切换项目后仍能在侧栏找到。手动导入的 HTML 只保存在当前浏览器。
- **保留历史**　改版会生成新版本。移至回收站后，恢复时会带回全部历史版本。
- **分享当前画面**　调整筛选条件后点「分享」，可设置密码，生成局域网只读快照。内容不会随原页更新。停止分享能关闭链接，无法收回已保存的副本。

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
