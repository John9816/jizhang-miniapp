var data = require('../../utils/wallpaper-data.js')
var config = require('../../config.js')
Page({
  data: { item: null, saving: false, imgLoaded: false, imgError: false, statusBarHeight: 20 },
  onLoad: function(q){
    var statusBarHeight = 20
    try {
      var info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
      if (info && info.statusBarHeight) statusBarHeight = info.statusBarHeight
    } catch (e) {}
    this.setData({ item: data.byId(q.id) || null, statusBarHeight: statusBarHeight })
    data.reportStat(q.id, 'view')
    var page = this
    data.apiDetail(q.id, function (result) {
      if (result.item) page.setItem(result)
      else data.loadRemote(function () { if (data.byId(q.id)) data.apiDetail(q.id, function (fallback) { if (fallback.item) page.setItem(fallback) }) })
    })
  },
  setItem: function (result) {
    var item = result.item
    var tags = (item.tags || []).map(function (tag) { return typeof tag === 'string' ? tag : tag.name }).filter(Boolean)
    this.setData({ item: Object.assign({}, item, { tags: tags }), related: result.related || [] })
  },
  onBack: function(){
    if (getCurrentPages().length > 1) wx.navigateBack()
    else wx.switchTab({ url: '/pages/wallpaper/wallpaper' })
  },
  onImgLoad: function(){ this.setData({ imgLoaded: true, imgError: false }) },
  onImgError: function(){ this.setData({ imgLoaded: false, imgError: true }) },
  onRetryImg: function(){
    var item = this.data.item; if (!item) return
    this.setData({ imgError: false, imgLoaded: false, 'item.full': item.full + (item.full.indexOf('?') >= 0 ? '&' : '?') + 'r=' + Date.now() })
  },
  onGoHome: function(){ wx.switchTab({ url: '/pages/wallpaper/wallpaper' }) },
  onFav: function(){
    if (!this.data.item) return
    var fav = data.toggleFav(this.data.item.id)
    if (fav) data.reportStat(this.data.item.id, 'fav')
    this.setData({ 'item.fav': fav })
    if (wx.vibrateShort) wx.vibrateShort({ type: 'light' })
    wx.showToast({ title: fav ? '已收藏，在「收藏」里看' : '已取消收藏', icon: fav ? 'success' : 'none', duration: 1400 })
  },
  // 保存高清图：流量主开通后 config.wallpaper.adUnlock=true 且填激励视频广告位ID，
  // 看完广告再保存；未开通时直接保存。
  onSave: function(){
    if (!this.data.item || this.data.saving) return
    var self = this, w = config.wallpaper || {}
    if (w.adUnlock && w.rewardedVideoAdUnitId) {
      var ad = wx.createRewardedVideoAd({ adUnitId: w.rewardedVideoAdUnitId })
      ad.onClose(function(res){ if (res && res.isEnded) self.doSave(); else wx.showToast({ title: '看完视频解锁高清图', icon: 'none' }) })
      ad.show().catch(function(){ ad.load().then(function(){ return ad.show() }).catch(function(){ self.doSave() }) })
    } else this.doSave()
  },
  doSave: function(){
    var self = this
    this.setData({ saving: true })
    wx.showLoading({ title: '保存中…', mask: true })
    var done = function(){ wx.hideLoading(); self.setData({ saving: false }) }
    var item = this.data.item
    var src = item.full
    var save = function(path){
      wx.saveImageToPhotosAlbum({
        filePath: path,
        success: function(){
          done()
          var logged = true
          try { data.recordSaved({ type: 'wallpaper', id: item.id, title: item.title }) } catch (error) { logged = false }
          data.reportStat(item.id, 'save')
          if (wx.vibrateShort) wx.vibrateShort({ type: 'light' })
          wx.showToast({ title: logged ? '已保存，去相册设壁纸吧' : '已保存到相册，历史记录失败', icon: logged ? 'success' : 'none', duration: 1800 })
        },
        fail: function(e){
          done()
          if (String(e.errMsg).indexOf('cancel') >= 0) return
          if (String(e.errMsg).indexOf('auth') >= 0) wx.showModal({ title: '需要相册权限', content: '请在设置中允许保存到相册', confirmText: '去设置', success: function(r){ if (r.confirm) wx.openSetting() } })
          else wx.showToast({ title: '保存失败，再试一次', icon: 'none' })
        }
      })
    }
    if (/^https?:/.test(src)) wx.downloadFile({ url: src, success: function(r){ save(r.tempFilePath) }, fail: function(){ done(); wx.showToast({ title: '下载失败，检查网络再试', icon: 'none' }) } })
    else save(src)
  },
  onShareAppMessage: function(){
    var it = this.data.item
    if (!it) return { title: '早一步壁纸｜每天9张新图', path: '/pages/wallpaper/wallpaper' }
    return { title: it.title + '｜这张壁纸好看，送你', path: '/pages/wallpaper-detail/wallpaper-detail?id=' + it.id, imageUrl: it.thumb }
  },
  onShareTimeline: function(){
    var it = this.data.item
    if (!it) return { title: '早一步壁纸｜每天9张新图' }
    return { title: it.title + '｜早一步壁纸', query: 'id=' + it.id, imageUrl: it.thumb }
  }
  ,onOpenAlbum:function(){var it=this.data.item;if(it&&(it.albumId||it.album_id))wx.navigateTo({url:'/pages/album/album?id='+encodeURIComponent(it.albumId||it.album_id)})}
  ,onRetouch:function(){var it=this.data.item;if(!it)return;var self=this;wx.downloadFile({url:it.full,success:function(res){wx.navigateTo({url:'/pages/photo-editor/photo-editor?src='+encodeURIComponent(res.tempFilePath)+'&title='+encodeURIComponent(it.title)})},fail:function(){wx.showToast({title:'图片加载失败，请稍后重试',icon:'none'})}})}
  ,onRelated:function(e){wx.redirectTo({url:'/pages/wallpaper-detail/wallpaper-detail?id='+encodeURIComponent(e.currentTarget.dataset.id)})}
  ,onTag:function(e){var tag=e.currentTarget.dataset.tag;if(tag)wx.navigateTo({url:'/pages/wallpaper-list/wallpaper-list?tag='+encodeURIComponent(tag)})}
})
