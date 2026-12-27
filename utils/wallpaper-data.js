// 壁纸数据源：本地示例图 + 远程图床预留。
// 上线后把 config.wallpaper.remoteBase 填为图床/CDN 域名（需在小程序后台配置 downloadFile 合法域名），
// 每日9张系列图上传图床后，按 manifest 格式更新列表即可，无需发版改代码结构。
var config = require('../config.js')
var CATS = [
  { id: 'all', name: '全部' },
  { id: 'song', name: '宋式' },
  { id: 'cat', name: '橘猫' },
  { id: 'scene', name: '风景' },
  { id: 'fav', name: '收藏' }
]
var LOCAL = []
;['song','cat','scene'].forEach(function(cat){
  for (var i=1;i<=4;i++) LOCAL.push({ id: cat+'-'+i, cat: cat, title: {song:'宋式冬至',cat:'冬日橘猫',scene:'冬日风景'}[cat]+' · '+i, thumb: '/images/wallpaper/'+cat+'-'+i+'.jpg', full: '/images/wallpaper/'+cat+'-'+i+'.jpg' })
})
function list(cat){
  var favs = wx.getStorageSync('wallpaper_favs') || []
  var items = LOCAL.map(function(it){ return Object.assign({}, it, { fav: favs.indexOf(it.id)>=0 }) })
  if (cat==='fav') return items.filter(function(it){return it.fav})
  if (cat && cat!=='all') return items.filter(function(it){return it.cat===cat})
  return items
}
function byId(id){ return list('all').filter(function(it){return it.id===id})[0] }
function toggleFav(id){
  var favs = wx.getStorageSync('wallpaper_favs') || []
  var i = favs.indexOf(id)
  if (i>=0) favs.splice(i,1); else favs.push(id)
  wx.setStorageSync('wallpaper_favs', favs)
  return i<0
}
module.exports = { CATS: CATS, list: list, byId: byId, toggleFav: toggleFav, remoteBase: (config.wallpaper||{}).remoteBase || '' }
