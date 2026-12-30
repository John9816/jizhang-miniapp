var data = require('../../utils/wallpaper-data.js')
Page({
  data: { tab:'featured', tabs:[['featured','精选'],['latest','最新'],['albums','主题套图'],['pair','天生一对'],['lockscreen','最佳锁屏']], items:[], home:{}, page:1, loading:false, hasMore:true, empty:false },
  onShow:function(){var tab=this.getTabBar&&this.getTabBar();if(tab)tab.setData({selected:0});this.refresh(true);data.loadRemote(function(){})},
  refresh:function(reset){if(!reset&&this.data.loading)return;var self=this,page=reset?1:this.data.page,request=(this.request||0)+1;this.request=request;this.setData({loading:true,empty:false});data.apiList({tab:this.data.tab,page:page,size:30},function(result){if(request!==self.request)return;var items=reset?result.items:self.data.items.concat(result.items);self.setData({items:items,page:page+1,hasMore:result.hasMore,empty:!items.length,loading:false})});if(reset)data.apiHome(function(home){self.setData({home:home})})},
  onTab:function(e){var tab=e.currentTarget.dataset.id;if(tab===this.data.tab)return;this.setData({tab:tab,items:[],hasMore:true});this.refresh(true)},
  onSearch:function(){wx.switchTab({url:'/pages/wallpaper-search/wallpaper-search'})},
  onEntry:function(e){wx.navigateTo({url:'/pages/wallpaper-list/wallpaper-list?entry='+e.currentTarget.dataset.id+'&title='+encodeURIComponent(e.currentTarget.dataset.name)})},
  onAlbum:function(e){wx.navigateTo({url:'/pages/album/album?id='+encodeURIComponent(e.currentTarget.dataset.id)})},
  onMoreAlbums:function(){wx.navigateTo({url:'/pages/wallpaper-list/wallpaper-list?tab=albums'})},
  onTap:function(e){wx.navigateTo({url:'/pages/wallpaper-detail/wallpaper-detail?id='+encodeURIComponent(e.currentTarget.dataset.id)})},
  onReachBottom:function(){if(this.data.hasMore&&!this.data.loading)this.refresh(false)},
  onPullDownRefresh:function(){this.refresh(true);setTimeout(function(){wx.stopPullDownRefresh()},600)},
  onShareAppMessage:function(){return{title:'早一步壁纸｜每天9张新图',path:'/pages/wallpaper/wallpaper'}},
  onShareTimeline:function(){return{title:'早一步壁纸｜每天9张新图'}}
})
