// ── サッカー人生スロット（Web・叩き台）──
// 青春イレブンの世界（game.html を見えないところで開く）に、1人の選手が紛れ込む。
// 遊び方は「野球人生スロット」と同じ形（オーナー）：毎年6つの能力のリールを回す・色で伸びが決まる・成長期RUSH・分かれ道・最後の大会・結果のカード。
// 能力はゲームの6つの大まかな数値（オーナー）。学校・部員・大会・試合のエンジン・卒業後の線はゲームのものをそのまま使う
'use strict'
const $ = id => document.getElementById(id)
const R = Math.random
const pick = a => a[Math.floor(R() * a.length)]
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const wait = ms => new Promise(r => setTimeout(r, ms))
const tap = el => new Promise(r => el.addEventListener('click', r, { once: true }))
const fmt = n => Math.round(n).toLocaleString('ja-JP')
// 連打・早送り（オーナー：スピード重視・いちいち止まらない）：演出の待ちは、画面を押すとすぐ終わる
let SKIP = false
addEventListener('pointerdown', () => (SKIP = true), true)
const nap = ms =>
  new Promise(r => {
    const t0 = performance.now(),
      tick = () => (SKIP || performance.now() - t0 >= ms ? r() : requestAnimationFrame(tick))
    requestAnimationFrame(tick)
  })
// 結果はタップで進む（オーナー：連打していても結果を楽しめるように）。出てすぐの連打では押せない
async function waitBtn(btn, label = '次へ') {
  btn.textContent = label
  btn.hidden = false
  btn.disabled = true
  await wait(800)
  btn.disabled = false
  await new Promise(r => (btn.onclick = r))
  SND.play('lever', { v: 0.6 })
  btn.hidden = true
}
function show(id) {
  for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== id
  scrollTo(0, 0)
}

// ================= 音 =================
// 野球人生スロットの音に似せて作った音（tools/sound/slot.js で作って web/snd に書き出したもの）を鳴らすだけ
const SND = (() => {
  const NAMES = 'lever tick stop0 stop1 stop2 stop3 red gold rainbow reach rush cut start step lose drum call retire pick fork up down grade tap bgm_rush'.split(' ')
  let ac = null,
    out = null,
    spin = null,
    bgm = null,
    muted = false
  const buf = {}
  try {
    muted = localStorage.getItem('slotMute') === '1'
  } catch (e) {}
  function boot() {
    if (ac) return
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ac = new AC()
    out = ac.createGain()
    out.gain.value = muted ? 0 : 0.8
    out.connect(ac.destination)
    for (const k of NAMES)
      fetch(`snd/${k}.mp3`)
        .then(r => r.arrayBuffer())
        .then(b => ac.decodeAudioData(b))
        .then(b => (buf[k] = b))
        .catch(() => {})
  }
  // 最初に触ったときに音の装置を起こす（スマホは触るまで鳴らせない）
  addEventListener(
    'pointerdown',
    () => {
      boot()
      if (ac && ac.state !== 'running') ac.resume().catch(() => {})
    },
    true,
  )
  document.addEventListener('visibilitychange', () => {
    if (ac && document.hidden) ac.suspend().catch(() => {})
  })
  function play(k, { v = 1, rate = 1, t = 0 } = {}) {
    if (!ac || !buf[k]) return
    const s = ac.createBufferSource(),
      g = ac.createGain()
    s.buffer = buf[k]
    s.playbackRate.value = rate
    g.gain.value = v
    s.connect(g)
    g.connect(out)
    s.start(ac.currentTime + t)
    return s
  }
  return {
    play,
    get muted() {
      return muted
    },
    toggle() {
      muted = !muted
      try {
        localStorage.setItem('slotMute', muted ? '1' : '0')
      } catch (e) {}
      if (out) out.gain.setTargetAtTime(muted ? 0 : 0.8, ac.currentTime, 0.02)
      return muted
    },
    spinStart(slow) {
      this.spinStop()
      spin = setInterval(() => play('tick', { v: 0.25, rate: 0.94 + R() * 0.14 }), slow ? 110 : 58)
    },
    spinStop() {
      if (spin) clearInterval(spin), (spin = null)
    },
    // 止まる音：灰〜緑は止まる音、赤から上は当たりの音を重ねる
    stop(tier, i = 0) {
      if (tier <= 3) return play('stop' + tier, { v: [0.35, 0.45, 0.55, 0.65][tier], rate: 1 + i * 0.012 })
      play('stop1', { v: 0.4 })
      play(tier === 4 ? 'red' : tier === 5 ? 'gold' : 'rainbow', { v: tier === 4 ? 0.7 : 0.85 })
    },
    bgm(on) {
      if (bgm) {
        const b = bgm
        bgm = null
        b.g.gain.setTargetAtTime(0, ac.currentTime, 0.1)
        setTimeout(() => b.s.stop(), 600)
      }
      if (!on || !ac || !buf.bgm_rush) return
      const s = ac.createBufferSource(),
        g = ac.createGain()
      s.buffer = buf.bgm_rush
      s.loop = true
      g.gain.value = 0
      g.gain.setTargetAtTime(0.35, ac.currentTime + 0.05, 0.3)
      s.connect(g)
      g.connect(out)
      s.start()
      bgm = { s, g }
    },
  }
})()

// ================= ゲームの世界 =================
let W = null
const gx = s => W.eval(s)
const js = v => JSON.stringify(v)
const WORLD_CODE = String.raw`
var SL = { T: {} }
SL.init = pref => {
  // ほかのページ（同じドメイン）の保存は消さない：ゲームのぶん（hsfc.〜）だけ
  for (const k of Object.keys(localStorage)) if (k.startsWith('hsfc.')) localStorage.removeItem(k)
  S.pref = pref
  S.school = '見学'
  openSchool()
  G.tour = 99
  G.help = new Proxy({}, { get: () => 1 })
  $('talk').hidden = true
}
SL.prefs = () => Object.entries(PREF).map(([id, v]) => [id, v[0]])
SL.reg = t => ((SL.T[skey(t)] = t), skey(t))
SL.teams = pref => {
  const seen = new Set(), out = []
  const add = t => {
    if (!t || t.pref !== pref || t.me) return
    const k = SL.reg(t)
    if (seen.has(k)) return
    seen.add(k)
    out.push({ k, name: t.name, lv: tierOf(t), hs: t.hs !== false, style: t.style })
  }
  prefSchools(pref).forEach(add)
  for (const lv of [4, 5]) for (const id of uniqLeagues(lv)) tierOfPrefs(lv, id).forEach(add)
  return out.filter(x => x.lv >= 0)
}
SL.str = k => schoolAvg(school(SL.T[k]))
SL.lvName = lv => LV[lv].name()
SL.prefName = id => prefName(id)
SL.club = lg => obClub(lg)
SL.youthClub = n => youthClub(n)
SL.rname = () => [pickOf(SEI), pickOf(MEI)]
SL.face = seed => faceHTML(newFace([], rng(hash('slot' + seed))), 70)
SL.join = (k, me) => {
  const t = SL.T[k], s = school(t)
  s.ros = s.ros.filter(q => q.i !== 900)
  s.ros.push({ s: me.sei, m: me.mei, p: me.pos, g: me.g, c: me.c.map(v => Math.max(1, Math.min(99, Math.round(v)))), hb: 0, ft: '右', i: 900, n: 0 })
  oppNums(s.ros)
  s.a = schoolAvg(s)
  t.avg = s.a
  const x = schoolXI(s), id = 'o:' + s.k + ':900', q = s.ros.find(q => q.i === 900)
  return { a: s.a, id, num: q.n, role: x.xi.some(v => v.id === id) ? 'xi' : x.bench.some(v => v.id === id) ? 'bench' : 'out' }
}
SL.leave = k => {
  const s = school(SL.T[k])
  s.ros = s.ros.filter(q => q.i !== 900)
}
// 世界の高校は進めない（強さは最初の数値のまま）。自分の入る高校の並びだけ作り直す
SL.nextYear = () => {
  G.year++
  XI_MEMO = {}
}
SL.prefDraw = pref => {
  const pool = SL.teams(pref).filter(x => x.hs).map(x => ({ k: x.k, a: SL.str(x.k) })).sort((a, b) => b.a - a.a)
  let n = 1
  while (n < pool.length) n *= 2
  return seedOrder(n).map(i => (pool[i - 1] ? pool[i - 1].k : null))
}
SL.natReps = pref => Object.keys(PREF).filter(id => id !== pref).map(id => SL.reg(natPickRep(id)))
SL.ko = (ka, kb) => {
  const a = SL.str(ka), b = SL.str(kb), [x, y] = sim(a, b)
  if (x !== y) return { sc: [x, y], win: x > y ? 0 : 1 }
  const e = koExtra(a, b)
  return { sc: [x + e.ea, y + e.eb], pk: true, win: e.win ? 0 : 1 }
}
SL.name = k => SL.T[k].name
SL.pref = k => prefName(SL.T[k].pref)
SL.roundName = (i, n) => roundName(i, n)
SL.league = k => {
  const t = SL.T[k], lv = tierOf(t)
  let peers = null, lid = t.pref
  for (const id of lv >= 4 ? uniqLeagues(lv) : [t.pref]) {
    const L = tierOfPrefs(lv, id)
    if (L.some(x => skey(x) === k)) (peers = L), (lid = id)
  }
  peers = (peers || [t]).map(SL.reg)
  const pt = Object.fromEntries(peers.map(p => [p, 0]))
  for (const a of peers)
    for (const b of peers) {
      if (a === b) continue
      const [x, y] = sim(SL.str(a), SL.str(b))
      pt[a] += x > y ? 3 : x === y ? 1 : 0
      pt[b] += y > x ? 3 : x === y ? 1 : 0
    }
  const tbl = peers.slice().sort((a, b) => pt[b] - pt[a])
  return { name: leagueNameOf(lv, lid), rank: tbl.indexOf(k) + 1, n: tbl.length }
}
// 全国の高校3年生（部員）の総合の並び（同学年の中で何番目かに使う）
SL.cohort = () => {
  const v = []
  for (const id of Object.keys(PREF))
    for (const x of SL.teams(id)) {
      if (!x.hs) continue
      for (const q of school(SL.T[x.k]).ros) if (q.i !== 900 && q.g === 3) v.push(Math.round(q.c.reduce((a, b) => a + b, 0) / 6))
    }
  return v.sort((a, b) => a - b)
}
SL.rules = () => ({
  // プロの線：ゲームはその年の上から60人で決める。作ったばかりの世界はまだ年を重ねていないので、何年か進めた世界の線（87）を使う
  proLine: G.proLine != null ? proLine() : 87,
  league: OB_LEAGUE,
  work: WORK_LV.map(l => [l[0](), l[1]]),
  nat: NAT_LV.map(l => [l[0], l[1]]),
  univ: UNIV_NAMES.map((n, u) => [n, univLine(u), univLeague(u)]),
  abroad: OB_ABROAD_LV.map(l => [l[0], l[1], l[2], l[3]]),
  univGo: UNIV_GO,
  univUp: UNIV_UP,
  workUp: WORK_UP,
  recruit: RECRUIT_LV,
})
SL.watch = (ka, kb, mark, label) => {
  const A = SL.T[ka], O = SL.T[kb], sa = school(A), so = school(O), hx = schoolXI(sa), ox = schoolXI(so),
    m = { name: O.name, team: O, style: O.style, home: A.name, label },
    tac = st => ({ dir: 0, mind: 1, line: 0, press: 0, trap: 0, ...(OPP_TAC[st] || {}) })
  return JSON.parse(JSON.stringify({
    type: 'setup', watch: true, mark, slot: true, tall: true, crowd: 1, venue: '', dirt: false, presented: PRESENTED_BY, ads: ADS,
    tac: [tac(A.style), tac(O.style)],
    homeXI: oppCapt(hx.xi.map(oppQ), hx.xi), homeBench: hx.bench.map(oppQ), homeFixed: !!sa.fix,
    awayXI: oppCapt(ox.xi.map(oppQ), ox.xi), awayBench: ox.bench.map(oppQ), awayFixed: !!so.fix,
    ko: true, autoSub: true, big: true, names: [A.name, O.name], kits: wearKits(m, A.name),
    short: [shortName(A.name), shortName(O.name)], ovr: [schoolAvg(sa), schoolAvg(so)],
    form: awayFormOf({ team: A, style: A.style }), awayForm: awayFormOf(m), xi: [], bench: [],
  }))
}
`
// すぐ遊べるように、ゲームの世界から先に取っておいたもの：都道府県と、全国の高校3年生（ゲームの世界・11280人）の総合ごとの人数
const PREFS = [
  ['hokkaido', '北海道'],
  ['aomori', '青森県'],
  ['iwate', '岩手県'],
  ['miyagi', '宮城県'],
  ['akita', '秋田県'],
  ['yamagata', '山形県'],
  ['fukushima', '福島県'],
  ['ibaraki', '茨城県'],
  ['tochigi', '栃木県'],
  ['gunma', '群馬県'],
  ['saitama', '埼玉県'],
  ['chiba', '千葉県'],
  ['tokyo', '東京都'],
  ['kanagawa', '神奈川県'],
  ['yamanashi', '山梨県'],
  ['niigata', '新潟県'],
  ['toyama', '富山県'],
  ['ishikawa', '石川県'],
  ['fukui', '福井県'],
  ['nagano', '長野県'],
  ['shizuoka', '静岡県'],
  ['aichi', '愛知県'],
  ['gifu', '岐阜県'],
  ['mie', '三重県'],
  ['shiga', '滋賀県'],
  ['kyoto', '京都府'],
  ['osaka', '大阪府'],
  ['hyogo', '兵庫県'],
  ['nara', '奈良県'],
  ['wakayama', '和歌山県'],
  ['tottori', '鳥取県'],
  ['shimane', '島根県'],
  ['okayama', '岡山県'],
  ['hiroshima', '広島県'],
  ['yamaguchi', '山口県'],
  ['tokushima', '徳島県'],
  ['kagawa', '香川県'],
  ['ehime', '愛媛県'],
  ['kochi', '高知県'],
  ['fukuoka', '福岡県'],
  ['saga', '佐賀県'],
  ['nagasaki', '長崎県'],
  ['kumamoto', '熊本県'],
  ['oita', '大分県'],
  ['miyazaki', '宮崎県'],
  ['kagoshima', '鹿児島県'],
  ['okinawa', '沖縄県'],
]
const COHORT_HIST = {
  12: 4,
  13: 19,
  14: 37,
  15: 44,
  16: 46,
  17: 66,
  18: 76,
  19: 77,
  20: 111,
  21: 132,
  22: 135,
  23: 139,
  24: 176,
  25: 178,
  26: 181,
  27: 208,
  28: 239,
  29: 251,
  30: 265,
  31: 283,
  32: 246,
  33: 244,
  34: 276,
  35: 259,
  36: 285,
  37: 268,
  38: 255,
  39: 293,
  40: 270,
  41: 258,
  42: 280,
  43: 280,
  44: 284,
  45: 271,
  46: 263,
  47: 271,
  48: 252,
  49: 275,
  50: 238,
  51: 262,
  52: 247,
  53: 230,
  54: 231,
  55: 213,
  56: 203,
  57: 208,
  58: 192,
  59: 149,
  60: 164,
  61: 149,
  62: 146,
  63: 133,
  64: 103,
  65: 93,
  66: 85,
  67: 84,
  68: 82,
  69: 50,
  70: 51,
  71: 58,
  72: 56,
  73: 52,
  74: 31,
  75: 30,
  76: 32,
  77: 23,
  78: 22,
  79: 25,
  80: 15,
  81: 24,
  82: 21,
  83: 13,
  84: 15,
  85: 14,
  86: 8,
  87: 12,
  88: 7,
  89: 8,
  90: 4,
}
const COHORT = Object.entries(COHORT_HIST)
  .flatMap(([v, n]) => Array(n).fill(+v))
  .sort((a, b) => a - b) // 全国の高校3年生の総合（小さい順）
let WORLD_OK = null // 世界を読み終わったら解決する
const worldReady = new Promise(r => (WORLD_OK = r))
// ゲームの世界を作り直す（ゲームは localStorage を消すので、何回目の人生かは残す）
function initWorld(pref) {
  const n = localStorage.getItem('slotLives')
  gx(`SL.init('${pref}')`)
  if (n) localStorage.setItem('slotLives', n)
}
// ゲームの世界は見えないところで裏で読む（タイトルはすぐ出して、すぐ遊べる。世界が要るのは中学に上がるとき）
function bootWorld() {
  const fr = $('world')
  const ready = () => {
    W = fr.contentWindow
    W.eval(WORLD_CODE)
    WORLD_OK()
  }
  const d = fr.contentDocument
  if (d && d.readyState === 'complete' && fr.contentWindow.location.href !== 'about:blank') ready()
  else fr.addEventListener('load', ready, { once: true })
}
// 世界の準備（まだなら待つ）：選んだ県で世界を作り直して、進路の線を読む
let WORLD_PREF = null
async function ensureWorld() {
  await worldReady
  if (WORLD_PREF === P.pref) return
  WORLD_PREF = P.pref
  initWorld(P.pref)
  RULES = gx('SL.rules()')
  P.face = gx(`SL.face(${js(P.name + R())})`)
}
function bootTitle() {
  for (const [id, n] of PREFS) $('inPref').insertAdjacentHTML('beforeend', `<option value="${id}">${n}</option>`)
  $('inPref').value = 'tokyo'
  $('cohortTop').textContent = fmt(COHORT.length)
  $('boot').hidden = true
  // 前に入れた名前・都道府県・ポジション
  let me = null
  try {
    me = JSON.parse(localStorage.getItem('slotMe') || 'null')
  } catch (e) {}
  if (me) {
    $('inName').value = me.name || ''
    if (me.pref) $('inPref').value = me.pref
    if (me.pos) $('inPos').querySelector(`[data-p="${me.pos}"]`).click()
  }
  check()
  // もう1回：そのまま次の人生を始める
  if (sessionStorage.getItem('slotQuick')) {
    sessionStorage.removeItem('slotQuick')
    $('btnStart').click()
  }
}

// ================= 1年ぶんの抽選（野球人生スロットと同じ決まり） =================
const YEARS = [
  '小学1年',
  '小学2年',
  '小学3年',
  '小学4年',
  '小学5年',
  '小学6年',
  '中学1年',
  '中学2年',
  '中学3年',
  '高校1年',
  '高校2年',
  '高校3年',
]
const ABIL = {
  field: [
    ['ic_pace', 'スピード'],
    ['ic_phys', 'フィジカル'],
    ['ic_pass', 'パス'],
    ['ic_drib', 'ドリブル'],
    ['ic_shoot', 'シュート'],
    ['ic_def', '守備'],
  ],
  GK: [
    ['ic_gsave', 'セービング'],
    ['ic_gcatch', 'キャッチ'],
    ['ic_gkick', 'キック'],
    ['ic_grush', '飛び出し'],
    ['ic_pace', 'スピード'],
    ['ic_jump', 'ジャンプ'],
  ],
}
// 段（+0・白・青・緑・赤・金・虹）の出やすさと伸び
const BASE = [10, 42, 28, 13, 5, 1.7, 0.3],
  LO = [0, 1, 3, 5, 7, 10, 15],
  HI = [0, 2, 4, 6, 9, 13, 20]
const TAL_P = [0.25, 0.3, 0.25, 0.13, 0.05, 0.02],
  TAL_M = [0.51, 0.75, 1.0, 1.33, 1.82, 2.52]
// 素質の差と伸びは、中3を終えたときの総合がゲームの高校1年生（全国1万5千人）と同じ散らばりになるように合わせた
// （ゲーム：下から10%で19・真ん中37・上位10%で57・上位1%で74 ／ スロット：24・34・53・79）
const STAGE = [0.96, 0.96, 0.96, 0.96, 0.96, 0.96, 1.38, 1.38, 1.38, 0.9, 0.9, 0.9]
// 高校から先は素質の差を小さく、上の数値ほど伸びにくく（ゲームの高校3年生の散らばりと、プロになる割合に合わせる）
// 高3の総合（4万回の目安）：真ん中41・上位10%で60・上位1%で82（ゲーム：43・63・81）。プロ（総合87）は高卒0.4%・大卒0.5%ほど
const lateTal = t => Math.pow(TAL_M[t], 0.3),
  lateDamp = v => (v >= 80 ? 0.25 : v >= 70 ? 0.5 : v >= 60 ? 0.75 : 1)
const TYPES = ['早熟', '普通', '晩成'],
  TYPE_P = [0.25, 0.5, 0.25]
const RUSH_IN = [
  [0.03, 0.03, 0.12, 0.12, 0.25, 0.25, 0.15, 0.15, 0.15, 0.05, 0.05, 0.05],
  [0.01, 0.01, 0.04, 0.04, 0.12, 0.12, 0.28, 0.28, 0.28, 0.12, 0.12, 0.12],
  [0, 0, 0.02, 0.02, 0.05, 0.05, 0.15, 0.15, 0.15, 0.3, 0.3, 0.3],
]
const GRADES = [
  [90, 'S', '#ff5ec8'],
  [80, 'A', '#d94ae0'],
  [70, 'B', '#e8402e'],
  [60, 'C', '#f08018'],
  [50, 'D', '#e0b400'],
  [40, 'E', '#3fae4a'],
  [20, 'F', '#42a8e8'],
  [0, 'G', '#9aa8bd'],
]
const gradeOf = v => GRADES.find(g => v >= g[0])
const pickW = w => {
  let s = 0
  for (const x of w) s += x
  let u = R() * s
  for (let i = 0; i < w.length; i++) if ((u -= w[i]) < 0) return i
  return w.length - 1
}
const rnd = (a, b) => a + Math.floor(R() * (b - a + 1))
const mean = vals => vals.reduce((a, b) => a + b, 0) / vals.length
const ovrOf = vals => Math.round(mean(vals)) // ゲームの総合（6つの大まかな数値の平均）
function rollYear(L) {
  let rush = null
  if (L.rush > 0) {
    if (L.rush < 4 && R() < 0.6) {
      L.rush++
      rush = 'keep'
    } else {
      L.rush = 0
      rush = 'end'
    }
  }
  if (L.rush === 0 && rush !== 'end' && R() < (L.ph ? L.ph.rush : RUSH_IN[L.gtype][Math.min(11, L.y)])) {
    L.rush = 1
    rush = 'in'
  }
  const late = !!L.ph || L.y >= 9,
    m =
      (late ? lateTal(L.talent) : TAL_M[L.talent]) *
      (L.ph ? L.ph.m : STAGE[Math.min(11, L.y)]) *
      L.env *
      (L.rush ? 1.6 : 1)
  const tiers = L.vals.map((v, i) => {
    const mm =
      m * (i === L.good ? 1.25 : i === L.bad ? 0.8 : 1) * (late ? lateDamp(v) : v >= 85 ? 0.6 : v >= 70 ? 0.8 : 1)
    return pickW(BASE.map((w, k) => w * Math.pow(mm, k)))
  })
  const gains = tiers.map((t, i) => Math.max(0, Math.min(99 - L.vals[i], rnd(LO[t], HI[t]))))
  return { tiers, gains, rush, best: Math.max(...tiers) }
}
// 同学年の中での位置：同じ決まりで4000人ぶん回した表（年ごと）
let TABLE = null
function buildTable() {
  TABLE = Array.from({ length: 12 }, () => [])
  for (let n = 0; n < 4000; n++) {
    const L = {
      vals: [0, 0, 0, 0, 0, 0].map(() => rnd(3, 8)),
      talent: pickW(TAL_P),
      gtype: pickW(TYPE_P),
      good: rnd(0, 5),
      bad: -1,
      rush: 0,
      env: 1,
    }
    for (L.y = 0; L.y < 12; L.y++) {
      const o = rollYear(L)
      L.vals = L.vals.map((v, i) => v + o.gains[i])
      TABLE[L.y].push(mean(L.vals))
    }
  }
  for (const t of TABLE) t.sort((a, b) => a - b)
}
const below = (arr, v) => {
  let lo = 0,
    hi = arr.length
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (arr[m] < v) lo = m + 1
    else hi = m
  }
  return lo
}
const pctAt = (y, m) => below(TABLE[y], m) / TABLE[y].length // 0〜1（上ほど1）
const rankNow = () =>
  clamp(Math.round((1 - pctAt(Math.max(0, P.y - 1), mean(P.vals))) * COHORT.length), 1, COHORT.length)

// ================= 選手 =================
let P = null,
  RULES = null
const prefShort = id => (PREFS.find(x => x[0] === id) || ['', ''])[1].replace(/[都道府県]$/, '')
function newLife(name, pref, pos) {
  const ab = pos === 'GK' ? ABIL.GK : ABIL.field,
    good = rnd(0, 5)
  let nm = name.trim()
  if (!nm)
    nm = `${pick(['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '松本', '井上', '木村'])} ${pick(['陽翔', '蓮', '湊', '悠真', '大和', '颯太', '樹', '陸', '翔', '健太', '奏太', '大翔', '悠人', '晴'])}`
  const [sei, ...m] = nm.split(/\s+/)
  return {
    name: nm,
    sei,
    mei: m.join('') || '',
    pref,
    pos,
    ab,
    vals: ab.map(() => rnd(3, 8)),
    good,
    bad: (good + rnd(1, 5)) % 6,
    talent: pickW(TAL_P),
    gtype: pickW(TYPE_P),
    rush: 0,
    env: 1,
    y: 0,
    team: `${prefShort(pref)}サッカー少年団`,
    stage: 'kid',
    lamps: [],
    hist: [],
    role: 'rookie',
    hs: null,
    goals: 0,
    nat: {},
    face: '',
  }
}
const ROLE = { rookie: '見習い', out: 'ベンチ外', bench: 'ベンチ入り', reg: 'スタメン', star: 'エース', xi: 'スタメン' }
// 小中の役割：同学年の中での位置と学年（上の学年ほど出やすい）。強いチームほど出にくい
function kidRole() {
  const y = P.y,
    st = y < 6 ? 0 : 1,
    g = y - [0, 6][st],
    senior = [6, 3][st] - g - 1
  if (st === 0 && g < 3) return 'rookie'
  const q = pctAt(y, mean(P.vals)) - (P.env - 1) * 2.5 - senior * 0.06
  return q >= 0.9 ? 'star' : q >= 0.55 ? 'reg' : q >= 0.3 ? 'bench' : 'out'
}

// ================= はじめ =================
let posSel = 'FW'
const lives = () => +(localStorage.getItem('slotLives') || 1)
function check() {
  $('btnStart').disabled = false
  $('lifeN').textContent = `${lives()}回目の人生`
}
$('inPos').innerHTML = ['GK', 'DF', 'MF', 'FW']
  .map(p => `<button data-p="${p}" class="${p === posSel ? 'on' : ''}">${p}</button>`)
  .join('')
$('inPos').onclick = e => {
  const b = e.target.closest('[data-p]')
  if (!b) return
  posSel = b.dataset.p
  for (const x of $('inPos').children) x.classList.toggle('on', x === b)
}
$('btnStart').onclick = () => {
  const pref = $('inPref').value
  try {
    localStorage.setItem('slotMe', JSON.stringify({ name: $('inName').value, pref, pos: posSel }))
  } catch (e) {}
  SND.play('start', { v: 0.8 })
  P = newLife($('inName').value, pref, posSel)
  play()
}

// ================= スロットの画面 =================
const LAMP = ['#4a5878', '#cfd8ea', '#3a8bff', '#27e07c', '#ff2e4d', '#ffcf4a', '#ff4dd8']
function drawReels(spinning) {
  $('reels').innerHTML = P.ab
    .map(([ic, n], i) => {
      const v = P.vals[i],
        g = gradeOf(v)
      return `<div class="rl"><div class="rlh"><img src="a/${ic}.webp" alt="">${n}${i === P.good ? '<span class="tag">得意</span>' : i === P.bad ? '<span class="tag bad">苦手</span>' : ''}<span class="gv"><b style="color:${g[2]}">${g[1]}</b>${v}</span></div><div class="win${spinning ? ' spinning' : ''}" id="w${i}"><span>${spinning ? '+' + rnd(0, 9) : '?'}</span></div></div>`
    })
    .join('')
}
const yearLabel = (d = 0) =>
  P.ph ? P.ph.labels[Math.min(P.ph.labels.length - 1, P.ph.i + d)] : YEARS[Math.min(11, P.y + d)]
function drawHead(d = 0) {
  $('hYear').textContent = yearLabel(d)
  $('hTeam').textContent = P.team
  const r = P.role
  $('hRole').textContent = ROLE[r] || ''
  $('hRole').className = 'role ' + (r === 'star' ? 'star' : r === 'reg' || r === 'xi' ? 'reg' : '')
  const segs = P.ph ? P.ph.labels : YEARS,
    lamps = P.ph ? P.ph.lamps : P.lamps
  $('prog').style.gridTemplateColumns = `repeat(${segs.length}, 1fr)`
  $('prog').innerHTML = segs
    .map((_, i) => `<i style="${lamps[i] != null ? `background:${LAMP[lamps[i]]}` : ''}"></i>`)
    .join('')
  document.querySelector('.progl').hidden = !!P.ph
  $('fOvr').textContent = ovrOf(P.vals)
  $('fRkL').textContent = `同学年 ${fmt(COHORT.length)}人中`
  // 高校を出たあとは、全国の高校3年生（ゲームの世界）の総合と比べる
  $('fRk').textContent = P.ph
    ? fmt(clamp(COHORT.length - below(COHORT, ovrOf(P.vals) + 0.5) + 1, 1, COHORT.length))
    : P.y
      ? fmt(rankNow())
      : '—'
}
async function yearSpin() {
  const panel = $('panel'),
    btn = $('btnSpin')
  if ($('vSlot').hidden) {
    show('vSlot')
    drawReels(false)
    panel.className = 'panel'
    $('pTtl').className = 'pttl' + (P.rush ? ' rush' : '')
    $('pTtl').textContent = 'タップして1年を回す'
    $('fUp').textContent = ''
  }
  drawHead()
  btn.querySelector('span').textContent = '回す'
  btn.disabled = false
  await Promise.race([tap(btn), tap(panel)])
  SKIP = false
  SND.play('lever', { v: 0.7 })
  const before = ovrOf(P.vals),
    roleWas = P.role,
    o = rollYear(P)
  // 予告：大きい当たりの年は、パネルが光る（外れることもある）
  const yk =
    o.best >= 6 ? 6 : o.best >= 5 && R() < 0.8 ? 5 : o.best >= 4 && R() < 0.55 ? 4 : o.best < 4 && R() < 0.05 ? 4 : 0
  $('pTtl').className = 'pttl' + (o.rush === 'in' || P.rush ? ' rush' : '')
  $('pTtl').textContent =
    o.rush === 'in'
      ? '成長期RUSH 突入！'
      : o.rush === 'keep'
        ? '成長期RUSH 継続'
        : o.rush === 'end'
          ? '成長期RUSH 終了'
          : `${yearLabel()}の成長`
  drawReels(true)
  SND.spinStart()
  panel.className = 'panel' + (yk ? ' y' + yk : '')
  if (o.rush === 'in') SND.play('rush', { v: 0.85 }), setTimeout(() => P.rush && SND.bgm(true), 2600)
  else if (o.rush === 'keep') SND.play('up', { v: 0.7 }), SND.play('stop3', { v: 0.5 })
  else if (o.rush === 'end') SND.bgm(false), SND.play('down', { v: 0.6 })
  if (yk >= 4) SND.play('reach', { v: 0.5, rate: 0.8 + yk * 0.06 })
  // カットイン：大きい当たりの予告・成長期RUSH（野球人生スロットと同じく、割り込んでくる演出）
  if (yk >= 5 || o.rush === 'in') await cutIn(o.rush === 'in' ? 'rush' : yk)
  await nap(yk ? 500 : 300)
  // 小さい順に止める（大きい当たりは最後まで回る）
  const order = [0, 1, 2, 3, 4, 5].sort((a, b) => o.tiers[a] - o.tiers[b] || a - b)
  for (const [n, i] of order.entries()) {
    const w = $('w' + i),
      g0 = gradeOf(P.vals[i])[1]
    if (n === 5) SND.spinStop()
    w.className = `win t${o.tiers[i]} pop`
    w.innerHTML = `<span>+${o.gains[i]}</span>`
    P.vals[i] += o.gains[i]
    SND.stop(o.tiers[i], n)
    if (gradeOf(P.vals[i])[1] !== g0) SND.play('grade', { v: 0.5, rate: 1 + n * 0.05, t: 0.12 })
    await nap(o.tiers[i] >= 5 ? 450 : o.tiers[i] >= 4 ? 260 : 90)
  }
  SND.spinStop()
  if (P.ph) {
    P.ph.lamps[P.ph.i] = o.best
    P.ph.i++
    P.role = P.ph.role()
  } else {
    P.lamps[P.y] = o.best
    P.y++
    if (P.stage !== 'hs') P.role = kidRole()
  }
  drawHead(-1)
  const RR = { out: 0, bench: 1, reg: 2, xi: 2, star: 3 }
  if (roleWas && P.role !== roleWas && RR[P.role] != null && RR[roleWas] != null && RR[P.role] !== RR[roleWas])
    SND.play(RR[P.role] > RR[roleWas] ? 'up' : 'down', { v: 0.7 })
  const up = ovrOf(P.vals) - before
  $('fUp').textContent = up > 0 ? `+${up}` : ''
  for (let i = 0; i < 6; i++) {
    const g = gradeOf(P.vals[i])
    $('reels').children[i].querySelector('.gv').innerHTML = `<b style="color:${g[2]}">${g[1]}</b>${P.vals[i]}`
  }
}

const CUT = {
  5: ['big', 'これは…来るかも！'],
  6: ['surprise', 'え、うそ……！？'],
  rush: ['big', '成長期に入った！'],
}
async function cutIn(k) {
  const [face, line] = CUT[k],
    el = $('cut')
  el.className = 'cut c' + k
  el.innerHTML = `<img src="a/m_${face}.webp" alt=""><b>${line}</b>`
  el.hidden = false
  if (k !== 'rush') SND.play('cut', { v: 0.8 })
  await wait(1100)
  el.hidden = true
  SKIP = false
}

// ================= 分かれ道 =================
function fork(when, title, say, opts, note = '') {
  show('vFork')
  $('fWhen').textContent = when
  $('fTitle').textContent = title
  $('fSay').innerHTML = say
  $('fNote').textContent = note
  $('fOpts').innerHTML = opts
    .map(
      (o, i) =>
        `<button class="opt" data-i="${i}"><div class="im" style="background-image:url(a/${o.img}.webp)"></div><div class="bd">${o.tag ? `<span class="tg">${o.tag}</span>` : ''}<b>${o.name}</b><div class="kv">${(o.kv || []).map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('')}</div></div></button>`,
    )
    .join('')
  SND.bgm(false)
  SND.play('fork', { v: 0.7 })
  return new Promise(r => {
    $('fOpts').onclick = e => {
      const b = e.target.closest('[data-i]')
      if (b) SND.play('pick', { v: 0.8 }), r(opts[+b.dataset.i])
    }
  })
}
function jClubs() {
  return gx(`SL.teams('${P.pref}')`)
    .filter(x => !x.hs)
    .map(x => ({ k: x.k, youth: x.name, club: gx(`SL.youthClub(${js(x.name)})`), lv: x.lv }))
}
const topPct = pc => Math.max(1, Math.round((1 - pc) * 100))
async function forkJr() {
  const J = jClubs(),
    pc = pctAt(5, mean(P.vals)),
    opts = [
      {
        name: `${prefShort(P.pref)}市立第${rnd(1, 9)}中学校`,
        img: 'jhfield',
        kv: [
          ['伸び', 'ふつう'],
          ['スタメン', '2人に1人'],
        ],
        env: 1,
        jh: 'school',
      },
      {
        name: `FC${prefShort(P.pref)}${pick(['ジュニアユース', 'ユナイテッド', 'レイズ'])}`,
        img: 'ground',
        kv: [
          ['伸び', '少し伸びやすい'],
          ['スタメン', '3人に1人'],
        ],
        env: 1.06,
        jh: 'town',
      },
    ]
  let say = `同学年の上位${topPct(pc)}%`
  if (J.length && pc >= 0.8) {
    const j = pick(J)
    opts.unshift({
      name: `${j.club} U-15`,
      img: 'jyfield',
      tag: 'スカウト',
      kv: [
        ['伸び', '金と虹が出やすい'],
        ['スタメン', '5人に1人'],
      ],
      env: 1.12,
      jh: 'jy',
      jy: j,
    })
    say += '<br>Jクラブのジュニアユースから声がかかった'
  }
  const o = await fork('中学進学', 'どこでサッカーをする？', say, opts, 'どこを選んでも、プロへの道はある')
  Object.assign(P, { team: o.name, env: o.env, jh: o.jh, jy: o.jy || null, stage: 'jh' })
}
// 高校：総合で声がかかる段が変わる（ゲームの新入生の線＝地区32・3部37・2部43・1部53・プラチナ63・ダイヤ70）
async function forkHs() {
  const ovr = ovrOf(P.vals),
    T = gx(`SL.teams('${P.pref}')`),
    hs = T.filter(x => x.hs),
    top = Math.max(0, ...RULES.recruit.map((v, lv) => (ovr + 3 >= v ? lv : 0))),
    tiers = [...new Set(hs.map(x => x.lv))].sort((a, b) => b - a),
    best = tiers.find(lv => lv <= top) ?? tiers[tiers.length - 1],
    lowest = tiers[tiers.length - 1],
    opts = [],
    pickTier = lv => pick(hs.filter(x => x.lv === lv)),
    kv = x => [
      ['リーグ', gx(`SL.lvName(${x.lv})`)],
      ['チームの強さ', gx(`SL.str('${x.k}')`)],
    ]
  const a = pickTier(best)
  opts.push({
    k: a.k,
    name: a.name,
    img: best >= 4 ? 'champ' : 'school',
    tag: best >= 3 ? '強豪' : 'スカウト',
    kv: kv(a),
    env: 1 + 0.03 * a.lv,
  })
  const second = tiers.find(lv => lv < best)
  if (second != null && second !== lowest) {
    const b = pickTier(second)
    opts.push({ k: b.k, name: b.name, img: 'school', kv: kv(b), env: 1 + 0.03 * b.lv })
  }
  // 選べるのはいつも2つ以上（地元の高校は必ず入る。同じ段しか無ければ、同じ段の別の学校）
  if (best === lowest) {
    const c = pick(hs.filter(x => x.lv === lowest && x.k !== a.k))
    if (c) opts.push({ k: c.k, name: c.name, img: 'gate', tag: '地元', kv: kv(c), env: 1, local: true })
  } else {
    const c = pickTier(lowest)
    opts.push({ k: c.k, name: c.name, img: 'gate', tag: '地元', kv: kv(c), env: 1, local: true })
  }
  const Y = T.filter(x => !x.hs),
    pc = pctAt(8, mean(P.vals)),
    y = P.jy && pc >= 0.85 ? Y.find(x => x.k === P.jy.k) : pc >= 0.95 && Y.length ? pick(Y) : null
  if (y)
    opts.unshift({
      k: y.k,
      name: y.name,
      img: 'jyfield',
      tag: P.jy && P.jy.k === y.k ? '昇格' : 'スカウト',
      kv: [...kv(y), ['', '選手権には出られない']],
      env: 1.1,
      youth: true,
    })
  const o = await fork(
    '高校進学',
    `総合 ${ovr}`,
    `同学年の上位${topPct(pc)}%<br>声がかかったのは…`,
    opts,
    'ゲームの世界に実在する学校とユース',
  )
  Object.assign(P, {
    hs: o.k,
    team: o.name,
    hsName: o.name,
    env: o.env,
    youth: !!o.youth,
    local: !!o.local,
    stage: 'hs',
  })
}
function joinHs() {
  const r = gx(`SL.join('${P.hs}', ${js({ sei: P.sei, mei: P.mei, pos: P.pos, g: clamp(P.y - 8, 1, 3), c: P.vals })})`)
  P.role = r.role
  P.mid = r.id
  P.num = r.num
  P.teamA = r.a
}

// ================= 大会 =================
function roundNm(i, n) {
  const r = n - i
  return r === 1 ? '決勝' : r === 2 ? '準決勝' : r === 3 ? '準々決勝' : `${i + 1}回戦`
}
// 小中の最後の大会：地区 → 県 → 全国（チームの強さはその子の位置とチームから）
async function kidCup() {
  const rows = []
  for (const [n, k] of [
    ['地区大会', 2],
    ['県大会', 4],
    ['全国大会', 5],
  ])
    for (let i = 0; i < k; i++) rows.push([n, roundNm(i, k)])
  show('vCup')
  $('cWhen').textContent = YEARS[P.y - 1]
  $('cTitle').textContent = P.y === 6 ? '小学校最後の大会' : '中学最後の大会'
  $('cSub').textContent = `${P.team}・${ROLE[P.role]}`
  $('cRes').innerHTML = ''
  $('ladder').innerHTML = rows
    .map(r => `<li><span>${r[0]} ${r[1]}</span><span class="sc"></span><span></span></li>`)
    .join('')
  const lis = $('ladder').children,
    pc = pctAt(P.y - 1, mean(P.vals)),
    tr = 0.45 + 0.35 * pc + (P.env - 1) * 1.5 + (P.role === 'star' ? 0.06 : P.role === 'reg' ? 0.03 : 0)
  let i = 0
  for (; i < rows.length; i++) {
    lis[i].className = 'now'
    SND.play('stop0', { v: 0.35, rate: 1.3 })
    await nap(220)
    const lv = i < 2 ? 0 : i < 6 ? 0.12 : 0.24,
      win = R() < clamp(tr - lv + 0.1, 0.05, 0.95),
      a = rnd(1, 4),
      b = rnd(0, a - 1)
    lis[i].className = win ? 'w' : 'l'
    lis[i].children[1].textContent = win ? `${a}-${b}` : `${b}-${a}`
    SND.play(win ? 'step' : 'lose', { v: 0.7, rate: win ? 1 + Math.min(i, 8) * 0.07 : 1 })
    if (!win) break
  }
  if (i >= rows.length) SND.play('gold', { v: 0.85 })
  const r = rows[Math.min(i, rows.length - 1)],
    res = i >= rows.length ? '全国優勝' : r[1] === '決勝' ? `${r[0]} 準優勝` : `${r[0]} ${r[1]}敗退`
  $('cRes').innerHTML = `<b>${res}</b><small>${ROLE[P.role]}</small>`
  P.hist.push([P.y === 6 ? '小6' : '中3', res, ROLE[P.role]])
  await waitBtn($('btnCup'))
}
// 高校の選手権：ゲームの世界の組み合わせ（県予選 → 全国の47代表）。うちの試合は「見る」も選べる（基本は見ない・オーナー）
// 選手権の組み合わせと結果を、裏で先に計算しておく（高3を回したあとすぐ始める。背番号を見ている間にも進む）
// うちの試合は試合のエンジンで計算する（1試合数秒）。画面は止めずに、出た順に表へ出す
function prepSenshuken() {
  const draw = gx(`SL.prefDraw('${P.pref}')`),
    pr = Math.log2(draw.length),
    nr = 6,
    rows = [...Array(pr).keys()]
      .map(i => [`${prefShort(P.pref)}予選`, gx(`SL.roundName(${i}, ${pr})`)])
      .concat([...Array(nr).keys()].map(i => ['全国', gx(`SL.roundName(${i}, ${nr})`)])),
    T = { rows, games: [], done: false, res: null, wake: () => {} }
  let row = 0
  const run = async keys => {
    let g = keys
    while (g.length > 1) {
      const nx = []
      for (let i = 0; i < g.length; i += 2) {
        const a = g[i],
          b = g[i + 1]
        if (!a || !b) {
          nx.push(a || b)
          continue
        }
        if (a !== P.hs && b !== P.hs) {
          nx.push(gx(`SL.ko('${a}', '${b}')`).win === 0 ? a : b)
          continue
        }
        const opp = a === P.hs ? b : a,
          r = row++
        T.cur = { row: r, opp }
        T.wake()
        // 試合のエンジンで計算して「見る」で見られるのは、選手権の決勝だけ（オーナー：重いので）。ほかは結果だけ
        const fin = rows[r][0] === '全国' && rows[r][1] === '決勝',
          seed = fin ? (R() * 4294967296) >>> 0 : null,
          res = fin ? await engineMatch(opp, seed) : quickMatch(opp)
        T.games.push({ row: r, opp, seed, res, ttl: rows[r].join(' ') })
        T.wake()
        if (res.win !== 0) return rows[r]
        nx.push(P.hs)
      }
      g = nx
    }
    return null
  }
  ;(async () => {
    const out = await run(draw)
    if (out) T.res = out[1] === '決勝' ? `${out[0]} 準優勝` : `${out[0]} ${out[1]}敗退`
    else {
      const nat = shuffle([P.hs, ...gx(`SL.natReps('${P.pref}')`)])
      while (nat.length < 64) nat.push(null)
      const out2 = await run(shuffle(nat))
      T.res = out2 ? (out2[1] === '決勝' ? '全国 準優勝' : `全国 ${out2[1]}敗退`) : '全国優勝'
    }
    T.done = true
    T.wake()
  })()
  return T
}
async function senshuken(T) {
  const gy = P.y - 9
  show('vCup')
  $('cWhen').textContent = `${YEARS[P.y - 1]}・冬`
  $('cTitle').textContent = '全国高校サッカー大会'
  $('cSub').textContent = `${P.team}・${ROLE[P.role]}${P.num ? `・背番号${P.num}` : ''}`
  $('cRes').innerHTML = ''
  $('ladder').innerHTML = T.rows
    .map(r => `<li><span>${r[0]} ${r[1]}<small class="op"></small></span><span class="sc"></span><span></span></li>`)
    .join('')
  const lis = $('ladder').children,
    vs = opp => `vs ${gx(`SL.name('${opp}')`)}（${gx(`SL.pref('${opp}')`)}・強さ ${gx(`SL.str('${opp}')`)}）`
  SKIP = false
  let shown = 0
  while (true) {
    while (shown < T.games.length) {
      const m = T.games[shown++],
        li = lis[m.row]
      li.className = 'now'
      li.querySelector('.op').textContent = vs(m.opp)
      li.scrollIntoView({ block: 'center' })
      SND.play('stop0', { v: 0.35, rate: 1.3 })
      await nap(260)
      P.goals += m.res.me.g
      li.className = m.res.win === 0 ? 'w' : 'l'
      SND.play(m.res.win === 0 ? 'step' : 'lose', { v: 0.7, rate: m.res.win === 0 ? 1 + Math.min(shown, 8) * 0.07 : 1 })
      li.children[1].textContent = `${m.res.sc[0]}-${m.res.sc[1]}${m.res.pk ? ' PK' : ''}${m.res.me.g ? `　${m.res.me.g}G` : ''}`
      m.li = li
    }
    if (T.done) break
    // まだ計算中の試合
    if (T.cur && T.cur.row >= shown) {
      const li = lis[T.cur.row]
      li.className = 'now'
      li.querySelector('.op').textContent = vs(T.cur.opp)
      li.children[1].textContent = '試合中…'
      li.scrollIntoView({ block: 'center' })
    }
    await new Promise(r => (T.wake = r))
  }
  const res = T.res
  if (res === '全国優勝') SND.play('rainbow', { v: 0.85 })
  $('cRes').innerHTML =
    `<b>${res === '全国優勝' ? '日本一！' : res}</b><small>${ROLE[P.role]}${P.num ? `・背番号${P.num}` : ''}</small>`
  P.hist.push([`高${gy}`, `選手権 ${res}`, ROLE[P.role]])
  // 試合ごとに「見る」（裏で計算した試合と同じ試合が流れる）
  for (const m of T.games) {
    if (m.seed == null) continue
    m.li.children[2].innerHTML = '<button>見る</button>'
    m.li.children[2].firstChild.onclick = () => watchMatch(m.opp, m.ttl, m.seed)
  }
  await waitBtn($('btnCup'))
}
async function youthYear() {
  const L = gx(`SL.league('${P.hs}')`)
  show('vCup')
  $('cWhen').textContent = YEARS[P.y - 1]
  $('cTitle').textContent = L.name
  $('cSub').textContent = `${P.team}・${ROLE[P.role]}`
  $('ladder').innerHTML = ''
  $('cRes').innerHTML = `<b>${L.rank}位</b><small>${L.n}チーム中</small>`
  P.hist.push([`高${P.y - 9}`, `${L.name} ${L.rank}位`, ROLE[P.role]])
  await waitBtn($('btnCup'))
}
function myGoals(teamGoals) {
  if (P.role !== 'xi') return { g: 0 }
  const sh = { GK: 0, DF: 0.08, MF: 0.22, FW: 0.42 }[P.pos] * Math.max(0.5, 1 + (ovrOf(P.vals) - P.teamA) / 12)
  let g = 0
  for (let i = 0; i < teamGoals; i++) if (R() < sh) g++
  return { g }
}
const shuffle = a => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
// 大学4年の大会（全日本大学選手権）：大学の段と、その子の総合から
async function univCup(C, ovr) {
  const u = RULES.univ.find(x => x[0] === P.team) || RULES.univ[RULES.univ.length - 1],
    ui = RULES.univ.indexOf(u),
    role = ovr >= u[1] + 4 ? 'reg' : ovr >= u[1] ? 'bench' : 'out',
    rows = [...Array(5).keys()].map(i => ['全日本大学選手権', roundNm(i, 5)])
  show('vCup')
  $('cWhen').textContent = `${P.team} 4年`
  $('cTitle').textContent = '全日本大学選手権'
  $('cSub').textContent = `${u[2]}・${ROLE[role]}`
  $('cRes').innerHTML = ''
  $('ladder').innerHTML = rows
    .map(r => `<li><span>${r[0]} ${r[1]}</span><span class="sc"></span><span></span></li>`)
    .join('')
  const lis = $('ladder').children,
    tr = 0.78 - ui * 0.012 + (role === 'reg' ? 0.03 : 0)
  SKIP = false
  let i = 0
  for (; i < rows.length; i++) {
    lis[i].className = 'now'
    SND.play('stop0', { v: 0.35, rate: 1.3 })
    await nap(220)
    const win = R() < clamp(tr - i * 0.06, 0.08, 0.92),
      a = rnd(1, 4),
      b = rnd(0, a - 1)
    lis[i].className = win ? 'w' : 'l'
    lis[i].children[1].textContent = win ? `${a}-${b}` : `${b}-${a}`
    SND.play(win ? 'step' : 'lose', { v: 0.7, rate: win ? 1 + Math.min(i, 8) * 0.07 : 1 })
    if (!win) break
  }
  if (i >= rows.length) SND.play('gold', { v: 0.85 })
  const r = rows[Math.min(i, rows.length - 1)],
    res = i >= rows.length ? '優勝' : r[1] === '決勝' ? '準優勝' : `${r[1]}敗退`
  $('cRes').innerHTML = `<b>${res === '優勝' ? '大学日本一！' : res}</b><small>${ROLE[role]}</small>`
  P.hist.push(['大4', `大学選手権 ${res}`, ROLE[role]])
  await waitBtn($('btnCup'))
}
// 最後の冬：背番号
async function lastWinter() {
  show('vNum')
  $('nWhen').textContent = '高校3年・冬'
  $('nTitle').textContent = P.youth ? '最後のシーズン' : '最後の冬'
  $('nSub').textContent = P.team
  $('nNum').textContent = P.num || '—'
  $('nRole').textContent = ROLE[P.role]
  document.querySelector('.num').className = 'num' + (P.num && P.num <= 11 ? ' big' : '')
  SND.play(P.role === 'star' ? 'gold' : P.role === 'xi' || P.role === 'reg' ? 'red' : P.role === 'bench' ? 'stop3' : 'lose', { v: 0.75 })
  await waitBtn($('btnNum'))
  $('btnNum').hidden = false
}

// ================= 試合を見る（ゲームの試合のエンジン・自分に▼） =================
// 自分の試合の結果：試合のエンジンで最後まで計算する（見えないところで）。同じ種で「見る」と、まったく同じ試合になる（オーナー：見た試合と結果を合わせる）
// 決勝以外：ゲームの結果だけの計算（すぐ出る）
function quickMatch(opp) {
  const res = gx(`SL.ko('${P.hs}', '${opp}')`)
  res.me = myGoals(res.sc[0])
  return res
}
// 試合のエンジンは前の試合のことを少し覚えているので、1試合ごとに新しく開く（見るときと同じ、まっさらな状態から）
function freshEngine() {
  return new Promise(r => {
    const fr = document.createElement('iframe')
    fr.className = 'simEng'
    fr.src = 'match.html'
    fr.onload = () => r(fr)
    document.body.appendChild(fr)
  })
}
async function engineMatch(opp, seed) {
  const setup = gx(`SL.watch('${P.hs}', '${opp}', '${P.mid}', '')`)
  setup.seed = seed
  const fr = await freshEngine(),
    d = await fr.contentWindow.slotSimAsync(setup)
  fr.remove()
  const me = d.players.find(p => p.id === P.mid) || {},
    win2 = d.score[0] !== d.score[1] ? (d.score[0] > d.score[1] ? 0 : 1) : d.pk ? (d.pk[0] > d.pk[1] ? 0 : 1) : 0
  return { sc: d.score, pk: !!d.pk, win: win2, me: { g: me.g || 0, rt: me.rating || 0 } }
}
function watchMatch(opp, ttl, seed) {
  return new Promise(res => {
    const setup = gx(`SL.watch('${P.hs}', '${opp}', '${P.mid}', ${js(ttl)})`),
      box = $('watch'),
      fr = document.createElement('iframe')
    if (seed != null) setup.seed = seed
    fr.src = 'match.html'
    fr.title = '試合'
    const start = setup.homeXI.some(q => q.id === P.mid)
      ? 'スタメン'
      : setup.homeBench.some(q => q.id === P.mid)
        ? 'ベンチスタート'
        : 'ベンチ外'
    $('watchTtl').textContent = `${ttl}　あなた：${start}`
    box.appendChild(fr)
    box.hidden = false
    const on = e => {
      if (e.source !== fr.contentWindow) return
      const d = e.data
      if (d.type === 'ready') fr.contentWindow.postMessage(setup, '*')
      if (d.type === 'watchMenu') fr.contentWindow.postMessage({ type: 'wmenu' }, '*')
      if (d.type === 'result') {
        removeEventListener('message', on)
        fr.remove()
        box.hidden = true
        const me = (d.players || []).find(p => p.id === P.mid) || {},
          win = d.score[0] !== d.score[1] ? (d.score[0] > d.score[1] ? 0 : 1) : d.pk ? (d.pk[0] > d.pk[1] ? 0 : 1) : 0
        res({ sc: d.score, pk: !!d.pk, win, me: { g: me.g || 0, rt: me.rating || 0 } })
      }
    }
    addEventListener('message', on)
    $('btnSkip').onclick = () => {
      try {
        if (setup.seed != null) fr.contentWindow.slotSkip()
        else fr.contentWindow.watchSkip()
      } catch (e) {}
    }
  })
}

// ================= 卒業してから =================
// 大学・社会人に進んだら、そこでもスロットが続く（オーナー：大学ならプロを目指す、社会人ならそこで続ける）。プロになったら1年ずつ自動で流れる
// 進める先と線は、ゲームのOBと同じ（プロの線・大学の線・社会人リーグの線・代表の線）
const proEntry = o => (o >= RULES.proLine ? (RULES.league.find(l => o >= l[1]) || ['J3'])[0] : null)
// 代表：その年の年齢と総合で（ゲームの代表の線）
function natPick(age, C) {
  const ovr = ovrOf(P.vals)
  if (age < 22) return null // 代表に選ばれるかは大学を終える年から（オーナー）
  for (const [n, v] of RULES.nat)
    if ((n === 'フル' ? C && (C.k === 'abroad' || (C.k === 'pro' && C.lg === 'J1')) : age <= +n.slice(1)) && ovr >= v) {
      // A代表はJ1か海外でプレーしている選手だけ（オーナー：J3でA代表はない）
      const key = n === 'フル' ? 'A代表' : `${n}代表`
      P.nat[key] = (P.nat[key] || 0) + 1
      return key
    }
  return null
}
// 進路の分かれ道（高校を出たとき・大学を出たとき・社会人でプロから声がかかったとき）
async function gradFork(C, when, { univ = false, stay = null } = {}) {
  const ovr = ovrOf(P.vals),
    lg = proEntry(ovr),
    opts = []
  if (lg) {
    const top = P.youth && C.age === 18,
      team = top ? P.hsName.replace(/ユース$/, '') : gx(`SL.club('${lg}')`)
    opts.push({
      k: 'pro',
      lg,
      team,
      name: team,
      img: 'champ',
      tag: top ? 'トップ昇格' : 'オファー',
      kv: [
        ['リーグ', lg],
        ['', 'プロの世界へ'],
      ],
    })
  }
  if (stay) opts.push(stay)
  if (univ)
    for (const u of RULES.univ.filter(u => ovr >= u[1]).slice(0, 2))
      opts.push({
        k: 'univ',
        u,
        name: u[0],
        img: 'school',
        tag: '推薦',
        kv: [
          ['リーグ', u[2]],
          ['', 'プロを目指す'],
        ],
      })
  if (!stay) {
    const wl = RULES.work.findIndex(l => ovr >= l[1]),
      w = RULES.work[wl]
    opts.push({
      k: 'work',
      wl,
      name: wl === 0 ? `JFL ${gx(`SL.club('JFL')`)}` : w[0],
      img: 'campfield',
      kv: [
        ['リーグ', w[0]],
        ['', '働きながら続ける'],
      ],
    })
  }
  opts.push({ k: 'quit', name: '就職してサッカーをやめる', img: 'home', kv: [['', 'ここでサッカーを終える']] })
  return fork(when, `総合 ${ovr}`, lg ? 'プロから声がかかった' : 'これからどうする？', opts)
}
// 大学・社会人の年ごとのスロット
function phase(labels, m, rush, roleFn) {
  P.ph = { labels, i: 0, lamps: [], m, rush, role: roleFn }
}
async function phaseYear(C) {
  C.age++
  await yearSpin()
  P.best = Math.max(P.best, ovrOf(P.vals))
  ;(C.past = C.past || []).push([C.age, P.team, ovrOf(P.vals)]) // 回した年も、あとの1年ずつの画面に並べる
  const n = natPick(C.age, C)
  if (n) await toast(`${n}に選ばれた！`)
}
async function univPhase(C, u) {
  Object.assign(P, { team: u[0], env: 1, stage: 'univ' })
  const line = u[1]
  // 大学の伸び：ゲームの大学の部員と同じくらい（1年で総合+2ほど）
  phase(['大学1年', '大学2年', '大学3年', '大学4年'], 0.5, 0.06, () => {
    const o = ovrOf(P.vals)
    return o >= line + 4 ? 'reg' : o >= line ? 'bench' : 'out'
  })
  P.role = P.ph.role()
  show('vSlot')
  drawReels(false)
  for (let i = 0; i < 4; i++) {
    await phaseYear(C)
    if (i === 3) await univCup(C, ovrOf(P.vals))
  }
  C.years.univ = 4
  C.univ = u[0]
  P.ph = null
}
async function workPhase(C, wl, name) {
  Object.assign(P, { team: name, env: 1, stage: 'work' })
  const n = Math.max(2, 24 - C.age)
  // 社会人の伸び：JFL・地域リーグは22歳まで少し伸びる（ゲームの社会人と同じくらい）
  phase(
    [...Array(n).keys()].map(i => `社会人${i + 1}年目`),
    wl <= 2 ? 0.45 : 0.35,
    0.04,
    () => 'reg',
  )
  P.role = 'reg'
  show('vSlot')
  drawReels(false)
  for (let i = 0; i < n; i++) {
    await phaseYear(C)
    C.years.work = (C.years.work || 0) + 1
    if (proEntry(ovrOf(P.vals)) && C.age <= 24) {
      const o = await gradFork(C, `社会人${i + 1}年目`, {
        stay: { k: 'stay', name: `${name}に残る`, img: 'campfield', kv: [['', '今のチームで続ける']] },
      })
      if (o.k === 'pro') {
        P.ph = null
        return o
      }
      if (o.k === 'quit') {
        P.ph = null
        return o
      }
      show('vSlot')
    }
  }
  P.ph = null
  return { k: 'workEnd', wl, name }
}
// 1年ずつ自動で流れる画面（プロ・社会人のその後）
function logInit(when, ttl, C) {
  show('vCareer')
  $('kLog').innerHTML = (C && C.past ? C.past : [])
    .map(([a, t, v]) => `<li><span>${a}歳　${t}</span><b>${v}</b></li>`)
    .join('')
  $('kWhen').textContent = when
  $('kTitle').textContent = ttl
  $('kSub').textContent = ''
  $('btnCareer').hidden = true
}
const logAdd = (C, t, v, hi) => {
  $('kLog').insertAdjacentHTML(
    'beforeend',
    `<li class="${hi ? 'hi' : ''}"><span>${C.age}歳　${t}</span><b>${v ?? ''}</b></li>`,
  )
  $('kLog').lastElementChild.scrollIntoView({ block: 'end' })
}
// 卒業したあとの伸び（ゲームのOBと同じ式）
function obGrowP(C, k, wl) {
  const a = C.age,
    base = a <= 20 ? 0.75 : a <= 23 ? 0.5 : a <= 27 ? 0.25 : a <= 30 ? 0 : -1,
    bonus = k === 'pro' || k === 'abroad' ? 0.25 : k === 'work' ? (wl <= 2 && a <= 22 ? RULES.workUp - base : -0.5) : 0,
    gt = a <= 27 ? [-0.25, 0, 0.25][P.gtype] : 0,
    d = Math.floor(base + bonus + gt + (R() - 0.5) + R())
  // 6つの数値を同じだけ動かす（総合がその分動く）
  P.vals = P.vals.map(v => clamp(v + d, 20, 99))
  P.best = Math.max(P.best, ovrOf(P.vals))
}
async function proPhase(C, r) {
  logInit('プロの世界', `${r.lg} ${r.team}`, C)
  Object.assign(C, { k: 'pro', lg: r.lg, team: r.team, pro: true })
  if (r.lg === 'J1') C.j1 = true
  SND.play('call', { v: 0.8 })
  logAdd(C, `${r.tag === 'トップ昇格' ? 'トップチームに昇格' : 'プロ入り'}　${r.lg} ${r.team}`, ovrOf(P.vals), true)
  const retire = rnd(0, 4)
  SKIP = false
  while (true) {
    await nap(320)
    C.age++
    obGrowP(C, C.k)
    const ovr = ovrOf(P.vals)
    if (C.k === 'pro') {
      const ab = RULES.abroad.find(l => ovr >= l[1]),
        stay = RULES.league.find(l => l[0] === C.lg),
        up = RULES.league.find(l => ovr >= l[1])
      if (ab && C.age <= 30) {
        Object.assign(C, { k: 'abroad', abroad: true, team: `${pick(ab[3])}・${ab[0]}` })
        logAdd(C, `海外移籍　${C.team}`, ovr, true)
      } else if (up && RULES.league.indexOf(up) < RULES.league.indexOf(stay)) {
        Object.assign(C, { lg: up[0], team: gx(`SL.club('${up[0]}')`) })
        if (up[0] === 'J1') C.j1 = true
        logAdd(C, `${up[0]}へ移籍　${C.team}`, ovr, true)
      } else if (ovr < stay[2]) {
        const dn = RULES.league[RULES.league.indexOf(stay) + 1]
        if (dn && ovr >= dn[2]) {
          Object.assign(C, { lg: dn[0], team: gx(`SL.club('${dn[0]}')`) })
          logAdd(C, `${dn[0]}へ移籍　${C.team}`, ovr)
        } else {
          logAdd(C, `契約が切れた　JFLへ`, ovr)
          Object.assign(C, { k: 'jfl', team: `JFL ${gx(`SL.club('JFL')`)}` })
        }
      } else logAdd(C, `${C.lg} ${C.team}`, ovr)
    } else if (C.k === 'abroad') {
      if (!RULES.abroad.find(l => ovr >= l[2])) {
        Object.assign(C, { k: 'pro', lg: 'J1', team: gx(`SL.club('J1')`) })
        logAdd(C, `日本に戻る　J1 ${C.team}`, ovr)
      } else logAdd(C, C.team, ovr)
    } else logAdd(C, C.team, ovr)
    const yk = C.k === 'pro' ? C.lg : C.k === 'abroad' ? 'abroad' : 'JFL'
    C.years[yk] = (C.years[yk] || 0) + 1
    const n = natPick(C.age, C)
    if (n) logAdd(C, `${n}に選ばれた！`, '★', true)
    // 引退：総合が高いほど長く（31〜38歳＋人それぞれ）
    const last = (C.k === 'jfl' ? 31 : clamp(31 + Math.floor((ovr - 82) / 3), 31, 38)) + retire
    if (C.age >= last || C.age >= 40) break
  }
  C.endAge = C.age
  SND.play('retire', { v: 0.8 })
  logAdd(C, '現役を引退', ovrOf(P.vals), true)
  $('kTitle').textContent = '現役を引退'
}
// 社会人のその後：遊びで続けて、人それぞれの年で引退（自動）
async function workAfter(C, wl, name) {
  logInit('社会人', name, C)
  const last = [33, 31, 29, 27, 26, 25][wl] + rnd(0, 4)
  SKIP = false
  while (C.age < last) {
    await nap(260)
    C.age++
    obGrowP(C, 'work', wl)
    C.years.work = (C.years.work || 0) + 1
    logAdd(C, name, ovrOf(P.vals))
  }
  C.endAge = C.age
  SND.play('retire', { v: 0.8 })
  logAdd(C, '現役を引退', ovrOf(P.vals), true)
  $('kTitle').textContent = '現役を引退'
}
async function career() {
  const C = { age: 18, years: {}, pro: false, j1: false, abroad: false }
  P.car = C
  P.best = ovrOf(P.vals)
  let r = await gradFork(C, '高校卒業', { univ: true })
  if (r.k === 'univ') {
    await univPhase(C, r.u)
    r = await gradFork(C, '大学卒業')
  }
  if (r.k === 'work') r = await workPhase(C, r.wl, r.name)
  if (r.k === 'pro') await proPhase(C, r)
  else if (r.k === 'workEnd') await workAfter(C, r.wl, r.name)
  else {
    // やめる
    C.endAge = C.age
    C.quit = true
    logInit(C.age === 18 ? '高校卒業' : C.univ ? '大学卒業' : '社会人', 'ここでサッカーを終えた', C)
    logAdd(C, '就職してサッカーをやめた', ovrOf(P.vals))
  }
  P.final = ovrOf(P.vals)
  await waitBtn($('btnCareer'), '結果を見る')
}
async function toast(line) {
  const el = $('cut')
  el.className = 'cut c5'
  el.innerHTML = `<img src="a/m_big.webp" alt=""><b>${line}</b>`
  el.hidden = false
  SND.play('gold', { v: 0.8 })
  await wait(1200)
  el.hidden = true
  SKIP = false
}

// ================= 結果のカード =================
function title() {
  const c = P.car || {},
    won = P.hist.some(h => /選手権 全国優勝/.test(h[1])),
    nat = P.hist.some(h => /選手権 全国/.test(h[1])),
    pos = { GK: '守護神', DF: 'ディフェンダー', MF: '司令塔', FW: 'ストライカー' }[P.pos]
  if (P.nat['A代表']) return ['日の丸の背番号', 'rainbow']
  if (c.abroad) return [`海を渡った${pos}`, 'rainbow']
  if (c.j1) return ['J1の主力', 'gold']
  if (won) return ['選手権の英雄', 'gold']
  if (c.pro) return ['Jリーガー', 'gold']
  if (nat && P.local) return ['公立の星', '']
  if (nat) return ['全国の舞台へ', '']
  if (P.youth) return ['ユースの誇り', '']
  if (P.hist.some(h => /全国優勝/.test(h[1]))) return ['かつての神童', '']
  return ['青春をかけた', '']
}
function radar(vals) {
  const pt = (i, r) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 3
      return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r].map(v => v.toFixed(1))
    },
    poly = r => [0, 1, 2, 3, 4, 5].map(i => pt(i, r).join(',')).join(' ')
  return `<svg viewBox="0 0 100 100" width="110" height="110"><polygon points="${poly(44)}" fill="none" stroke="rgba(140,180,255,.35)"/><polygon points="${poly(22)}" fill="none" stroke="rgba(140,180,255,.2)"/><polygon points="${vals.map((v, i) => pt(i, (44 * clamp(v, 0, 99)) / 99).join(',')).join(' ')}" fill="rgba(90,160,255,.45)" stroke="#8fc2ff" stroke-width="1.5"/></svg>`
}
function endCard() {
  SND.bgm(false)
  SND.play('start', { v: 0.8 })
  const [ttl, kind] = title(),
    ovr = ovrOf(P.vals),
    rk = clamp(COHORT.length - below(COHORT, ovr + 0.5) + 1, 1, COHORT.length),
    c = P.car || {},
    yrs = Object.entries(c.years || {})
      .filter(([k]) => /^J/.test(k) || k === 'abroad')
      .map(([k, v]) => `${k === 'abroad' ? '海外' : k} ${v}年`)
  P.rank = rk
  show('vEnd')
  $('card').className = 'card ' + kind
  $('card').innerHTML = `<div class="ch"><span>サッカー人生スロット</span><i>${lives()}回目の人生</i></div>
  <div class="ctop"><div class="fc">${P.face}</div><div><div class="ctitle">${ttl}</div><div class="cname">${P.name}<i>${P.pos}</i></div></div></div>
  <div class="cnums"><div><small>総合（高3）</small><b>${ovr}</b></div><div class="rkb"><small>同学年 ${fmt(COHORT.length)}人中</small><b>${fmt(rk)}</b></div></div>
  <div class="cmid">${radar(P.vals)}<div class="cst">${P.ab.map(([, n], i) => `<span>${n}<em><b style="color:${gradeOf(P.vals[i])[2]}">${gradeOf(P.vals[i])[1]}</b> ${P.vals[i]}</em></span>`).join('')}</div></div>
  <div class="chist">${P.hist.map(h => `<div><span>${h[0]}</span><span>${h[1]}</span><span>${h[2]}</span></div>`).join('')}</div>
  <div class="cfoot"><span>高校通算 ${P.goals}ゴール　${P.hsName}</span><span class="tal">素質 <i>${'■'.repeat(P.talent + 1)}</i>${'□'.repeat(5 - P.talent)}　${TYPES[P.gtype]}</span></div>`
  const nat = Object.entries(P.nat)
    .map(([k, v]) => `${k}${v}回`)
    .join('・')
  $('after').textContent = `その後　${
    c.pro
      ? `${yrs.join('・') || 'プロ'}、${c.endAge}歳で引退`
      : c.quit
        ? `${c.univ ? `${c.univ}を卒業して` : (c.years || {}).work ? '社会人でプレーしたあと' : '高校を卒業して'}就職。サッカーは${c.endAge}歳まで`
        : `${c.univ ? `${c.univ}のあと、` : ''}社会人で${c.endAge}歳までプレー`
  }${nat ? `　${nat}` : ''}　最高総合 ${P.best}`
  const txt = `【サッカー人生スロット】${P.name}（${P.pos}）は「${ttl}」。高3で同学年${fmt(COHORT.length)}人中${fmt(rk)}位、最高総合${P.best}。#青春イレブン`
  $('btnShare').href =
    `https://x.com/intent/tweet?text=${encodeURIComponent(txt)}&url=${encodeURIComponent(location.origin + location.pathname)}`
  $('lifeN2').textContent = `${lives() + 1}回目の人生へ`
}
// 画像を保存：カードを1枚の絵にする
$('btnSave').onclick = () => {
  const cv = document.createElement('canvas'),
    w = 720,
    h = 1000,
    g = cv.getContext('2d'),
    [ttl] = title()
  cv.width = w
  cv.height = h
  const gr = g.createLinearGradient(0, 0, w, h)
  gr.addColorStop(0, '#1d3d7a')
  gr.addColorStop(1, '#08101f')
  g.fillStyle = gr
  g.fillRect(0, 0, w, h)
  g.strokeStyle = '#5a8cff'
  g.lineWidth = 6
  g.strokeRect(3, 3, w - 6, h - 6)
  g.fillStyle = '#fff'
  g.font = '28px Dot'
  g.fillText('サッカー人生スロット', 40, 70)
  g.font = '64px Dot'
  g.fillStyle = '#ffcf4a'
  g.fillText(ttl, 40, 170)
  g.fillStyle = '#fff'
  g.font = '34px Dot'
  g.fillText(`${P.name}　${P.pos}`, 40, 230)
  g.font = '28px Dot'
  g.fillText(`総合 ${ovrOf(P.vals)}　同学年 ${fmt(COHORT.length)}人中 ${fmt(P.rank)}位`, 40, 300)
  P.ab.forEach(([, n], i) =>
    g.fillText(`${n} ${gradeOf(P.vals[i])[1]} ${P.vals[i]}`, 40 + (i % 2) * 320, 370 + Math.floor(i / 2) * 50),
  )
  P.hist.forEach((x, i) => g.fillText(`${x[0]}　${x[1]}　${x[2]}`, 40, 560 + i * 44))
  g.fillStyle = '#9fb3d9'
  g.fillText($('after').textContent, 40, 900, 640)
  const a = document.createElement('a')
  a.download = 'soccer-slot.png'
  a.href = cv.toDataURL('image/png')
  a.click()
}
$('btnAgain').onclick = () => {
  localStorage.setItem('slotLives', lives() + 1)
  sessionStorage.setItem('slotQuick', '1')
  location.reload()
}

// ================= 全体の流れ =================
async function play() {
  P.y = 0
  while (P.y < 12) {
    if (P.y === 6) {
      await ensureWorld()
      await forkJr()
    }
    if (P.y === 9) {
      await forkHs()
      joinHs()
    }
    await yearSpin()
    if (P.y === 6 || P.y === 9) await kidCup()
    if (P.y >= 10) {
      if (P.y === 12) {
        // 大会は最終学年だけ（オーナー）。部員に入るのはこの年の最後の1回だけ（背番号・スタメンが選手権と同じになるように）
        joinHs()
        const T = P.youth ? null : prepSenshuken()
        await lastWinter()
        if (P.youth) await youthYear()
        else await senshuken(T)
      } else joinHs()
      gx(`SL.leave('${P.hs}')`)
      gx('SL.nextYear()')
    }
  }
  await career()
  endCard()
}
buildTable()
$('sndBtn').classList.toggle('off', SND.muted)
$('sndBtn').onclick = () => $('sndBtn').classList.toggle('off', SND.toggle())
bootTitle()
bootWorld()
