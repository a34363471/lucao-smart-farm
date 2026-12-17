'use strict'
/* 一塊田一隻機器人：只在田裡工作，速度照真實情況，自己記錄、判斷要不要放水 */

const today = () => new Date().toLocaleDateString('sv')
const stamp = () => new Date().toLocaleString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })

/* ---------- 農民真正在意的：生長階段、今天要做什麼、這種作物會出什麼狀況 ---------- */
// 每一階段：[名稱, 播種/定植後第幾天開始, 適宜範圍, 一天的工作[時間, 事情, 誰做]]
// 誰做：R 機器人、S 感測與閥門（系統自動）、F 長輩或家人、C 代耕或收購的人
const STAGES = {
  rice: [
    ['插秧後', 0, { water: [1, 3], soil: [30, 45] }, [['06:00', '量水位，決定要不要進水', 'S'], ['06:30', '沿田埂找福壽螺和粉紅色卵塊', 'R'], ['07:00', '檢查進水口攔螺網有沒有破', 'R'], ['08:00', '撿螺、撿卵塊', 'F'], ['09:00', '缺株的地方補秧', 'F']]],
    ['分蘖期', 20, { water: [3, 5], soil: [30, 45] }, [['06:00', '量水位，維持淺水', 'S'], ['06:30', '巡田埂看雜草和稻飛蝨', 'R'], ['08:00', '追肥', 'F']]],
    ['孕穗抽穗', 55, { water: [5, 10], soil: [30, 45] }, [['06:00', '量水位，不能斷水', 'S'], ['06:30', '拍葉片看有沒有稻熱病', 'R'], ['10:00', '趕鳥、檢查鳥網', 'R']]],
    ['收割前', 90, { water: [0, 1], soil: [25, 40] }, [['06:00', '排水讓田土變硬', 'S'], ['07:00', '拍稻穗看轉黃程度', 'R'], ['09:00', '聯絡割稻機', 'F']]],
    ['收割後整地', 120, { water: [0, 0], soil: [15, 30] }, [['06:00', '量土壤濕度，確認鐵牛下得去', 'S'], ['06:30', '巡田：找石頭、水管等會卡住農機的東西', 'R'], ['08:00', '確認田裡沒人，派鐵牛整地', 'F'], ['09:00', '在田邊監看整地', 'R']]],
  ],
  corn: [
    ['幼苗期', 0, { soil: [20, 32] }, [['06:00', '量土壤濕度', 'S'], ['06:30', '看心葉有沒有秋行軍蟲', 'R'], ['08:00', '間苗、補植、除草', 'F']]],
    ['抽穗吐絲', 50, { soil: [25, 36] }, [['06:00', '量土壤濕度，缺水就灌（這時最怕缺水）', 'S'], ['06:30', '巡田看果穗和葉背有沒有蟲咬', 'R'], ['16:00', '再巡一次，拍照記錄', 'R'], ['17:00', '看紀錄決定要不要噴藥', 'F']]],
    ['採收前', 85, { soil: [18, 30] }, [['06:30', '巡田看有沒有倒伏', 'R'], ['08:00', '剝一穗確認飽滿度', 'F'], ['09:00', '聯絡收購商', 'F']]],
  ],
  melon: [
    ['定植', 0, { soil: [20, 28] }, [['06:00', '滴灌，檢查有沒有堵', 'S'], ['06:30', '巡棚膜有沒有被風掀開', 'R'], ['08:00', '補植弱苗', 'F']]],
    ['開花著果', 25, { soil: [20, 28] }, [['07:00', '掀棚通風、讓蜜蜂授粉', 'F'], ['07:30', '拍葉背看蚜蟲', 'R'], ['09:00', '疏果，一株留好的', 'F']]],
    ['膨大到採收', 50, { soil: [18, 24] }, [['06:00', '滴灌少量多次，避免裂果', 'S'], ['06:30', '巡田看白粉病和裂果', 'R'], ['08:00', '墊果、翻果', 'F'], ['15:00', '測甜度、聯絡出貨', 'F']]],
  ],
  watermelon: [
    ['整地準備', -60, { soil: [15, 30] }, [['06:30', '巡田看土乾濕，鐵牛下不下得去', 'R'], ['08:00', '訂西瓜苗、準備銀黑膜', 'F'], ['09:00', '找代耕整地、作畦', 'F']]],
    ['定植', 0, { soil: [20, 30] }, [['06:00', '量土壤濕度', 'S'], ['06:30', '巡銀黑膜和幼苗', 'R'], ['08:00', '引蔓、除草', 'F']]],
    ['開花著果', 30, { soil: [20, 30] }, [['06:00', '量土壤濕度', 'S'], ['06:30', '巡田拍花和小果、看蔓枯病', 'R'], ['08:00', '人工授粉、選果留瓜', 'F']]],
    ['膨大到採收', 55, { soil: [15, 24] }, [['06:00', '控水', 'S'], ['06:30', '巡野狗和鳥啄', 'R'], ['08:00', '瓜下墊草、翻瓜', 'F']]],
  ],
  okra: [
    ['幼苗期', 0, { soil: [22, 33] }, [['06:00', '量土壤濕度', 'S'], ['06:30', '看蚜蟲', 'R'], ['08:00', '間苗、除草', 'F']]],
    ['採收期', 45, { soil: [24, 36] }, [['05:30', '巡田拍果莢，標出今天該採的位置', 'R'], ['06:00', '量土壤濕度', 'S'], ['06:30', '採果莢（太慢會老掉）', 'F'], ['09:00', '分級裝箱', 'F'], ['10:00', '收購車來收', 'C']]],
    ['採收尾聲', 110, { soil: [24, 36] }, [['05:30', '巡田拍果莢，標出今天該採的位置', 'R'], ['06:00', '量土壤濕度', 'S'], ['08:00', '採果莢（天冷長得慢，量變少）', 'F'], ['10:00', '收購車來收', 'C'], ['15:00', '決定什麼時候拔株、換下一作', 'F']]],
  ],
}
// 播種／插秧／定植日：展示用的模擬紀錄（實際上線由農機或農民登記一次）
const PLANTED = { rice: '2026-07-28', corn: '2026-10-12', melon: '2026-10-05', watermelon: '2027-01-10', okra: '2026-08-20' }
const ageOf = (k) => Math.floor((Date.now() - new Date(PLANTED[k] + 'T00:00')) / 864e5) // 負數＝還沒種
const stageOf = (k) => STAGES[k].reduce((s, [, d], i) => (ageOf(k) >= d ? i : s), 0)
const fallow = (k) => !!demoFallow[k] || ageOf(k) < 0 || (k === 'rice' && STAGES.rice[stageOf('rice')][0] === '收割後整地')
const WHO = { R: '機器人', S: '系統自動', F: '長輩／家人', C: '收購商' }
const ISSUES = {
  rice: [['福壽螺', '降低水深到 1–2 公分，撿螺和卵塊，進水口加網。'], ['葉子被咬', '到現場看是稻縱捲葉蟲還是螺害，先拍照問農改場。'], ['鳥群吃穀', '檢查鳥網和驅鳥設施。']],
  corn: [['秋行軍蟲咬食', '看心葉蟲糞，及早依推薦藥劑處理。'], ['葉片捲曲缺水', '檢查土壤水分並灌水。'], ['倒伏', '排水，記錄面積，必要時申報災損。']],
  melon: [['裂果', '水分忽多忽少造成，改成滴灌少量多次。'], ['白粉病', '掀棚通風，摘除病葉。'], ['蚜蟲', '檢查葉背，先局部處理。']],
  watermelon: [['蔓枯病', '排水、清除病株，勿淋水在葉上。'], ['果實被啄咬', '加網、墊草蓋瓜。'], ['雜草蓋過蔓', '人工拔除或重新鋪膜。']],
  okra: [['果莢過熟', '今天就採，之後每天巡。'], ['葉蟬蚜蟲', '檢查葉背，清除嚴重葉片。'], ['葉片黃化', '看是否缺肥或積水。']],
}
const ANIMALS = [['野狗闖入', '遠端鳴笛驅離，通知鄰居看管。'], ['有人走進田裡', '確認身分；農機立即停車。']]

/* ---------- 狀態 ---------- */
const lsave = (k, v) => save('lc4-' + k, v), lload = (k, d) => load('lc4-' + k, d)
let records = lload('records', []), wmode = lload('wmode', {}), phi = lload('phi', {})
const STATS = lload('stats', { walked: 0, sprayM2: 0, handMin: 0, savedM2: 0 })
const SPEED = 0.5 // 公尺／秒，泥地上慢速巡田

const inPoly = (P, [x, y]) => P.reduce((c, [a, b], i) => { const [u, v] = P[(i + 1) % P.length]; return ((b > y) !== (v > y)) && x < (u - a) * (y - b) / (v - b) + a ? !c : c }, false)
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
function onEdge (P, p) { // 田埂上最接近 p 的點：[第幾邊, 點]
  let best = [0, P[0], Infinity]
  P.forEach((a, i) => {
    const b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1]
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)))
    const q = [a[0] + dx * t, a[1] + dy * t], d = dist(p, q)
    if (d < best[2]) best = [i, q, d]
  })
  return best
}
function ridgePath (P, from, to) { // 沿田埂走，挑短的方向
  const [i] = onEdge(P, from), [j, q] = onEdge(P, to), n = P.length
  const walk = (dir) => { const pts = []; let k = i; while (k !== j) { pts.push(P[dir > 0 ? (k + 1) % n : k]); k = (k + dir + n) % n } pts.push(q); return pts }
  const len = (pts) => pts.reduce((s, p, k) => s + dist(k ? pts[k - 1] : from, p), 0)
  const a = walk(1), b = walk(-1)
  return len(a) <= len(b) ? a : b
}

const robotSvg = '<svg viewBox="0 0 46 46"><rect x="5" y="25" width="8" height="17" rx="4" fill="#14301f"/><rect x="33" y="25" width="8" height="17" rx="4" fill="#14301f"/><rect x="11" y="24" width="24" height="16" rx="5" fill="#2f7048" stroke="#fff" stroke-width="2"/><path d="M36 26V6" stroke="#14301f" stroke-width="2.5"/><rect x="31" y="2" width="11" height="6" rx="2" fill="#14301f"/><rect x="11" y="8" width="21" height="17" rx="8" fill="#fff" stroke="#14301f" stroke-width="2"/><rect x="15" y="12" width="13" height="8" rx="4" fill="#14301f"/><circle cx="19" cy="16" r="1.6" fill="#8fe3ff"/><circle cx="24" cy="16" r="1.6" fill="#8fe3ff"/></svg>'
const robotIcon = () => L.divIcon({ className: '', iconSize: [40, 40], html: `<div class="robot">${robotSvg}</div>` })

/* 俯視跟隨鏡頭 */
const follow = L.map('follow', { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, zoomSnap: 0.25 }).setView(CROPS.rice.poly[0], 20)
L.tileLayer('https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/{z}/{y}/{x}', { maxZoom: 21, maxNativeZoom: 19 }).addTo(follow)
const followRing = L.circle(CROPS.rice.poly[0], { radius: 7, color: '#ffd978', weight: 2, fillOpacity: 0.12 }).addTo(follow)
const followBot = L.marker(CROPS.rice.poly[0], { icon: robotIcon() }).addTo(follow)

const BOTS = {}
KEYS.forEach((k, n) => {
  const c = CROPS[k], P = c.poly.map((p) => toM(L.latLng(p)))
  const ridge = inset(P, 0.6), home = ridge[0]
  BOTS[k] = { c, rest: 0, n: n + 1, P, ridge, home, pos: home, path: [], mode: 'idle', heading: 0, battery: 100, hold: 0, issues: [] }
  BOTS[k].marker = L.marker(toLL(home), { icon: robotIcon(), zIndexOffset: 900 }).addTo(map)
  BOTS[k].marker.on('click', () => { select(k); tab('patrol') })
  L.marker(toLL(home), { icon: L.divIcon({ className: 'dock', iconSize: [18, 18], html: '電' }), title: '充電點' }).addTo(map)
  Object.assign(c, STAGES[k][stageOf(k)][2]) // 系統依天數自己判斷階段，帶入適宜範圍
})
const bot = () => BOTS[cur.key]
let camKey = null
const camBot = () => BOTS[camKey || cur.key]
const rate = () => speedNow()

/* ---------- 紀錄：哪一塊田、什麼事、幾月幾日幾點幾分 ---------- */
function record (k, what, advice, level = 'info', pos) {
  const b = BOTS[k]
  records = [{ id: Date.now() + Math.random(), t: stamp(), k, field: `${b.c.village}${b.c.name}田`, what, advice, level, done: level === 'info', pos: pos && [toLL(pos).lat, toLL(pos).lng] }, ...records].slice(0, 3000)
  lsave('records', records); drawRecords()
  if (typeof voiceSay === 'function') voiceSay(level, what, advice)
}
const log = (s) => record(cur.key, s, '', 'info')
/* 紀錄會越來越多：先選月份、哪塊田、種類，再按日期收合；一次最多先列 60 筆 */
let recMore = 60, recPicked = false // 使用者自己選過月份才記住；沒選過就一直顯示最新的月份
const WEEK = '日一二三四五六'
const monthOf = (r) => r.t.slice(0, 7), dayOf = (r) => r.t.slice(0, 10)
function recOptions () {
  const months = [...new Set(records.map(monthOf))]
  const keep = $('#recMonth').value
  $('#recMonth').innerHTML = months.map((m) => `<option value="${m}">${m.slice(0, 4)} 年 ${+m.slice(5, 7)} 月（${records.filter((r) => monthOf(r) === m).length} 筆）</option>`).join('') + '<option value="all">全部月份</option>'
  $('#recMonth').value = recPicked && (keep === 'all' || months.includes(keep)) ? keep : months[0] || 'all'
  if (!$('#recField').options.length) $('#recField').innerHTML = '<option value="all">全部的田</option>' + KEYS.map((k) => `<option value="${k}">${CROPS[k].village}${CROPS[k].name}田</option>`).join('')
}
function drawRecords () {
  recOptions()
  const m = $('#recMonth').value, f = $('#recField').value, kind = $('#recKind').value
  const list = records.filter((r) => (m === 'all' || monthOf(r) === m) && (f === 'all' || r.k === f) &&
    (kind === 'all' || (kind === 'todo' ? r.level === 'alert' && !r.done : r.level === kind)))
  const todo = list.filter((r) => r.level === 'alert' && !r.done).length
  $('#recSum').textContent = list.length ? `共 ${list.length} 筆${todo ? `，其中 ${todo} 件還沒處理` : '，都處理好了'}` : ''
  const days = []
  list.slice(0, recMore).forEach((r) => { const d = dayOf(r); if (!days.length || days.at(-1).d !== d) days.push({ d, rows: [] }); days.at(-1).rows.push(r) })
  const li = (r) => `<li class="${r.level}${r.done ? ' ok' : ''}"><time>${esc(r.t.slice(11))}　${esc(r.field)}</time><b>${esc(r.what)}</b>${r.advice ? `<span>${esc(r.advice)}</span>` : ''}${r.level === 'alert' ? `<button data-id="${r.id}">${r.done ? '✓ 已處理' : '標記已處理'}</button>` : ''}</li>`
  $('#records').innerHTML = days.map(({ d, rows }, i) => {
    const dt = new Date(d.replace(/\//g, '-')), bad = rows.filter((r) => r.level === 'alert' && !r.done).length
    return `<details class="recday"${i === 0 ? ' open' : ''}><summary>${+d.slice(5, 7)} 月 ${+d.slice(8, 10)} 日（星期${WEEK[dt.getDay()] ?? ''}）<span>${rows.length} 筆${bad ? `・<em>${bad} 件待處理</em>` : ''}</span></summary><ul>${rows.map(li).join('')}</ul></details>`
  }).join('') + (list.length > recMore ? '<button id="recMoreBtn" class="big">再看更早的紀錄</button>' : '') || '<p class="status">這個條件下還沒有紀錄。</p>'
  $$('#records [data-id]').forEach((x) => (x.onclick = () => { const r = records.find((q) => String(q.id) === x.dataset.id); r.done = !r.done; lsave('records', records); drawRecords(); drawToday() }))
  if ($('#recMoreBtn')) $('#recMoreBtn').onclick = () => { recMore += 60; drawRecords() }
  const open = records.filter((r) => r.level === 'alert' && !r.done).length
  $('#badge').textContent = open || ''; $('#badge').hidden = !open
}
;['recMonth', 'recField', 'recKind'].forEach((id) => ($('#' + id).onchange = () => { recMore = 60; if (id === 'recMonth') recPicked = true; drawRecords() }))
$('#wipe').onclick = () => { if (confirm('清除所有紀錄？（上台前清掉練習資料用）')) { records = []; lsave('records', records); drawRecords(); drawToday() } }
$('#csv').onclick = () => {
  const q = (s) => `"${String(s).replace(/"/g, '""')}"`
  const csv = '﻿' + [['日期時間', '田區', '事件', '建議', '狀態'], ...records.map((r) => [r.t, r.field, r.what, r.advice, r.level === 'alert' ? (r.done ? '已處理' : '待處理') : '紀錄'])].map((row) => row.map(q).join(',')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `鹿草農務日誌_${today()}.csv`; a.click()
  URL.revokeObjectURL(a.href)
}

/* ---------- 移動 ---------- */
function setPath (b, pts, mode) { b.path = pts; b.mode = mode; b.hold = 0 }
function patrol (k = cur.key, quiet = false) {
  const b = BOTS[k]
  if (job && job.c === b.c) return
  let pts
  if (k === 'rice') pts = [...b.ridge.slice(1), b.ridge[0]] // 水田只走田埂，不下水
  else { const r = route(inset(b.P, 1.5), 7, 1); pts = r.legs.length ? [r.legs[0].a, ...r.legs.map((l) => l.b)] : b.ridge }
  setPath(b, pts, 'patrol')
  const len = pts.reduce((s, p, i) => s + dist(i ? pts[i - 1] : b.pos, p), 0)
  if (!quiet) record(k, `機器人開始巡田（約 ${Math.round(len)} 公尺，實際要 ${Math.ceil(len / SPEED / 60)} 分鐘）`, '', 'info')
  drawBot()
}
function goTo (latlng) {
  const b = bot()
  if (job) return toast('農機作業中，機器人在田邊監督。')
  const t = toM(latlng)
  if (!inPoly(b.P, t)) return toast('機器人只在這塊田裡工作。')
  setPath(b, b.c.key === 'rice' ? ridgePath(b.ridge, b.pos, t) : [t], 'goto'); drawBot()
}
function goHome (k, why) {
  const b = BOTS[k]
  setPath(b, k === 'rice' ? ridgePath(b.ridge, b.pos, b.home) : [b.home], 'return')
  record(k, `機器人回充電點${why ? '：' + why : ''}`, '', 'info')
}
function stopBot () { const b = bot(); b.path = []; b.mode = 'idle'; drawBot() }
function stopPatrol () { const b = cur && bot(); if (b && b.mode === 'patrol') stopBot() }
function supervise () { // 農機作業時：走到最近的田埂，面向田中央
  const b = bot(), [, q] = onEdge(b.ridge, b.pos)
  setPath(b, [q], 'watch')
}
$('#walk').onclick = () => (bot().mode === 'patrol' ? stopBot() : patrol())
$('#home').onclick = () => { goHome(cur.key); drawBot() }

// 方向鍵手動開
const KEYDIR = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
document.addEventListener('keydown', (e) => {
  const d = KEYDIR[e.key]
  if (!d || job || !cur || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return
  e.preventDefault()
  const b = bot(), t = [b.pos[0] + d[0] * 1.5, b.pos[1] + d[1] * 1.5]
  if (inPoly(b.P, t)) setPath(b, [t], 'manual')
})

/* ---------- 發現狀況 ---------- */
function place (name, advice, moving) {
  const b = bot()
  // 沿機器人接下來要走的路往前放，它走到就會發現
  if (!b.path.length) patrol()
  let p = b.pos, left = moving ? 12 : 14
  for (const q of b.path) {
    const d = dist(p, q)
    if (d >= left) { p = [p[0] + (q[0] - p[0]) * left / d, p[1] + (q[1] - p[1]) * left / d]; break }
    left -= d; p = q
  }
  const icon = L.divIcon({ className: 'unknown', iconSize: [24, 24], html: '?' })
  const issue = { name, advice, p, range: moving ? 15 : 7, moving, marker: L.marker(toLL(p), { icon }).addTo(map), mini: L.marker(toLL(p), { icon }).addTo(follow) }
  b.issues.push(issue)
  toast(`考題已放到田裡：${name}。等機器人走到附近自己發現。`)
}
function found (k, b, i) {
  b.issues = b.issues.filter((x) => x !== i)
  i.marker.setIcon(L.divIcon({ className: 'pin', iconSize: [18, 18] })).bindPopup(`<b>${esc(i.name)}</b><br>${esc(stamp())}<br>${esc(i.advice)}`)
  i.mini.remove()
  b.hold = 4 // 停下來拍照記錄
  record(k, `發現${i.name}`, i.advice, 'alert', i.p)
  if (i.moving && job && job.c === b.c) halt(`機器人偵測到${i.name}`)
  hint(`${b.c.name}田機器人發現：${i.name}`, true); setTimeout(() => hint(), 4500)
  if (cur.key === k) drawBot()
  drawToday()
}

/* ---------- 灌溉：機器人看感測值決定 ---------- */
const sim = lload('water', {}) // rice：水位公分；其他：放水後增加的土壤含水%
const WATER = {}
KEYS.forEach((k) => (WATER[k] = { min: 0, asked: false }))
if (sim.rice == null) sim.rice = 2
wl.rice = wl.rice || { v: sim.rice, t: '模擬感測' }
const rotationOk = () => $('#supply').checked
function level (k) { const w = wx?.[k]; return k === 'rice' ? sim.rice : w ? w.hourly.soil_moisture_3_to_9cm[nowIdx(w)] * 100 + (sim[k] || 0) : null }
const range = (k) => (k === 'rice' ? CROPS[k].water : CROPS[k].soil)
function decide (k) {
  const w = wx?.[k], v = level(k); if (!w || v == null) return
  const [lo, hi] = range(k), unit = k === 'rice' ? ' 公分' : '%', r = rain24(w), open = !!valves[k], name = k === 'rice' ? '水位' : '土壤含水'
  const mode = wmode[k] || 'ask'
  if (open) {
    const why = v >= (lo + hi) / 2 ? `${name}到 ${v.toFixed(1)}${unit}，夠了` : r > 5 ? `預估下雨 ${r.toFixed(0)} 公釐` : !rotationOk() ? '沒有輪到供水' : WATER[k].min > 90 ? '放水超過 90 分鐘，怕閥門或管線故障' : ''
    if (why && (mode !== 'manual' || IRR[k])) valve(k, false, `機器人自動關水：${why}`)
    return
  }
  const need = v < lo && r <= 5 && rotationOk()
  if (!need) { WATER[k].asked = false; return }
  if (mode === 'auto') valve(k, true, `機器人自動放水：${name} ${v.toFixed(1)}${unit}，低於 ${lo}${unit}，24 小時內雨量只有 ${r.toFixed(0)} 公釐`)
  else if (mode === 'ask' && !WATER[k].asked) { WATER[k].asked = true; record(k, `建議放水（${name} ${v.toFixed(1)}${unit}）`, '等你按「開始澆水」。', 'info') }
}
function valve (k, on, reason) {
  if (!!valves[k] === on) return
  valves[k] = on; WATER[k].min = 0; WATER[k].asked = false
  waterLayer[k]?.remove()
  if (on) waterLayer[k] = L.polygon(CROPS[k].poly, { color: '#6fd0ff', weight: 5, dashArray: '10 8', fillColor: '#3aa8e0', fillOpacity: 0.3, className: 'water', interactive: false }).addTo(map)
  record(k, reason, '', 'info')
  if (cur.key === k) drawSense()
}
function drawWater () {
  const k = cur.key, v = level(k), [lo, hi] = range(k), unit = k === 'rice' ? ' 公分' : '%', w = wx?.[k]
  $('#wmode').value = wmode[k] || 'ask'
  $('#wstate').textContent = v == null ? '等待感測資料…' : `${k === 'rice' ? '水位（模擬感測）' : '土壤含水（推估）'} ${v.toFixed(1)}${unit}，這個階段要 ${lo}–${hi}${unit}`
  $('#ask').hidden = !((wmode[k] || 'ask') === 'ask' && !valves[k] && w && v < lo && rain24(w) <= 5 && rotationOk())
}
$('#wmode').onchange = () => { wmode[cur.key] = $('#wmode').value; lsave('wmode', wmode); WATER[cur.key].asked = false; drawWater() }
$('#supply').onchange = () => drawWater()
$('#yes').onclick = () => valve(cur.key, true, '你同意機器人的建議，開始放水')

/* ---------- 今天要做的事、天氣警報、安全採收期 ---------- */
function warnings (w) {
  const d = w.daily, out = []
  for (let i = 1; i <= 3; i++) {
    const day = `${+d.time[i].slice(5, 7)}/${+d.time[i].slice(8)}`
    if (d.precipitation_sum[i] >= 50) out.push(`${day} 預估大雨 ${d.precipitation_sum[i].toFixed(0)} 公釐：先清排水溝`)
    if (d.temperature_2m_min[i] <= 12) out.push(`${day} 低溫 ${d.temperature_2m_min[i].toFixed(0)} 度：防寒`)
    if (d.temperature_2m_max[i] >= 35) out.push(`${day} 高溫 ${d.temperature_2m_max[i].toFixed(0)} 度：避開中午下田`)
    if (d.wind_gusts_10m_max[i] >= 17) out.push(`${day} 陣風 ${d.wind_gusts_10m_max[i].toFixed(0)} 公尺／秒：加固棚架`)
  }
  return out
}
function brain (k) { // 機器人現在手上的情報和它的決定
  const w = wx?.[k]; if (!w) return ['<li>等待感測資料…</li>', '']
  const v = level(k), [lo, hi] = range(k), rain = rain24(w), wind = w.current.wind_speed_10m, rice = k === 'rice'
  const info = [[rice && !fallow(k) ? '水位' : '土壤含水', `${fallow(k) ? soilNow(w).toFixed(0) + '%' : v.toFixed(1) + (rice ? ' 公分' : '%')}`], ['氣溫', `${w.current.temperature_2m.toFixed(0)}°C`], ['風速', `${wind.toFixed(1)} m/s`], ['24 小時雨量', `${rain.toFixed(0)} mm`]]
  const mode = wmode[k] || 'ask'
  const water = fallow(k) ? '整地期，不放水。' : valves[k] ? '水正在放，夠了我會關。' : v >= lo ? '水夠，不用放。' : rain > 5 ? '偏乾，但快下雨了，先不放。' : !rotationOk() ? '偏乾，還沒輪到供水，等輪到再放。' : mode === 'auto' ? '偏乾，我來放水。' : mode === 'ask' ? '偏乾，建議放水，等你同意。' : '偏乾，你設定只手動，請你決定。'
  const spray = fallow(k) ? '' : wind > WIND ? ' 風太大，今天不噴藥。' : ''
  return [info.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''), water + spray]
}
function drawToday () {
  if (!cur) return
  const k = cur.key, si = stageOf(k), w = wx?.[k], open = records.filter((r) => r.k === k && r.level === 'alert' && !r.done)
  const verb = k === 'rice' ? '插秧' : k === 'corn' || k === 'okra' ? '播種' : '定植'
  $('#stageBox').innerHTML = `<b>${demoFallow[k] && !STAGES[k].some((x) => x[0] === '收割後整地') ? '演示：假設已收成，整地中' : STAGES[k][si][0]}</b><span>${ageOf(k) < 0 ? `預定${verb}日 ${PLANTED[k].slice(5).replace('-', '/')}，還有 ${-ageOf(k)} 天` : `${verb}日 ${PLANTED[k].slice(5).replace('-', '/')}（示範紀錄），今天第 ${ageOf(k)} 天`}</span><ol>${STAGES[k].map(([n], i) => `<li class="${i < si ? 'past' : i === si ? 'now' : ''}">${n}</li>`).join('')}</ol>`
  const [info, say] = brain(k)
  $('#brain').innerHTML = info; $('#brainSay').textContent = say
  const warn = w ? warnings(w) : []
  $('#warns').innerHTML = [...warn.map((t) => `<li class="alert">${t}</li>`), ...open.map((r) => `<li class="alert">機器人發現${esc(r.what.replace('發現', ''))}（${esc(r.t.slice(5))}）待處理</li>`)].join('') || '<li>未來三天沒有天氣警報，也沒有待處理的異常。</li>'
  const left = phi[k] ? Math.ceil((phi[k].until - Date.now()) / 864e5) : 0
  $('#phiWrap').hidden = fallow(k)
  $('#phi').className = 'advice' + (left > 0 ? ' warnbg' : '')
  $('#phi').innerHTML = left > 0 ? `<b>還有 ${left} 天不能採收</b>${esc(phi[k].t)} 噴過藥，安全採收期 ${phi[k].days} 天。` : (/採收/.test(STAGES[k][si][0]) ? '<b>可以採收</b>目前沒有還在安全採收期內的噴藥紀錄。' : '<b>目前沒有噴藥限制</b>還沒到採收的時候；噴藥後系統會自己算要等幾天。')
  const now = new Date().toTimeString().slice(0, 5)
  $('#tasks').innerHTML = STAGES[k][si][3].map(([t, what, who]) => {
    const auto = who === 'R' || who === 'S', due = now >= t
    const state = auto ? (due ? '已完成' : '時間到自己做') : (due ? '已通知' : '到時通知')
    return `<li class="who${who}${due ? ' due' : ''}"><time>${t}</time><span><b>${WHO[who]}</b>${what}</span><em>${state}</em></li>`
  }).join('')
}
let todayAt = ''
setInterval(() => { const m = new Date().toTimeString().slice(0, 5) + cur?.key; if (m !== todayAt) { todayAt = m; drawToday() } else if (cur) { const [info, say] = brain(cur.key); $('#brain').innerHTML = info; $('#brainSay').textContent = say } }, 2000)

/* ---------- 感測器：幾支、在哪、量什麼、數字哪來 ---------- */
const sensorLayer = L.layerGroup().addTo(map)
function sensors (k) {
  const b = BOTS[k], P = b.P, In = inset(P, 4)
  const mid = [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length]
  const edge = [(In[3][0] + In[0][0]) / 2, (In[3][1] + In[0][1]) / 2]
  const at = (p, what) => `${dirName(bearing(mid, p))}${what}`
  const w = wx?.[k], i = w ? nowIdx(w) : 0
  const soil = w ? `含水 ${soilNow2(k).toFixed(1)}%・土溫 ${w.hourly.soil_temperature_6cm[i].toFixed(1)}°` : '讀取中'
  const air = w ? `${w.current.temperature_2m.toFixed(1)}°・濕度 ${w.current.relative_humidity_2m}%・風 ${w.current.wind_speed_10m.toFixed(1)} m/s` : '讀取中'
  const rice = k === 'rice'
  return [
    ['土1', '土壤濕度＋土溫桿', In[0], at(In[0], '角'), soil, '區域天氣模型推估'],
    ['土2', '土壤濕度＋土溫桿', In[2], at(In[2], '角'), soil, '區域天氣模型推估'],
    ['氣', '氣象桿（溫濕度、風、雨量）', In[1], at(In[1], '角'), air, '氣象預報'],
    rice ? ['水', '水位計＋進水閘門', edge, at(edge, '側進水口'), fallow(k) ? '整地期，田裡沒放水' : `水位 ${sim.rice.toFixed(1)} 公分・閘門${valves[k] ? '開' : '關'}`, '模擬'] : ['閥', '滴灌電磁閥', edge, at(edge, '側水源'), valves[k] ? '開啟中' : '關閉', '模擬'],
  ]
}
const soilNow2 = (k) => wx[k].hourly.soil_moisture_3_to_9cm[nowIdx(wx[k])] * 100 + (k === 'rice' ? 0 : sim[k] || 0)
function sensorList () {
  if (!cur) return
  const list = sensors(cur.key), n = String(BOTS[cur.key].n)
  sensorLayer.clearLayers()
  list.forEach(([id, what, p, where, v]) => L.marker(toLL(p), { icon: L.divIcon({ className: 'sn', iconSize: [30, 20], html: id }) }).bindTooltip(`${n}-${id}　${what}<br>${v}`, { direction: 'top' }).on('click', () => tab('sense')).addTo(sensorLayer))
  $('#snCount').textContent = `這塊田 ${list.length} 個感測／控制點，全鄉展示區共 ${KEYS.length * list.length} 個（預定裝設，實體尚未接上）`
  $('#sensors').innerHTML = list.map(([id, what, p, where, v, src]) => { const ll = toLL(p); return `<li><button data-ll="${ll.lat},${ll.lng}">${n}-${id}</button><div><b>${what}</b><span>${cur.village}${cur.name}田${where}（${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)}）</span><span><strong>${v}</strong>　來源：${src}</span></div></li>` }).join('')
  $$('#sensors button').forEach((x) => (x.onclick = () => map.flyTo(x.dataset.ll.split(',').map(Number), 20, { duration: 1 })))
}

// 噴藥完成 → 自動起算安全採收期
const finishJob = finish
finish = function (ok) {
  const spray = job && ok && mk === 'drone', till = job && ok && mk === 'tractor', plant = job && ok && mk === 'planter', k = job?.c.key
  const m2 = job ? job.m2 * Math.min(1, job.done / job.total) : 0
  finishJob(ok)
  if (k) BOTS[k].mode = 'idle'
  if (spray) {
    const days = +$('#phiDays').value || 0
    phi[k] = { t: stamp(), days, until: Date.now() + days * 864e5 }; lsave('phi', phi)
    STATS.sprayM2 += m2; STATS.handMin += m2 / (1.5 * 0.5) / 60
    record(k, `噴藥完成，安全採收期 ${days} 天`, '天數請依藥瓶標示填寫。', 'info'); drawToday()
  }
  if (till && fallow(k)) { tilled[k] = true; record(k, '整地完成（鐵牛 GPS 自動駕駛，模擬）', '可以接著插秧。', 'info') }
  if (plant) {
    PLANTED[k] = new Date().toLocaleDateString('sv'); tilled[k] = false
    Object.assign(CROPS[k], STAGES[k][stageOf(k)][2])
    record(k, '插秧完成（插秧機 GPS 直線插秧，模擬）', '系統自動把這塊田的階段改成「插秧後」。', 'info'); drawToday(); drawSense()
  }
}

/* ---------- 畫面 ---------- */
let camera = 'follow', svUrl = '', svAt = 0, svFrom = null
/* 機器人巡田視角：Google 街景只有在路上，所以取「田邊離機器人最近的那一點」的街景，鏡頭轉向機器人。
   機器人走超過 15 公尺就換一張；新的那張在背後載好才換上，畫面不會閃白。左下小地圖標出機器人在哪、從哪裡看。 */
const svMini = L.map('svMini', { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, zoomSnap: 0.25 }).setView(CROPS.rice.poly[0], 18)
L.tileLayer('https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/{z}/{y}/{x}', { maxZoom: 20, maxNativeZoom: 19 }).addTo(svMini)
const svField = L.polygon(CROPS.rice.poly, { color: '#ffd978', weight: 2, fill: false }).addTo(svMini)
const svLine = L.polyline([], { color: '#fff', weight: 2, dashArray: '4 4' }).addTo(svMini)
const svCam = L.circleMarker(CROPS.rice.poly[0], { radius: 6, color: '#fff', weight: 2, fillColor: '#2f7fb0', fillOpacity: 1 }).addTo(svMini)
const svBot = L.circleMarker(CROPS.rice.poly[0], { radius: 7, color: '#fff', weight: 2, fillColor: '#2f7048', fillOpacity: 1 }).addTo(svMini)
function edgePoint (P, q) { // 多邊形邊上離 q 最近的點（公尺座標）
  let best = null, bd = Infinity
  P.forEach((a, i) => {
    const b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)), p = [a[0] + t * dx, a[1] + t * dy], d = dist(p, q)
    if (d < bd) { bd = d; best = p }
  })
  return best
}
function setCamera (m) {
  camera = m
  $('#followwrap').hidden = m !== 'follow'; $('#svwrap').hidden = m !== 'street'
  $$('[data-cam]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.cam === m))
  $('#camNote').textContent = m === 'follow' ? '跟著機器人的俯視畫面（空照圖，非即時）；黃圈是鏡頭看得到的範圍。' : '模擬機器人看到的畫面：用田邊離機器人最近的 Google 街景代替（非即時），機器人走到哪就換到哪；可以拖曳轉頭。'
  if (m === 'follow') follow.invalidateSize(); else { svMini.invalidateSize(); street(true) }
}
$$('[data-cam]').forEach((x) => (x.onclick = () => setCamera(x.dataset.cam)))
function street (force) {
  if (camera !== 'street') return
  const b = camBot(), e = edgePoint(b.P, b.pos)
  svField.setLatLngs(b.c.poly); svBot.setLatLng(toLL(b.pos)); svCam.setLatLng(toLL(e)); svLine.setLatLngs([toLL(e), toLL(b.pos)])
  svMini.setView(toLL(b.pos), 18, { animate: false })
  $('#svTag').textContent = `${b.n} 號機器人・${b.c.name}田・${MODE[b.mode]}`
  const moved = !svFrom || svFrom.n !== b.n || dist(svFrom.p, e) > 15
  if (!force && (!moved || performance.now() - svAt < 8000)) return
  const p = toLL(e), url = `https://maps.google.com/maps?layer=c&cbll=${p.lat.toFixed(6)},${p.lng.toFixed(6)}&cbp=12,${Math.round(bearing(e, b.pos))},0,0,0&hl=zh-TW&output=svembed`
  if (url === svUrl) return
  svUrl = url; svAt = performance.now(); svFrom = { n: b.n, p: e }
  const back = $('.svf:not(.on)'), front = $('.svf.on')
  back.onload = () => { if (back.src !== url) return; back.classList.add('on'); front.classList.remove('on') }
  back.src = url
}
const MODE = { idle: '待命', patrol: '巡田中', goto: '前往指定位置', manual: '手動操作', return: '回充電中', charge: '充電中', watch: '監督農機' }
function drawBot () {
  const v = camBot()
  $('#rvName').textContent = `${v.n} 號機器人・${v.c.name}田`
  $('#rvState').textContent = MODE[v.mode]
  const b = bot()
  $('#walk').textContent = b.mode === 'patrol' ? '停止巡田' : '開始巡田'
  $('#walk').disabled = !!job
  const left = b.path.reduce((s, p, i) => s + dist(i ? b.path[i - 1] : b.pos, p), 0)
  $('#botInfo').innerHTML = [['電量（模擬）', `${Math.round(b.battery)}%`], ['走路速度', `${SPEED} 公尺／秒`], ['還要走', left > 0.5 ? `${Math.round(left)} 公尺・${Math.ceil(left / SPEED / 60)} 分` : '—']].map(([a, v]) => `<div><dt>${a}</dt><dd>${v}</dd></div>`).join('')
}
function showRobot () {
  sensorList()
  follow.setView(toLL(camBot().pos), 19.25, { animate: false })
  drawBot(); drawIssuesButtons(); drawRecords(); drawToday(); drawWater(); street(true)
}
function drawIssuesButtons () {
  if (!$('#quiz')) return // 「出考題」已拿掉；展示時直接放狀況
  $('#quiz').innerHTML = [...ISSUES[cur.key], ...ANIMALS].map(([n], i) => `<button data-q="${i}">${n}</button>`).join('')
  $$('#quiz button').forEach((x) => (x.onclick = () => { const i = +x.dataset.q, list = [...ISSUES[cur.key], ...ANIMALS]; place(list[i][0], list[i][1], i >= ISSUES[cur.key].length) }))
}
function big (on) { $('#rv').classList.toggle('large', on); $('#rvBig').textContent = on ? '縮小' : '放大'; setTimeout(() => follow.invalidateSize(), 300) }
$('#rvBig').onclick = () => big(!$('#rv').classList.contains('large'))

/* ---------- 每一格時間 ---------- */
let last = performance.now(), slow = 0
function step (now) {
  const real = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now
  const dt = real * rate() // 模擬秒數
  for (const k of KEYS) {
    const b = BOTS[k]
    if (b.hold > 0) b.hold -= real
    else if (b.path.length) {
      const before = b.pos
      let go = SPEED * dt
      while (go > 0 && b.path.length) {
        const t = b.path[0], d = dist(b.pos, t)
        if (d > 0.01) b.heading = bearing(b.pos, t)
        if (d <= go) { b.pos = t; b.path.shift(); go -= d } else { b.pos = [b.pos[0] + (t[0] - b.pos[0]) * go / d, b.pos[1] + (t[1] - b.pos[1]) * go / d]; go = 0 }
      }
      STATS.walked += dist(before, b.pos)
      b.battery = Math.max(0, b.battery - dt / 144) // 約可走 4 小時
      b.marker.setLatLng(toLL(b.pos))
      if (!b.path.length) {
        b.rest = performance.now()
        if (b.mode === 'patrol') record(k, '巡田完成一圈', '', 'info')
        b.mode = b.mode === 'return' ? 'charge' : b.mode === 'watch' ? 'watch' : 'idle'
        if (camBot() === b) { drawBot(); street(true) }
      }
    }
    if (b.mode === 'charge') { b.battery = Math.min(100, b.battery + dt / 54); if (b.battery >= 100) b.mode = 'idle' }
    if (b.battery < 20 && b.mode !== 'return' && b.mode !== 'charge') goHome(k, '電量低於 20%')
    const i = b.issues.find((x) => dist(x.p, b.pos) <= x.range)
    if (i) found(k, b, i)
    if (valves[k]) {
      const bst = 1
      WATER[k].min += dt / 60 * bst
      sim[k] = (sim[k] || 0) + dt / 60 / (k === 'rice' ? 10 : 5) * bst // 模擬：進水後慢慢上升
      if (k === 'rice') wl.rice = { v: +sim.rice.toFixed(1), t: '模擬感測' }
    }
  }
  if (cur && now - slow > 500) {
    slow = now
    const b = camBot(), p = toLL(b.pos)
    if (camera === 'follow') { follow.setView(p, follow.getZoom(), { animate: false }); followBot.setLatLng(p); followRing.setLatLng(p); $('#follow').style.transform = `translate(-50%,-50%) rotate(${-b.heading}deg)` }
    drawBot(); drawWater()
    KEYS.forEach(decide)
    for (const k of KEYS) if (BOTS[k].mode === 'idle' && !job && !demo && performance.now() - BOTS[k].rest > 60000) patrol(k, true) // 休息一分鐘後自己再巡
    lsave('water', sim)
    street(false)
  }
  requestAnimationFrame(step)
}
$('#wlSave').onclick = () => {
  const v = $('#wl').value
  if (v === '') return $('#wl').focus()
  sim.rice = +v; wl.rice = { v: +v, t: stamp() }; $('#wl').value = ''
  record('rice', `人工量水位 ${+v} 公分`, '', 'info'); drawSense()
}

select('rice', false); preview.clearLayers(); setCamera('follow')
KEYS.forEach((k) => patrol(k, true)) // 一打開，五台機器人就自己開始巡
drawBot(); requestAnimationFrame(step); getWx()
