const KEY='toolbox_renew';
Page({
 data:{list:[],name:'',price:'',date:'',total:0},
 onShow(){this.load()},
 load(){
  const raw=wx.getStorageSync(KEY)||[];
  const list=raw.map(x=>{
   const days=Math.ceil((new Date(x.date)-new Date(new Date().toDateString()))/864e5);
   return {...x,days,urgent:days<=7};
  }).sort((a,b)=>a.days-b.days);
  const total=raw.reduce((s,x)=>s+(parseFloat(x.price)||0),0);
  this.setData({list,total:total.toFixed(2)});
 },
 onName(e){this.setData({name:e.detail.value})},
 onPrice(e){this.setData({price:e.detail.value})},
 onDate(e){this.setData({date:e.detail.value})},
 add(){
  if(!this.data.name||!this.data.date){wx.showToast({title:'填名称和续费日',icon:'none'});return}
  const list=wx.getStorageSync(KEY)||[];
  list.push({id:Date.now(),name:this.data.name,price:this.data.price,date:this.data.date});
  wx.setStorageSync(KEY,list);this.setData({name:'',price:'',date:''});this.load();
 },
 del(e){
  const id=e.currentTarget.dataset.id;
  wx.setStorageSync(KEY,(wx.getStorageSync(KEY)||[]).filter(x=>x.id!==id));this.load();
 }
})
