'use strict'
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)]
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const W = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/'

/* ---------- 五塊田（村界以國土測繪中心查詢確認；田界照空照圖上看得到的田埂、水路、道路邊線描繪（2026-12 重描）） ---------- */
const CROPS = {
  rice: {
    name: '稻米', village: '光潭村', soil: [30, 45], temp: [20, 33], machines: ['drone', 'planter', 'tractor'],
    photo: W + '7/7f/Taiwan_2009_HuaLien_Rice_Paddy_at_Foot_of_Mountain_FRD_6130_Book_Back_Cover.jpg/960px-Taiwan_2009_HuaLien_Rice_Paddy_at_Foot_of_Mountain_FRD_6130_Book_Back_Cover.jpg', credit: 'Fred Hsu，CC BY-SA 3.0（花蓮）',
    watch: ['田間水位：分蘖期保持淺水，收割前要排乾', '高濕又悶熱時注意稻熱病、飛蝨', '風大時不噴藥，避免飄到隔壁瓜田'],
    poly: [[23.374422, 120.27866], [23.375218, 120.279091], [23.374997, 120.279423], [23.374213, 120.278975]],
    road: [[23.375646, 120.279114], [23.375187, 120.279812]],
  },
  corn: {
    name: '玉米', village: '碧潭村', soil: [22, 35], temp: [18, 32], machines: ['drone', 'tractor'],
    photo: W + 'b/b6/D%C3%BClmen%2C_Hausd%C3%BClmen%2C_Maisfeld_am_Sythener_Hellweg_--_2021_--_1835.jpg/960px-D%C3%BClmen%2C_Hausd%C3%BClmen%2C_Maisfeld_am_Sythener_Hellweg_--_2021_--_1835.jpg', credit: 'Dietmar Rabich，CC BY-SA 4.0',
    watch: ['抽穗吐絲期最怕缺水', '葉片背面與心葉注意秋行軍蟲啃食', '強風後巡一次，看有沒有倒伏'],
    poly: [[23.386423, 120.295275], [23.386395, 120.295898], [23.385333, 120.295784], [23.385389, 120.295174]],
    road: [[23.385387, 120.294173], [23.386433, 120.294264], [23.386594, 120.295354]],
  },
  melon: {
    name: '洋香瓜', village: '碧潭村', soil: [18, 28], temp: [20, 32], machines: ['drone', 'tractor'],
    photo: W + '2/22/Cucumis_melo_34.jpg/960px-Cucumis_melo_34.jpg', credit: 'Wilfredo Rodríguez，CC0',
    watch: ['土壤忽乾忽濕容易裂果，用滴灌少量多次', '棚內悶熱要掀棚通風', '棚膜蓋著時無人機噴不到，要掀棚後或改人工'],
    poly: [[23.38765, 120.294953], [23.387568, 120.295811], [23.386509, 120.295704], [23.386589, 120.294852]],
    road: [[23.387461, 120.294345], [23.386703, 120.294345], [23.386594, 120.295354]],
  },
  watermelon: {
    name: '西瓜', village: '光潭村', soil: [18, 30], temp: [21, 33], machines: ['drone', 'tractor'],
    photo: 'https://upload.wikimedia.org/wikipedia/commons/6/67/Greece_Plants%2C_trees%2C_fruit_and_veg_%2884466885%29.jpg', credit: 'Bryan Ledgard，CC BY 2.0',
    watch: ['著果期缺水果實長不大，近採收要控水提高甜度', '連續下雨注意蔓枯病與積水', '注意鳥類和野狗破壞果實'],
    poly: [[23.374827, 120.279609], [23.374687, 120.279844], [23.373987, 120.279419], [23.374092, 120.279184]],
    road: [[23.374909, 120.280294], [23.374522, 120.28083]],
  },
  okra: {
    name: '秋葵', village: '下潭村', soil: [22, 35], temp: [22, 35], machines: ['drone', 'tractor'],
    photo: W + 'e/e7/Starr-090803-3594-Abelmoschus_esculentus-fruit-Wailuku-Maui_%2824340402934%29.jpg/960px-Starr-090803-3594-Abelmoschus_esculentus-fruit-Wailuku-Maui_%2824340402934%29.jpg', credit: 'Forest & Kim Starr，CC BY 3.0',
    watch: ['果莢長得快，盛產期每天都要巡、要採', '氣溫低於 20 度生長變慢', '注意蚜蟲、葉蟬'],
    poly: [[23.375628, 120.291182], [23.375628, 120.291664], [23.375407, 120.291675], [23.375062, 120.29145], [23.374875, 120.291289], [23.374801, 120.291187]],
    road: [[23.377019, 120.2915], [23.375591, 120.290964], [23.374409, 120.290534]],
  },
}
const KEYS = Object.keys(CROPS)

/* ---------- 座標、面積 ---------- */
const JIA = 9699.17, FEN = JIA / 10
const O = [23.381, 120.288], MY = 110750, MX = 111320 * Math.cos(O[0] * Math.PI / 180)
const toM = (p) => [(p.lng - O[1]) * MX, (p.lat - O[0]) * MY]
const toLL = ([x, y]) => L.latLng(O[0] + y / MY, O[1] + x / MX)
const areaM = (a) => Math.abs(a.reduce((s, [x, y], i) => { const [u, v] = a[(i + 1) % a.length]; return s + x * v - u * y }, 0)) / 2
const jiaText = (m2) => {
  let fen = Math.round(m2 / FEN * 10) / 10
  const jia = Math.floor(fen / 10); fen = Math.round((fen - jia * 10) * 10) / 10
  return (jia ? `${jia} 甲` : '') + (fen || !jia ? `${jia ? ' ' : ''}${fen} 分` : '')
}
const bearing = ([x, y], [a, b]) => (Math.atan2(a - x, b - y) * 180 / Math.PI + 360) % 360

/* ---------- 地圖 ---------- */
const map = L.map('map', { zoomSnap: 0.25 })
L.tileLayer('https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/{z}/{y}/{x}', { maxZoom: 20, maxNativeZoom: 19, attribution: '空照圖 © 內政部國土測繪中心' }).addTo(map)
L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map)
const overviewPad = () => ({ paddingTopLeft: [innerWidth > 860 ? 380 : 30, 70], paddingBottomRight: [60, 60] })
const allBounds = L.latLngBounds(KEYS.flatMap((k) => CROPS[k].poly))
map.fitBounds(allBounds, overviewPad())
KEYS.forEach((k) => {
  const c = CROPS[k]
  c.key = k
  c.m2 = areaM(c.poly.map((p) => toM(L.latLng(p))))
  c.layer = L.polygon(c.poly, { color: '#fff', weight: 2, fillColor: '#ffd35c', fillOpacity: 0.08 }).addTo(map)
  c.layer.bindTooltip(`<b>${c.name}</b><br>${c.village}・${jiaText(c.m2)}`, { permanent: true, direction: 'center', className: 'flabel' })
  c.layer.on('click', (e) => { L.DomEvent.stop(e); if (cur === c) (spotPicking() ? pickSpot(e.latlng) : goTo(e.latlng)); else select(k) })
  c.pts = c.road.map((p) => L.latLng(p))
})

// 田名牌疊在一起時（像碧潭村的玉米和洋香瓜），上下推開
function spreadLabels () {
  const els = KEYS.map((k) => CROPS[k].layer.getTooltip()?.getElement()).filter(Boolean)
  els.forEach((e) => (e.style.marginTop = '0px'))
  const box = els.map((e) => ({ e, r: e.getBoundingClientRect(), dy: 0 })).sort((a, b) => a.r.top - b.r.top)
  for (let i = 0; i < box.length; i++) {
    for (let j = 0; j < i; j++) {
      const a = box[j], b = box[i]
      const aTop = a.r.top + a.dy, aBot = a.r.bottom + a.dy, bTop = b.r.top + b.dy, bBot = b.r.bottom + b.dy
      const hit = a.r.left < b.r.right && b.r.left < a.r.right && bTop < aBot && aTop < bBot
      if (hit) { const need = aBot - bTop + 4; a.dy -= need / 2; b.dy += need / 2 }
    }
  }
  box.forEach(({ e, dy }) => (e.style.marginTop = `${Math.round(dy)}px`))
}
map.on('zoomend moveend', spreadLabels); setTimeout(spreadLabels, 300)

// 組員把鹿草拍的照片放進 photos/ 之後，把檔名（不含 .jpg）加進這裡，網站才會去讀
const LOCAL_PHOTOS = []
const hasLocal = (name) => LOCAL_PHOTOS.includes(name)

/* ---------- 田的畫面：鹿草現地空照圖；photos/稻米.jpg 之類的組員照片優先 ---------- */
const cardMap = L.map('cMap', { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, zoomSnap: 0.25 }).setView([23.375, 120.279], 17)
L.tileLayer('https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/{z}/{y}/{x}', { maxZoom: 20, maxNativeZoom: 19 }).addTo(cardMap)
let cardLine
function cardImage (c) {
  cardLine?.remove()
  cardLine = L.polygon(c.poly, { color: '#ffd35c', weight: 2.5, fill: false, interactive: false }).addTo(cardMap)
  cardMap.invalidateSize(); cardMap.fitBounds(cardLine.getBounds(), { padding: [4, 4], animate: false })
  const img = $('#cPhoto'); img.hidden = true
  $('#cCredit').textContent = `這塊田的空照圖 © 內政部國土測繪中心`
  img.onload = () => { if (cur === c) { img.hidden = false; $('#cCredit').textContent = `本組在鹿草拍攝的${c.name}照片` } }
  if (hasLocal(c.name)) img.src = `photos/${c.name}.jpg`
}
function thumb (c) { // 這塊田的實際形狀
  const P = c.poly.map((p) => toM(L.latLng(p))), xs = P.map((p) => p[0]), ys = P.map((p) => p[1])
  const k = 30 / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
  const mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2
  return `<svg class="thumb" viewBox="-20 -20 40 40"><polygon points="${P.map(([x, y]) => `${(x - mx) * k},${(my - y) * k}`).join(' ')}"/></svg>`
}

/* ---------- 選田 ---------- */
let cur = null, mk = 'drone', job = null, demo = 0, curFence = null
const tilled = {}, demoFallow = {}
let preBusy = false
let spotOn = () => false, spotBox = (f) => f, spotReset = () => {}, onModal = () => {}, spotPicking = () => false, pickSpot = () => {}
let simSpeed = 1
const speedNow = () => simSpeed
// 平常一律照真實速度；只有「展示／一鍵協同／遠端灌溉」為了等得下去才快轉，而且畫面上會明講
function setSpeed (v, why) {
  simSpeed = v
  const b = $('#speedbar')
  b.hidden = v === 1
  $('#speedNote').textContent = v === 1 ? '' : `${why || '示範'}：快轉 ×${v}（畫面 1 秒＝真實 ${v} 秒）`
  if (cur && !job) plan()
}
function dimsText (c) {
  const P = c.poly.map((p) => toM(L.latLng(p))); let best = null
  P.forEach(([x, y], i) => {
    const [a, b] = P[(i + 1) % P.length], ang = Math.atan2(b - y, a - x), co = Math.cos(ang), si = Math.sin(ang)
    const us = P.map(([px, py]) => (px - x) * co + (py - y) * si), vs = P.map(([px, py]) => -(px - x) * si + (py - y) * co)
    const w = Math.max(...us) - Math.min(...us), h = Math.max(...vs) - Math.min(...vs)
    if (!best || w * h < best[0]) best = [w * h, w, h]
  })
  return `約 ${Math.round(Math.max(best[1], best[2]))} × ${Math.round(Math.min(best[1], best[2]))} 公尺`
}
const valves = {}, wl = load('lc3-water', {})
function hint (t, alarm) { const h = $('#hint'); h.hidden = !t; h.textContent = t || ''; h.classList.toggle('alarm', !!alarm) }
let toastT
const toast = (t) => { hint(t); clearTimeout(toastT); toastT = setTimeout(() => hint(), 3500) }

function select (k, fly = true) {
  const c = CROPS[k]
  if (job && c !== cur) return toast('作業進行中，先緊急停止才能換田。')
  const changed = c !== cur
  cur = c
  KEYS.forEach((x) => CROPS[x].layer.setStyle({ color: x === k ? '#ffd35c' : '#fff', weight: x === k ? 4 : 2, fillOpacity: x === k ? 0.05 : 0.08 }))
  $$('#crops button').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === k))
  cardImage(c)
  $('#cName').textContent = `${c.name}田`; $('#cVillage').textContent = `嘉義縣鹿草鄉${c.village}`
  $('#cArea').textContent = jiaText(c.m2)
  if (changed) {
    spotReset(); painted.clearLayers(); preview.clearLayers(); veh?.remove(); $('#prog').style.width = '0'; $('#jobState').textContent = '尚未派遣。'
    machines(true); showRobot()
    $('#clear').checked = false
  }
  drawSense()
  if (fly) map.flyToBounds(L.latLngBounds(c.poly), { paddingTopLeft: [innerWidth > 860 ? 300 : 20, 50], paddingBottomRight: [30, demo ? 200 : 40], maxZoom: 19, duration: 1.3 })
}

/* ---------- 天氣與土壤（Open-Meteo，每塊田各抓一次） ---------- */
let wx = null // { rice: {...}, ... }
const WIND = 3
const DIRS = ['北', '東北', '東', '東南', '南', '西南', '西', '西北']
const dirName = (d) => DIRS[Math.round(d / 45) % 8]
const nowIdx = (w) => Math.max(0, w.hourly.time.findIndex((t) => t.startsWith(w.current.time.slice(0, 13))))
const rain24 = (w) => w.hourly.precipitation.slice(nowIdx(w), nowIdx(w) + 24).reduce((a, b) => a + b, 0)
const soilNow = (w) => w.hourly.soil_moisture_3_to_9cm[nowIdx(w)] * 100 + (w === wx?.[cur.key] ? soilAdd() : 0)
function sprayBlock () {
  const w = wx?.[cur.key]; if (!w) return '讀不到天氣，無法判斷風速'
  if (w.current.wind_speed_10m > WIND) return `風速 ${w.current.wind_speed_10m.toFixed(1)} 公尺／秒，超過噴藥上限 ${WIND}`
  if (w.current.precipitation > 0) return '現在正在下雨'
  if (rain24(w) > 5) return `24 小時內預估下雨 ${rain24(w).toFixed(0)} 公釐`
  return ''
}
async function getWx () {
  try {
    const lat = KEYS.map((k) => CROPS[k].poly[0][0]), lon = KEYS.map((k) => CROPS[k].poly[0][1])
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=Asia%2FTaipei&wind_speed_unit=ms&past_days=1&forecast_days=8&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,wind_direction_10m&hourly=precipitation,soil_moisture_3_to_9cm,soil_temperature_6cm&daily=precipitation_sum,temperature_2m_max,temperature_2m_min,wind_gusts_10m_max`)
    if (!r.ok) throw new Error(r.status)
    const d = await r.json()
    wx = Object.fromEntries(KEYS.map((k, i) => [k, d[i]]))
    drawSense(); drawToday()
  } catch {
    if (!wx) $('#wx').innerHTML = '<div class="wxi bad"><small>天氣讀不到</small><b>請確認網路</b></div>'
  }
}
setInterval(getWx, 15 * 60 * 1000)

function gauge (label, v, unit, lo, hi, min, max, src, ok = '適宜') {
  const a = (x) => Math.PI * (1 - Math.min(1, Math.max(0, (x - min) / (max - min))))
  const pt = (x, r = 42) => `${50 + Math.cos(a(x)) * r} ${50 - Math.sin(a(x)) * r}`
  const arc = (p, q, color, w) => `<path d="M${pt(p)}A42 42 0 0 1 ${pt(q)}" fill="none" stroke="${color}" stroke-width="${w}"/>`
  const out = v < lo ? '偏低' : v > hi ? '偏高' : ''
  return `<div class="gauge ${out ? 'out' : ''}"><small>${label}</small><svg viewBox="0 0 100 56">${arc(min, max, '#e5ecd9', 9)}${arc(lo, hi, '#8fc276', 9)}<path d="M50 50L${pt(v, 36)}" stroke="#1c2b21" stroke-width="2.5" stroke-linecap="round"/><circle cx="50" cy="50" r="4"/></svg><strong>${+v.toFixed(1)}${unit}</strong><em>${out || ok}（${lo}–${hi}）</em><u>${src}</u></div>`
}

function advise (c, w) {
  const r = rain24(w), sm = soilNow(w), t = w.current.temperature_2m
  if (fallow(c.key)) return ['收割完了，整地期', `不用灌水。土壤含水 ${sm.toFixed(0)}%，${sm > c.soil[1] ? '太濕，鐵牛會陷下去，先排水晾田。' : '可以派鐵牛把稻稈翻進土裡。'}`, sm > c.soil[1]]
  if (r > 5) return ['先不要灌水', `未來 24 小時預估下雨 ${r.toFixed(0)} 公釐，先確認排水溝暢通。`, true]
  if (c.key === 'rice') {
    const v = wl[c.key]
    if (!v) return ['請先量水位', '水稻看水位不看土壤濕度，到田邊量一次回報。', false]
    return v.v < c.water[0] ? ['建議補水', `水位只剩 ${v.v} 公分。`, true] : v.v > c.water[1] ? ['水太深，開排水', `水位 ${v.v} 公分。`, true] : ['水位剛好', `水位 ${v.v} 公分。`, false]
  }
  if (sm < c.soil[0]) return ['建議灌水', `根部含水約 ${sm.toFixed(0)}%，低於${c.name}的適宜範圍。`, true]
  if (sm > c.soil[1]) return ['暫停灌水，注意排水', `根部含水約 ${sm.toFixed(0)}%，對${c.name}偏濕。`, true]
  if (t < c.temp[0]) return ['注意低溫', `現在 ${t.toFixed(0)} 度，低於${c.name}適宜溫度。`, true]
  return ['目前狀況良好', `土壤含水 ${sm.toFixed(0)}%、氣溫 ${t.toFixed(0)} 度都在適宜範圍。`, false]
}

function drawSense () {
  if (!cur) return
  const c = cur, v = wl[c.key]
  $('#watch').innerHTML = c.watch.map((t) => `<li>${t}</li>`).join('')
  $('#waterBox').hidden = c.key !== 'rice' || fallow(c.key)
  $('#wlState').textContent = v ? `上次回報：${v.v} 公分（${v.t}）` : '還沒有回報過。'
  const how = c.key === 'rice' ? '進水閘門' : '滴灌'
  $('#valve').textContent = valves[c.key] ? `${how}開啟中，按一下關閉` : `開啟${how}`
  $('#valve').classList.toggle('open', !!valves[c.key])
  checks(); drawWater(); sensorList()
  const w = wx?.[c.key]; if (!w) return
  const cw = w.current, block = sprayBlock()
  $('#wx').innerHTML = [['氣溫', `${cw.temperature_2m.toFixed(0)}°C`], ['濕度', `${cw.relative_humidity_2m}%`], ['風', `${dirName(cw.wind_direction_10m)} ${cw.wind_speed_10m.toFixed(1)} m/s`], ['24 小時雨量', `${rain24(w).toFixed(1)} mm`]].map(([a, b]) => `<div class="wxi"><small>${a}</small><b>${b}</b></div>`).join('') + `<div class="wxi ${block ? 'bad' : 'ok'}"><small>${cw.time.slice(11)} 更新</small><b>${block ? '不宜噴藥' : '可以噴藥'}</b></div>`
  const [head, body, bad] = advise(c, w)
  $('#advice').className = 'advice' + (bad ? ' warnbg' : '')
  $('#advice').innerHTML = `<b>${head}</b>${body}`
  const i = nowIdx(w)
  $('#gauges').innerHTML = gauge(c.key === 'rice' ? '田土含水' : '根部土壤含水', soilNow(w), '%', ...c.soil, 0, 55, '土1、土2 感測桿｜模型推估')
    + gauge('氣溫', cw.temperature_2m, '°', ...c.temp, 5, 42, '氣象桿｜Open-Meteo')
    + gauge('土溫 6 公分', w.hourly.soil_temperature_6cm[i], '°', ...c.temp, 5, 42, '土1、土2｜模型推估')
    + gauge('風速（噴藥）', cw.wind_speed_10m, '', 0, WIND, 0, 10, '氣象桿｜Open-Meteo', '可噴')
  const s = w.hourly.soil_moisture_3_to_9cm.slice(Math.max(0, i - 24), i + 25).map((x) => x * 100)
  const lo = Math.floor(Math.min(...s, c.soil[0]) - 2), hi = Math.ceil(Math.max(...s, c.soil[1]) + 2)
  const y = (x) => 102 - (x - lo) / (hi - lo) * 90, nx = 8 + Math.min(i, 24) * 344 / (s.length - 1)
  $('#cSoil').innerHTML = `<rect x="8" y="${y(c.soil[1])}" width="344" height="${y(c.soil[0]) - y(c.soil[1])}" fill="#8fc27633" stroke="#8fc276" stroke-dasharray="4 3"/><polyline fill="none" stroke="#2f7fb0" stroke-width="2" points="${s.map((x, k) => `${8 + k * 344 / (s.length - 1)},${y(x)}`).join(' ')}"/><line x1="${nx}" x2="${nx}" y1="8" y2="104" stroke="#b8392a" stroke-dasharray="3 3"/><text x="${nx}" y="115" text-anchor="middle">現在</text><text x="10" y="12">${hi}%</text><text x="10" y="101">${lo}%</text>`
  const rain = w.daily.precipitation_sum.slice(1, 8), top = Math.max(5, ...rain)
  $('#cRain').innerHTML = rain.map((x, k) => { const h = x / top * 76, px = 14 + k * 49, d = new Date(w.daily.time[k + 1] + 'T00:00'); return `<rect x="${px}" y="${100 - h}" width="34" height="${Math.max(1, h)}" rx="2" fill="#2f7fb0"/><text x="${px + 17}" y="${96 - h}" text-anchor="middle">${x.toFixed(0)}</text><text x="${px + 17}" y="114" text-anchor="middle">${d.getMonth() + 1}/${d.getDate()}</text>` }).join('')
  $('#eHead').textContent = `${c.name}田：${head}${block ? '，今天不要噴藥。' : '。'}`
  $('#eList').innerHTML = [body, `現在 ${cw.temperature_2m.toFixed(0)} 度，${dirName(cw.wind_direction_10m)}風 ${cw.wind_speed_10m.toFixed(1)} 公尺／秒`, `一天內雨量 ${rain24(w).toFixed(0)} 公釐`].map((t) => `<li>${t}</li>`).join('')
}

/* ---------- 灌溉、水位 ---------- */
const waterLayer = {}
$('#valve').onclick = () => valve(cur.key, !valves[cur.key], `${valves[cur.key] ? '手動關水' : '手動放水'}`)

/* ---------- 智慧農機 ---------- */
const rotor = (x, y) => `<g transform="translate(${x} ${y})"><circle r="11" fill="#dff3ff66"/><path class="rotor" d="M-11 0H11" stroke="#fff" stroke-width="2.5"/></g>`
const IRRI = W + '0/0e/IRRI_BBM_rice_drone_demo_2.jpg/960px-IRRI_BBM_rice_drone_demo_2.jpg'
const OLD_SPRAY = W + '5/57/Sulawesi_trsr_DSCN0949.JPG/960px-Sulawesi_trsr_DSCN0949.JPG'
const MACHINES = {
  drone: {
    label: '無人機噴藥', verb: '噴藥', swath: 5, speed: 4, color: '#8fd8ff', size: 58, photo: IRRI, credit: 'C. Hedreyd（公有領域）',
    old: '背著噴霧器走進田裡，藥霧直接吸到身上。', now: '人不下田，無人機照航線噴，機器人在旁監看。',
    svg: `<svg viewBox="-32 -32 64 64"><path d="M-18-18L18 18M18-18L-18 18" stroke="#14301f" stroke-width="4"/>${rotor(-18, -18)}${rotor(18, -18)}${rotor(18, 18)}${rotor(-18, 18)}<rect x="-9" y="-11" width="18" height="22" rx="7" fill="#fff" stroke="#14301f" stroke-width="2"/><rect x="-5" y="-5" width="10" height="11" rx="3" fill="#2f7048"/></svg>`,
  },
  tractor: {
    label: '智慧鐵牛整地', verb: '整地', swath: 1.8, speed: 1.2, color: '#c79a66', size: 44,
    photo: W + 'd/d5/AusAid_Lao_0120_%2810671823665%29.jpg/960px-AusAid_Lao_0120_%2810671823665%29.jpg', credit: '澳洲外交貿易部（CC BY 4.0）',
    old: '人扶著鐵牛在泥裡走一整天，體力負擔大。', now: '像自駕車一樣自動走，只能在電子圍籬內，偵測到人就停。',
    svg: '<svg viewBox="-32 -32 64 64"><rect x="-20" y="-6" width="9" height="28" rx="3" fill="#222"/><rect x="11" y="-6" width="9" height="28" rx="3" fill="#222"/><rect x="-11" y="-24" width="22" height="42" rx="7" fill="#c8442b" stroke="#fff" stroke-width="2"/><rect x="-7" y="-19" width="14" height="12" rx="3" fill="#cfefff"/><circle cy="8" r="6" fill="#fff"/></svg>',
  },
  planter: {
    label: '智慧插秧', verb: '插秧', swath: 2.1, speed: 1, color: '#9be36f', size: 46,
    photo: W + '5/57/Rice_transplanter_working_in_a_paddy_field%2C_Kameoka_-_May_19%2C_2005.jpg/960px-Rice_transplanter_working_in_a_paddy_field%2C_Kameoka_-_May_19%2C_2005.jpg', credit: 'Peggy Chen（CC BY-SA 2.0）',
    old: '彎腰插秧，或要有人一直坐在機器上。', now: '自動直線插秧，長輩在家看進度。',
    svg: '<svg viewBox="-32 -32 64 64"><rect x="-24" y="10" width="48" height="14" rx="3" fill="#9be36f" stroke="#14301f" stroke-width="2"/><path d="M-16 12v10M-6 12v10M4 12v10M14 12v10" stroke="#14301f" stroke-width="2"/><rect x="-10" y="-22" width="20" height="30" rx="6" fill="#d8382e" stroke="#fff" stroke-width="2"/><circle cy="-8" r="6" fill="#fff"/></svg>',
  },
}

function blocker (m = mk) {
  if (m === 'drone') return fallow(cur.key) ? '稻子收完了，沒有作物要噴藥' : ''
  if (m === 'planter') return tilled[cur.key] ? '' : '要先整地完成才能插秧'
  return fallow(cur.key) ? '' : '田裡還有作物，整地會把作物毀掉'
}
function machines (auto) {
  if (!cur.machines.includes(mk) || (auto && blocker())) mk = cur.machines.find((m) => !blocker(m)) || 'drone'
  $('#machines').innerHTML = cur.machines.map((k) => `<button data-m="${k}" role="radio" aria-checked="${k === mk}">${MACHINES[k].label}</button>`).join('')
  $$('[data-m]').forEach((b) => (b.onclick = () => machine(b.dataset.m)))
  compare()
}
function machine (k) {
  if (job) return toast('作業進行中。')
  mk = k; painted.clearLayers(); veh?.remove(); $('#prog').style.width = '0'; machines(); plan()
}
function swapLocal (img, name) {
  if (!hasLocal(name)) return
  const test = new Image(), url = `photos/${name}.jpg`, want = mk
  test.onload = () => { if (mk === want) img.src = url }
  test.src = url
}
function compare () {
  const m = MACHINES[mk]
  $('#oldImg').src = mk === 'drone' ? OLD_SPRAY : m.photo
  // 智慧鐵牛、智慧插秧是本專題的構想，沒有實機照片，畫示意圖
  $('#newImg').src = mk === 'drone' ? m.photo : 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-90 -50 180 100"><rect x="-90" y="-50" width="180" height="100" fill="#e3efd9"/><rect x="-62" y="-40" width="124" height="80" rx="4" fill="none" stroke="#b8392a" stroke-width="2" stroke-dasharray="7 5"/><path d="M-48 30V-28H-24V30H0V-28" fill="none" stroke="#2f7048" stroke-width="2" stroke-dasharray="3 4"/><g transform="translate(24 -4)">${m.svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>`)
  // 組員在鹿草拍的照片放進 photos/ 就優先使用
  swapLocal($('#oldImg'), mk === 'drone' ? '傳統噴藥' : mk === 'tractor' ? '傳統鐵牛' : '傳統插秧')
  swapLocal($('#newImg'), mk === 'drone' ? '無人機' : mk === 'tractor' ? '鐵牛' : '插秧機')
  $('#newImg').alt = m.label; $('#oldText').textContent = m.old; $('#newText').textContent = m.now
  $('#cmpCredit').textContent = `網路照片非鹿草拍攝：${mk === 'drone' ? 'T. R. Shankar Raman（CC BY-SA 3.0）、' : ''}${m.credit}，Wikimedia Commons${mk === 'drone' ? '' : '。右圖是本專題構想示意圖'}`
}

// 把多邊形每一邊往內縮 d 公尺（電子圍籬）
function inset (P, d) {
  const ccw = P.reduce((s, [x, y], i) => { const [a, b] = P[(i + 1) % P.length]; return s + x * b - a * y }, 0) > 0
  const E = P.map((a, i) => {
    const b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], s = (ccw ? 1 : -1) * d / Math.hypot(dx, dy)
    return { p: [a[0] - dy * s, a[1] + dx * s], d: [dx, dy] }
  })
  return E.map((e, i) => {
    const f = E[(i + E.length - 1) % E.length], den = f.d[0] * e.d[1] - f.d[1] * e.d[0]
    if (Math.abs(den) < 1e-9) return e.p
    const t = ((e.p[0] - f.p[0]) * e.d[1] - (e.p[1] - f.p[1]) * e.d[0]) / den
    return [f.p[0] + f.d[0] * t, f.p[1] + f.d[1] * t]
  })
}
// 在圍籬內排來回航線：以最長邊為主軸逐條掃描，整個作業寬度都留在圍籬內
function route (P, sw, frac) {
  let best = 0, ang = 0
  P.forEach(([x, y], i) => { const [a, b] = P[(i + 1) % P.length], d = Math.hypot(a - x, b - y); if (d > best) { best = d; ang = Math.atan2(b - y, a - x) } })
  if (Math.sin(ang) < 0) ang += Math.PI
  const c = Math.cos(ang), s = Math.sin(ang)
  const R = P.map(([x, y]) => [-x * s + y * c, x * c + y * s])
  const us = R.map((p) => p[0]), u0 = Math.min(...us), umax = u0 + (Math.max(...us) - u0) * frac
  const back = ([u, v]) => [v * c - u * s, v * s + u * c]
  const n = Math.max(1, Math.ceil((umax - u0) / sw)), w = (umax - u0) / n, lines = []
  const cross = (u) => { const vs = []; R.forEach((a, i) => { const b = R[(i + 1) % R.length]; if ((a[0] > u) !== (b[0] > u)) vs.push(a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0])) }); return vs.length < 2 ? null : [Math.min(...vs), Math.max(...vs)] }
  let area = 0
  for (let k = 0; k < n; k++) {
    const sides = [0.02, 0.5, 0.98].map((q) => cross(u0 + (k + q) * w)).filter(Boolean)
    if (!sides.length) continue
    let seg = [Math.max(...sides.map((x) => x[0])), Math.min(...sides.map((x) => x[1]))]
    if (seg[1] <= seg[0]) continue
    area += (seg[1] - seg[0]) * w
    if (lines.length % 2) seg = seg.reverse()
    lines.push(seg.map((v) => back([u0 + (k + 0.5) * w, v])))
  }
  const legs = []; let prev
  lines.forEach(([a, b]) => { if (prev) legs.push({ a: prev, b: a, work: false }); legs.push({ a, b, work: true }); prev = b })
  legs.forEach((l) => (l.len = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1])))
  return { legs, n: lines.length, len: legs.reduce((t, l) => t + l.len, 0), m2: area, w }
}

let path = null, preview = L.layerGroup().addTo(map), painted = L.layerGroup().addTo(map), veh
function plan () {
  if (!cur || job) return
  const m = MACHINES[mk], frac = $('#range').value / 100, d = +$('#fence').value
  $('#rangeV').textContent = `${$('#range').value}%`; $('#fenceV').textContent = `${d} 公尺`
  let fence = inset(cur.poly.map((p) => toM(L.latLng(p))), d)
  if (mk === 'drone' && spotOn()) fence = spotBox(fence)
  curFence = fence
  path = route(fence, m.swath, frac)
  preview.clearLayers()
  L.polygon(fence.map(toLL), { color: '#ff5b45', weight: 2.5, dashArray: '8 6', fill: false, interactive: false }).addTo(preview)
  L.polyline(path.legs.flatMap((l) => [toLL(l.a), toLL(l.b)]), { color: '#fff', weight: 1.2, dashArray: '3 7', opacity: 0.8, interactive: false }).addTo(preview)
  const min = path.len / m.speed / 60
  const rows = [['作業面積', jiaText(path.m2)], ['來回趟數', `${path.n} 趟`], ['預估實際時間', min < 1 ? '不到 1 分鐘' : `${min.toFixed(0)} 分鐘`]]
  if (mk === 'drone') rows.push(['藥液（每甲 12 公升）', `${(path.m2 / JIA * 12).toFixed(1)} 公升`], ['背噴霧器約需', `${(path.m2 / (1.5 * 0.5) / 60).toFixed(0)} 分鐘`], ['人需進田', '不用'])
  else rows.push(['移動距離', `${Math.round(path.len)} 公尺`], ['作業寬度', `${m.swath} 公尺`], ['圍籬外行駛', '禁止'])
  if (mk === 'drone' && spotOn()) rows.push(['比整塊田少噴', jiaText(Math.max(0, cur.m2 - path.m2))])
  rows.unshift(['這塊田大小', dimsText(cur)])
  $('#plan').innerHTML = rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')
  checks()
}
function checks () {
  if (!cur) return
  const stop = blocker()
  const list = [...(stop ? [[false, stop]] : []), [true, `電子圍籬已設定（離田邊 ${$('#fence').value} 公尺）`], [true, '航線全部在圍籬內']]
  if (mk === 'drone' && !stop) {
    const b = sprayBlock(); list.push([!b, b ? `${b}（只能做路徑模擬）` : '風速與降雨適合噴藥'])
    if (cur.key === 'melon') list.push([false, '洋香瓜若蓋著棚膜，須掀棚後才能噴'])
  }
  $('#checks').innerHTML = list.map(([ok, t]) => `<li class="${ok ? '' : 'no'}">${t}</li>`).join('')
  $('#go').textContent = job?.paused ? '人和動物已離開，確認後繼續' : `派${MACHINES[mk].label}`
  $('#go').disabled = (!!job && !job.paused) || preBusy
}
$('#clear').onchange = checks

function vehIcon (heading) {
  const m = MACHINES[mk], to = ((wx?.[cur.key]?.current.wind_direction_10m ?? 0) + 180) * Math.PI / 180
  const mist = mk === 'drone' ? `<span class="mist">${Array.from({ length: 22 }, (_, i) => {
    const x = (i % 6 - 2.5) * 6, d = 26 + (i % 5) * 7
    return `<i style="--x0:${x}px;--y0:${(i % 3 - 1) * 5}px;--x1:${x + Math.sin(to) * d}px;--y1:${-Math.cos(to) * d}px;animation-delay:${-i * 0.043}s"></i>`
  }).join('')}</span>` : ''
  return L.divIcon({ className: '', iconSize: [m.size, m.size], html: `<div class="veh" style="width:100%;height:100%">${mist}<div style="width:100%;height:100%;transform:rotate(${heading}deg)">${m.svg}</div></div>` })
}

function start () {
  if (job?.paused) return resume()
  if (job || !$('#clear').checked || blocker()) return
  plan()
  if (!path?.legs.length) return toast('圍籬內範圍太小，排不出航線。')
  painted.clearLayers(); veh?.remove()
  const m = MACHINES[mk], c = cur
  veh = L.marker(toLL(path.legs[0].a), { icon: vehIcon(0), zIndexOffset: 1000, interactive: false }).addTo(map)
  job = { c, legs: path.legs.map((l) => ({ ...l })), total: path.len, done: 0, i: 0, t: 0, w: path.w, m2: path.m2, last: performance.now(), head: null, paused: false }
  map.flyToBounds(L.latLngBounds(c.poly), { paddingTopLeft: [innerWidth > 860 ? 300 : 20, 50], paddingBottomRight: [30, demo ? 200 : 40], maxZoom: 19, duration: 1 })
  $('#estop').disabled = false; $('#walk').disabled = true; checks()
  supervise()
  log(`派出${m.label}：${c.name}田 ${jiaText(job.m2)}`)
  requestAnimationFrame(tick)
}
function tick (now) {
  if (!job || job.paused) return
  const dt = Math.min(0.25, Math.max(0, (now - job.last) / 1000)); job.last = now
  const m = MACHINES[mk]
  let step = dt * m.speed * speedNow()
  while (step > 0 && job.i < job.legs.length) {
    const leg = job.legs[job.i], head = Math.round(bearing(leg.a, leg.b))
    if (head !== job.head) { job.head = head; veh.setIcon(vehIcon(head)) }
    const take = Math.min(step, leg.len - job.t); job.t += take; job.done += take; step -= take
    const k = leg.len ? job.t / leg.len : 1, p = [leg.a[0] + (leg.b[0] - leg.a[0]) * k, leg.a[1] + (leg.b[1] - leg.a[1]) * k]
    veh.setLatLng(toLL(p))
    if (leg.work && leg.len) {
      const nx = -(leg.b[1] - leg.a[1]) / leg.len * job.w / 2, ny = (leg.b[0] - leg.a[0]) / leg.len * job.w / 2
      const quad = [[leg.a[0] + nx, leg.a[1] + ny], [p[0] + nx, p[1] + ny], [p[0] - nx, p[1] - ny], [leg.a[0] - nx, leg.a[1] - ny]].map(toLL)
      if (!leg.shape) leg.shape = L.polygon(quad, { stroke: false, fillColor: m.color, fillOpacity: 0.55, interactive: false }).addTo(painted)
      else leg.shape.setLatLngs(quad)
    }
    if (job.t >= leg.len - 1e-6) { job.i++; job.t = 0 }
  }
  const pct = Math.min(100, job.done / job.total * 100)
  $('#prog').style.width = pct + '%'
  $('#jobState').textContent = `${job.c.name}田${m.verb}中 ${Math.floor(pct)}%，機器人在田邊監督。`
  gpsLine()
  if (job.i >= job.legs.length) return finish(true)
  requestAnimationFrame(tick)
}
let intruder
function halt (why) {
  if (!job || job.paused) return
  job.paused = true; veh.getElement()?.querySelector('.veh')?.classList.add('idle')
  $('#clear').checked = false; checks()
  $('#jobState').textContent = `已自動停止：${why}。人和動物離開、確認安全後，按「確認後繼續」才會動。`
  hint(`緊急停止：${why}`, true); $('#rvState').textContent = '警示中'; log(`${job.c.name}田作業緊急停止：${why}`)
}
function resume () {
  if (!job || !$('#clear').checked) return
  intruder?.remove(); hint()
  job.paused = false; job.last = performance.now(); job.head = null
  $('#rvState').textContent = `監督 ${job.c.name}田`; log('確認安全，繼續作業'); checks(); requestAnimationFrame(tick)
}
function finish (ok) {
  if (!job) return
  const m = MACHINES[mk], c = job.c, m2 = job.m2 * Math.min(1, job.done / job.total)
  const text = `${c.name}田${m.verb}${ok ? '完成' : '取消'}，面積約 ${jiaText(m2)}`
  job = null; intruder?.remove(); hint()
  veh?.getElement()?.querySelector('.veh')?.classList.add('idle')
  $('#jobState').textContent = text + '。'
  $('#estop').disabled = true; $('#walk').disabled = false; $('#clear').checked = false; checks()
  $('#rvState').textContent = ok ? '作業完成' : '待命中'
  log(text + '（路徑模擬）')
}
$('#go').onclick = start
// 第一下：停車；停著時再按一下：取消這次作業
$('#estop').onclick = () => (job?.paused ? finish(false) : halt('使用者按下緊急停止'))
$$('[data-sim]').forEach((b) => (b.onclick = () => {
  const kind = b.dataset.sim
  intruder?.remove()
  if (kind === 'person' || kind === 'animal') {
    const mid = job && veh ? veh.getLatLng() : cur.layer.getBounds().getCenter()
    intruder = L.marker([mid.lat + 0.00012, mid.lng + 0.00012], { icon: L.divIcon({ className: 'intruder', iconSize: [30, 30], html: kind === 'person' ? '人' : '犬' }) }).addTo(map)
    setTimeout(() => { if (!job?.paused) intruder?.remove() }, 8000)
  }
  const why = { person: '偵測到有人走進田裡', animal: '偵測到動物闖入', gps: '定位訊號中斷', comm: '網路斷線，失去遠端監控', tilt: '偵測到車身傾斜，怕翻車', fence: 'GPS 顯示快要超出電子圍籬' }[kind]
  if (job) halt(why); else { hint(`警示：${why}`, true); setTimeout(() => hint(), 3500); log(`${cur.name}田警示：${why}`) }
}))

/* ---------- 葉色分析（本機逐點計算） ---------- */
$('#leaf').onchange = async (e) => {
  const file = e.target.files[0]; if (!file) return
  let bmp
  try { bmp = await createImageBitmap(file) } catch { $('#leafOut').hidden = false; return void ($('#leafText').textContent = '這個檔案不是可以讀的照片。') }
  const cv = $('#cv'), w = Math.min(640, bmp.width), h = Math.round(bmp.height * w / bmp.width)
  cv.width = w; cv.height = h
  const g = cv.getContext('2d'); g.drawImage(bmp, 0, 0, w, h)
  const img = g.getImageData(0, 0, w, h), d = img.data
  let green = 0, yellow = 0
  for (let i = 0; i < d.length; i += 4) {
    const [r, gr, b] = [d[i], d[i + 1], d[i + 2]]
    if (gr > r * 1.05 && gr > b * 1.1 && gr > 50) { green++; d[i] = 40; d[i + 1] = 220; d[i + 2] = 90 }
    else if (r > 110 && gr > 100 && b < gr * 0.7 && Math.abs(r - gr) < 55) { yellow++; d[i] = 255; d[i + 1] = 200; d[i + 2] = 0 }
  }
  g.putImageData(img, 0, 0)
  const n = w * h, leaf = green + yellow
  $('#leafOut').hidden = false
  $('#leafText').textContent = leaf / n < 0.05 ? '照片裡幾乎找不到葉子，請拍近一點、光線足一點。'
    : `綠色 ${(green / n * 100).toFixed(0)}%、偏黃 ${(yellow / n * 100).toFixed(0)}%。葉子中偏黃 ${(yellow / leaf * 100).toFixed(0)}%${yellow / leaf > 0.3 ? '，建議到現場檢查缺肥、缺水或病蟲害。' : '，顏色大致正常。'}`
  if (leaf / n >= 0.05 && yellow / leaf > 0.3) record(cur.key, '照片葉色偏黃', `偏黃 ${(yellow / leaf * 100).toFixed(0)}%，到現場檢查缺肥、缺水或病蟲害。`, 'alert')
}

/* ---------- 版面、視窗、長輩模式 ---------- */
$('#crops').innerHTML = KEYS.map((k) => `<button role="tab" data-k="${k}">${thumb(CROPS[k])}<span><b>${CROPS[k].name}</b><small>${CROPS[k].village}・${jiaText(CROPS[k].m2)}</small></span></button>`).join('')
$$('#crops button').forEach((b) => (b.onclick = () => select(b.dataset.k)))
function tab (t) {
  $$('aside section').forEach((s) => s.classList.toggle('on', s.id === t))
  $$('aside nav button').forEach((b) => b.setAttribute('aria-selected', b.dataset.t === t))
  if (t === 'job') plan() // 圍籬與航線只在看農機時畫出來
}
$$('aside nav button').forEach((b) => (b.onclick = () => tab(b.dataset.t)))
;['range', 'fence'].forEach((id) => ($('#' + id).oninput = () => { painted.clearLayers(); veh?.remove(); plan() }))
$('#mAll').onclick = () => map.flyToBounds(allBounds, overviewPad())
$('#mField').onclick = () => select(cur.key)
function modal (id) {
  $$('.modal').forEach((m) => (m.hidden = m.id !== id))
  const f = id && $(`#${id} iframe[data-src]`); if (f && !f.src) f.src = f.dataset.src
  if (id) onModal(id)
}
$$('[data-open]').forEach((b) => (b.onclick = () => modal(b.dataset.open)))
$$('[data-close]').forEach((b) => (b.onclick = () => modal()))
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { modal(); $('#elderview').hidden = true } })
$('#full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())
$('#elder').onclick = () => { $$('[data-ec]').forEach((y) => y.setAttribute('aria-pressed', y.dataset.ec === cur.key)); $('#eDate').textContent = new Date().toLocaleDateString('zh-TW', { month: 'long', day: 'numeric', weekday: 'long' }) + '　鹿草'; $('#elderview').hidden = false }
$$('[data-e]').forEach((b) => (b.onclick = () => {
  if (b.dataset.e === 'speak') return speakSummary()
  $('#elderview').hidden = true
  if (b.dataset.e === 'water') { tab('sense'); irrigate(cur.key) }
  if (b.dataset.e === 'patrol') { tab('patrol'); if (!job) patrol() }
  if (b.dataset.e === 'job') { tab('job'); machine('drone') }
}))

/* ---------- 上台展示 ---------- */
const say = (t) => { $('#caption').hidden = !t; $('#caption').textContent = t || '' }
const sleep = (s, id) => new Promise((ok, no) => setTimeout(() => (id === demo ? ok() : no(new Error('stop'))), s * 1000))
function reset () { finish(false); stopPatrol(); modal(); big(false); hint(); $('#elderview').hidden = true; setSpeed(1) }
function endDemo () { demo = 0; say(); $('#demo').textContent = '開始上台展示'; setSpeed(1) }
$('#demo').onclick = async () => {
  if (demo) { endDemo(); reset(); return }
  const id = (demo = Date.now()); $('#demo').textContent = '結束展示'
  const dispatch = async (k, m) => {
    select(k); tab('job'); machine(m)
    if (m === 'drone') { spotMode = 'robot'; refreshSpot(); plan() }
    await sleep(2, id); $('#go').click()
    while (!job) await sleep(0.5, id)
  }
  try {
    reset(); tab('today'); preview.clearLayers(); map.flyToBounds(allBounds, overviewPad())
    say('老人家想顧田，只是不想再那麼辛苦。所以，讓農田來到他面前。'); await sleep(7, id)
    say(''); openBlocks('d3'); await sleep(10, id); modal()
    say('鹿草的田分散在各村，我們一塊一塊管理。'); await sleep(5, id)
    for (const [k, t] of [['rice', '光潭村的稻田：二期稻收完了，系統知道現在是整地期。'], ['corn', '碧潭村的玉米：播種兩個月，正在抽穗，最怕缺水。'], ['melon', '碧潭村的洋香瓜：快採收，水分要穩。'], ['watermelon', '光潭村的西瓜：開花著果。'], ['okra', '下潭村的秋葵：採收期，每天清晨要採。']]) {
      select(k); tab('today'); say(t); await sleep(5, id)
    }
    select('rice'); tab('sense'); say('每個數字是哪一根感測桿量的、裝在哪裡，都查得到。'); await sleep(7, id)
    select('corn'); tab('patrol'); setSpeed(10, '上台展示為了節省時間'); place(ISSUES.corn[0][0], ISSUES.corn[0][1], false)
    say('機器人平常照真實速度慢慢巡田（每秒 0.5 公尺），上台展示才快轉 10 倍。'); await sleep(8, id)
    say('發現秋行軍蟲，自動記下哪塊田、幾點幾分、該怎麼處理。'); await sleep(7, id)
    tab('sense'); sim.corn = 0; valve('corn', false, '展示重置'); drawSense()
    say('農民在手機按一下，遠端灌溉 7 個步驟一步一步走。實際要一個多小時，這裡快轉。'); irrigate('corn'); await sleep(4, id); while (IRR.corn) await sleep(1, id)
    setSpeed(60, '上台展示為了節省時間'); say('傳統要背著藥桶下田。現在，無人機只噴機器人標記的那一小塊。'); await dispatch('corn', 'drone'); await sleep(6, id)
    big(true); say('機器人在田邊監督，長輩在家就看得到。'); await sleep(6, id); big(false)
    while (job) await sleep(1, id)
    setSpeed(300, '上台展示為了節省時間'); say('收割完的稻田，鐵牛自己整地，但只能在紅色電子圍籬裡面。'); await dispatch('rice', 'tractor'); await sleep(5, id)
    $('[data-sim=person]').click(); say('有人走進田裡，立刻自動停車。'); await sleep(6, id)
    $('#clear').checked = true; resume(); say('人離開、確認安全之後，才會繼續。'); await sleep(6, id)
    finish(false); setSpeed(1); tab('sense'); say(''); openBlocks('est'); await sleep(2, id)
    say('整套系統要準備什麼？幾分地要幾台、幾支，這裡算給你看。'); await sleep(9, id); modal()
    say('讓科技走進農田，讓長輩安心守護一輩子的土地。'); map.flyToBounds(allBounds, overviewPad()); await sleep(8, id)
    endDemo()
  } catch (e) { if (e.message !== 'stop') throw e }
}


function soilAdd () { return typeof sim === 'undefined' || cur.key === 'rice' ? 0 : sim[cur.key] || 0 }
