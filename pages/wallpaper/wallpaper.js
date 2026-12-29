var data = require('../../utils/wallpaper-data.js')
Page({
  data: { cats: data.CATS, cat: 'all', left: [], right: [], empty: false, hero: { id: 'cat-1', thumb: '/images/wallpaper/cat-1.jpg' } },
  onShow: function(){
    var tab = typeof this.getTabBar === 'function' && this.getTabBar()
    if (tab) tab.setData({ selected: 0 })
    this.refresh()
    var self = this
    data.loadRemote(function (ok) { if (ok) self.refresh() })
  },
  refresh: function(){
    var items = data.list(this.data.cat), left = [], right = []
    items.forEach(function(it, i){ (i % 2 === 0 ? left : right).push(it) })
    var first = data.list('all')[0]
    this.setData({ left: left, right: right, empty: items.length === 0, hero: first ? { id: first.id, thumb: first.thumb } : this.data.hero })
  },
  onSearch: function(){ wx.showToast({ title: '搜索即将上线', icon: 'none' }) },
  onCat: function(e){ if (e.currentTarget.dataset.id === this.data.cat) return; this.setData({ cat: e.currentTarget.dataset.id }); this.refresh() },
  onResetCat: function(){ this.setData({ cat: 'all' }); this.refresh() },
  onTap: function(e){ wx.navigateTo({ url: '/pages/wallpaper-detail/wallpaper-detail?id=' + e.currentTarget.dataset.id }) },
  onPullDownRefresh: function(){ var self = this; data.loadRemote(function(){ self.refresh(); wx.stopPullDownRefresh() }) },
  onShareAppMessage: function(){
    var first = (this.data.left || [])[0]
    return { title: '早一步壁纸｜每天9张新图，宋式冬至·冬日橘猫', path: '/pages/wallpaper/wallpaper', imageUrl: first ? first.thumb : '' }
  },
  onShareTimeline: function(){
    var first = (this.data.left || [])[0]
    return { title: '早一步壁纸｜每天9张新图', query: '', imageUrl: first ? first.thumb : '' }
  }
})
