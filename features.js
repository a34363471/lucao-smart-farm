'use strict'
/* 簡報兩頁的功能：語音、遠端灌溉 7 步、多機協同與精準噴藥、定時巡田、功能對照、推廣套件、SDG、QR */

/* ---------- 語音提示（瀏覽器內建語音，真的會念） ---------- */
let voiceOn = lload('voice', false), zhVoice = null
const hasTTS = 'speechSynthesis' in window
const pickVoice = () => { const v = speechSynthesis.getVoices(); zhVoice = v.find((x) => /zh[-_](TW|HK)/i.test(x.lang)) || v.find((x) => /^zh/i.test(x.lang)) || null }
if (hasTTS) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice }
function speak (t, force) {
  if (!hasTTS || !(voiceOn || force)) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(t); u.lang = 'zh-TW'; u.rate = 0.9
  if (zhVoice) u.voice = zhVoice
  speechSynthesis.speak(u)
}
function voiceSay (level, what, advice) { if (level === 'alert') speak(`${what}。${advice || ''}`) }
function drawVoice () { $('#voice').textContent = `語音提示：${voiceOn ? '開' : '關'}`; $('#voice').setAttribute('aria-pressed', voiceOn) }
$('#voice').onclick = () => {
  voiceOn = !voiceOn; lsave('voice', voiceOn); drawVoice()
  if (!hasTTS) return toast('這個瀏覽器沒有語音功能')
  if (voiceOn) { speak('語音提示已開啟'); if (!zhVoice) toast('這台電腦找不到中文語音，聲音可能不是國語') } else speechSynthesis.cancel()
}
drawVoice()
function speakSummary () { speak(`${$('#eHead').textContent}。${$$('#eList li').map((x) => x.textContent).join('。')}`, true) }

/* ---------- 遠端智慧灌溉 7 步驟 ---------- */
const IRR = {}
const irrBoost = () => +$('#irrFast').value
const IRR_STEPS = [['農民手機按下灌溉按鈕', '農民在手機按下按鈕'], ['雲端傳訊', '指令送到雲端，再傳給田裡'], ['現場控制器啟動抽水', '控制器收到指令，馬達開始抽水'], ['開啟閥門', '電磁閥或進水閘門打開'], ['水位感測達到條件', '感測器一直在量，到目標值才進下一步'], ['自動停止', '控制器關掉水泵和閥門'], ['網站顯示完成', '回報到網站和手機']]
let irrState = { k: null, step: -1, note: '' }
function drawIrr () {
  const k = cur.key, on = irrState.k === k ? irrState.step : -1
  $('#irrSteps').innerHTML = IRR_STEPS.map(([t, d], i) => `<li class="${i < on ? 'done' : i === on ? 'now' : ''}"><b>${i + 1}</b><span>${t}<small>${i === on || i < on ? d : ''}</small></span></li>`).join('')
  $('#irrNote').textContent = irrState.k === k ? irrState.note : fallow(k) ? '收割後整地期，不需要灌溉。' : '按下按鈕，看 7 個步驟一步一步走。'
  $('#irr').disabled = !!IRR[k] || fallow(k)
}
const nap = (ms) => new Promise((r) => setTimeout(r, ms))
async function irrigate (k = cur.key) {
  if (IRR[k]) return
  const w = wx?.[k]
  if (!w) return toast('還沒讀到感測資料，請稍等')
  if (fallow(k)) return toast('收割後整地期，不需要灌溉')
  const [lo, hi] = range(k), target = (lo + hi) / 2, unit = k === 'rice' ? ' 公分' : '%'
  const say = (s, note) => { irrState = { k, step: s, note }; if (cur.key === k) drawIrr() }
  if (level(k) >= target) { irrState = { k, step: -1, note: `目前 ${level(k).toFixed(1)}${unit}，已經夠了（目標 ${target.toFixed(1)}${unit}），不需要澆水。` }; return drawIrr() }
  if (rain24(w) > 5) { irrState = { k, step: -1, note: '24 小時內預估下雨，先不澆水。' }; return drawIrr() }
  if (!rotationOk()) { irrState = { k, step: -1, note: '現在還沒輪到這區供水（水利會輪灌），先不放水。' }; return drawIrr() }
  IRR[k] = true
  try {
    say(0, '收到你的指令。'); record(k, '遠端灌溉：農民手機按下灌溉按鈕', '', 'info'); speak('收到，開始澆水'); await nap(1100)
    say(1, '指令送出（這一步是模擬，沒有真的連到雲端）。'); await nap(1100)
    say(2, '控制器收到指令，馬達啟動。'); await nap(1100)
    say(3, '閥門打開。'); valve(k, true, '遠端灌溉：現場控制器啟動抽水並開閥'); await nap(900)
    say(4, `水位感測中，目標 ${target.toFixed(1)}${unit}。`)
    while (valves[k]) { say(4, `${k === 'rice' ? '水位' : '土壤含水'} ${level(k).toFixed(1)}${unit}，目標 ${target.toFixed(1)}${unit}…`); await nap(500) }
    say(5, '感測值達到條件，自動關泵關閥。'); await nap(1100)
    say(6, `完成：現在 ${level(k).toFixed(1)}${unit}。`); record(k, `遠端灌溉完成：${k === 'rice' ? '水位' : '土壤含水'}到 ${level(k).toFixed(1)}${unit}`, '', 'info'); speak('澆水完成'); await nap(800)
    irrState.step = 7; if (cur.key === k) drawIrr()
  } finally { IRR[k] = false; if (cur.key === k) drawIrr() }
}
$('#irr').onclick = () => irrigate()
const _drawSense = drawSense
drawSense = function () { _drawSense(); drawIrr() }

/* ---------- 精準噴藥：只噴機器人標記的地方 ---------- */
let spotPt = null
spotOn = () => !!spotPt && $('#spotSpot').checked
spotBox = (fence) => {
  if (!spotPt) return fence
  for (let h = 9; h >= 3; h -= 1) {
    const box = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([a, b]) => [spotPt[0] + a, spotPt[1] + b])
    if (box.every((p) => inPoly(fence, p))) return box
  }
  return fence
}
function refreshSpot () {
  const r = records.find((x) => x.k === cur.key && x.level === 'alert' && !x.done && x.pos)
  spotPt = r ? toM(L.latLng(r.pos)) : null
  $('#spotSpot').disabled = !spotPt || mk !== 'drone'
  $('#spotNote').textContent = spotPt ? `（${r.what.replace('發現', '')}，${r.t.slice(5)}）` : '（機器人還沒標記任何地方）'
  if ($('#spotSpot').disabled) $('#spotAll').checked = true
}
spotReset = () => { spotPt = null }
const _plan = plan
plan = function () { if (cur) refreshSpot(); _plan() }
$$('[name=spot]').forEach((x) => (x.onchange = () => { painted.clearLayers(); veh?.remove(); plan() }))
const _found = found
found = function (k, b, i) { _found(k, b, i); showDetect(i.name); if (cur.key === k) refreshSpot() }
function showDetect (name) {
  const d = $('#detect'); d.textContent = `辨識到：${name}（模擬辨識）`; d.hidden = false
  clearTimeout(showDetect.t); showDetect.t = setTimeout(() => (d.hidden = true), 8000)
}

/* ---------- 統計：給 SDG 頁用（展示中累積，模擬） ---------- */
setInterval(() => lsave('stats', STATS), 3000)
const _finish2 = finish
finish = function (ok) {
  const used = job && ok && mk === 'drone' && spotOn() ? { k: job.c.key, saved: job.c.m2 - job.m2 } : null
  const rec = used && records.find((x) => x.k === used.k && x.level === 'alert' && !x.done && x.pos)
  _finish2(ok)
  if (used && rec) { rec.done = true; STATS.savedM2 += Math.max(0, used.saved); record(used.k, '精準噴藥完成，這個異常已處理', `只噴機器人標記的地方，比整塊田少噴約 ${jiaText(Math.max(0, used.saved))}。`, 'info'); lsave('records', records); drawRecords() }
  if (cur) refreshSpot()
}

/* ---------- 多機協同 ---------- */
let coopRun = false, coopAbort = false
const until = async (fn, sec) => { const t0 = Date.now(); while (!fn()) { if (coopAbort || Date.now() - t0 > sec * 1000) throw new Error('coop-stop'); await nap(400) } }
function drawCoop (list, at, note) {
  $('#coopSteps').innerHTML = list.map((t, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}">${t}</li>`).join('')
  $('#coopNote').textContent = note || ''
}
$('#estop').addEventListener('click', () => { if (coopRun) coopAbort = true })
async function coop () {
  if (coopRun || job) return
  coopRun = true; coopAbort = false
  const k = cur.key, b = BOTS[k], clr = () => { $('#clear').checked = true; checks() }
  const crop = !fallow(k)
  const list = crop ? ['地面機器人巡田，辨識病蟲害', '機器人標記位置', '無人機只噴標記的地方', '記錄處理結果，開始安全採收期'] : ['機器人巡田，確認沒有障礙和人', '鐵牛 GPS 自動整地', '插秧機自動插秧', '機器人接手每天巡田']
  try {
    $('#rspeed').value = '20'; $('#rate').value = '30'
    if (crop) {
      drawCoop(list, 0, '機器人走在田埂上，找蟲害…'); tab('patrol')
      const [name, advice] = ISSUES[k][0]; place(name, advice, false)
      await until(() => !b.issues.length, 150)
      drawCoop(list, 1, `標記：${name}`); await nap(1500)
      tab('job'); machine('drone'); refreshSpot(); $('#spotSpot').checked = true; plan(); clr(); drawCoop(list, 2, '無人機飛過去，只噴這一小塊。')
      start(); await until(() => !job, 200)
      drawCoop(list, 4, '完成。藥只用在有問題的地方。')
    } else {
      drawCoop(list, 0, '機器人沿田埂巡一圈…'); tab('patrol'); patrol(k, true)
      await until(() => b.mode !== 'patrol', 120)
      drawCoop(list, 1, '確認沒有人和動物，解除鎖定，鐵牛出發。'); tab('job'); machine('tractor'); plan(); clr(); await nap(800); start()
      await until(() => !job, 200)
      drawCoop(list, 2, '整地完成，換插秧機。'); machine('planter'); plan(); clr(); await nap(800); start()
      await until(() => !job, 200)
      drawCoop(list, 3, '插秧完成（一期作約 1–2 月插秧，這裡是模擬）。'); await nap(1500)
      drawCoop(list, 4, '機器人開始每天巡田。')
    }
  } catch (e) { if (e.message !== 'coop-stop') throw e; drawCoop(list, -1, '協同任務已停止。') } finally { coopRun = false }
}
$('#coop').onclick = coop

/* ---------- 農機 GPS 讀數 ---------- */
function gpsLine () {
  if (!job || !veh || !curFence) return
  const p = veh.getLatLng(), m = toM(p), [, , d] = onEdge(curFence, m)
  $('#gps').textContent = `GPS（模擬）${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}　離電子圍籬邊 ${d.toFixed(1)} 公尺`
}

/* ---------- 定時自主巡田 ---------- */
let sched = lload('sched', { '06:30': true, '16:00': true }), schedLast = ''
function schedRun (label) {
  KEYS.forEach((k) => { if (!(job && job.c === CROPS[k])) { patrol(k, true); record(k, `定時巡田開始（${label}）`, '', 'info') } })
}
function drawSched () {
  $$('[data-sch]').forEach((x) => (x.checked = !!sched[x.dataset.sch]))
  const now = new Date(), on = Object.keys(sched).filter((t) => sched[t]).sort()
  const next = on.map((t) => { const d = new Date(now); d.setHours(+t.slice(0, 2), +t.slice(3), 0, 0); if (d < now) d.setDate(d.getDate() + 1); return [t, d] }).sort((a, b) => a[1] - b[1])[0]
  $('#schedNext').textContent = next ? `下一次自動巡田：${next[0]}（還有 ${Math.round((next[1] - now) / 60000)} 分鐘），五塊田的機器人一起出發。` : '沒有排定巡田時間。'
}
$$('[data-sch]').forEach((x) => (x.onchange = () => { sched[x.dataset.sch] = x.checked; lsave('sched', sched); drawSched() }))
$('#schedNow').onclick = () => schedRun('模擬時間到')
setInterval(() => {
  const t = new Date().toTimeString().slice(0, 5), key = new Date().toLocaleDateString('sv') + t
  if (sched[t] && key !== schedLast) { schedLast = key; schedRun(t) }
  drawSched()
}, 15000)
drawSched()

/* ---------- 長輩模式：選田、澆水、念給我聽 ---------- */
$('#eCrops').innerHTML = KEYS.map((k) => `<button data-ec="${k}">${CROPS[k].name}</button>`).join('')
$$('[data-ec]').forEach((x) => (x.onclick = () => { select(x.dataset.ec, false); $$('[data-ec]').forEach((y) => y.setAttribute('aria-pressed', y === x)) }))
$$('[data-ec]')[0].setAttribute('aria-pressed', true)

/* ---------- 簡報內容選單 ---------- */
$('#menuBtn').onclick = (e) => { e.stopPropagation(); $('#menuList').hidden = !$('#menuList').hidden }
document.addEventListener('click', () => ($('#menuList').hidden = true))
$$('#menuList [data-open]').forEach((x) => x.addEventListener('click', () => ($('#menuList').hidden = true)))

/* ---------- 功能對照表：簡報每一句對到網站哪裡 ---------- */
const TAGS = { real: ['真實運算', '資料或運算是真的'], data: ['真實資料', '真的資料，但不是田裡的感測器'], sub: ['代替', '用別的真實東西暫時代替'], sim: ['模擬', '畫面模擬，沒有實體'], future: ['規劃', '還沒做出來的設計'] }
const FEATS = [
  ['第 1 頁・AI 人型巡田機器人', [
    ['定時自主巡田', '機器人分頁「定時自主巡田」，時間到五台一起出發', 'sim', () => { tab('patrol') }],
    ['第一人稱即時影像回傳', '機器人視角：俯視跟隨（空照圖）或田邊 360 實景（Google 街景）', 'sub', () => { tab('patrol'); setCamera('street') }],
    ['AI 辨識病蟲害', '機器人走到附近發現異常、標出名稱並自動記錄；另有照片葉色分析（本機真的在算）', 'sim', () => { tab('patrol') }],
    ['AI 辨識動物入侵', '「野狗闖入」考題：機器人偵測到後通知，農機自動停', 'sim', () => { tab('patrol') }]]],
  ['第 1 頁・IoT 智慧農業設備', [
    ['監測土壤濕度、溫度', '感測灌溉分頁的儀表與地圖上的感測桿（含座標）', 'data', () => { tab('sense') }],
    ['水田水位', '水位計：手動回報或灌溉時模擬上升', 'sim', () => { select('rice'); tab('sense') }],
    ['智慧灌溉建議', '依作物階段的適宜範圍、雨量、輪灌，機器人給建議或自動放水', 'real', () => { tab('sense') }],
    ['遠端控制', '感測灌溉分頁的「遠端智慧灌溉」', 'sim', () => { tab('sense') }]]],
  ['第 1 頁・智慧農務管理網站', [
    ['大字體、大按鈕', '右上「長輩模式」', 'real', () => $('#elder').click()],
    ['語音提示', '右上「語音提示」＋長輩模式「念給我聽」，用瀏覽器語音真的會念', 'real', () => $('#voice').click()],
    ['整合儀表板、地圖與遠端控制', '主畫面：地圖＋儀表＋控制在同一頁', 'real', () => {}]]],
  ['第 1 頁・遠端智慧灌溉 7 步驟', [
    ['手機按鈕 → 雲端 → 控制器抽水開閥 → 水位感測 → 自動停止 → 網站顯示完成', '「遠端智慧灌溉」逐步亮燈，閥門與水位真的連動', 'sim', () => { select('corn'); tab('sense') }]]],
  ['第 2 頁・未來可延伸科技', [
    ['整地、插秧串接插秧機與鐵牛，結合 GPS 自動駕駛', '智慧農機分頁：鐵牛整地、插秧機插秧，有 GPS 讀數與電子圍籬', 'sim', () => { select('rice'); tab('job') }],
    ['機器人巡邏辨識 → 無人機精準噴藥 → 自動化農機', '智慧農機分頁「一鍵多機協同」；噴藥可選「只噴機器人標記的地方」', 'sim', () => { select('corn'); tab('job') }],
    ['模組化套件推廣至朴子、義竹', '簡報內容選單「推廣套件」', 'future', () => modal('kits')]]],
  ['第 2 頁・SDGs 與總結', [
    ['SDG 11、2、9 的成果呼應', '簡報內容選單「SDG 成果」，數字來自這次展示累積的模擬', 'sim', () => modal('sdg')]]],
  ['QR code', [
    ['農場 3D 空間虛擬導覽', '簡報內容選單「3D 農場配置」（你們自己的模型）', 'real', () => modal('farm3d')],
    ['智慧農務管理網站 QR', '簡報內容選單「掃描體驗」，網站放上網路後做成 QR', 'real', () => modal('qr')]]],
]
function drawFeats () {
  $('#featTable').innerHTML = FEATS.map(([h, rows], g) => `<h3>${h}</h3>` + rows.map(([a, b, t], i) => `<div class="frow"><div><b>${a}</b><span>${b}</span></div><i class="tag ${t}" title="${TAGS[t][1]}">${TAGS[t][0]}</i><button data-f="${g}-${i}">試試看</button></div>`).join('')).join('')
  $$('#featTable [data-f]').forEach((x) => (x.onclick = () => { const [g, i] = x.dataset.f.split('-'); modal(); FEATS[g][1][i][3]() }))
}
drawFeats()

/* ---------- 推廣套件（規劃）：朴子、義竹 ---------- */
const KITS = {
  patrol: ['巡田模組', ['巡田機器人 1 台（含充電點）', '鏡頭與病蟲害辨識模組', '巡田紀錄與通知（網站）']],
  water: ['灌溉模組', ['土壤濕度＋土溫桿 2 支', '氣象桿 1 支', '水田水位計或滴灌電磁閥', '現場控制器（抽水、開閥）', '雲端傳訊']],
  machine: ['農機自動化模組', ['GPS 定位模組', '串接插秧機／鐵牛的控制模組', '電子圍籬與人員偵測停車']],
}
let kitMap, kitPick = { patrol: true, water: true, machine: false }, kitTown = '朴子'
const TOWNS = { 朴子: [23.4648, 120.2468], 義竹: [23.3361, 120.2437], 鹿草: [23.4, 120.3] }
function drawKits () {
  $('#kitPick').innerHTML = Object.entries(KITS).map(([k, [n]]) => `<label class="confirm"><input type="checkbox" data-kit="${k}" ${kitPick[k] ? 'checked' : ''}> ${n}</label>`).join('')
  $$('[data-kit]').forEach((x) => (x.onchange = () => { kitPick[x.dataset.kit] = x.checked; drawKits() }))
  const picked = Object.entries(KITS).filter(([k]) => kitPick[k])
  $('#kitList').innerHTML = `<b>${kitTown}的套件（規劃）</b>` + (picked.map(([, [n, items]]) => `<h4>${n}</h4><ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>`).join('') || '<p>還沒選模組。</p>')
  $$('[data-town]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.town === kitTown))
}
function openKits () {
  if (!kitMap) {
    kitMap = L.map('kitMap', { zoomSnap: 0.25 }).setView([23.4, 120.27], 11)
    L.tileLayer('https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/{z}/{y}/{x}', { maxZoom: 18 }).addTo(kitMap)
    Object.entries(TOWNS).forEach(([n, p]) => L.marker(p, { icon: L.divIcon({ className: 'town', html: n === '鹿草' ? '鹿草（示範）' : n, iconSize: [96, 26] }) }).addTo(kitMap).on('click', () => { if (n !== '鹿草') { kitTown = n; drawKits() } }))
  }
  setTimeout(() => { kitMap.invalidateSize(); kitMap.fitBounds(Object.values(TOWNS), { padding: [40, 40] }) }, 100)
  drawKits()
}
$$('[data-town]').forEach((x) => (x.onclick = () => { kitTown = x.dataset.town; drawKits() }))

/* ---------- SDG 成果（數字來自展示累積的模擬） ---------- */
function drawSdg () {
  const nSensor = KEYS.length * 4, hand = Math.round(STATS.handMin), alerts = records.filter((r) => r.level === 'alert').length
  $('#sdg11').innerHTML = `<li>長輩模式：大字、大按鈕、語音</li><li>機器人代替人走了 <b>${Math.round(STATS.walked)}</b> 公尺（模擬）</li><li>朴子、義竹的套件規劃見「推廣套件」</li>`
  $('#sdg2').innerHTML = `<li>無人機噴藥，背噴霧器要 <b>${hand}</b> 分鐘的量，人不用下田（模擬）</li><li>精準噴藥少噴了 <b>${jiaText(STATS.savedM2)}</b></li><li>機器人記下 <b>${alerts}</b> 件待處理或已處理異常</li>`
  $('#sdg9').innerHTML = `<li>五塊田共 <b>${nSensor}</b> 個感測／控制點（預定裝設）</li><li>五台巡田機器人、無人機、鐵牛、插秧機</li><li>紀錄 <b>${records.length}</b> 筆，可匯出表格</li>`
}

/* ---------- QR：網站網址 → QR，可下載放簡報 ---------- */
const qrSvg = (url) => { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q }
function drawQr (url) {
  if (!/^https?:\/\//i.test(url)) { $('#qrOut').innerHTML = ''; $('#qrDl').disabled = true; return ($('#qrNote').textContent = '請貼上以 https:// 開頭的網址。') }
  const q = qrSvg(url); $('#qrOut').innerHTML = q.createSvgTag({ cellSize: 6, margin: 3, scalable: true })
  $('#qrNote').textContent = '用手機鏡頭掃掃看，要打開同一個網站才對。'; $('#qrDl').disabled = false; $('#qrDl').dataset.url = url
}
$('#qrUrl').oninput = () => drawQr($('#qrUrl').value.trim())
$('#qrDl').onclick = () => {
  const q = qrSvg($('#qrDl').dataset.url), n = q.getModuleCount(), cell = Math.ceil(1200 / (n + 8)), size = cell * (n + 8)
  const cv = document.createElement('canvas'); cv.width = cv.height = size
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, size, size); g.fillStyle = '#14301f'
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect((c + 4) * cell, (r + 4) * cell, cell, cell)
  cv.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = '智慧農務網站QR.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000) })
}

onModal = (id) => {
  if (id === 'kits') openKits()
  if (id === 'sdg') drawSdg()
  if (id === 'qr') { if (/^https?:/.test(location.href)) $('#qrUrl').value = location.href; drawQr($('#qrUrl').value.trim()) }
}
setInterval(() => { if (cur && !$('#sdg').hidden) drawSdg() }, 2000)
drawIrr(); refreshSpot()
