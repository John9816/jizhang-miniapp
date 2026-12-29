var data = require('../../utils/wallpaper-data.js')
Page({
  data: { favCount: 0, savedCount: 0, totalCount: 0 },
  onShow: function(){
    var tab = typeof this.getTabBar === 'function' && this.getTabBar()
    if (tab) tab.setData({ selected: 3 })
    this.refreshStats()
    var self = this
    data.loadRemote(function (ok) { if (ok) self.refreshStats() })
  },
  refreshStats: function(){
    this.setData({ favCount: data.list('fav').length, savedCount: data.savedCount(), totalCount: data.total() })
  },
  goFavorites: function(){ wx.switchTab({ url: '/pages/favorites/favorites' }) },
  goTools: function(){ wx.switchTab({ url: '/pages/tools/tools' }) },
  goWallpaper: function(){ wx.switchTab({ url: '/pages/wallpaper/wallpaper' }) },
  onCopyMp: function(){
    wx.setClipboardData({ data: '早一步信息差', success: function(){ wx.showToast({ title: '已复制，去微信搜公众号', icon: 'none', duration: 1600 }) } })
  },
  onShareAppMessage: function(){ return { title: '早一步壁纸｜每天9张新图，宋式冬至·冬日橘猫', path: '/pages/wallpaper/wallpaper' } },
  onShareTimeline: function(){ return { title: '早一步壁纸｜每天9张新图' } }
})
