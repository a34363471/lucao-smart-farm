'use strict'
/* 主畫面（長輩和家人用同一個畫面）：
   上排燈號 → 右邊一句話結論 → 感測器卡 → 今天要做的事 → 要請別人做的 → 看詳細。
   地圖下面可以任選一台機器人看鏡頭。原本的功能都還在，收在「看詳細」裡。 */

const LV = { ok: ['正常', '#2f7048'], warn: ['要注意', '#d99a1b'], bad: ['要處理', '#b8392a'] }
const DONE = lload('done', {}) // 「做完了」：日期|田|時間 → 幾點按的
const doneKey = (k, t) => `${today()}|${k}|${t}`
const verbOf = (k) => (k === 'rice' ? '插秧' : k === 'corn' || k === 'okra' ? '播種' : '定植')
const unitOf = (k) => (k === 'rice' ? ' 公分' : '%')
const hhmm = () => new Date().toTimeString().slice(0, 5)
const setHtml = (el, html) => { if (el && el.__h !== html) { el.innerHTML = html; el.__h = html; return true } return false }
const waterMins = (k) => { const [lo, hi] = range(k); return Math.max(10, Math.round(((lo + hi) / 2 - level(k)) / (k === 'rice' ? 0.1 : 0.2) / 5) * 5) }

/* ---------- 每塊田現在怎樣：燈號、一句話、該按什麼 ---------- */
function status (k) {
  const c = CROPS[k], w = wx?.[k]
  if (!w) return { lv: 'ok', word: '讀取中', head: '正在讀取這塊田的資料…', why: '', acts: [] }
  const t = w.current.temperature_2m, r = rain24(w), noSpray = sprayBlock() ? '今天風大或會下雨，不要噴藥。' : ''
  const alert = records.find((x) => x.k === k && x.level === 'alert' && !x.done)
  if (alert) {
    const what = alert.what.replace(/^(機器人)?發現[：:]?/, '')
    return { lv: 'bad', word: '要處理', head: `機器人發現：${what}`, why: `${alert.advice || '去田裡看一下。'}（${alert.t.slice(5)} 記下的）`, acts: ['seeBot', ...(c.machines.includes('drone') && !fallow(k) ? ['spray'] : []), 'family', 'fixed'] }
  }
  if (fallow(k)) {
    if (ageOf(k) < 0) return { lv: 'warn', word: '準備種', head: `還沒種，${-ageOf(k)} 天後${verbOf(k)}`, why: `這段時間要整地、訂苗。整地請代耕業者用智慧鐵牛來做，你在這裡看得到進度。${noSpray}`, acts: tilled[k] ? ['family'] : ['till', 'family'] }
    if (tilled[k]) return { lv: 'ok', word: '整好地了', head: '地整好了，可以準備下一期', why: c.machines.includes('planter') ? '要插秧時，請代耕業者用插秧機來插。' : '可以準備種下一期了。', acts: c.machines.includes('planter') ? ['plant'] : ['family'] }
    return { lv: 'warn', word: '該整地', head: '收割完了，該整地', why: `土壤含水 ${soilNow(w, k).toFixed(0)}%，鐵牛下得去。請代耕業者用智慧鐵牛來翻土，下一期才好種。${noSpray}`, acts: ['till', 'family'] }
  }
  const v = level(k), [lo, hi] = range(k), u = unitOf(k), what = k === 'rice' ? '水位' : '土壤含水'
  if (r > 5) return { lv: 'warn', word: '快下雨', head: '快下雨了，先不要澆水', why: `未來 24 小時預估下 ${r.toFixed(0)} 公釐，先把排水溝清通。`, acts: ['seeBot'] }
  if (IRR[k] || valves[k]) return { lv: 'ok', word: '澆水中', head: '正在澆水', why: `${what}現在 ${v.toFixed(1)}${u}，到 ${((lo + hi) / 2).toFixed(0)}${u} 會自己關。`, acts: ['seeBot'] }
  if (v < lo) {
    const water = rotationOk() ? '圳水現在有輪到這區，可以澆。' : '圳水還沒輪到這區，輪到時系統會提醒你。'
    return { lv: 'warn', word: '有點乾', head: '有點乾，今天要澆水', why: `${what} ${v.toFixed(1)}${u}，${c.name}這時候要 ${lo}–${hi}${u}。大約澆 ${waterMins(k)} 分鐘。${r >= 1 ? `預報只會下 ${r.toFixed(0)} 公釐小雨，不夠濕，還是要澆。` : ''}${water}${noSpray}`, acts: ['water', 'seeBot'] }
  }
  if (v > hi) return { lv: 'warn', word: '太濕', head: '田太濕，先不要澆水', why: `${what} ${v.toFixed(1)}${u}，比 ${hi}${u} 高。水溝要通，不然根會爛。`, acts: ['seeBot'] }
  if (t < c.temp[0] && (k === 'melon' || k === 'watermelon')) return { lv: 'warn', word: '晚上會冷', head: '天氣冷，傍晚把網室關好', why: `現在 ${t.toFixed(0)} 度，${c.name}喜歡 ${c.temp[0]} 度以上。傍晚把溫網室側邊捲下來保溫。${noSpray}`, acts: ['seeBot', 'family'] }
  const cold = t < c.temp[0] ? `現在 ${t.toFixed(0)} 度比較冷，會長得慢一點。` : ''
  return { lv: 'ok', word: '正常', head: '一切正常', why: `${what} ${v.toFixed(1)}${u}，在 ${lo}–${hi}${u} 之間。${cold}機器人會照常巡田。${noSpray}`, acts: ['seeBot'] }
}

/* ---------- 按鈕做什麼 ---------- */
const ACT = {
  water: ['開始澆水', (k) => startWater(k)],
  seeBot: ['看機器人鏡頭', (k) => watchBot(k, true)],
  spray: ['預約代噴（無人機）', () => openJob('drone')],
  till: ['請代耕整地（智慧鐵牛）', () => openJob('tractor')],
  plant: ['請代耕插秧', () => openJob('planter')],
  family: ['請家人幫忙', (k) => callFamily(k)],
  fixed: ['已經處理好了', (k) => { const a = records.find((x) => x.k === k && x.level === 'alert' && !x.done); if (a) { a.done = true; lsave('records', records); drawRecords(); drawToday(); say2(`已記下：${a.what} 處理好了。`) } }],
}
// 按鈕上的（說明）放到第二行，不會在字中間斷開
const twoLine = (t) => t.replace(/（(.+)）$/, '<small class="sub2">（$1）</small>')
function say2 (t) { const m = $('#vMsg'); m.hidden = !t; m.textContent = t || '' }

async function startWater (k) {
  if (IRR[k]) return
  if (!rotationOk()) return say2('圳水還沒輪到這區，現在澆不到水。輪到時系統會提醒你；有抽水井的話可以在「看詳細 → 澆水」改設定。')
  say2(`開始澆水，大約 ${waterMins(k)} 分鐘。下面「看詳細 → 澆水」看得到 7 個步驟。（示範快轉，沒有真的開水）`)
  await irrigate(k)
  const note = irrState.k === k ? irrState.note : ''
  say2(/完成/.test(note) ? `${CROPS[k].name}田澆好了，土現在夠濕。（示範，沒有真的開水）` : note)
  refresh(true)
}
function openJob (m) {
  tab('job'); machine(m)
  const n = $('#pickNote'); n.hidden = false
  n.textContent = m === 'drone'
    ? '代噴：無人機要由有證照的代噴業者來飛。你在這裡選要噴哪裡、看航線，按下面的按鈕＝預約業者（示範）。噴完系統會自己算幾天後才能採。'
    : '代耕：智慧鐵牛、插秧機由代耕業者帶來，只能在紅色電子圍籬裡面跑。你在這裡看航線和進度，按下面的按鈕＝預約（示範）。'
}
function callFamily (k) {
  const s = status(k)
  record(k, '你按了「請家人幫忙」', s.head, 'info')
  say2('已經傳訊息給家人了。（示範，沒有真的傳出去）')
  speak('已經通知家人', true)
}

/* ---------- 機器人鏡頭：任選一台 ---------- */
function watchBot (k, scroll) {
  camKey = k === cur.key ? null : k
  follow.setView(toLL(camBot().pos), 19.25, { animate: false })
  drawBot(); street(true); drawBots()
  if (scroll) $('#rv').scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}
function drawBots () {
  const v = camBot()
  setHtml($('#botList'), '<b>看哪一台機器人</b>' + KEYS.map((k) => {
    const b = BOTS[k]
    const bat = Math.round(b.battery)
    return `<button data-bk="${k}" aria-selected="${b === v}"><span>🤖 ${b.n} 號・${b.c.name}田</span><small><i class="bat${bat < 30 ? ' low' : ''}"><i style="width:${bat}%"></i></i>${bat}%・${MODE[b.mode]}</small></button>`
  }).join(''))
  const b = v
  $('#camPatrol').textContent = b.mode === 'patrol' ? '叫它停下來' : '派它巡田'
}
$('#botList').addEventListener('click', (e) => { const x = e.target.closest('[data-bk]'); if (x) watchBot(x.dataset.bk) })
$('#camPatrol').onclick = () => {
  const b = camBot(), k = b.c.key
  if (b.mode === 'patrol') { b.path = []; b.mode = 'idle'; record(k, '你叫機器人停下來', '', 'info') } else patrol(k)
  drawBot(); drawBots()
}
$('#camHome').onclick = () => { const b = camBot(); goHome(b.c.key, '你叫它回去充電'); drawBots() }
$('#camFind').onclick = () => map.flyTo(toLL(camBot().pos), 19, { duration: 1 })

/* ---------- 感測器卡：量到什麼、裝在哪、資料哪來 ---------- */
let pickedSensor = null
const TAG = { '區域天氣模型推估': ['est', '區域推估'], 氣象預報: ['est', '氣象預報'], 模擬: ['sim', '模擬'] }
function judge (v, lo, hi, low = '偏乾', high = '偏濕') { return v < lo ? ['warn', low] : v > hi ? ['warn', high] : ['ok', '剛好'] }
function rbar (v, lo, hi, min, max) {
  const p = (x) => Math.max(0, Math.min(100, (x - min) / (max - min) * 100))
  return `<div class="rbar"><i style="left:${p(lo)}%;width:${p(hi) - p(lo)}%"></i><b style="left:${p(v)}%"></b></div>`
}
function sensorInfo (k, id) {
  const c = CROPS[k], w = wx?.[k]
  if (!w) return { val: '讀取中', lv: 'ok', word: '', more: '', bar: '', short: '…' }
  const i = nowIdx(w), cw = w.current
  if (id === '土1' || id === '土2') {
    const v = soilNow(w, k), [lo, hi] = c.soil, [lv, word] = judge(v, lo, hi)
    return { val: `${v.toFixed(0)}%`, lv, word, bar: rbar(v, lo, hi, 0, 55), more: `${c.name}現在要 ${lo}–${hi}%・土溫 ${w.hourly.soil_temperature_6cm[i].toFixed(0)}°`, short: `${v.toFixed(0)}%` }
  }
  if (id === '氣') {
    const t = cw.temperature_2m, [lv, word] = judge(t, c.temp[0], c.temp[1], '偏冷', '偏熱'), wind = cw.wind_speed_10m
    return { val: `${t.toFixed(0)}°C`, lv, word, bar: '', more: `濕度 ${cw.relative_humidity_2m}%・風 ${wind.toFixed(1)} 公尺／秒（${wind > WIND ? '太大，不能噴藥' : '可以噴藥'}）・未來 24 小時會下 ${rain24(w).toFixed(0)} 公釐雨`, short: `${t.toFixed(0)}°` }
  }
  if (id === '水') {
    if (fallow(k)) return { val: '沒放水', lv: 'ok', word: '整地期', bar: '', more: `閘門${valves[k] ? '開著' : '關著'}`, short: '無水' }
    const v = sim.rice, [lo, hi] = c.water, [lv, word] = judge(v, lo, hi, '太淺', '太深')
    return { val: `${v.toFixed(1)} 公分`, lv, word, bar: rbar(v, lo, hi, 0, 15), more: `要 ${lo}–${hi} 公分・閘門${valves[k] ? '開著' : '關著'}`, short: `${v.toFixed(1)}cm` }
  }
  const last = records.find((r) => r.k === k && /放水|灌溉|關水/.test(r.what))
  return { val: valves[k] ? '開著' : '關著', lv: 'ok', word: valves[k] ? '澆水中' : '', bar: '', more: last ? `上次：${last.t.slice(5)} ${last.what.replace(/（.*$/, '').slice(0, 16)}` : '今天還沒開過', short: valves[k] ? '開' : '關' }
}
const SICON = (id) => (/土/.test(id) ? '🌱' : /氣/.test(id) ? '🌡️' : /水/.test(id) ? '💧' : /閥|閘|門/.test(id) ? '🚰' : '📡')
function drawSensors () {
  const k = cur.key, w = wx?.[k], list = sensors(k), n = BOTS[k].n
  const html = list.map(([id, what, , where, , src]) => {
    const s = sensorInfo(k, id), [tc, tt] = TAG[src] || ['sim', src]
    return `<button class="scard${pickedSensor === id ? ' sel' : ''}" data-sn="${id}"><span class="sh"><b><i class="sic">${SICON(id)}</i>${n}-${id}　${what.replace(/（.*）/, '')}</b><i class="tg ${tc}">${tt}</i></span><span class="v c-${s.lv}">${s.val}${s.word ? `<em>${s.word}</em>` : ''}</span>${s.bar}<small>裝在${where}</small><small>${String(s.more).replace(/・/g, '<br>').replace(/（/g, '<br>（')}</small></button>`
  }).join('')
  const last = records.find((r) => r.k === k && r.level === 'alert' && !r.done) || records.find((r) => r.k === k)
  const cam = `<button class="scard" data-sn="cam"><span class="sh"><b><i class="sic">📷</i>${n} 號機器人的鏡頭</b><i class="tg sim">模擬</i></span><span class="v c-${last?.level === 'alert' && !last.done ? 'bad' : 'ok'}">${MODE[BOTS[k].mode]}</span><small>最近一筆：${last ? `${last.t.slice(11)} ${esc(last.what).slice(0, 18)}` : '還沒有紀錄'}</small><small>點一下看鏡頭</small></button>`
  setHtml($('#sCards'), html + cam)
  $('#sNote').textContent = w ? `「區域推估」＝鹿草附近約 10 公里的天氣模型（Open-Meteo），${cw2(w)} 更新，不是田裡實際量的；五塊田的數字會很接近。感測桿裝好後會換成「實測」。` : ''
}
const cw2 = (w) => w.current.time.slice(11)
$('#sCards').addEventListener('click', (e) => {
  const x = e.target.closest('[data-sn]'); if (!x) return
  if (x.dataset.sn === 'cam') return watchBot(cur.key, true)
  pickSensor(x.dataset.sn, false)
})
function pickSensor (id, fromMap) {
  pickedSensor = id; drawSensors(); markSensors()
  const p = sensors(cur.key).find((s) => s[0] === id)?.[2]
  if (p && !fromMap) map.flyTo(toLL(p), 19.5, { duration: 0.8 })
  if (fromMap) $(`[data-sn="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
// 地圖上的感測器直接寫數值，點了右邊跳到那張卡
const _sensorList = sensorList
sensorList = function () {
  _sensorList()
  if (!cur) return
  const k = cur.key, list = sensors(k)
  sensorLayer.getLayers().forEach((m, i) => {
    const id = list[i]?.[0]; if (!id) return
    m.setIcon(L.divIcon({ className: `sn2${pickedSensor === id ? ' sel' : ''}`, iconSize: null, html: `${id} ${sensorInfo(k, id).short}` }))
    m.off('click').on('click', () => pickSensor(id, true))
  })
}
const markSensors = () => sensorList()

/* ---------- 今天要做的事：每一行都能按 ---------- */
function todoRows (k) {
  const si = stageOf(k), now = hhmm(), s = status(k), rows = []
  if (s.acts.includes('water')) rows.push({ t: '現在', who: 'F', what: `澆水，大約 ${waterMins(k)} 分鐘`, sub: rotationOk() ? '圳水有輪到這區' : '圳水還沒輪到這區', btn: IRR[k] ? null : 'water', state: IRR[k] ? '澆水中…' : '' })
  STAGES[k][si][3].forEach(([t, what, who]) => {
    const due = now >= t, dk = doneKey(k, t)
    const row = { t, who, what, sub: '', btn: null, state: '' }
    if (who === 'R' || who === 'S') {
      row.state = due ? '做完了' : '時間到自己做'
      if (who === 'R') { row.btn = 'seeBot'; row.sub = due ? '機器人做完了，可以看鏡頭' : '' }
    } else if (who === 'C') {
      row.btn = 'callBuyer'; row.sub = '收購商會打電話來確認（示範）'
    } else if (DONE[dk]) {
      row.state = `做完了 ${DONE[dk]}`; row.btn = 'undo'; row.done = true
    } else {
      row.btn = /代耕|鐵牛/.test(what) ? (s.acts.includes('till') ? 'till' : 'done') : /聯絡|收購|出貨/.test(what) ? 'callBuyer' : 'done'
      row.sub = due ? '時間到了' : ''
    }
    rows.push(row)
  })
  return rows
}
const ROWBTN = { water: '開始澆水', seeBot: '看鏡頭', callBuyer: '打給收購商', done: '做完了', undo: '還沒做', till: '請代耕' }
const WHO2 = { R: ['機器人', 'wR'], S: ['系統', 'wS'], F: ['你', 'wF'], C: ['收購商', 'wC'] }
function drawTodo () {
  const k = cur.key
  setHtml($('#todo'), todoRows(k).map((r, i) => `<li class="${r.done ? 'done' : ''}"><time>${r.t}</time><span class="t"><i class="wh ${WHO2[r.who][1]}">${WHO2[r.who][0]}</i>${r.what}${r.sub ? `<small>${r.sub}</small>` : ''}</span><span class="r">${r.state ? `<em>${r.state}</em>` : ''}${r.btn ? `<button data-row="${i}" class="${r.btn === 'water' ? 'primary' : ''}">${ROWBTN[r.btn]}</button>` : ''}</span></li>`).join(''))
}
$('#todo').addEventListener('click', (e) => {
  const x = e.target.closest('[data-row]'); if (!x) return
  const k = cur.key, r = todoRows(k)[+x.dataset.row]; if (!r) return
  const dk = doneKey(k, r.t)
  if (r.btn === 'water') startWater(k)
  else if (r.btn === 'seeBot') watchBot(k, true)
  else if (r.btn === 'till') openJob('tractor')
  else if (r.btn === 'callBuyer') { record(k, `打給收購商：${r.what}`, '', 'info'); say2('示範：會用手機撥給你登記的收購商。（沒有真的撥出去）') }
  else if (r.btn === 'done') { DONE[dk] = hhmm(); lsave('done', DONE); record(k, `做完了：${r.what}`, '', 'info') }
  else if (r.btn === 'undo') { delete DONE[dk]; lsave('done', DONE) }
  drawTodo()
})

/* ---------- 結論、燈號、通知 ---------- */
function drawVerdict () {
  const k = cur.key, c = cur, s = status(k), si = stageOf(k)
  $('#verdict').className = `verdict lv-${s.lv}`
  $('#vStage').innerHTML = `<i class="lampb" style="background:${LV[s.lv][1]}">${LV[s.lv][0]}</i>${c.village}・${c.name}田 ${jiaText(c.m2)}・${STAGES[k][si][0]}${ageOf(k) >= 0 ? `（第 ${ageOf(k)} 天）` : ''}`
  $('#vHead').textContent = s.head
  $('#vWhy').textContent = s.why
  setHtml($('#vBtns'), s.acts.map((a, i) => `<button data-act="${a}" class="${i === 0 && a !== 'seeBot' ? 'primary' : ''}">${twoLine(ACT[a][0])}</button>`).join(''))
}
$('#vBtns').addEventListener('click', (e) => { const x = e.target.closest('[data-act]'); if (x) ACT[x.dataset.act][1](cur.key) })
$('#hireSpray').onclick = () => openJob('drone')
$('#hireTill').onclick = () => openJob('tractor')
$('#callFamily').onclick = () => callFamily(cur.key)

function drawLamps () {
  KEYS.forEach((k) => { const s = status(k); $(`#lamp-${k}`).style.background = LV[s.lv][1]; $(`#st-${k}`).textContent = s.word })
}
function notes () {
  const out = []
  KEYS.forEach((k) => { const s = status(k); if (s.lv !== 'ok') out.push({ k, lv: s.lv, t: `${CROPS[k].name}田：${s.head}` }) })
  const w = wx?.[KEYS[0]]
  if (w) warnings(w).forEach((t) => out.push({ k: null, lv: 'warn', t: `天氣：${t}` }))
  return out
}
function drawBell () {
  const list = notes()
  $('#badge').textContent = list.length || ''; $('#badge').hidden = !list.length
  setHtml($('#bellBox'), list.length
    ? list.map((n, i) => `<button class="ni" data-ni="${i}"><i class="lampb" style="background:${LV[n.lv][1]}">${LV[n.lv][0]}</i>${esc(n.t)}</button>`).join('')
    : '<p>現在沒有要注意的事。</p>')
}
$('#bellBox').addEventListener('click', (e) => { const x = e.target.closest('[data-ni]'); if (!x) return; const n = notes()[+x.dataset.ni]; if (n?.k) select(n.k); $('#bellBox').hidden = true })
function pop (btn, box) {
  btn.onclick = (e) => { e.stopPropagation(); const open = box.hidden; $$('.popbox').forEach((b) => (b.hidden = true)); box.hidden = !open; btn.setAttribute('aria-expanded', open) }
}
pop($('#bell'), $('#bellBox')); pop($('#moreBtn'), $('#moreBox'))
document.addEventListener('click', (e) => { if (!e.target.closest('.pop')) $$('.popbox').forEach((b) => (b.hidden = true)) })
$('#moreBox').addEventListener('click', (e) => { if (e.target.closest('button') && e.target.id !== 'voice') $('#moreBox').hidden = true })

const drawSayAll = (on) => { $('#sayAll').textContent = on ? '⏹ 停止念' : '🔊 念給我聽'; $('#sayAll').classList.toggle('on', on) }
$('#sayAll').onclick = () => {
  if (!hasTTS) return toast('這個瀏覽器沒有語音功能')
  if ($('#sayAll').classList.contains('on')) { speechSynthesis.cancel(); return drawSayAll(false) }
  const k = cur.key, mine = todoRows(k).filter((r) => r.who === 'F' && !r.done).map((r) => r.what)
  drawSayAll(true)
  speak(`${cur.name}田。${$('#vHead').textContent}。${$('#vWhy').textContent}${mine.length ? `今天你要做：${mine.join('、')}。` : ''}`, true, () => drawSayAll(false))
}

/* ---------- 原本的分頁改成「看詳細」：打開對應的區塊 ---------- */
const _tab3 = tab
tab = function (t) {
  _tab3(t)
  if (t === 'today') return $('aside').scrollTo({ top: 0, behavior: 'smooth' })
  const d = $('#d-' + t); if (!d) return
  d.open = true
  setTimeout(() => d.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
}
// 打開「農機」才畫圍籬和航線；收起來就拿掉，地圖不會一直留著線
$$('.dsec').forEach((d) => d.addEventListener('toggle', () => {
  if (d.id !== 'd-job') return
  if (d.open) plan(); else if (!job) { preview.clearLayers(); painted.clearLayers(); veh?.remove() }
}))

/* ---------- 換田、定時更新 ---------- */
function refresh () {
  if (!cur) return
  drawLamps(); drawVerdict(); drawSensors(); drawTodo(); drawBots(); drawBell()
}
const _select2 = select
select = function (k, fly) {
  const changed = cur?.key !== k; _select2(k, fly)
  if (changed) { pickedSensor = null; say2('') }
  refresh(); drawBots()
  $(`#crops [data-k="${k}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) // 手機上五塊田會左右捲，選到的要看得到
}
const _drawRecords = drawRecords
drawRecords = function () { _drawRecords(); if (cur) { drawBell(); drawLamps() } }
setInterval(refresh, 2000)
setInterval(() => { if (cur) sensorList() }, 10000)
refresh()
