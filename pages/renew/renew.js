const KEY='toolbox_renew';
Page({
 data:{list:[],name:'',price:'',date:'',total:0},
 onShow(){this.load()},
 load(){
  const raw=wx.getStorageSync(KEY)||[];
  const list=raw.map(x=>{
   const [y,m,dd]=x.date.split('-').map(Number);const days=Math.round((new Date(y,m-1,dd)-new Date(new Date().toDateString()))/864e5);
   return {...x,days,urgent:days<=7,label:days<0?`已续费/过期 ${-days} 天`:days===0?'今天续费':`还剩 ${days} 天`};
  }).sort((a,b)=>a.days-b.days);
  const total=raw.reduce((s,x)=>s+(parseFloat(x.price)||0),0);
  this.setData({list,total:total.toFixed(2)});
 },
 onName(e){this.setData({name:e.detail.value})},
 onPrice(e){this.setData({price:e.detail.value})},
 onDate(e){this.setData({date:e.detail.value})},
 add(){
  const name=(this.data.name||'').trim();
  if(!name){wx.showToast({title:'先填订阅名称',icon:'none'});return}
  if(!this.data.date){wx.showToast({title:'再选续费日期',icon:'none'});return}
  const list=wx.getStorageSync(KEY)||[];
  list.push({id:Date.now(),name,price:this.data.price,date:this.data.date});
  wx.setStorageSync(KEY,list);this.setData({name:'',price:'',date:''});this.load();wx.showToast({title:'已添加，续费前7天标红',icon:'success',duration:1500});
 },
 del(e){
  const id=e.currentTarget.dataset.id;const cur=this.data.list.find(x=>x.id===id);
  wx.showModal({title:'删除订阅',content:`删掉「${cur?cur.name:'这项订阅'}」？记得去原App关自动续费。`,confirmText:'删除',confirmColor:'#E5483F',success:r=>{if(!r.confirm)return;wx.setStorageSync(KEY,(wx.getStorageSync(KEY)||[]).filter(x=>x.id!==id));this.load();wx.showToast({title:'已删除',icon:'none',duration:1200});}});
 },
 onShareAppMessage(){return{title:'自动续费清单｜免费试用别忘关',path:'/pages/renew/renew'}},
 onShareTimeline(){return{title:'自动续费清单｜别被悄悄扣款'}}
})
