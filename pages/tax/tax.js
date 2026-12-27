// 年终奖单独计税税率表（月换算）
const BONUS=[[3000,.03,0],[12000,.10,210],[25000,.20,1410],[35000,.25,2660],[55000,.30,4410],[80000,.35,7160],[Infinity,.45,15160]];
function bonusTax(b){
 const m=b/12;
 for(const[cap,r,q]of BONUS)if(m<=cap)return{tax:b*r-q,rate:r};
}
// 综合所得年度税率表
const ANNUAL=[[36000,.03,0],[144000,.10,2520],[300000,.20,16920],[420000,.25,31920],[660000,.30,52920],[960000,.35,85920],[Infinity,.45,181920]];
function annualTax(t){
 if(t<=0)return{tax:0,rate:0};
 for(const[cap,r,q]of ANNUAL)if(t<=cap)return{tax:t*r-q,rate:r};
}
const CRITICAL=[36000,144000,300000,420000,660000,960000];
Page({
 data:{bonus:'',salary:'',social:'',special:'',result:'',bigLabel:'',bigValue:''},
 onBonus(e){this.setData({bonus:e.detail.value})},
 onSalary(e){this.setData({salary:e.detail.value})},
 onSocial(e){this.setData({social:e.detail.value})},
 onSpecial(e){this.setData({special:e.detail.value})},
 calc(){
  let lines=[];let bigLabel='',bigValue='';
  const b=parseFloat(this.data.bonus);
  if(b>0){
   const{tax,rate}=bonusTax(b);
   bigLabel='年终奖到手';bigValue='¥'+(b-tax).toFixed(2);lines.push(`年终奖 ¥${b}：税率 ${(rate*100).toFixed(0)}%，个税 ¥${tax.toFixed(2)}，到手 ¥${(b-tax).toFixed(2)}`);
   for(const c of CRITICAL){
    if(b>c&&b<c*1.2){
     const t0=bonusTax(c),t1=bonusTax(b);
     if(b-t1.tax<c-t0.tax)lines.push(`⚠ 临界点警告：发 ¥${c} 到手 ¥${(c-t0.tax).toFixed(2)}，比现在多 ¥${((c-t0.tax)-(b-t1.tax)).toFixed(2)}。多发反而少拿，能谈就卡在 ¥${c}。`);
    }
    if(b<=c&&c-b<5000)lines.push(`提示：距临界点 ¥${c} 还差 ¥${(c-b).toFixed(2)}，超过它税率跳档，到手可能变少。`);
   }
  }
  const s=parseFloat(this.data.salary);
  if(s>0){
   const taxable=(s-(parseFloat(this.data.social)||0)-(parseFloat(this.data.special)||0)-5000)*12;
   const{tax,rate}=annualTax(taxable);
   if(!bigValue){bigLabel='全年个税约';bigValue='¥'+tax.toFixed(2);}lines.push(`\n工资年应纳税所得额 ¥${Math.max(taxable,0).toFixed(2)}，全年个税约 ¥${tax.toFixed(2)}，月均 ¥${(tax/12).toFixed(2)}（最高边际税率 ${(rate*100).toFixed(0)}%）`);
  }
  if(!lines.length){wx.showToast({title:'填年终奖或月薪',icon:'none'});return}
  this.setData({bigLabel,bigValue,result:lines.join('\n')+'\n\n注：年终奖单独计税政策以当年官方口径为准；工资按全年均匀估算，未计其他扣除。'});
 }
})
