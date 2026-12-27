var data = require('../../utils/wallpaper-data.js')
Page({
  data: { favCount: 0 },
  onShow: function(){
    var tab = typeof this.getTabBar === 'function' && this.getTabBar()
    if (tab) tab.setData({ selected: 3 })
    this.setData({ favCount: data.list('fav').length })
  },
  goFavorites: function(){ wx.switchTab({ url: '/pages/favorites/favorites' }) },
  goTools: function(){ wx.switchTab({ url: '/pages/tools/tools' }) },
  goWallpaper: function(){ wx.switchTab({ url: '/pages/wallpaper/wallpaper' }) },
  onShareAppMessage: function(){ return { title: '早一步壁纸｜每天9张新图', path: '/pages/wallpaper/wallpaper' } }
})
