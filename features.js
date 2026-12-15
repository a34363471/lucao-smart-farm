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
  const mins = Math.round((target - level(k)) / (k === 'rice' ? 0.1 : 0.2))
  setSpeed(300, `${CROPS[k].name}田灌水中（真實約 ${mins} 分鐘），為了示範`)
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
  } finally { IRR[k] = false; if (!coopRun && !demo) setSpeed(1); if (cur.key === k) drawIrr() }
}
$('#irr').onclick = () => irrigate()
const _drawSense = drawSense
drawSense = function () { _drawSense(); drawIrr() }

/* ---------- 噴藥範圍：整塊／指定一塊／機器人標記處 ---------- */
let spotPt = null, spotMode = 'all'
const spotSize = () => +$('#spotSize').value
const centroidM = (P) => [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length]
spotOn = () => mk === 'drone' && spotMode !== 'all' && !!spotPt
spotPicking = () => mk === 'drone' && spotMode === 'pick' && $('#job').classList.contains('on')
spotBox = (fence) => {
  if (!spotPt) return fence
  const c = inPoly(fence, spotPt) ? spotPt : centroidM(fence)
  for (let h = spotSize() / 2; h >= 3; h -= 1) {
    const box = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([a, b]) => [c[0] + a, c[1] + b])
    if (box.every((p) => inPoly(fence, p))) return box
  }
  return fence
}
pickSpot = (ll) => { spotPt = toM(ll); painted.clearLayers(); veh?.remove(); plan() }
function refreshSpot () {
  if (!cur) return
  const robotRec = records.find((x) => x.k === cur.key && x.level === 'alert' && !x.done && x.pos)
  if (spotMode === 'robot') spotPt = robotRec ? toM(L.latLng(robotRec.pos)) : null
  else if (spotMode === 'pick') { if (!spotPt) spotPt = centroidM(BOTS[cur.key].P) } else spotPt = null
  $$('[data-rg]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.rg === spotMode))
  const s = spotSize()
  $('#spotSizeBox').hidden = spotMode === 'all'
  $('#spotSizeV').textContent = `${s} 公尺`
  $('#askRobot').hidden = !(spotMode === 'robot' && !spotPt)
  $('#rangeNote').textContent = spotMode === 'all' ? `整塊田 ${jiaText(cur.m2)}（${dimsText(cur)}）`
    : spotMode === 'pick' ? `${s} × ${s} 公尺 = ${s * s} 平方公尺 ≈ ${jiaText(s * s)}（1 分約 970 平方公尺，約 2.3 個籃球場）。在地圖上點別的位置可以換地方。`
      : robotRec ? `機器人標記：${robotRec.what.replace('發現', '')}（${robotRec.t.slice(5)}），噴 ${s} × ${s} 公尺 ≈ ${jiaText(s * s)}` : '機器人還沒有標記任何地方。'
}
spotReset = () => { spotPt = null; spotMode = 'all' }
const _plan = plan
plan = function () { if (cur) refreshSpot(); _plan() }
$$('[data-rg]').forEach((x) => (x.onclick = () => { spotMode = x.dataset.rg; spotPt = null; painted.clearLayers(); veh?.remove(); plan() }))
$('#spotSize').oninput = () => { painted.clearLayers(); veh?.remove(); plan() }
$('#askRobot').onclick = () => { const [n, a] = ISSUES[cur.key][0]; tab('patrol'); place(n, a, false); toast('機器人出發去找了，找到後回「農機作業」就會有標記') }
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
  const rec = used && spotMode === 'robot' && records.find((x) => x.k === used.k && x.level === 'alert' && !x.done && x.pos)
  _finish2(ok)
  if (used) {
    STATS.savedM2 += Math.max(0, used.saved)
    if (rec) rec.done = true
    record(used.k, rec ? '精準噴藥完成，這個異常已處理' : '指定位置噴藥完成', `只噴一小塊，比整塊田少噴約 ${jiaText(Math.max(0, used.saved))}。`, 'info'); lsave('records', records); drawRecords()
  }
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
    setSpeed(300, '一鍵協同為了示範')
    if (crop) {
      drawCoop(list, 0, '機器人走在田埂上，找蟲害…'); tab('patrol')
      const [name, advice] = ISSUES[k][0]; place(name, advice, false)
      await until(() => !b.issues.length, 150)
      drawCoop(list, 1, `標記：${name}`); await nap(1500)
      tab('job'); machine('drone'); spotMode = 'robot'; refreshSpot(); plan(); drawCoop(list, 2, '無人機飛過去，只噴這一小塊。')
      await launch(); await until(() => !job, 200)
      drawCoop(list, 4, '完成。藥只用在有問題的地方。')
    } else {
      drawCoop(list, 0, '機器人沿田埂巡一圈…'); tab('patrol'); patrol(k, true)
      await until(() => b.mode !== 'patrol', 120)
      drawCoop(list, 1, '確認沒有人和動物，解除鎖定，鐵牛出發。'); tab('job'); machine('tractor'); plan(); await launch()
      await until(() => !job, 200)
      drawCoop(list, 2, '整地完成，換插秧機。'); machine('planter'); plan(); await launch()
      await until(() => !job, 200)
      drawCoop(list, 3, '插秧完成（一期作約 1–2 月插秧，這裡是模擬）。'); await nap(1500)
      drawCoop(list, 4, '機器人開始每天巡田。')
    }
  } catch (e) { if (e.message !== 'coop-stop') throw e; drawCoop(list, -1, '協同任務已停止。') } finally { coopRun = false; if (!demo) setSpeed(1) }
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
$$('[data-ec]').forEach((x) => (x.onclick = () => { select(x.dataset.ec); $$('[data-ec]').forEach((y) => y.setAttribute('aria-pressed', y.dataset.ec === cur.key)) }))
$$('[data-ec]')[0].setAttribute('aria-pressed', true)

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
  if (id === 'qr') { if (/^https?:/.test(location.href)) $('#qrUrl').value = location.href; drawQr($('#qrUrl').value.trim()) }
}
setInterval(() => { if (!$('#blocks').hidden) drawSdg() }, 2000)

/* ---------- 出發前自動安全檢查、擋住時的說明 ---------- */
async function preflight (resumeCase) {
  const d = +$('#fence').value
  const steps = [
    [`電子圍籬已設定（離田邊 ${d} 公尺）`, 500, () => ''],
    ['機器人鏡頭巡視：田裡沒有人和動物', 1400, () => (!resumeCase && (intruder?._map || BOTS[cur.key].issues.some((i) => i.moving))) ? '偵測到有人或動物在田裡，不能出發' : ''],
    ['天氣：風速和降雨', 700, () => (mk === 'drone' && sprayBlock() ? 'warn:' + sprayBlock() + '。實際今天不會起飛，這次只是路線模擬' : '')],
    ['網路與緊急停止按鈕正常（模擬）', 600, () => ''],
    ['GPS 定位正常（模擬）', 600, () => ''],
  ]
  const ul = $('#checks'); ul.innerHTML = steps.map(([t]) => `<li class="wait">${t}</li>`).join('')
  for (let i = 0; i < steps.length; i++) {
    await nap(steps[i][1])
    const res = steps[i][2](), li = ul.children[i]
    if (res.startsWith('warn:')) { li.className = 'warn'; li.textContent += `　⚠ ${res.slice(5)}` }
    else if (res) { li.className = 'no'; li.textContent = res; toast(res); $('#jobState').textContent = res + '。'; return false }
    else li.className = 'ok'
  }
  return true
}
async function launch () {
  if (preBusy || blocker()) throw new Error('coop-stop')
  preBusy = true; checks()
  const paused = !!job?.paused, ok = await preflight(paused)
  preBusy = false
  if (!ok) { checks(); throw new Error('coop-stop') }
  $('#clear').checked = true
  if (paused) resume(); else start()
  checks()
}
$('#go').onclick = async () => {
  if (preBusy) return
  const b = blocker()
  if (b) { toast(b); $('#blockCard').classList.add('shake'); setTimeout(() => $('#blockCard').classList.remove('shake'), 600); return }
  try { await launch() } catch (e) { if (e.message !== 'coop-stop') throw e }
}
const _checks = checks
checks = function () { _checks(); uiJob() }
function uiJob () {
  if (!cur) return
  const k = cur.key, s = blocker(), box = $('#blockCard')
  $('#rangeBox').dataset.m = mk === 'drone' ? 'drone' : 'other'
  box.hidden = !s
  if (!s) return
  const btn = []
  let text = s
  if (mk === 'tractor') { text = `這塊田現在是${cur.name}（${STAGES[k][stageOf(k)][0]}），整地會把作物毀掉，所以鐵牛不會出發。`; btn.push(['demo', '改成演示：假設這塊田已收成，來試整地']); if (k !== 'rice') btn.push(['rice', '改去已收割的稻田']) }
  if (mk === 'drone') btn.push(demoFallow[k] ? ['real', '回到真實狀態（田裡有作物）'] : ['corn', '改去玉米田（真的有作物）'])
  if (mk === 'planter') btn.push(['till', '先去整地'])
  $('#blockText').textContent = text
  $('#blockBtns').innerHTML = btn.map(([a, t]) => `<button data-bk="${a}">${t}</button>`).join('')
  $$('#blockBtns [data-bk]').forEach((x) => (x.onclick = () => {
    const a = x.dataset.bk
    if (a === 'demo') { demoFallow[k] = true; record(k, '演示情境：假設這塊田已收成', '只為了示範整地，不代表真實狀態。', 'info'); drawToday(); drawSense(); plan() }
    if (a === 'real') { delete demoFallow[k]; machines(true); drawToday(); drawSense(); plan() }
    if (a === 'rice') select('rice')
    if (a === 'corn') select('corn')
    if (a === 'till') machine('tractor')
  }))
}
drawIrr(); refreshSpot(); uiJob()

/* ---------- 幫你選好：看這塊田現在的情況，直接把該做的事選好（像長輩模式一樣不用自己找） ---------- */
const toGo = () => $('#go').scrollIntoView({ block: 'center', behavior: 'smooth' })
function todoFor (k) {
  const c = CROPS[k], out = [], w = wx?.[k]
  const alert = records.find((x) => x.k === k && x.level === 'alert' && !x.done)
  if (alert && c.machines.includes('drone') && !fallow(k)) out.push({ icon: '蟲', t: `機器人發現：${alert.what.replace('發現', '')}`, why: '無人機只要噴那一小塊，不用整塊田噴。', btn: '幫我選好：無人機噴那一小塊', m: 'drone', run: () => { tab('job'); machine('drone'); spotMode = 'robot'; plan(); toGo() } })
  if (fallow(k)) {
    if (!tilled[k]) out.push({ icon: '整', t: '田空著了，該整地', why: '收割後先把土翻鬆，下一期才好種。', btn: '幫我選好：鐵牛整地', m: 'tractor', run: () => { tab('job'); machine('tractor'); toGo() } })
    else if (c.machines.includes('planter')) out.push({ icon: '插', t: '地整好了，可以插秧', why: '插秧機照直線插，間距一致。', btn: '幫我選好：插秧機', m: 'planter', run: () => { tab('job'); machine('planter'); toGo() } })
  } else if (w) {
    const v = level(k), [lo] = range(k)
    if (v < lo && rain24(w) <= 5) out.push({ icon: '水', t: `${k === 'rice' ? '水位' : '土壤含水'}偏低（${v.toFixed(1)}${k === 'rice' ? ' 公分' : '%'}）`, why: '低於適合範圍，可以遠端澆水。', btn: '幫我澆水（遠端灌溉）', run: () => { tab('sense'); irrigate(k) } })
  }
  if (out.length < 2) out.push({ icon: '巡', t: '看看田裡有沒有問題', why: '機器人慢慢走一圈，發現問題會自己記下來。', btn: '派機器人巡田', run: () => { tab('patrol'); if (BOTS[k].mode === 'idle') $('#walk').click() } })
  return out
}
function drawNext () {
  if (!cur) return
  const list = todoFor(cur.key)
  $('#nextBox').innerHTML = '<b>現在建議這樣做（系統幫你選好了）</b>' + list.map((x, i) => `<div class="nx"><i>${x.icon}</i><div><strong>${x.t}</strong><span>${x.why}</span></div><button data-nx="${i}" class="primary">${x.btn}</button></div>`).join('')
  $$('#nextBox [data-nx]').forEach((b) => (b.onclick = () => list[+b.dataset.nx].run()))
}
const _drawToday = drawToday
drawToday = function () { _drawToday(); drawNext() }
setInterval(() => { if ($('#today').classList.contains('on')) drawNext() }, 4000)
const _tab = tab
tab = function (t) {
  _tab(t)
  if (t === 'job' && !job && cur) {
    const top = todoFor(cur.key).find((x) => x.m)
    const n = $('#pickNote')
    if (top) { machine(top.m); n.hidden = false; n.textContent = `系統幫你選好了：${top.t}，建議用「${MACHINES[top.m].label}」。` } else n.hidden = true
  }
}
drawNext()
