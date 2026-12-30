// 壁纸数据源：Cloudflare R2 远程清单为主，包内示例图兜底。
// remoteBase = https://dl.751152.xyz/wallpaper（桶 duckmusic-apk 的 wallpaper/ 前缀），
// 清单 wallpaper/manifest.json 由 scripts/upload-wallpaper.py 生成（公众号每日9张同步上传）。
// 小程序后台需加合法域名：request + downloadFile 均为 https://dl.751152.xyz。
// 远程拉不到时用上次缓存清单；连缓存都没有（首次且断网/域名未配）用本地示例图，页面不空白。
var config = require('../config.js')
var REMOTE_BASE = (config.wallpaper || {}).remoteBase || ''
var API_BASE = (config.wallpaper || {}).apiBase || ''
var CACHE_KEY = 'wallpaper_manifest_v1'
var CATS = [
  { id: 'all', name: '全部' },
  { id: 'cat', name: '橘猫' },
  { id: 'pet', name: '萌宠' },
  { id: 'song', name: '宋式' },
  { id: 'scene', name: '风景' }, { id: 'text', name: '文字控' }, { id: 'cute', name: '清新可爱' },
  { id: 'creative', name: '创意' }, { id: 'car', name: '名车' }
]
var knownItems = Object.create(null)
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
  return items.map(function (it) { return Object.assign({}, it, { fav: favs.indexOf(it.id) >= 0, catName: it.catName || catName(it.cat) || it.cat }) })
}
function list(cat) {
  var base = remoteItems && remoteItems.length ? remoteItems : LOCAL
  if (cat === 'fav') {
    var favs = wx.getStorageSync('wallpaper_favs') || []
    var seen = {}
    var merged = Object.values(knownItems).concat(base, LOCAL).filter(function (it) {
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
  if (knownItems[id]) return decorate([knownItems[id]])[0]
  var found = list('all').filter(function (it) { return it.id === id })[0]
  if (found) return found
  return decorate(LOCAL).filter(function (it) { return it.id === id })[0]
}
function toggleFav(id) {
  var favs = wx.getStorageSync('wallpaper_favs') || []
  var i = favs.indexOf(id)
  if (i >= 0) favs.splice(i, 1); else favs.push(id)
  wx.setStorageSync('wallpaper_favs', favs)
  var item = byId(id)
  trackChange('favs', { id: id, deleted: i >= 0, item: item && { id: id, title: item.title, cat: item.cat, thumb: item.thumb, full: item.full, date: item.date, series: item.series } })
  return i < 0
}
function favoriteCount() { return readLocalList('wallpaper_favs').length }
function savedCount() { return Number(wx.getStorageSync('wallpaper_saved_count')) || 0 }
var WORKS_KEY = 'wallpaper_my_works_v1'
var HISTORY_KEY = 'wallpaper_save_history_v1'
var localSequence = 0
function localId(prefix) { return prefix + '-' + Date.now() + '-' + (++localSequence) }
function readLocalList(key) {
  try {
    var entries = wx.getStorageSync(key)
    return Array.isArray(entries) ? entries.slice() : []
  } catch (error) { return [] }
}
function works() { return readLocalList(WORKS_KEY) }
function history() { return readLocalList(HISTORY_KEY) }
function addHistory(record) {
  var entries = history()
  entries.unshift(Object.assign({ time: Date.now() }, record, { logId: localId('save') }))
  entries = entries.slice(0, 100)
  wx.setStorageSync(HISTORY_KEY, entries)
  notifySync()
  return entries
}
function recordSaved(record) {
  var next = savedCount() + 1
  wx.setStorageSync('wallpaper_saved_count', next)
  if (record) addHistory(Object.assign({ type: 'wallpaper' }, record))
  return next
}
function addWork(record) {
  var entries = works()
  entries.unshift(Object.assign({ id: localId('work'), time: Date.now() }, record))
  var removed = entries.slice(50)
  entries = entries.slice(0, 50)
  wx.setStorageSync(WORKS_KEY, entries)
  removed.forEach(deleteWorkFile)
  notifySync()
  return { items: entries, removed: removed, work: entries[0] }
}
function removeWork(id) {
  var entries = works()
  var removed = entries.filter(function (item) { return item.id === id })[0]
  if (removed) {
    wx.setStorageSync(WORKS_KEY, entries.filter(function (item) { return item.id !== id }))
    deleteWorkFile(removed)
    trackChange('works', { id: id, deleted: true })
  }
  return removed
}
function deleteWorkFile(item) {
  if (!item.path) return
  var fs = wx.getFileSystemManager()
  var root = wx.env.USER_DATA_PATH + '/wallpaper-work-'
  if (item.path.indexOf(root) === 0) fs.unlink({ filePath: item.path, fail: function () {} })
  else fs.removeSavedFile({ filePath: item.path, fail: function () {} })
}
async function persistWork(tempFilePath, record) {
  var filePath = wx.env.USER_DATA_PATH + '/' + localId('wallpaper-work') + '.jpg'
  var fs = wx.getFileSystemManager()
  var savedPath = await new Promise(function (resolve, reject) {
    fs.saveFile({ tempFilePath: tempFilePath, filePath: filePath, success: function (result) { resolve(result.savedFilePath || filePath) }, fail: reject })
  })
  try { return addWork(Object.assign({}, record, { path: savedPath })).work }
  catch (error) { deleteWorkFile({ path: savedPath }); throw error }
}
function total() { return remoteItems && remoteItems.length ? remoteItems.length : LOCAL.length }

function filterItems(items, params) {
  params = params || {}
  var tab = params.tab || 'featured'
  var out = (items || []).slice()
  if (params.cat && params.cat !== 'all') out = out.filter(function (it) { return it.cat === params.cat })
  if (params.entry) out = out.filter(function (it) { return (it.type || 'wallpaper') === params.entry })
  if (params.tag) out = out.filter(function (it) { return (it.tags || []).some(function (tag) { return (typeof tag === 'string' ? tag : tag.name) === params.tag }) || String(it.title + ' ' + (it.series || '')).indexOf(params.tag) >= 0 })
  if (params.album) out = out.filter(function (it) { return it.album_id === params.album || albumId(it) === params.album })
  if (tab === 'pair') out = out.filter(function (it) { return String(it.pairGroup || it.pair_group || '').trim() })
  if (tab === 'lockscreen') out = out.filter(function (it) { return it.is_lockscreen || /09$/.test(it.id) })
  if (tab === 'latest' || tab === 'albums' || tab === 'featured') out.sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')) || (Number(a.seq) || 99) - (Number(b.seq) || 99) })
  if (tab === 'featured') out.sort(function (a, b) { return (b.featured || 0) - (a.featured || 0) || (b.views || 0) - (a.views || 0) })
  var page = Math.max(1, Number(params.page) || 1), size = Math.max(1, Math.min(60, Number(params.pageSize) || 30))
  return params.paginate === false ? out : out.slice((page - 1) * size, page * size)
}
function searchItems(items, q) {
  q = String(q || '').trim().toLowerCase()
  if (!q) return []
  return (items || []).filter(function (it) { return [it.title, it.series, it.catName, catName(it.cat), (it.tags || []).map(function (t) { return typeof t === 'string' ? t : t.name }).join(' ')].join(' ').toLowerCase().indexOf(q) >= 0 })
}
function albumId(item) {
  if (item.albumId || item.album_id) return item.albumId || item.album_id
  var issue = String(item.series || item.title || '').match(/第\s*(\d+)\s*期/)
  return String(item.date || '') + '-' + String(item.cat || '') + (issue ? '-' + Number(issue[1]) : '')
}
function searchAlbums(items, q) {
  var words = (String(q || '').toLowerCase().replace(/第\s*(\d+)\s*期/g, ' 第$1期 ').match(/第\d+期|[^\s·｜，。！？、,!?]+/g) || [])
  var groups = {}
  ;(items || []).forEach(function (it) {
    var id = albumId(it)
    if (!groups[id]) groups[id] = { id:id, type:'album', title:it.series || it.title || '', date:it.date || '', count:0, cover:it.thumb, cat:it.cat }
    groups[id].count += 1
    var idSeq = String(it.id).match(/(\d{2})$/)
    if ((Number(it.seq) || Number(idSeq && idSeq[1]) || 0) === 1) groups[id].cover = it.thumb
  })
  return Object.keys(groups).map(function (id) { return groups[id] }).filter(function (album) {
    var text = (album.title + ' ' + album.id).toLowerCase().replace(/第\s*(\d+)\s*期/g, '第$1期')
    return words.every(function (word) { return text.indexOf(word) >= 0 })
  })
}
function localItems() { return remoteItems && remoteItems.length ? remoteItems : LOCAL }
function requestApi(path, method, data, cb) {
  if (!API_BASE || typeof wx === 'undefined' || !wx.request) return cb(false)
  wx.request({ url: API_BASE + path, method: method || 'GET', data: data, header: method === 'POST' ? { 'content-type': 'application/json' } : {},
    success: function (res) { var body = res.data; cb(res.statusCode >= 200 && res.statusCode < 300 && body && body.code === 0, body && body.data) }, fail: function () { cb(false) } })
}
function apiList(params, cb) {
  params = params || {}; var query = Object.keys(params).filter(function (k) { return params[k] !== '' && params[k] != null }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]) }).join('&')
  requestApi('/list' + (query ? '?' + query : ''), 'GET', null, function (ok, result) {
    if (ok) {
      result.items = result.items.map(function (item) {
        if (item.type === 'album') return item
        if (Array.isArray(item.items)) { item.items = indexItems(item.items); return item }
        return indexItems([item])[0]
      })
      return cb(result)
    }
    var all = filterItems(localItems(), Object.assign({}, params, { paginate: false })), page = Math.max(1, Number(params.page) || 1), size = Math.max(1, Math.min(60, Number(params.size || params.pageSize) || 30))
    var cover = params.album && searchAlbums(all, '')[0]
    if (params.tab === 'albums' && !params.album) all = searchAlbums(all, '')
    else if (params.tab === 'pair') {
      var groups = new Map()
      all.forEach(function (item) {
        var id = item.pairGroup || item.pair_group
        if (!groups.has(id)) groups.set(id, { id: id, type: 'pair', pairGroup: id, title: item.series || item.title, items: [] })
        if (groups.get(id).items.length < 2) groups.get(id).items.push(item)
      })
      all = Array.from(groups.values())
    }
    cb({ items: decorate(all.slice((page - 1) * size, page * size)), album: cover, total: all.length, page: page, pageSize: size, hasMore: page * size < all.length })
  })
}
function apiHome(cb) { requestApi('/home', 'GET', null, function (ok, result) { if (ok) return cb(result); var items = decorate(localItems()).sort(function (a,b) { return String(b.date||'').localeCompare(String(a.date||'')) }); var albums = searchAlbums(items, ''); cb({ banner: items[0] || null, entries: [{id:'chat-bg',name:'聊天背景',icon:'💬',count:0},{id:'avatar',name:'头像',icon:'🙂',count:0},{id:'emoji',name:'表情',icon:'😀',count:0},{id:'pendant',name:'头像挂件',icon:'🎈',count:0}], announcement:{text:'每天9张新壁纸，记得来看看',date:''}, todayAlbum:albums[0] || null, albums:albums.slice(0,10), featured:items.slice(0,30), total:items.length }) }) }
function apiSearch(q, cb) { requestApi('/search?q=' + encodeURIComponent(q || ''), 'GET', null, function (ok, r) { if (ok) { r.items = decorate(r.items || []); return cb(r) } var items = localItems(); cb({ items: decorate(searchItems(items, q)), albums: searchAlbums(items, q), hotTags: [], categories: [] }) }) }
function indexItems(items) { items.forEach(function (item) { knownItems[item.id] = item }); return decorate(items) }
function apiDetail(id, cb) { requestApi('/detail?id=' + encodeURIComponent(id), 'GET', null, function (ok, r) {
  if (ok && r.item) { r.item = indexItems([r.item])[0]; return cb(r) }
  var item = byId(id)
  if (item) {
    var group = item.pairGroup || item.pair_group
    item = Object.assign({}, item, { albumId: albumId(item), pairGroup: group, tags: item.tags || [], pairMate: group && localItems().find(function (other) { return other.id !== id && (other.pairGroup || other.pair_group) === group }) })
  }
  cb({ item: item, related: item ? decorate(localItems().filter(function (it) { return it.id !== id && it.cat === item.cat }).slice(0,9)) : [] })
}) }
function reportStat(id, event) { requestApi('/stats', 'POST', { id:id, event:event }, function () {}) }

var SYNC_KEY = 'wallpaper_sync_index_v1'
var syncListener = null
function notifySync() { if (syncListener) syncListener() }
function trackChange(kind, item) {
  var state = wx.getStorageSync(SYNC_KEY) || {}
  state[kind] = (state[kind] || []).filter(function (entry) { return entry.id !== item.id })
  state[kind].push(Object.assign({}, item, { updatedAt: Date.now() }))
  wx.setStorageSync(SYNC_KEY, state)
  notifySync()
}
function syncSnapshot() {
  var state = wx.getStorageSync(SYNC_KEY) || {}
  var favorites = readLocalList('wallpaper_favs')
  var known = new Map((state.favs || []).map(function (entry) { return [entry.id, entry] }))
  favorites.forEach(function (id) { if (!known.has(id)) known.set(id, { id: id }) })
  return { favs: Array.from(known.values()), saves: history(), works: (state.works || []).concat(works().map(function (work) {
    var copy = Object.assign({}, work); delete copy.path; return copy
  })) }
}
function applySync(state) {
  var favs = state.favs.map(function (entry) { return typeof entry === 'string' ? { id: entry } : entry })
  favs.forEach(function (entry) { if (entry.item && entry.item.id === entry.id && !knownItems[entry.id]) knownItems[entry.id] = entry.item })
  wx.setStorageSync('wallpaper_favs', favs.filter(function (entry) { return !entry.deleted }).map(function (entry) { return entry.id }))
  var old = new Map(works().map(function (item) { return [item.id, item] }))
  var next = state.works.filter(function (item) { return !item.deleted }).map(function (item) {
    var existing = old.get(item.id)
    return existing && existing.path ? Object.assign({}, item, { path: existing.path }) : item
  })
  state.works.filter(function (item) { return item.deleted && old.has(item.id) }).forEach(function (item) { deleteWorkFile(old.get(item.id)) })
  wx.setStorageSync(WORKS_KEY, next)
  wx.setStorageSync(HISTORY_KEY, state.saves)
  wx.setStorageSync('wallpaper_saved_count', Math.max(savedCount(), state.saves.length))
  wx.setStorageSync(SYNC_KEY, { favs: favs, works: state.works.filter(function (item) { return item.deleted }) })
}

module.exports = {
  CATS: CATS, list: list, byId: byId, toggleFav: toggleFav, catName: catName,
  favoriteCount: favoriteCount, savedCount: savedCount, recordSaved: recordSaved, total: total,
  loadRemote: loadRemote, remoteBase: REMOTE_BASE, filterItems: filterItems, searchItems: searchItems,
  apiHome: apiHome, apiList: apiList, apiSearch: apiSearch, apiDetail: apiDetail, reportStat: reportStat,
  albumId: albumId, albumIdOf: albumId, searchAlbums: searchAlbums,
  works: works, addWork: addWork, persistWork: persistWork, removeWork: removeWork, history: history, addHistory: addHistory,
  syncSnapshot: syncSnapshot, applySync: applySync, onSyncChange: function (listener) { syncListener = listener }
}
