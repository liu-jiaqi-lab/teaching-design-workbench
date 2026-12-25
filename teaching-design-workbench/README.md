# 教学设计工作台（DeepSeek Harness 插件）

把本机的教师教学设计平台搬进 DeepSeek Harness：点击左侧栏「教学设计」，在 Harness 内完成教材上传、解析状态查看、章节浏览、三套教学设计生成与 Word 导出。

## 功能

- **教材库**：查看全部教材，按学科、学段、版本和册次筛选信息，显示解析状态、页数与上传时间；支持暂停/继续解析、删除教材。
- **上传解析**：拖入或选择 PDF / DOCX（≤ 100 MB），自动填写教材名称，校验文件类型与授权确认；扫描版 PDF 由本地 OCR 处理。
- **解析状态**：展示解析任务进度、章节/片段统计、警告与错误信息；解析中每 2 秒自动刷新，可暂停、继续、重试解析。
- **章节浏览**：左侧章节目录（单元/章/节），右侧 PDF 页面截图或 Word 原文片段；保留章节之间的父子层级。
- **三套教学设计**：对当前章节生成探究式、任务驱动与合作学习、情境教学与问题链三套方案，自动轮询生成状态；生成期间避免重复提交。可查看完整设计、选定一套、导出单份或三套合集 Word。
- **教学设计可修改**：展开任一方案后点「编辑教学设计」，可修改标题、摘要、教学目标、重难点、教学准备、教学过程（支持增删环节）、板书、作业与评价。保存到本地后端，刷新后保留，Word 导出也使用修改后的内容。
- **网络典型案例**：生成的教学设计以网络典型案例为情境来源；本地模板按学科选择具体案例（例如数学的“外卖配送路线优化”、信息技术的“共享单车扫码开锁”“短视频推荐算法”），在线模型也按同样要求生成。
- **阅读与导出**：教学设计正文使用更大字号；界面不再显示教材引用，Word 导出也不再包含教材引用。
- **断点恢复**：浏览器会记住每本教材最近查看的章节，以及每个章节最近生成的教学设计；刷新页面、切换侧栏或稍后回到章节时，会自动恢复方案、已选定状态并可继续导出。
- **在线模型回退**：沿用平台的在线模型配置；未配置模型或调用失败时明确标注「本地教学策略模板生成」，不冒充在线 AI。

## 使用

1. 在 DeepSeek Harness 打开「教学设计」侧栏入口。
2. 进入「教材库」，点击「上传教材」。
3. 上传教材后进入解析状态页；解析完成后点击「查看章节」。
4. 在章节页点击「生成 3 套教学设计」，展开查看；需要时点「编辑教学设计」修改并保存。
5. 选定一套，并使用「导出这份 Word」「导出已选定」「导出三套」下载文档。

## 后端

工作台使用与 `teacher-design-platform` 相同的 FastAPI 后端。插件 Host 半片提供 `/teaching-design/api` 同源代理，解决浏览器跨域问题，并在后端未运行时尝试自动启动它：

- 默认从插件同级目录 `../teacher-design-platform/backend` 启动；
- 需要该目录下的 `.venv` Python 环境（Windows 为 `.venv/Scripts/python.exe`）；
- 如果后端已在 `http://127.0.0.1:8000` 运行，则直接复用，不会重复启动；
- 无法启动时，页面顶部会显示原因与重试入口。

可在 profile 的 `cordis.patch.yml` 中覆盖插件配置：

```yaml
- id: teaching-design-workbench
  name: '@local/dsh-teaching-design-workbench'
  config:
    backendUrl: http://127.0.0.1:8000
    autoStart: true
```

可选字段：`backendUrl`、`backendDir`、`pythonPath`、`autoStart`。插件停用时会结束由它启动的后端进程。

## 开发

源码为 TypeScript + React（宿主提供 React，不额外打包）：

- `index.js`：Host 半片，注册 API 代理与后端进程管理。
- `src/client.tsx`：侧栏入口、主面板、全局状态与 Toast。
- `src/LibraryView.tsx`、`UploadView.tsx`、`StatusView.tsx`、`ChaptersView.tsx`：四个工作台页面。
- `src/PlanEditor.tsx`：教学设计的编辑、校验与保存界面。
- `src/api.ts`、`src/types.ts`：后端接口与数据类型。
- `src/ui.tsx`、`src/styles.ts`：基础组件与主题化样式。
- `src/i18n.ts`：界面文案字典（中文为键，英文提供翻译）。
- `dist/client.js`：`window.__ModuleLoader__.load` 格式的构建产物。

构建命令（在本工作区根目录）：

```powershell
node .build/node_modules/typescript/bin/tsc -p teaching-design-workbench/tsconfig.json --noEmit
.build/node_modules/@esbuild/win32-x64/esbuild.exe teaching-design-workbench/src/client.tsx --bundle --format=iife --platform=browser --target=es2020 --jsx=transform --jsx-factory=React.createElement --jsx-fragment=React.Fragment --outfile=teaching-design-workbench/dist/client.js
```

## 限制

- 依赖 `teacher-design-platform` 的 Python 后端与本地数据，不内置后端或教材数据。
- 无账号登录，沿用本机 FastAPI 的本地信任模型。
- 仅在本机循环地址上运行。
