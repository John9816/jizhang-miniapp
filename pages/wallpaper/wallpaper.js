var data = require('../../utils/wallpaper-data.js')
Page({
  data: { cats: data.CATS, cat: 'all', left: [], right: [] },
  onShow: function(){
    var tab = typeof this.getTabBar === 'function' && this.getTabBar()
    if (tab) tab.setData({ selected: 0 })
    this.refresh()
  },
  refresh: function(){
    var items = data.list(this.data.cat), left = [], right = []
    items.forEach(function(it, i){ (i % 2 === 0 ? left : right).push(it) })
    this.setData({ left: left, right: right, empty: items.length === 0 })
  },
  onSearch: function(){ wx.showToast({ title: '搜索即将上线', icon: 'none' }) },
  onCat: function(e){ this.setData({ cat: e.currentTarget.dataset.id }); this.refresh() },
  onTap: function(e){ wx.navigateTo({ url: '/pages/wallpaper-detail/wallpaper-detail?id=' + e.currentTarget.dataset.id }) },
  onPullDownRefresh: function(){ this.refresh(); wx.stopPullDownRefresh() },
  onShareAppMessage: function(){ return { title: '早一步壁纸｜宋式冬至·冬日橘猫', path: '/pages/wallpaper/wallpaper' } }
})
