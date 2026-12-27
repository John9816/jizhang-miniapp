function daysLeft(dateStr){
  const [y,m,d]=dateStr.split('-').map(Number);
  return Math.round((new Date(y,m-1,d)-new Date(new Date().toDateString()))/864e5);
}
Page({
  data:{
    today:'',heroTip:'假期、积分、个税、补贴、续费——别人知道但没人告诉你的事，这里算清。',
    pointsUrgent:0,renewUrgent:0,nearestDays:'—',
    tools:[
      {name:'拼假计算',desc:'请几天休几天',icon:'🏖️',bg:'#E6F7EE',path:'/pages/leave/leave'},
      {name:'积分提醒',desc:'到期前先兑掉',icon:'🎁',bg:'#FFF1E6',path:'/pages/points/points'},
      {name:'个税计算',desc:'年终奖临界点',icon:'🧮',bg:'#EAF1FE',path:'/pages/tax/tax'},
      {name:'补贴查询',desc:'能领的别漏',icon:'💰',bg:'#FFF7E0',path:'/pages/subsidy/subsidy'},
      {name:'续费清单',desc:'自动续费关掉',icon:'🔁',bg:'#FDECEA',path:'/pages/renew/renew'}
    ],
    reminds:[
      {name:'积分快到期了？',sub:'建行2022年那批积分12月31日清零，先查再兑',icon:'🎁',bg:'#FFF1E6',badge:'去记录',badgeCls:'badge-orange',path:'/pages/points/points'},
      {name:'年假别被清零',sub:'请4天连休9天的拼法，提前算好再提申请',icon:'🏖️',bg:'#E6F7EE',badge:'算一算',badgeCls:'badge-green',path:'/pages/leave/leave'},
      {name:'育儿补贴3600元/年',sub:'3岁以下每孩每年3600，申领窗口别错过',icon:'👶',bg:'#FFF7E0',badge:'查补贴',badgeCls:'badge-orange',path:'/pages/subsidy/subsidy'},
      {name:'免费试用忘关了？',sub:'自动续费到期前7天标红，提前关掉不扣钱',icon:'🔁',bg:'#FDECEA',badge:'去管理',badgeCls:'badge-red',path:'/pages/renew/renew'}
    ]
  },
  onShow(){
    const tab=typeof this.getTabBar==="function"&&this.getTabBar();if(tab)tab.setData({selected:1});
    const now=new Date();
    const points=(wx.getStorageSync('toolbox_points')||[]).map(x=>daysLeft(x.date));
    const renew=(wx.getStorageSync('toolbox_renew')||[]).map(x=>daysLeft(x.date));
    const all=[...points,...renew].filter(d=>d>=0);
    const pointsUrgent=points.filter(d=>d>=0&&d<=30).length;/* 已过期的不算快到期 */
    const renewUrgent=renew.filter(d=>d>=0&&d<=7).length;
    this.setData({
      today:`${now.getMonth()+1}月${now.getDate()}日`,
      pointsUrgent,renewUrgent,
      nearestDays:all.length?Math.min(...all):'—',
      heroTip:(pointsUrgent||renewUrgent)
        ?`有 ${pointsUrgent} 项积分、${renewUrgent} 项续费快到期，先处理再说。`
        :'假期、积分、个税、补贴、续费——别人知道但没人告诉你的事，这里算清。'
    });
  },
  go(e){const t=this.data.tools[e.currentTarget.dataset.i];t.tab?wx.switchTab({url:t.path}):wx.navigateTo({url:t.path})},
  goRemind(e){wx.navigateTo({url:this.data.reminds[e.currentTarget.dataset.i].path})},
  goTax(){wx.navigateTo({url:'/pages/tax/tax'})},
  onShareAppMessage(){return{title:'上班族省钱工具箱｜拼假·积分·个税·补贴·续费',path:'/pages/tools/tools'}},
  onShareTimeline(){return{title:'上班族省钱工具箱｜别漏掉这些钱'}}
})
