// 壁纸数据源：Cloudflare R2 远程清单为主，包内示例图兜底。
// remoteBase = https://dl.751152.xyz/wallpaper（桶 duckmusic-apk 的 wallpaper/ 前缀），
// 清单 wallpaper/manifest.json 由 scripts/upload-wallpaper.py 生成（公众号每日9张同步上传）。
// 小程序后台需加合法域名：request + downloadFile 均为 https://dl.751152.xyz。
// 远程拉不到时用上次缓存清单；连缓存都没有（首次且断网/域名未配）用本地示例图，页面不空白。
var config = require('../config.js')
var REMOTE_BASE = (config.wallpaper || {}).remoteBase || ''
var CACHE_KEY = 'wallpaper_manifest_v1'
var CATS = [
  { id: 'all', name: '全部' },
  { id: 'cat', name: '橘猫' },
  { id: 'pet', name: '萌宠' },
  { id: 'song', name: '宋式' },
]
var LOCAL = []
;['song', 'cat', 'scene'].forEach(function (cat) {
  for (var i = 1; i <= 4; i++) LOCAL.push({ id: cat + '-' + i, cat: cat, title: { song: '宋式冬至', cat: '冬日橘猫', scene: '冬日风景' }[cat] + ' · ' + i, thumb: '/images/wallpaper/' + cat + '-' + i + '.jpg', full: '/images/wallpaper/' + cat + '-' + i + '.jpg' })
})

var remoteItems = null
try {
  var cached = wx.getStorageSync(CACHE_KEY)
  if (cached && cached.items && cached.items.length) remoteItems = cached.items
} catch (e) {}

var loading = false
var waiters = []
function loadRemote(cb) {
  if (!REMOTE_BASE || typeof wx === 'undefined' || !wx.request) { if (cb) cb(false); return }
  if (cb) waiters.push(cb)
  if (loading) return
  loading = true
  wx.request({
    url: REMOTE_BASE + '/manifest.json',
    success: function (res) {
      var ok = res.statusCode === 200 && res.data && res.data.items && res.data.items.length
      if (ok) {
        remoteItems = res.data.items
        try { wx.setStorageSync(CACHE_KEY, { items: remoteItems, updatedAt: res.data.updatedAt || '' }) } catch (e) {}
      }
      finish(!!ok)
    },
    fail: function () { finish(false) }
  })
  function finish(ok) {
    loading = false
    var cbs = waiters; waiters = []
    cbs.forEach(function (fn) { fn(ok) })
  }
}

function catName(id) {
  var found = CATS.filter(function (c) { return c.id === id })[0]
  return found ? found.name : ''
}
function decorate(items) {
  var favs = wx.getStorageSync('wallpaper_favs') || []
  return items.map(function (it) { return Object.assign({}, it, { fav: favs.indexOf(it.id) >= 0, catName: catName(it.cat) }) })
}
function list(cat) {
  var base = remoteItems && remoteItems.length ? remoteItems : LOCAL
  if (cat === 'fav') {
    var favs = wx.getStorageSync('wallpaper_favs') || []
    var seen = {}
    var merged = base.concat(LOCAL).filter(function (it) {
      if (seen[it.id] || favs.indexOf(it.id) < 0) return false
      seen[it.id] = true; return true
    })
    return decorate(merged)
  }
  var items = decorate(base)
  if (cat && cat !== 'all') return items.filter(function (it) { return it.cat === cat })
  return items
}
function byId(id) {
  var found = list('all').filter(function (it) { return it.id === id })[0]
  if (found) return found
  return decorate(LOCAL).filter(function (it) { return it.id === id })[0]
}
function toggleFav(id) {
  var favs = wx.getStorageSync('wallpaper_favs') || []
  var i = favs.indexOf(id)
  if (i >= 0) favs.splice(i, 1); else favs.push(id)
  wx.setStorageSync('wallpaper_favs', favs)
  return i < 0
}
function savedCount() { return Number(wx.getStorageSync('wallpaper_saved_count')) || 0 }
function recordSaved() {
  var next = savedCount() + 1
  wx.setStorageSync('wallpaper_saved_count', next)
  return next
}
function total() { return remoteItems && remoteItems.length ? remoteItems.length : LOCAL.length }

module.exports = {
  CATS: CATS, list: list, byId: byId, toggleFav: toggleFav, catName: catName,
  savedCount: savedCount, recordSaved: recordSaved, total: total,
  loadRemote: loadRemote, remoteBase: REMOTE_BASE
}
