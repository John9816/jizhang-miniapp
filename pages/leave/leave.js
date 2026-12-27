function d(s){const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)}
function fmt(t){return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`}
function isWork(t){const w=t.getDay();return w>=1&&w<=5}
Page({
 data:{start:'',end:'',balance:'5',result:'',bigUse:0,bigDays:0},
 onLoad(){const t=new Date();const sat=new Date(t);sat.setDate(t.getDate()+((6-t.getDay()+7)%7||7));const sun=new Date(sat);sun.setDate(sat.getDate()+1);this.setData({start:fmt(sat),end:fmt(sun)});},/* 默认下个周末，不写死过期日期 */
 onStart(e){this.setData({start:e.detail.value,result:''})},/* 改输入清旧结果，防看错 */
 onEnd(e){this.setData({end:e.detail.value,result:''})},
 onBal(e){this.setData({balance:e.detail.value,result:''})},
 calc(){
  let s=d(this.data.start),e=d(this.data.end),bal=parseInt(this.data.balance)||0;
  if(e<s){wx.showToast({title:'结束日期不能早于开始',icon:'none'});return}
  if(this.data.balance!==''&&!(bal>=0)){wx.showToast({title:'年假天数填数字',icon:'none'});return}
  // 向前延伸：跳过周末，用年假填工作日
  let lines=[],best=null;
  for(let use=0;use<=bal;use++){
    let a=new Date(s),b=new Date(e),left=use;
    // 先向后延伸一半策略：全部向前 / 全部向后取较长
    let a1=new Date(s),l=left;
    while(l>0){a1.setDate(a1.getDate()-1);if(isWork(a1))l--}
    while(!isWork(new Date(a1.getTime()-864e5)))a1.setDate(a1.getDate()-1);
    let b1=new Date(e);l=left;
    while(l>0){b1.setDate(b1.getDate()+1);if(isWork(b1))l--}
    while(!isWork(new Date(b1.getTime()+864e5)))b1.setDate(b1.getDate()+1);
    let days1=Math.round((e-a1)/864e5)+1,days2=Math.round((b1-s)/864e5)+1;
    let opt=days1>=days2?{from:a1,to:e,days:days1}:{from:s,to:b1,days:days2};
    lines.push(`请 ${use} 天 → 连休 ${opt.days} 天（${fmt(opt.from)} 至 ${fmt(opt.to)}）`);
    if(!best||opt.days>best.days)best={use,...opt};
  }
  this.setData({bigUse:best.use,bigDays:best.days,result:`${fmt(best.from)} 至 ${fmt(best.to)}\n\n${lines.join('\n')}\n\n注：按周末双休估算，不含调休补班，以公司排班为准。`},()=>{wx.pageScrollTo({selector:'#result',duration:300});});/* 大字已说推荐，正文不重复；算完滚到结果 */
 },
 onShareAppMessage(){return{title:'拼假计算｜请几天休几天，年假别被清零',path:'/pages/leave/leave'}},
 onShareTimeline(){return{title:'拼假计算｜请几天休几天'}}
})
