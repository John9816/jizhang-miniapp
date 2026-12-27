Page({
 data:{items:[
  {name:'育儿补贴',icon:'👶',bg:'#FFF7E0',tag:'3600元/年',desc:'3岁以下婴幼儿，每孩每年3600元（2025年起全国实施）。通过支付宝/微信「育儿补贴」小程序或当地卫健渠道申领，出生当年起算，别错过申领窗口。'},
  {name:'个税专项附加扣除',icon:'🧾',bg:'#EAF1FE',tag:'每年12月确认',desc:'子女教育、3岁以下婴幼儿照护、房租、房贷利息、赡养老人、继续教育、大病医疗。每年12月在个人所得税App确认次年扣除，漏填等于多交税。'},
  {name:'年假工资',icon:'🏖️',bg:'#E6F7EE',tag:'300%日工资',desc:'累计工作满1年不满10年年假5天，满10年10天，满20年15天。单位未安排休假的，应按日工资300%支付（已含正常工资）。'},
  {name:'失业保险金',icon:'🛟',bg:'#FDECEA',tag:'离职可领',desc:'非本人意愿离职、缴满1年可领，标准为当地最低工资的60%–80%左右，期限按缴费年限。离职后及时在当地人社渠道申领。'},
  {name:'生育津贴',icon:'🤱',bg:'#F1EAFE',tag:'就高不就低',desc:'女职工生育期间由生育保险支付，标准与单位上年度月平均工资挂钩。产假期间工资与津贴就高不就低，以当地政策为准。'},
  {name:'公积金提取',icon:'🏠',bg:'#FFF1E6',tag:'租房可提',desc:'租房、购房、装修、大病等情形可提取。租房提取多数城市支持线上办理，每年有额度上限，留好合同备案。'}
 ]},
 onCopy(e){const name=e.currentTarget.dataset.name;wx.setClipboardData({data:name,success:()=>wx.showToast({title:'已复制「'+name+'」，去搜申领入口',icon:'none',duration:1700})});},
 onShareAppMessage(){return{title:'补贴查询｜育儿补贴3600元/年，能领的别漏',path:'/pages/subsidy/subsidy'}},
 onShareTimeline(){return{title:'补贴查询｜能领的别漏'}}
})
