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
  if(!this.data.name||!this.data.date){wx.showToast({title:'填名称和到期日',icon:'none'});return}
  const list=wx.getStorageSync(KEY)||[];
  list.push({id:Date.now(),name:this.data.name,amount:this.data.amount,date:this.data.date});
  wx.setStorageSync(KEY,list);this.setData({name:'',amount:'',date:''});this.load();
 },
 del(e){
  const id=e.currentTarget.dataset.id;
  wx.setStorageSync(KEY,(wx.getStorageSync(KEY)||[]).filter(x=>x.id!==id));this.load();
 }
})
