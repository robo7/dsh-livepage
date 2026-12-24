---
name: livepage
description: 活页 · 在任意项目会话中创建、修改、回收、恢复或生成带实时数据的自包含 HTML 活页（统一存入全局目录）
---

# 活页（全局目录）

活页统一存放在**全局活页目录**，不按项目分开。你在任意项目工作区的会话里都能创建和修改活页，所有项目的作品都出现在同一个「活页」列表里。

- 默认全局目录：`$DSH_HOME/livepages`（未设置 `DSH_HOME` 时为 `~/.dsh/livepages`）。
- 若环境显式设置了 `LIVEPAGE_DIR`，则以该目录为准（优先级最高）。
- **不要把正式活页写进当前项目的 `./livepages/`。** 正式文件与回收站只由管理脚本写入和维护。

把下文命令中的 `LP` 换成本技能 `resourceBase` 目录下 `manage.mjs` 的绝对路径（如 `/path/to/dsh-livepage/manage.mjs`）。脚本自动解析全局目录，跨平台使用 Node 执行，不依赖当前工作目录。

## 作品命名与 HTML 要求

- 作品名（`name`）长度 1–80，只含中英文、数字、`_`、`-`；不能含 `.`、`/`、空格或路径符。
- 每张活页是一个**完整、自包含的 HTML 文档**（含 `<!doctype html>`、`<title>`、内联 CSS 与内联 JS，以 `</html>` 结尾），单文件不超过 10 MiB（10,485,760 字节）。
- 页面在沙箱中运行，CSP 禁止外部网络请求和外部脚本/样式/图片加载：不要引用 CDN、外链字体或外链图片；图表、图标用内联 SVG/Canvas，图片用 `data:` URI。
- 可选：若用户指定了分类或对话里给了可选分类，可在 HTML 中加入 `<meta name="livepage-category" content="分类名">`。

## 命令与流程

### 查询
- `node LP list`：列出全局目录中全部正式版本文件名。
- `node LP inspect <名称>`：返回该作品所有版本文件名、内容指纹 `revision` 和全局目录路径 `dir`（修改或回收前必须先调用核对）。

### 新建
1. 在当前会话的工作目录里用文件工具写入草稿临时文件，文件名只含中英文、数字、`_`、`-` 且以 `.tmp` 结尾（例如 `draft73.tmp`）。写到当前工作目录即可，不要写进项目 `livepages/`。
2. 执行 `node LP create <作品名> <草稿文件或路径>`（如 `node LP create 季度复盘 draft73.tmp`）。同名活页已存在时脚本会失败，不会覆盖；此时若用户要改版，改用 `update`。
3. 脚本把草稿原子写入全局目录的 `<作品名>.v1.livepage.html`。成功后删除你刚写的草稿 `.tmp` 文件；失败时不要自动重试，向用户说明原因，并只清理你刚创建的草稿。

### 修改（保留历史版本）
1. 先 `node LP inspect <作品名>` 取得最新版本号与全部版本。
2. 基于最新版本内容修改，把完整新 HTML 写到当前工作目录下新的草稿 `.tmp` 文件（如 `draft74.tmp`）。
3. 执行 `node LP update <作品名> <草稿文件或路径> <当前版本号>`（例如 `node LP update 季度复盘 draft74.tmp 3`）。脚本核对当前最新版本一致后生成 V(N+1)，绝不覆盖旧版本；若版本号不匹配说明期间有更新，重新 `inspect` 后再改。
4. 成功后删除本次草稿文件。

### 移至回收站与恢复（破坏性操作必须先确认）
1. 回收前向用户说明将移入回收站的作品名与全部版本，取得用户明确确认后先 `node LP inspect <作品名>` 获取最新 `revision`。
2. 执行 `node LP delete <作品名> <revision> --confirmed`。版本或内容自 `inspect` 后发生变化会拒绝执行；成功后返回 `restoreId`，在回复中告知用户可随时恢复。
3. `node LP trash`：列出回收站中可恢复的记录（`id` 与文件列表）。
4. `node LP restore <restoreId>`：按编号恢复到全局目录；若全局目录已有同名活页会停止恢复，不覆盖现有文件。

如用户明确要求彻底删除某条回收记录（不可恢复），先 `node LP inspect-trash <restoreId>` 核实记录与版本，说明不可恢复并取得针对该记录的再次明确确认，再执行 `node LP purge <restoreId> <revision> --confirmed`。不要删除全局同名文件或 JSON 数据。

不要手动编辑或删除全局目录里的 `*.vN.livepage.html`，也不要直接搬动 `.trash` 目录。

## 动态数据订阅（可选）

动态页先在 HTML 中加入 `<script id="livepage" type="application/json">...</script>` 声明。自建动态页首次须由用户在详情页点击「信任此版本并更新」，获准的相同内容和数据源后续打开自动读取；内置示例无需操作。页面内通过 `window.LivePage.subscribe(data => ...)` 接收。未声明则不会发起任何订阅。

### 1. JSON 文件数据源（适合业务数据、外部脚本同步结果）
- 声明内容：`{"v":1,"source":"json"}`
- 数据文件位置：**全局活页目录下** `<作品名>.data.json`（不带版本号，同名各版本共享，UTF-8 JSON，最大 256 KiB）。
- Shell 写入路径参考（bash/sh）：目录为 `DIR="${LIVEPAGE_DIR:-${DSH_HOME:-$HOME/.dsh}/livepages}"`；先 `mkdir -p "$DIR"`，先写临时文件再 `mv` 原子替换为 `"$DIR/<作品名>.data.json"`，避免写到一半被读取。
- 页面打开后每约 2.5 秒读取一次数据文件；文件缺失、超限或 JSON 格式错误时页面保留上一次有效数据并提示重试。

### 2. 会话文件编辑摘要（无需外部文件，统计 DSH 会话改动）
- 声明内容示例：`{"v":1,"source":"sessions","projection":"livepageLines","daily":true,"fields":["added","modified","deleted","skipped"]}`
- `projection` 与 `fields` 为投影名与数值字段名（字母开头，字母/数字/下划线，1–12 个字段）；`daily: true` 时返回按天聚合的 `{days: {"YYYY-MM-DD": {字段: 数值}}, count, reported}`，否则返回 `{sums: {字段: 数值}, count, reported}`。
- 内置 `livepageLines` 投影由本插件提供，统计 `added`（新增行）、`modified`（修改行）、`deleted`（删除行）、`skipped`（无法统计的差异数）。摘要**汇总全部未归档会话**（跨所有项目工作区），不含已归档会话。

## 完成后
- 告知用户：作品已保存到全局活页目录，可从侧边栏「活页」查看；在任意项目会话中都能继续用 `/livepage` 修改或新建。
- 如果创建失败（权限、目录或脚本错误），如实说明原因和报错摘要，不要伪造已生成的文件或路径。
