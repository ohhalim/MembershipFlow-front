import { spawn } from 'node:child_process'
import { createServer, request } from 'node:http'
import { resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { respond } from './fixtures.mjs'

export const MEMBER_COOKIE = 'mock_member=1'
const API_DELAY_MS = 60

function answerApi(req, res) {
  const url = new URL(req.url, 'http://localhost')
  const { status, body } = respond(url, (req.headers.cookie ?? '').includes(MEMBER_COOKIE))
  setTimeout(() => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
    res.end(JSON.stringify(body))
  }, API_DELAY_MS)
}

function forward(req, res, port) {
  const upstream = request(
    { host: '127.0.0.1', port, path: req.url, method: req.method, headers: req.headers },
    (answer) => {
      res.writeHead(answer.statusCode, answer.headers)
      answer.pipe(res)
    },
  )
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502)
    res.end()
  })
  req.pipe(upstream)
}

export async function startSite(appDir, port) {
  const appPort = port + 1
  const gate = createServer((req, res) => {
    if (/^\/(api|agent|oauth2)\//.test(req.url)) answerApi(req, res)
    else forward(req, res, appPort)
  })
  gate.keepAliveTimeout = 65_000
  await new Promise((done, fail) => gate.once('error', fail).listen(port, '127.0.0.1', done))

  const app = spawn(process.execPath, ['server.js'], {
    cwd: resolve(appDir),
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      HOSTNAME: '127.0.0.1',
      PORT: String(appPort),
      INTERNAL_API_URL: `http://127.0.0.1:${port}`,
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  })
  const origin = `http://127.0.0.1:${port}`
  const stop = () => {
    app.kill()
    gate.closeAllConnections()
    gate.close()
  }

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const ready = await fetch(`${origin}/login`).then((res) => res.ok, () => false)
    if (ready) return { origin, stop }
    await wait(100)
  }
  stop()
  throw new Error(`서버가 뜨지 않음: ${appDir}`)
}

if (process.argv[1] === import.meta.filename) {
  const { origin, stop } = await startSite(process.argv[2], Number(process.argv[3] ?? 3210))
  console.log(origin)
  process.on('SIGINT', () => {
    stop()
    process.exit(0)
  })
}
