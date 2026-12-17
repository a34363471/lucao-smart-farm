'use strict'
/* 系統積木：要準備什麼、幾個、每塊是什麼、安全怎麼顧、名詞小字典、3D 與推廣 */

const goField = (k, tabName, m) => () => { modal(); select(k); tab(tabName); if (m) machine(m) }

/* ---------- 幫我算 ---------- */
const VILLAGES = ['光潭村', '碧潭村', '下潭村', '其他村']
const capOf = (m, eff, hours = 3) => MACHINES[m].speed * MACHINES[m].swath * 3600 * hours * eff
const CAP = { robot: SPEED * 7 * 3600 * 3, drone: capOf('drone', 0.4), tractor: capOf('tractor', 0.7), planter: capOf('planter', 0.7) }
const fenOf = (m2) => m2 / FEN
const fresh = () => KEYS.map((k) => ({ name: CROPS[k].name, village: CROPS[k].village, fen: +(CROPS[k].m2 / FEN).toFixed(1), paddy: k === 'rice' }))
let estFields = fresh(), estShare = 'village'

function groupsOf (list) {
  if (!list.length) return []
  if (estShare === 'field') return list.map((f) => [f])
  if (estShare === 'all') return [list]
  // hire：機器請業者帶來，自己只顧巡田機器人和感測器（照村共用）
  const by = {}; list.forEach((f) => (by[f.village] ||= []).push(f)); return Object.values(by)
}
const countOf = (list, cap) => groupsOf(list).reduce((s, g) => s + Math.max(1, Math.ceil(g.reduce((a, f) => a + f.fen * FEN, 0) / cap)), 0)
const shareText = () => ({ field: '每塊田各用一台', village: '同一個村的田共用', all: '全部共用，用車載運過去', hire: '請代耕、代噴業者帶機器來，自己不用買' }[estShare])

function estimate () {
  const F = estFields.filter((f) => f.fen > 0), n = F.length, vill = new Set(F.map((f) => f.village)).size
  const paddy = F.filter((f) => f.paddy), total = F.reduce((a, f) => a + f.fen, 0)
  const soil = F.reduce((a, f) => a + Math.max(2, Math.ceil(f.fen / 3)), 0)
  const water = paddy.reduce((a, f) => a + Math.max(1, Math.ceil(f.fen / 5)), 0)
  const valves = F.reduce((a, f) => a + Math.max(1, Math.ceil(f.fen / 8)), 0)
  const hire = estShare === 'hire'
  const robots = countOf(F, CAP.robot), drones = hire ? 0 : countOf(F, CAP.drone), tractors = hire ? 0 : countOf(F, CAP.tractor), planters = hire ? 0 : countOf(paddy, CAP.planter)
  const machinesN = tractors + planters
  const maxFen = Math.max(0, ...F.map((f) => f.fen))
  const fillFen = 10 / 12 * 10
  const rtk = machinesN ? (estShare === 'all' ? 1 : vill) : 0
  const g = (t, rows) => ({ t, rows })
  const groups = [
    g('看：感知（機器的眼睛）', [
      ['土壤濕度＋土溫感測桿', soil, '支', '每塊田最少 2 支，之後每 3 分加 1 支'],
      ['氣象桿（氣溫、濕度、風、雨量）', vill, '支', '每個村 1 支，附近的田共用'],
      ['水位計（水田用）', water, '支', '水田每塊至少 1 支，每 5 分加 1 支'],
      ['固定攝影機（選配）', n, '支', '每塊田 1 支，看進出口和防盜'],
    ]),
    g('動手：控制（機器的手）', [
      ['電磁閥或進水閘門馬達', valves, '個', '每塊田至少 1 個，每 8 分多一個進水口'],
      ['現場控制器', n, '台', '每塊田 1 台；網路斷了也要能自己關水'],
      ['抽水機', '依水源', '', '有圳路水就不一定要；水源在哪裡要現場看'],
    ]),
    g('傳：通訊和電力', [
      ['閘道器（LoRa 或 4G）', vill, '台', '每個村 1 台，把感測資料傳回雲端'],
      ['太陽能供電組（板＋電池）', n + vill, '組', '每塊田 1 組＋每支氣象桿 1 組'],
      ['雲端平台＋這個網站', n ? 1 : 0, '套', '整套系統共用'],
    ]),
    g('巡：巡田機器人', [
      ['巡田機器人', robots, '台', `一台連續走 3 小時，約巡 ${fenOf(CAP.robot).toFixed(0)} 分地；${shareText()}`],
      ['充電站（含遮雨棚）', robots, '個', '每台機器人 1 個'],
    ]),
    g('噴：無人機和農藥', [
      ['噴藥無人機', drones, '台', `一台一天約噴 ${fenOf(CAP.drone).toFixed(0)} 分地（含換電池、補藥）；${shareText()}`],
      ['無人機電池組', drones * 3, '組', '每台 3 組輪流充電'],
      ['最大那塊田一次噴完要補藥', Math.ceil(maxFen / fillFen), '次', '以 10 公升藥桶、每甲 12 公升藥液估'],
      ['調藥區、防護衣、空瓶回收箱', n ? 1 : 0, '套', '離水源遠一點，見「安全怎麼顧」'],
    ]),
    g('耕：智慧農機（改裝套件）', [
      ['智慧鐵牛', tractors, '台', `一台一天約整地 ${fenOf(CAP.tractor).toFixed(0)} 分地；${shareText()}`],
      ['智慧插秧機', planters, '台', paddy.length ? `只有水田需要，一台一天約插 ${fenOf(CAP.planter).toFixed(0)} 分地` : '沒有水田就不需要'],
      ['RTK 基準站（或訂閱網路 RTK 服務）', rtk, '個', '讓定位準到公分；每個村 1 個，或直接訂閱服務'],
    ]),
    g('保護人：每台農機都要有', [
      ['緊急停止（車上按鈕＋遙控）', machinesN, '組', '每台農機 1 組'],
      ['避障感測（雷達或相機）', machinesN * 3, '個', '每台前、左、右各 1 個'],
      ['警示燈＋蜂鳴器', machinesN, '組', '每台 1 組，動的時候閃、響'],
      ['傾斜感測', machinesN, '個', '怕翻車；傾斜就停'],
    ]),
  ]
  return { n, vill, total, groups, robots, drones, tractors, planters, soil, valves, water }
}
function drawEst () {
  const e = estimate()
  $('#estOut').innerHTML = e.n
    ? `<div class="estsum"><b>${e.n} 塊田、共 ${e.total.toFixed(1)} 分（約 ${(e.total / 10).toFixed(2)} 甲）、${e.vill} 個村。</b>建議準備：感測桿 ${e.soil} 支、水位計 ${e.water} 支、閥門 ${e.valves} 個；巡田機器人 ${e.robots} 台、${estShare === 'hire' ? '無人機、鐵牛、插秧機不用買，請代噴、代耕業者帶來。' : `噴藥無人機 ${e.drones} 台、智慧鐵牛 ${e.tractors} 台、智慧插秧機 ${e.planters} 台。`}</div>`
      + e.groups.map((g) => `<h3>${g.t}</h3><table class="est"><tbody>${g.rows.map(([a, q, u, how]) => `<tr><td>${a}</td><td class="q">${q}${u ? ' ' + u : ''}</td><td class="how">${how}</td></tr>`).join('')}</tbody></table>`).join('')
      + '<p class="fine">這些是我們自己訂的估算規則（根據網站裡機器人走多快、農機一次能做多寬算出來），不是廠商規格，也沒有列價格。實際數量和價錢請向廠商和臺南區農業改良場確認。</p>'
    : '<p class="status">還沒有田，請先新增一塊。</p>'
}
function drawFields () {
  $('#estFields').innerHTML = `<table class="fields"><thead><tr><th>田的名字</th><th>在哪個村</th><th>幾分地</th><th>水田？</th><th></th></tr></thead><tbody>${estFields.map((f, i) => `<tr data-i="${i}"><td><input data-f="name" value="${esc(f.name)}"></td><td><select data-f="village">${VILLAGES.map((v) => `<option ${v === f.village ? 'selected' : ''}>${v}</option>`).join('')}</select></td><td><input data-f="fen" type="number" min="0.5" max="200" step="0.5" value="${f.fen}"> <small>≈ ${(f.fen / 10).toFixed(2)} 甲</small></td><td><input data-f="paddy" type="checkbox" ${f.paddy ? 'checked' : ''}></td><td><button data-del="${i}">刪除</button></td></tr>`).join('')}</tbody></table>`
  $$('#estFields [data-f]').forEach((x) => (x.oninput = x.onchange = () => {
    const f = estFields[+x.closest('tr').dataset.i], k = x.dataset.f
    f[k] = k === 'paddy' ? x.checked : k === 'fen' ? +x.value || 0 : x.value
    if (k === 'fen') x.nextElementSibling.textContent = `≈ ${(f.fen / 10).toFixed(2)} 甲`
    drawEst()
  }))
  $$('#estFields [data-del]').forEach((x) => (x.onclick = () => { estFields.splice(+x.dataset.del, 1); drawFields(); drawEst() }))
}
$('#estAdd').onclick = () => { estFields.push({ name: `第 ${estFields.length + 1} 塊田`, village: '其他村', fen: 5, paddy: false }); drawFields(); drawEst() }
$('#estReset').onclick = () => { estFields = fresh(); drawFields(); drawEst() }
$$('#estShare [data-sh]').forEach((x) => (x.onclick = () => { estShare = x.dataset.sh; $$('#estShare [data-sh]').forEach((y) => y.setAttribute('aria-pressed', y === x)); drawEst() }))

/* ---------- 每塊積木是什麼 ---------- */
// [名稱, 做什麼, 放哪裡, 要幾個, 安全或注意, 網站有沒有 → [按鈕字, 動作] 或 null]
const PARTS = [
  ['看：感知（機器的眼睛）', [
    ['土壤濕度＋土溫感測桿', '插進土裡，量土壤含水和 6 公分深的溫度。', '田的前後各一支，避開進水口。', '每塊田至少 2 支，之後每 3 分加 1 支。', '要防水、定期校正；量不準就會該澆不澆。', ['看地圖上的「土1、土2」', goField('corn', 'sense')]],
    ['氣象桿', '量氣溫、濕度、風速、雨量。風速決定今天能不能噴藥。', '每個村放 1 支，要在高處、周圍沒遮擋。', '每村 1 支，附近的田共用。', '風速超過 3 公尺／秒就不噴藥，這是本系統設的規則。', ['看風速怎麼擋噴藥', goField('corn', 'job', 'drone')]],
    ['水位計（水田）', '量田裡的水有幾公分深。', '放在進水口對面、水流穩定的地方。', '每塊水田至少 1 支。', '稻子每個階段要的水深不同，系統自己換標準。', ['看水位', goField('rice', 'sense')]],
    ['固定攝影機（選配）', '看進出口、設備放置處、有沒有人或動物。', '田的入口、電桿上。', '每塊田 1 支。', '拍到的畫面要小心使用，不要拍進別人的家。', null],
  ]],
  ['動手：控制（機器的手）', [
    ['電磁閥／進水閘門馬達', '用電開關水。農民在手機按一下，水就來了。', '進水口。', '每塊田至少 1 個。', '停電時要預設關閉，不能一直流；要保留手動旁通，壞了還能用手開。', ['試遠端澆水', goField('corn', 'sense')]],
    ['抽水機', '圳路水不夠或太低時，把水抽進田。', '水源旁。', '看水源，現場決定。', '要有「沒水就停」的乾轉保護，和過載保護。', null],
    ['現場控制器', '田裡的小電腦：接感測器和閥門。網路斷了，也能照規則自己把水關掉。', '田邊防水箱。', '每塊田 1 台。', '最重要的是「本地保護」：不靠網路也能停。', null],
  ]],
  ['傳：通訊和電力', [
    ['閘道器', '把田裡各處感測器的資料收集起來傳回雲端。', '每個村一個高點。', '每村 1 台。', '要有備援（網路斷了先存在本地）。', null],
    ['太陽能板＋電池', '田裡沒有電，用太陽能供電。', '每個感測點、氣象桿。', '每塊田 1 組。', '電池要防水防高溫；連續下雨幾天要撐得住。', null],
    ['雲端平台和網站', '就是你現在看的這個網站：存資料、算建議、顯示地圖、讓長輩用手機看。', '雲端。', '整套 1 個。', '分成「長輩只能看和按幾個鈕」和「管理員能改設定」。資料要備份。', ['回到網站看', () => modal()]],
  ]],
  ['巡：巡田機器人', [
    ['巡田機器人', '自己在田裡慢慢走、拍照，發現蟲害或動物就記錄；還能在田邊看著農機。', '每個村 1 台或每塊田 1 台，看田有多大。', '見「我要準備什麼」。', '只在田內走（電子圍籬）、走很慢（網站用 0.5 公尺／秒）、遇到人就停、電量低自己回去充電。水田只走田埂，不下水。', ['看機器人巡田', goField('corn', 'patrol')]],
    ['充電站', '機器人回來充電、躲雨的地方。', '田邊。', '每台 1 個。', '要有遮雨棚，充電線要防水。', null],
  ]],
  ['噴：無人機和農藥', [
    ['噴藥無人機', '從空中噴藥，人不用背著噴霧器走進田裡。可以只噴機器人標出來的那一小塊。', '平時放在倉庫，要噴時載到田邊起飛。', '每個村或每幾十分地 1 台。', '風速 3 公尺／秒以下才飛；人不能在田裡；要避開電線、民宅、水源；低電量或斷訊要自動返航；操作要有合格人員，法規請向主管機關確認。', ['看無人機精準噴藥', goField('corn', 'job', 'drone')]],
    ['農藥和調藥區', '只用政府登記過的農藥，依藥瓶標示稀釋。', '調藥區離水源、水井遠一點。', '一個調藥區。', '要穿防護衣；空瓶要回收；每次噴藥要記錄，網站會自動倒數「安全採收期」。', ['看安全採收期', goField('corn', 'today')]],
  ]],
  ['耕：智慧農機', [
    ['智慧鐵牛（整地）', '傳統鐵牛加裝定位、轉向、安全零件，變成自己直線來回整地。', '放農機庫，要整地時載到田邊。', '每村 1 台或共用。', '田裡有作物就不能整地；只能在電子圍籬內；道路由人駕駛。詳見「智慧鐵牛」。', ['試鐵牛整地', goField('rice', 'job', 'tractor')]],
    ['智慧插秧機', '自動直線插秧，間距一致。', '農機庫。', '只有水田需要。', '同鐵牛的安全設計。', ['試插秧（要先整地）', goField('rice', 'job', 'planter')]],
    ['RTK 定位', '讓農機知道自己在田裡的哪裡，準到公分。', '基準站放高處，或訂閱網路服務。', '每村 1 個或訂閱。', '定位變差就停車。', null],
  ]],
  ['你可能沒想到，但一定要有', [
    ['緊急停止', '車上一顆紅色大按鈕＋手上的遙控器，按了立刻停。', '每台農機。', '每台 1 組。', '一定要是實體按鈕，不能只靠手機；手機斷訊時也要能停。', ['按緊急停止試試', goField('rice', 'job', 'tractor')]],
    ['警示牌和圍籬', '田邊告示「無人機和自動農機作業中」。', '田的入口。', '每塊田入口。', '讓路人和小孩知道不能進去。', null],
    ['防雷、防水、防盜', '感測器、控制器、太陽能板常在戶外。', '設備箱。', '每個設備箱。', '防水等級至少 IP65（防塵、防噴水）；板子和電池要固定防盜。', null],
    ['備援電源和斷網保護', '停電、斷網時，系統不能亂動。', '控制器。', '每塊田。', '原則：失效就停（水閥關、農機停、無人機返航）。', null],
    ['農藥倉儲', '農藥要上鎖、分開放，不要和食物、飲水放一起。', '農機庫角落。', '1 個櫃子。', '小孩拿不到、不怕淋雨。', null],
    ['通知（手機、簡訊、LINE）', '異常時叫人：動物闖入、水位不對、機器壞掉。', '網站。', '整套 1 個。', '長輩要看得懂：字大、一句話、有語音。', ['看通知長什麼樣', () => { modal(); $('#bell').click() }]],
    ['維修、校正和教育訓練', '感測器要定期校正，零件會壞，人要學會用。', '人與制度。', '每年固定。', '先決定誰負責（年輕人、農會或廠商）。', null],
    ['保險和法規', '無人機和自動農機出事要有保險；農藥、飛行、農機改裝都有法規。', '人與制度。', '—', '請向民航、農業和監理的主管機關確認。', null],
  ]],
]
function drawParts () {
  $('#partsOut').innerHTML = PARTS.map(([g, items]) => `<h3>${g}</h3><div class="cards">${items.map(([n, what, where, count, safe, site], i) => `<div class="card"><b>${n}</b><p>${what}</p><dl><dt>放哪裡</dt><dd>${where}</dd><dt>要幾個</dt><dd>${count}</dd><dt>安全／注意</dt><dd>${safe}</dd></dl>${site ? `<button data-part="${g}|${i}">${site[0]}</button>` : '<small class="mute">網站沒有模擬（規劃）</small>'}</div>`).join('')}</div>`).join('')
  $$('#partsOut [data-part]').forEach((x) => (x.onclick = () => { const [g, i] = x.dataset.part.split('|'); PARTS.find((p) => p[0] === g)[1][i][5][1]() }))
}

/* ---------- 智慧鐵牛 ---------- */
const TR_NOW = [
  ['自己來回直線整地', '照路線一趟一趟走，網站會畫出整過的地。', goField('rice', 'job', 'tractor')],
  ['只在紅色電子圍籬裡面工作', '圍籬離田邊 2 公尺，超出就停。', goField('rice', 'job', 'tractor')],
  ['算好面積、移動多遠、要多久', '出發前就知道，而且是「實際」要多久。', goField('rice', 'job', 'tractor')],
  ['有人、動物闖入立刻停', '要人確認離開才會繼續。', goField('rice', 'job', 'tractor')],
  ['定位中斷、網路斷線、車身傾斜、快衝出圍籬也會停', '到「考驗安全機制」按按看。', goField('rice', 'job', 'tractor')],
  ['田裡有作物不能整地', '到玉米田試試，鐵牛不會出發。', goField('corn', 'job', 'tractor')],
  ['土太濕提醒先晾田', '太濕鐵牛會陷下去，系統會提醒。', goField('rice', 'sense')],
]
const TR_NEXT = ['自己轉彎、接下一趟（現在用事先算好的路線）', '前方有東西自動煞車（雷達或相機）', '依土質自動調整犁多深、跑多快', '整地覆蓋率地圖：哪裡漏掉了', '夜間、下雨天不出發', '整地完自動通知插秧機接力', '遠端接管：人在手機上看畫面，需要時接手', '保養提醒：機油、皮帶、工作時數']
const TR_KIT = [['RTK 定位接收器', '知道車在哪，準到公分'], ['轉向致動器', '代替人手轉方向盤'], ['油門／離合致動器', '代替人腳控制速度和停車'], ['避障感測（雷達或相機）', '看前面有沒有人、牛、石頭'], ['緊急停止（車上＋遙控）', '按了立刻停，一定要實體按鈕'], ['警示燈＋蜂鳴器', '讓周圍的人知道它正在自動動'], ['傾斜感測', '怕翻車，傾斜就停'], ['通訊模組', '和網站連線，斷線就停'], ['控制電腦', '算路線、管所有安全條件'], ['行車紀錄（黑盒子）', '記下走過哪裡，出事可以查']]
function drawSmart () {
  $('#smartOut').innerHTML = `<p class="status">傳統鐵牛要人扶著、在泥裡走一整天。「智慧鐵牛」是在原本的機器上加裝零件，讓它自己整地，而且<b>安全比人開還多一層</b>。目前整機沒有，下面分「網站已經能模擬」和「以後可以加」。</p>
    <h3>網站已經能模擬 <i class="tag sim">模擬</i></h3>
    <ul class="tlist">${TR_NOW.map(([a, b], i) => `<li><div><b>${a}</b><span>${b}</span></div><button data-tn="${i}">試試看</button></li>`).join('')}</ul>
    <h3>以後可以加 <i class="tag future">規劃</i></h3>
    <ul class="plain">${TR_NEXT.map((x) => `<li>${x}</li>`).join('')}</ul>
    <h3>要加裝哪些零件（每台）</h3>
    <table class="est"><tbody>${TR_KIT.map(([a, b]) => `<tr><td>${a}</td><td class="how">${b}</td></tr>`).join('')}</tbody></table>
    <p class="fine">道路上一律由人駕駛或用拖車載運，自動模式只在田裡。</p>`
  $$('#smartOut [data-tn]').forEach((x) => (x.onclick = TR_NOW[+x.dataset.tn][2]))
}

/* ---------- 安全 ---------- */
const LAYERS = [
  ['1　出發前先檢查', '圍籬設好沒？機器人先巡一圈看有沒有人和動物？風和雨可以嗎？網路、急停、GPS 正常嗎？', '已模擬', goField('rice', 'job', 'tractor')],
  ['2　只能在範圍內', '電子圍籬：用 GPS 畫一條紅線，農機不能超出。', '已模擬', goField('rice', 'job', 'tractor')],
  ['3　偵測人和動物', '機器人和農機上的感測器看到人、動物就通報。', '已模擬（用距離模擬）', goField('corn', 'patrol')],
  ['4　立刻停、人確認才繼續', '一偵測到就停；人和動物離開後，要人按「確認後繼續」才會動。', '已模擬', goField('rice', 'job', 'tractor')],
  ['5　壞掉就停（失效保護）', '斷網、GPS 變差、車身傾斜、電量低：一律停車、關水、無人機返航。', '部分已模擬', goField('rice', 'job', 'tractor')],
  ['6　最後由人決定', '實體緊急停止按鈕、道路由人駕駛、噴藥由合格人員負責、夜間不自動作業。', '緊急停止已模擬，其他規劃', goField('rice', 'job', 'tractor')],
]
const SAFE_LISTS = [
  ['無人機', ['風速 3 公尺／秒以下才飛（網站已用這個規則擋）', '人不能在田裡，起飛前先確認', '避開電線、民宅、水源、學校', '低電量、斷訊要自動返航', '操作要有合格人員，法規請向主管機關確認']],
  ['農藥', ['只用政府登記過的農藥，依標示稀釋', '調藥區離水源遠、穿防護衣', '空瓶回收，農藥上鎖保管', '每次噴藥記錄日期，到安全採收期才能採（網站已倒數）']],
  ['灌溉', ['停電時閥門預設關閉', '放水最多 90 分鐘就自動關（網站已用）', '快下雨、沒輪到水就不放（網站已用）', '保留手動旁通，壞了還能用手開']],
]
function drawSafety () {
  $('#safetyOut').innerHTML = `<p class="status">原則：<b>寧可停，不要冒險</b>。每一層都不靠上一層，任何一層壞了，後面還有人擋住。</p>
    <ol class="layers">${LAYERS.map(([a, b, c], i) => `<li><div><b>${a}</b><span>${b}</span></div><i class="tag ${c.startsWith('已') ? 'sim' : 'future'}">${c}</i><button data-ly="${i}">試試看</button></li>`).join('')}</ol>`
    + SAFE_LISTS.map(([a, l]) => `<h3>${a}安全</h3><ul class="plain">${l.map((x) => `<li>${x}</li>`).join('')}</ul>`).join('')
  $$('#safetyOut [data-ly]').forEach((x) => (x.onclick = LAYERS[+x.dataset.ly][3]))
}

/* ---------- 名詞小字典 ---------- */
const WORDS = [
  ['分、甲', '台灣算農地的單位。1 甲 = 10 分，約 9,700 平方公尺（接近 1 公頃）。1 分約 970 平方公尺。'],
  ['物聯網（IoT）', '讓田裡的感測器、閥門、機器都能上網，用手機看、用手機控制。'],
  ['感測器', '量東西的零件：量土壤濕度、溫度、水位、風。就像機器的眼睛和皮膚。'],
  ['電磁閥', '用電控制的水閥，通電就開、斷電就關。'],
  ['控制器', '田裡的小電腦，接感測器和閥門，照規則做事。'],
  ['閘道器', '把很多感測器的資料收在一起，再傳到網路的盒子。'],
  ['LoRa', '一種省電、傳得遠（空曠地可到幾公里）的無線通訊，適合田裡傳少量資料。'],
  ['RTK 定位', '用地上的基準站幫 GPS 修正，讓定位從幾公尺變成幾公分。農機要走直線一定要它。'],
  ['電子圍籬', '用 GPS 在地圖上畫一條看不見的紅線，機器碰到就停。'],
  ['致動器', '把電的指令變成動作的零件，例如幫鐵牛轉方向盤。'],
  ['雷達、光達', '用電波或雷射量前面有沒有東西、多遠，用來避障。'],
  ['安全採收期', '噴藥後要等幾天才能採收，看藥瓶標示，沒等夠就吃會有殘留。'],
  ['飄移', '噴藥時藥霧被風吹到別的地方，會傷到鄰田或人。所以風大不噴。'],
  ['輪灌', '水利會輪流供水給不同區域，沒輪到你就沒水。'],
  ['失效保護（fail-safe）', '東西壞了時，要往「安全」的方向壞：水閥關、農機停、無人機返航。'],
  ['本地保護', '就算網路斷了，田裡的控制器自己也會照規則停，不用等雲端。'],
  ['IP65', '防水防塵等級。IP65 就是完全防塵、不怕水柱噴。'],
  ['模擬／代替', '網站裡「模擬」是畫面做出來的，沒有實體；「代替」是用別的真實東西暫時頂替（例如用街景代替機器人鏡頭）。'],
]
function drawWords () { $('#wordsOut').innerHTML = `<dl class="words">${WORDS.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>` }

/* ---------- 3D 與推廣 ---------- */
const KITS = {
  patrol: ['巡田模組', ['巡田機器人 1 台（含充電站）', '鏡頭與病蟲害辨識', '巡田紀錄與通知（網站）']],
  water: ['灌溉模組', ['土壤濕度＋土溫桿 2 支', '氣象桿 1 支', '水位計或電磁閥', '現場控制器（抽水、開閥）', '閘道器與雲端']],
  machine: ['農機自動化模組', ['RTK 定位', '串接插秧機／鐵牛的控制與安全零件', '電子圍籬與人員偵測停車']],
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

/* ---------- 分頁、開啟、導覽 ---------- */
let bTab = 'est'
const drawn = {}
function blocksTab (id) {
  bTab = id
  $$('#btabs [data-bt]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.bt === id))
  $$('.bpane').forEach((p) => p.classList.toggle('on', p.id === `b-${id}`))
  if (!drawn[id]) {
    drawn[id] = true
    ;({ est: () => { drawFields(); drawEst() }, parts: drawParts, smart: drawSmart, safety: drawSafety, words: drawWords }[id] || (() => {}))()
  }
  if (id === 'd3') { const fr = $('#d3frame'); if (!fr.src) fr.src = 'https://sketchfab.com/models/dba9c2084d21486c9605fb4b4dda24f4/embed?autostart=1&ui_infos=0&ui_theme=dark'; openKits() }
  if (id === 'sdg') drawSdg()
  $('#blocks .sheet').scrollTop = 0
}
function openBlocks (t = 'est') { modal('blocks'); blocksTab(t) }
$$('#btabs [data-bt]').forEach((x) => (x.onclick = () => blocksTab(x.dataset.bt)))
const _onModal = onModal
onModal = (id) => { _onModal(id); if (id === 'blocks') blocksTab(bTab) }

$('#howto').onclick = () => modal('tour')
$('#tourGo').onclick = () => modal()
$('#tourBlocks').onclick = () => openBlocks('est')
// 開場畫面：每次打開網站都先出現
const closeSplash = () => $('#splash').classList.add('gone')
$('#spSelf').onclick = closeSplash
$('#spHow').onclick = () => { closeSplash(); modal('tour') }
$('#spDemo').onclick = () => { closeSplash(); if (!demo) $('#demo').click() }
$('#demo').addEventListener('click', closeSplash)
