# 教学设计工作台（DeepSeek Harness 插件）

这是「教学设计工作台」的公开源码，包含插件本体和它依赖的本地 FastAPI 后端。原平台的 Vue 网页前端不在本仓库中；在 Harness 左侧栏打开的 React 页面就是工作台入口。

- `teaching-design-workbench/`：DeepSeek Harness 侧栏插件。Host 提供同源 API 代理，并在本地后端未运行时尝试启动它；Client 用 React 实现教材库、上传、解析状态和章节教学设计页面。
- `teacher-design-platform/backend/`：本地 FastAPI 后端源码与依赖清单。

插件完成教材上传、解析状态查看、章节浏览、三套教学设计生成、修改与保存、网络典型案例组织、选定和 Word 导出；教学设计正文支持更大字号，界面和 Word 导出不再显示教材引用。

## 快速开始

1. 在 `teacher-design-platform/backend` 下创建 Python 3.11+ 虚拟环境并安装依赖：

   ```powershell
   cd teacher-design-platform\backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

2. 可选：设置在线模型环境变量（未设置时会使用本地教学策略模板）：

   | 变量 | 说明 |
   |---|---|
   | `LLM_API_KEY` | 在线模型密钥；也兼容 `OPENAI_API_KEY`、`DEEPSEEK_API_KEY` |
   | `LLM_BASE_URL` | 默认 `https://api.deepseek.com/v1` |
   | `LLM_MODEL` | 默认 `deepseek-chat` |
   | `AI_LOCAL_FALLBACK` | 默认 `true`；无密钥或调用失败时回退本地模板 |

   后端直接读取进程环境变量，不会自动加载 `.env` 文件。插件自动启动后端时会继承 Harness 进程的环境变量，所以在线模型相关变量需要在启动 Harness 前设置。

3. 在 DeepSeek Harness 的插件页添加本仓库中的 `teaching-design-workbench` 目录，打开左侧栏「教学设计」。如果后端没有运行，插件会尝试自动启动 `teacher-design-platform/backend`，也可以手动启动：

   ```powershell
   cd teacher-design-platform\backend
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```

## 目录说明

| 路径 | 内容 |
|---|---|
| `teaching-design-workbench/` | DSH 插件清单、Host 代理、React 客户端源码、构建产物、图标与说明 |
| `teacher-design-platform/backend/app/` | FastAPI 后端源码 |
| `teacher-design-platform/backend/requirements.txt` | 后端 Python 依赖 |
| `teaching-design-workbench/README.md` | 插件功能、安装与开发说明 |

## 仓库范围与隐私

- 不包含 `backend/data/`、上传的教材、SQLite 数据库、`.venv`、个人配置和账号凭据。
- 首次启动后端时会在本地自动创建 `data` 目录和数据库。
- 只处理本人拥有或已获授权的教材。
- 本仓库是作业提交时整理的源码版本，不包含课程汇报页、个人报告或本地环境文件。
