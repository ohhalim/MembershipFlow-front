import { mkdirSync, writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from '@playwright/test'
import { startSite } from './server.mjs'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    rounds: { type: 'string', default: '5' },
    pages: { type: 'string', default: '/home,/courses/28,/ranking,/login,/pricing' },
    member: { type: 'boolean', default: false },
    desktop: { type: 'boolean', default: false },
    requests: { type: 'boolean', default: false },
    port: { type: 'string', default: '3210' },
    out: { type: 'string' },
  },
})

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
const DESKTOP = { viewport: { width: 1280, height: 800 } }
const SLOW_4G = { offline: false, latency: 562.5, downloadThroughput: (1474.56 * 1024) / 8, uploadThroughput: (675 * 1024) / 8 }
const CPU_SLOWDOWN = 4
const QUIET_MS = 2500
const MAX_WAIT_MS = 60_000

function observe() {
  const seen = { lcp: 0, lcpElement: '', cls: 0, shifts: [], fcp: 0, longTasks: [] }
  window.__seen = seen
  const label = (node) => {
    const element = node?.nodeType === 1 ? node : node?.parentElement
    if (!element) return '(없음)'
    return `${element.tagName.toLowerCase()} "${(element.textContent ?? '').trim().slice(0, 24)}"`
  }
  const watch = (type, handle) =>
    new PerformanceObserver((list) => list.getEntries().forEach(handle)).observe({ type, buffered: true })
  watch('largest-contentful-paint', (entry) => {
    seen.lcp = entry.startTime
    seen.lcpElement = label(entry.element)
  })
  watch('paint', (entry) => {
    if (entry.name === 'first-contentful-paint') seen.fcp = entry.startTime
  })
  watch('longtask', (entry) => seen.longTasks.push([entry.startTime, entry.duration]))
  watch('layout-shift', (entry) => {
    if (entry.hadRecentInput) return
    seen.cls += entry.value
    seen.shifts.push({ at: Math.round(entry.startTime), value: entry.value, moved: entry.sources.map((source) => label(source.node)) })
  })
}

async function visit(browser, origin, path) {
  const context = await browser.newContext(values.desktop ? DESKTOP : PHONE)
  if (values.member) await context.addCookies([{ name: 'mock_member', value: '1', url: origin }])
  const page = await context.newPage()
  await page.addInitScript(observe)
  if (values.member) await page.addInitScript(() => localStorage.setItem('mf-member', '1'))
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', SLOW_4G)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN })

  const requests = new Map()
  let lastActivity = Date.now()
  cdp.on('Network.requestWillBeSent', ({ requestId, request, type }) => {
    lastActivity = Date.now()
    requests.set(requestId, { url: request.url.replace(origin, ''), type, bytes: 0, open: true })
  })
  const settle = ({ requestId, encodedDataLength = 0 }) => {
    lastActivity = Date.now()
    const entry = requests.get(requestId)
    if (entry) Object.assign(entry, { bytes: encodedDataLength, open: false })
  }
  cdp.on('Network.responseReceived', ({ requestId, response }) => {
    const entry = requests.get(requestId)
    if (entry && response.status >= 400) Object.assign(entry, { bytes: response.encodedDataLength, open: false })
  })
  cdp.on('Network.loadingFinished', settle)
  cdp.on('Network.loadingFailed', settle)

  const started = Date.now()
  await page.goto(origin + path, { waitUntil: 'load', timeout: MAX_WAIT_MS })
  for (;;) {
    const open = [...requests.values()].some((entry) => entry.open && entry.type !== 'WebSocket')
    if (!open && Date.now() - lastActivity > QUIET_MS) break
    if (Date.now() - started > MAX_WAIT_MS) break
    await page.waitForTimeout(100)
  }
  const seen = await page.evaluate(() => window.__seen)
  await context.close()

  const all = [...requests.values()]
  const bytes = (match) => all.filter(match).reduce((sum, entry) => sum + entry.bytes, 0)
  return {
    lcp: seen.lcp,
    fcp: seen.fcp,
    cls: seen.cls,
    tbt: seen.longTasks.filter(([start]) => start >= seen.fcp).reduce((sum, [, duration]) => sum + duration - 50, 0),
    jsBytes: bytes((entry) => entry.type === 'Script'),
    fontBytes: bytes((entry) => entry.type === 'Font'),
    totalBytes: bytes(() => true),
    requests: all.length,
    apiRequests: all.filter((entry) => entry.url.startsWith('/api/')).length,
    prefetches: all.filter((entry) => entry.url.includes('_rsc=')).length,
    lcpElement: seen.lcpElement,
    shifts: seen.shifts,
    ...(values.requests && { urls: all.map(({ url, type, bytes: size }) => `${type} ${size} ${url}`) }),
  }
}

const METRICS = ['lcp', 'fcp', 'cls', 'tbt', 'jsBytes', 'fontBytes', 'totalBytes', 'requests', 'apiRequests', 'prefetches']

function spread(numbers) {
  const sorted = [...numbers].sort((a, b) => a - b)
  return { median: sorted[Math.floor(sorted.length / 2)], min: sorted[0], max: sorted[sorted.length - 1] }
}

const variants = positionals.map((item) => {
  const [name, dir] = item.split('=')
  return { name, dir }
})
if (variants.length === 0) throw new Error('사용법: node measure.mjs 이름=빌드폴더 [이름=빌드폴더]')

const browser = await chromium.launch({ channel: 'chrome' })
const sites = []
const runs = []
const loads = []
try {
  for (const [index, { name, dir }] of variants.entries()) {
    sites.push({ name, ...(await startSite(dir, Number(values.port) + index * 10)) })
  }
  const pages = values.pages.split(',')
  for (const { origin } of sites) for (const path of pages) await fetch(origin + path)

  for (let round = 1; round <= Number(values.rounds); round += 1) {
    loads.push(loadavg().map((value) => Number(value.toFixed(1))))
    for (const path of pages) {
      const order = round % 2 === 1 ? sites : [...sites].reverse()
      for (const { name, origin } of order) runs.push({ round, path, name, ...(await visit(browser, origin, path)) })
    }
    console.error(`${round}회 완료, 부하 ${loads.at(-1).join(' ')}`)
  }
} finally {
  await browser.close()
  sites.forEach(({ stop }) => stop())
}

const summary = {}
for (const run of runs) {
  const key = `${run.path} ${run.name}`
  if (summary[key]) continue
  const same = runs.filter(({ path, name }) => path === run.path && name === run.name)
  summary[key] = Object.fromEntries(METRICS.map((metric) => [metric, spread(same.map((item) => item[metric]))]))
}

const show = (metric, value) => {
  if (metric === 'cls') return value.toFixed(3)
  if (metric.endsWith('Bytes')) return `${(value / 1024).toFixed(1)}KB`
  return String(Math.round(value))
}
console.log(`| 화면 | 빌드 | ${METRICS.join(' | ')} |`)
console.log(`|---|---|${METRICS.map(() => '---').join('|')}|`)
for (const [key, metrics] of Object.entries(summary)) {
  const cells = METRICS.map((metric) => {
    const { median, min, max } = metrics[metric]
    return min === max ? show(metric, median) : `${show(metric, median)} (${show(metric, min)}~${show(metric, max)})`
  })
  console.log(`| ${key.replace(' ', ' | ')} | ${cells.join(' | ')} |`)
}

if (values.out) {
  mkdirSync(dirname(values.out), { recursive: true })
  const condition = {
    chrome: browser.version(),
    screen: values.desktop ? DESKTOP : PHONE,
    network: SLOW_4G,
    cpuSlowdown: CPU_SLOWDOWN,
    member: values.member,
    loads,
  }
  writeFileSync(values.out, JSON.stringify({ condition, summary, runs }, null, 1))
}
