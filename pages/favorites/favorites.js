var data = require('../../utils/wallpaper-data.js')
Page({
  data: { left: [], right: [], empty: true },
  onShow: function(){
    var tab = typeof this.getTabBar === 'function' && this.getTabBar()
    if (tab) tab.setData({ selected: 2 })
    this.refresh()
  },
  refresh: function(){
    var items = data.list('fav'), left = [], right = []
    items.forEach(function(it, i){ (i % 2 === 0 ? left : right).push(it) })
    this.setData({ left: left, right: right, empty: items.length === 0 })
  },
  onTap: function(e){ wx.navigateTo({ url: '/pages/wallpaper-detail/wallpaper-detail?id=' + e.currentTarget.dataset.id }) },
  onGoWallpaper: function(){ wx.switchTab({ url: '/pages/wallpaper/wallpaper' }) },
  onPullDownRefresh: function(){ this.refresh(); wx.stopPullDownRefresh() },
  onShareAppMessage: function(){ return { title: '早一步壁纸｜每天9张新图', path: '/pages/wallpaper/wallpaper' } }
})
