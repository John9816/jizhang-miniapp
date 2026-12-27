var data = require('../../utils/wallpaper-data.js')
var config = require('../../config.js')
Page({
  data: { item: null },
  onLoad: function(q){ this.setData({ item: data.byId(q.id) }) },
  onFav: function(){
    var fav = data.toggleFav(this.data.item.id)
    this.setData({ 'item.fav': fav })
    wx.showToast({ title: fav ? '已收藏' : '已取消收藏', icon: 'none' })
  },
  // 保存高清图：流量主开通后 config.wallpaper.adUnlock=true 且填激励视频广告位ID，
  // 看完广告再保存；未开通时直接保存。
  onSave: function(){
    var self = this, w = config.wallpaper || {}
    if (w.adUnlock && w.rewardedVideoAdUnitId) {
      var ad = wx.createRewardedVideoAd({ adUnitId: w.rewardedVideoAdUnitId })
      ad.onClose(function(res){ if (res && res.isEnded) self.doSave(); else wx.showToast({ title: '看完视频解锁高清图', icon: 'none' }) })
      ad.show().catch(function(){ ad.load().then(function(){ return ad.show() }).catch(function(){ self.doSave() }) })
    } else this.doSave()
  },
  doSave: function(){
    var src = this.data.item.full
    var save = function(path){
      wx.saveImageToPhotosAlbum({
        filePath: path,
        success: function(){ wx.showToast({ title: '已保存到相册' }) },
        fail: function(e){
          if (String(e.errMsg).indexOf('auth') >= 0) wx.showModal({ title: '需要相册权限', content: '请在设置中允许保存到相册', confirmText: '去设置', success: function(r){ if (r.confirm) wx.openSetting() } })
          else wx.showToast({ title: '保存失败', icon: 'none' })
        }
      })
    }
    if (/^https?:/.test(src)) wx.downloadFile({ url: src, success: function(r){ save(r.tempFilePath) }, fail: function(){ wx.showToast({ title: '下载失败', icon: 'none' }) } })
    else save(src)
  },
  onShareAppMessage: function(){ return { title: this.data.item.title + '｜每日壁纸', path: '/pages/wallpaper-detail/wallpaper-detail?id=' + this.data.item.id } }
})
