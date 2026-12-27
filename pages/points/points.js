const KEY='toolbox_points';
Page({
 data:{list:[],name:'',amount:'',date:''},
 onShow(){this.load()},
 load(){
  const list=(wx.getStorageSync(KEY)||[]).map(x=>{
   const [y,m,dd]=x.date.split('-').map(Number);const days=Math.round((new Date(y,m-1,dd)-new Date(new Date().toDateString()))/864e5);
   return {...x,days,urgent:days<=30,label:days<0?`已过期 ${-days} 天`:days===0?'今天到期':`还剩 ${days} 天`};
  }).sort((a,b)=>a.days-b.days);
  this.setData({list});
 },
 onName(e){this.setData({name:e.detail.value})},
 onAmount(e){this.setData({amount:e.detail.value})},
 onDate(e){this.setData({date:e.detail.value})},
 add(){
  const name=(this.data.name||'').trim();
  if(!name){wx.showToast({title:'先填积分名称',icon:'none'});return}
  if(!this.data.date){wx.showToast({title:'再选到期日期',icon:'none'});return}
  const list=wx.getStorageSync(KEY)||[];
  const amt=parseFloat(this.data.amount);list.push({id:Date.now(),name,amount:amt>0?amt.toLocaleString('zh-CN'):'',date:this.data.date});
  wx.setStorageSync(KEY,list);this.setData({name:'',amount:'',date:''});this.load();wx.showToast({title:'已添加，到期前标红提醒',icon:'success',duration:1500});
 },
 del(e){
  const id=e.currentTarget.dataset.id;const cur=this.data.list.find(x=>x.id===id);
  wx.showModal({title:'删除提醒',content:`删掉「${cur?cur.name:'这项积分'}」？`,confirmText:'删除',confirmColor:'#E5483F',success:r=>{if(!r.confirm)return;wx.setStorageSync(KEY,(wx.getStorageSync(KEY)||[]).filter(x=>x.id!==id));this.load();wx.showToast({title:'已删除',icon:'none',duration:1200});}});
 },
 onShareAppMessage(){return{title:'积分到期提醒｜别让积分过期清零',path:'/pages/points/points'}},
 onShareTimeline(){return{title:'积分到期提醒｜别让积分清零'}}
})
