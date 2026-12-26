Page({
  onShow(){const tab=typeof this.getTabBar==="function"&&this.getTabBar();if(tab)tab.setData({selected:0})},
  data:{tools:[
    {name:'拼假计算',desc:'请几天，休几天\n年假别浪费',path:'/pages/leave/leave'},
    {name:'积分提醒',desc:'积分到期前\n先兑掉再说',path:'/pages/points/points'},
    {name:'个税计算',desc:'年终奖临界点\n多发别少拿',path:'/pages/tax/tax'},
    {name:'补贴查询',desc:'育儿补贴等\n能领的别漏',path:'/pages/subsidy/subsidy'},
    {name:'续费清单',desc:'自动续费\n到期前关掉',path:'/pages/renew/renew'},
    {name:'记账本',desc:'原来的聿知记\n照常可用',path:'/pages/index/index',tab:true}
  ]},
  go(e){const t=this.data.tools[e.currentTarget.dataset.i];t.tab?wx.switchTab({url:t.path}):wx.navigateTo({url:t.path})}
})
