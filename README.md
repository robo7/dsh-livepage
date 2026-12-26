<p align="center"><img src="icon.svg" width="68" alt=""></p>
<h1 align="center">活页 · LivePage</h1>
<p align="center"><strong>把你的想法变成随时可用的工具。</strong><br>
Turn your ideas into tools you can use anytime.</p>

<p align="center"><a href="#快速开始">快速开始</a>　·　<a href="#使用示例">使用示例</a>　·　<a href="#新版预览">新版预览</a>　·　<a href="docs/guide.md">使用手册</a></p>

在对话里描述需求，生成一张能点击、能更新的页面。今天做的项目看板，明天从侧栏打开就能接着用。想加筛选、换图表，回到对话里说一句，旧版本也会保留。

<table>
<tr>
<td width="50%"><img src="docs/images/progress.png" alt="电子投保系统项目看板，三个模块，总进度 65%"></td>
<td width="50%"><img src="docs/images/daily.png" alt="寿险团队业绩日报，展示保费、承保件数和七日趋势"></td>
</tr>
<tr>
<td><strong>项目进度</strong>　点击模块，更新完成比例。</td>
<td><strong>业绩日报</strong>　模拟承保，观察目标达成率。</td>
</tr>
</table>

<details>
<summary>English · Quick start</summary>

Describe a tool in chat and open it again from the LivePage sidebar. You can revise a page, revisit earlier versions, or share a read-only snapshot over your local network.

Install the published plugin with `dsh plugin --profile web add dsh-livepage`, then restart DSH Web. The gallery and weekly or monthly reports shown in the preview are not included in the published alpha.5 package.

Try this prompt in a conversation.

```text
/livepage Build a release checklist for API verification, mobile layout testing, and rollback preparation. Show progress as I check each item.
```

</details>

## 快速开始

安装前请准备 Node.js 22.19 和 pnpm。当前 npm 版为 `0.7.0-alpha.5`，适配 DSH Web `0.2.0-rc.2` 和 `0.2.2-rc.5`。

```sh
dsh plugin --profile web add dsh-livepage
```

<details>
<summary>从 GitHub 下载安装包</summary>

下载 [dsh-livepage-0.7.0-alpha.5.tgz](https://github.com/robo7/dsh-livepage/releases/download/v0.7.0-alpha.5/dsh-livepage-0.7.0-alpha.5.tgz)，进入下载目录后运行

```sh
dsh plugin --profile web add ./dsh-livepage-0.7.0-alpha.5.tgz
```

</details>

**安装后重启 DSH Web**，打开侧栏的「活页」。可以先到「活页使用指南」试玩，也可以在任意项目会话中直接发送下面的指令。

```text
/livepage 创建「发版检查板」，列出接口兼容检查、移动端回归、回滚方案演练。
每项都能勾选，顶部显示已完成数量和进度条。
```

打开新生成的活页，勾选一项试试。想继续改版，就在原会话追加一条指令。

```text
/livepage 给「发版检查板」增加负责人和截止日期，支持只看未完成项，保留原来的任务。
```

<details>
<summary>查看检查板示例</summary>

<img src="docs/images/board.png" width="600" alt="发版检查板示例，三项任务已完成一项">

</details>

## 使用示例

下列指令可以直接复制到会话中。截图来自内置演示，使用模拟数据，实际生成的布局会随模型和输入变化。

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

## 新版预览

> **开发版 0.7.0-alpha.8** · 以下功能尚未包含在 npm 和 GitHub 发布的 alpha.5 安装包中。

### 活页灵感中心

先在示例里切换日月报、选择机构或调整方案，再点「用这个模板创建」，把需求带入新会话。发送前可以编辑创建指令。

![Excel 数据驾驶舱切换到经营月报，显示每日达成情况与机构排名](docs/images/monthly.png)

| 交互式 PPT | 系统架构地图 |
| :--- | :--- |
| ![华南区经营复盘演示文稿](docs/images/deck.png) | ![订单系统架构与调用路径](docs/images/architecture.png) |
| 翻到月底推演页，试算回到目标线需要多少增量。 | 从客户端逐步走到订单、库存和支付服务，查看每一步的职责。 |

### 从会话整理工作汇报

在「工作统计」中打开「工作汇报」，按周或按月整理会话。可以删改预选摘录，核对目标模型后再确认发送，也可以直接在本地编写。周报和月报分别保存草稿。

<details>
<summary>查看工作月报截图（模拟会话与模型）</summary>

![工作汇报按月模式，左侧为素材，右侧为进展和待跟进事项](docs/images/report.png)

</details>

## 保存与分享

- **跨项目打开**　会话创建的活页默认保存在 `~/.dsh/livepages`。切换项目后仍能在侧栏找到。手动导入的 HTML 只保存在当前浏览器。
- **保留历史**　改版会生成新版本。移至回收站后，恢复时会带回全部历史版本。
- **分享当前画面**　调整筛选条件后点「分享」，可设置密码，生成局域网只读快照。内容不会随原页更新。停止分享能关闭链接，无法收回已保存的副本。

更多说明见[使用手册](docs/guide.md)，包括存储位置、动态数据订阅、统计口径、开发测试与卸载。

---

[npm](https://www.npmjs.com/package/dsh-livepage) · [下载](https://github.com/robo7/dsh-livepage/releases) · [反馈](https://github.com/robo7/dsh-livepage/issues)
