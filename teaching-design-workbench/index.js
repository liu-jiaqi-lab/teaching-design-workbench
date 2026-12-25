import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'

const ROUTE_PREFIX = '/teaching-design/api'
const DEFAULT_BACKEND_URL = 'http://127.0.0.1:8000'
const ALLOWED_METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'])

function normalizeBackendUrl(raw) {
  return String(raw || DEFAULT_BACKEND_URL).replace(/\/+$/, '')
}

function pluginSiblingBackend() {
  const here = path.dirname(fileURLToPath(import.meta.url))
  return path.resolve(here, '..', 'teacher-design-platform', 'backend')
}

function defaultPythonPath(backendDir) {
  return process.platform === 'win32'
    ? path.join(backendDir, '.venv', 'Scripts', 'python.exe')
    : path.join(backendDir, '.venv', 'bin', 'python')
}

function sendJson(res, status, code, message) {
  const body = JSON.stringify({ detail: { code, message } })
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(body)
}

function upstreamUrl(backendUrl, requestPath, search) {
  const suffix = requestPath.slice(ROUTE_PREFIX.length) || '/'
  if (suffix.split('/').includes('..')) return null
  const base = new URL(backendUrl)
  const normalizedSuffix = suffix.startsWith('/') ? suffix : `/${suffix}`
  const allowedPrefix = `${base.pathname.replace(/\/+$/, '')}/api/v1`
  const target = new URL(`${allowedPrefix}${normalizedSuffix}${search}`, base.origin)
  if (target.pathname !== allowedPrefix && !target.pathname.startsWith(`${allowedPrefix}/`)) {
    return null
  }
  return target
}

async function readRequestBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined
  const chunks = []
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  return chunks.length ? Buffer.concat(chunks) : undefined
}

export const name = 'teaching-design-workbench'
export const inject = ['webServer']

export function apply(ctx, config = {}) {
  const backendUrl = normalizeBackendUrl(
    config.backendUrl || process.env.TEACHING_DESIGN_BACKEND_URL,
  )
  const backendDir = config.backendDir
    ? path.resolve(String(config.backendDir))
    : pluginSiblingBackend()
  const pythonPath = config.pythonPath
    ? String(config.pythonPath)
    : defaultPythonPath(backendDir)
  const autoStart = config.autoStart !== false
  const canStart =
    autoStart &&
    existsSync(path.join(backendDir, 'app', 'main.py')) &&
    existsSync(pythonPath)

  let starting = null
  let child = null

  async function healthy() {
    try {
      const response = await fetch(`${backendUrl}/api/v1/health`, {
        signal: AbortSignal.timeout(1800),
      })
      return response.ok
    } catch {
      return false
    }
  }

  function pythonArgs() {
    const port = new URL(backendUrl).port || '8000'
    return [
      '-m',
      'uvicorn',
      'app.main:app',
      '--host',
      '127.0.0.1',
      '--port',
      port,
    ]
  }

  function startBackend() {
    if (!canStart) return Promise.resolve(false)
    if (starting) return starting
    starting = (async () => {
      try {
        child = spawn(pythonPath, pythonArgs(), {
          cwd: backendDir,
          env: { ...process.env, PYTHONUNBUFFERED: '1' },
          stdio: 'ignore',
          windowsHide: true,
        })
        child.on('error', (error) => {
          console.error('[teaching-design-workbench] backend spawn failed', error)
          child = null
          starting = null
        })
        child.on('exit', () => {
          child = null
          starting = null
        })
      } catch {
        starting = null
        return false
      }
      for (let attempt = 0; attempt < 80; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 250))
        if (await healthy()) return true
        if (child && child.exitCode !== null) return false
      }
      return false
    })()
    return starting
  }

  async function ensureBackend() {
    if (await healthy()) return true
    return startBackend()
  }

  async function proxy(req, res) {
    let requestPath = '/'
    let search = ''
    try {
      const parsed = new URL(req.url || '/', 'http://dsh.local')
      requestPath = parsed.pathname
      search = parsed.search
    } catch {
      sendJson(res, 400, 'BAD_URL', '请求地址不合法')
      return
    }

    const target = upstreamUrl(backendUrl, requestPath, search)
    if (!target) {
      sendJson(res, 400, 'BAD_PATH', '不支持的工作台接口路径')
      return
    }
    if (!ALLOWED_METHODS.has(req.method || 'GET')) {
      sendJson(res, 405, 'METHOD_NOT_ALLOWED', '请求方法不受支持')
      return
    }

    const headers = new Headers()
    for (const name of [
      'accept',
      'accept-language',
      'authorization',
      'content-type',
      'if-none-match',
      'range',
    ]) {
      const value = req.headers[name]
      if (Array.isArray(value)) {
        for (const item of value) headers.append(name, item)
      } else if (value) {
        headers.set(name, value)
      }
    }

    let body
    try {
      body = await readRequestBody(req)
    } catch {
      sendJson(res, 400, 'BAD_BODY', '读取上传内容失败')
      return
    }

    let upstream
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        upstream = await fetch(target, {
          method: req.method,
          headers,
          body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
          redirect: 'manual',
          signal: AbortSignal.timeout(180000),
        })
        break
      } catch (error) {
        if (attempt === 0) {
          // Only connection failures prove the request was never delivered, so
          // mutating requests are never blindly replayed after a timeout.
          const causeCode = error?.cause?.code || error?.code
          const connectionFailed =
            causeCode === 'ECONNREFUSED' ||
            causeCode === 'ENOTFOUND' ||
            causeCode === 'EHOSTUNREACH' ||
            causeCode === 'UND_ERR_CONNECT_TIMEOUT'
          if (connectionFailed) {
            const started = await ensureBackend()
            if (started) continue
          }
        }
        console.error('[teaching-design-workbench] backend request failed', error)
        if (!res.headersSent) {
          sendJson(
            res,
            502,
            'TEACHING_DESIGN_BACKEND_UNAVAILABLE',
            '教学设计后端尚未运行。请先在 teacher-design-platform/backend 启动 FastAPI，或确认插件配置的 backendUrl 正确。',
          )
        } else {
          res.end()
        }
        return
      }
    }

    if (!upstream) {
      sendJson(res, 502, 'TEACHING_DESIGN_BACKEND_UNAVAILABLE', '无法连接教学设计后端')
      return
    }

    res.statusCode = upstream.status
    for (const name of [
      'cache-control',
      'content-disposition',
      'content-type',
      'etag',
      'last-modified',
    ]) {
      const value = upstream.headers.get(name)
      if (value) res.setHeader(name, value)
    }

    if (req.method === 'HEAD' || !upstream.body) {
      res.end()
      return
    }

    try {
      await pipeline(Readable.fromWeb(upstream.body), res)
    } catch (error) {
      if (!res.writableEnded) {
        console.error('[teaching-design-workbench] response stream failed', error)
        res.end()
      }
    }
  }

  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'prefix',
        path: ROUTE_PREFIX,
        handler: proxy,
      }),
    'teaching-design-workbench: /teaching-design/api proxy',
  )

  ctx.effect(
    () => () => {
      if (child && child.exitCode === null) {
        try {
          child.kill()
        } catch {
          // Process teardown is best-effort.
        }
      }
    },
    'teaching-design-workbench: backend process',
  )
}
