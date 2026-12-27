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
const money=n=>'¥'+Number(n).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});/* 千分位 */
Page({
 data:{bonus:'',salary:'',social:'',special:'',result:'',bigLabel:'',bigValue:''},
 onBonus(e){this.setData({bonus:e.detail.value,result:''})},/* 改输入清旧结果 */
 onSalary(e){this.setData({salary:e.detail.value,result:''})},/* 改输入清旧结果 */
 onSocial(e){this.setData({social:e.detail.value,result:''})},/* 改输入清旧结果 */
 onSpecial(e){this.setData({special:e.detail.value,result:''})},/* 改输入清旧结果 */
 calc(){
  let lines=[];let bigLabel='',bigValue='';
  const b=parseFloat(this.data.bonus);
  if(b>0){
   const{tax,rate}=bonusTax(b);
   bigLabel='年终奖到手';bigValue=money(b-tax);lines.push(`年终奖 ${money(b)}：税率 ${(rate*100).toFixed(0)}%，个税 ${money(tax)}，到手 ${money(b-tax)}`);
   for(const c of CRITICAL){
    if(b>c&&b<c*1.2){
     const t0=bonusTax(c),t1=bonusTax(b);
     if(b-t1.tax<c-t0.tax)lines.push(`⚠ 临界点警告：发 ${money(c)} 到手 ${money(c-t0.tax)}，比现在多 ${money((c-t0.tax)-(b-t1.tax))}。多发反而少拿，能谈就卡在 ${money(c)}。`);
    }
    if(b<=c&&c-b<5000)lines.push(`提示：距临界点 ${money(c)} 还差 ${money(c-b)}，超过它税率跳档，到手可能变少。`);
   }
  }
  const s=parseFloat(this.data.salary);
  if(s>0){
   const taxable=(s-(parseFloat(this.data.social)||0)-(parseFloat(this.data.special)||0)-5000)*12;
   const{tax,rate}=annualTax(taxable);
   if(!bigValue){bigLabel='全年个税约';bigValue=money(tax);}lines.push(`\n工资年应纳税所得额 ${money(Math.max(taxable,0))}，全年个税约 ${money(tax)}，月均 ${money(tax/12)}（最高边际税率 ${(rate*100).toFixed(0)}%）`);
  }
  if(!lines.length){wx.showToast({title:'填年终奖或月薪',icon:'none'});return}
  this.setData({bigLabel,bigValue,result:lines.join('\n')+'\n\n注：年终奖单独计税政策以当年官方口径为准；工资按全年均匀估算，未计其他扣除。'},()=>{wx.pageScrollTo({selector:'#result',duration:300});});
 },
 onShareAppMessage(){return{title:'个税计算｜年终奖多发1块，到手少几千？先算临界点',path:'/pages/tax/tax'}},
 onShareTimeline(){return{title:'年终奖临界点，先算再谈'}}
})
