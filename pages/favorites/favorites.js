var data = require('../../utils/wallpaper-data.js')
Page({
  data: { cats: data.CATS, cat: 'all', left: [], right: [], empty: false, count: 0 },/* 初始不闪空状态，onShow刷新后定 */
  onShow: function(){
    var tab = typeof this.getTabBar === 'function' && this.getTabBar()
    if (tab) tab.setData({ selected: 2 })
    this.refresh()
    var self = this
    data.loadRemote(function (ok) { if (ok) self.refresh() })
  },
  refresh: function(){
    var all = data.list('fav')
    var items = this.data.cat === 'all' ? all : all.filter(function(it){ return it.cat === this.data.cat }.bind(this))
    var left = [], right = []
    items.forEach(function(it, i){ (i % 2 === 0 ? left : right).push(it) })
    this.setData({ left: left, right: right, empty: items.length === 0, count: all.length })
  },
  onCat: function(e){ if (e.currentTarget.dataset.id === this.data.cat) return; this.setData({ cat: e.currentTarget.dataset.id }); this.refresh() },
  onResetCat: function(){ this.setData({ cat: 'all' }); this.refresh() },
  onTap: function(e){ wx.navigateTo({ url: '/pages/wallpaper-detail/wallpaper-detail?id=' + e.currentTarget.dataset.id }) },
  onGoWallpaper: function(){ wx.switchTab({ url: '/pages/wallpaper/wallpaper' }) },
  onLongPress: function(e){
    var self = this, id = e.currentTarget.dataset.id
    var item = data.byId(id)
    wx.showModal({
      title: '取消收藏', content: '把「' + (item ? item.title : '这张壁纸') + '」移出收藏？',
      confirmText: '取消收藏', confirmColor: '#E5483F',
      success: function(r){
        if (!r.confirm) return
        data.toggleFav(id); self.refresh()
        wx.showToast({ title: '已取消收藏', icon: 'none', duration: 1300 })
      }
    })
  },
  onPullDownRefresh: function(){ this.refresh(); wx.stopPullDownRefresh() },
  onShareAppMessage: function(){ return { title: '我收藏的壁纸都在这｜早一步壁纸，每天9张新图', path: '/pages/wallpaper/wallpaper' } },
  onShareTimeline: function(){ return { title: '早一步壁纸｜每天9张新图' } }
})
