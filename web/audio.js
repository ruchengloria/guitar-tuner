const bank={
'吉他':{
'木吉他 · 标准':'E2 A2 D3 G3 B3 E4','电吉他 · 标准':'E2 A2 D3 G3 B3 E4','古典吉他':'E2 A2 D3 G3 B3 E4','吉他 · Drop D':'D2 A2 D3 G3 B3 E4','吉他 · 降半音':'Eb2 Ab2 Db3 Gb3 Bb3 Eb4','吉他 · 降全音':'D2 G2 C3 F3 A3 D4','电吉他 · Drop C':'C2 G2 C3 F3 A3 D4','吉他 · DADGAD':'D2 A2 D3 G3 A3 D4','吉他 · Open G':'D2 G2 D3 G3 B3 D4','吉他 · Open D':'D2 A2 D3 F#3 A3 D4','七弦电吉他':'B1 E2 A2 D3 G3 B3 E4','八弦电吉他':'F#1 B1 E2 A2 D3 G3 B3 E4','十二弦吉他 · 成对':'E3 E2 A3 A2 D4 D3 G4 G3 B3 B3 E4 E4'},
'低音':{'四弦贝斯':'E1 A1 D2 G2','五弦贝斯':'B0 E1 A1 D2 G2','六弦贝斯':'B0 E1 A1 D2 G2 C3','贝斯 · Drop D':'D1 A1 D2 G2','低音提琴':'E1 A1 D2 G2','五弦低音提琴':'B0 E1 A1 D2 G2'},
'弓弦':{'小提琴':'G3 D4 A4 E5','中提琴':'C3 G3 D4 A4','大提琴':'C2 G2 D3 A3','马头琴 · F / B♭':'F2 Bb2','马头琴 · G / C':'G2 C3','二胡':'D4 A4','中胡':'G3 D4','高胡':'G4 D5'},
'弹拨与筝琴':{'尤克里里 · 高 G':'G4 C4 E4 A4','尤克里里 · 低 G':'G3 C4 E4 A4','男中音尤克里里':'D3 G3 B3 E4','曼陀林 · 弦组':'G3 D4 A4 E5','曼陀拉 · 弦组':'C3 G3 D4 A4','八度曼陀林 · 弦组':'G2 D3 A3 E4','五弦班卓 · Open G':'G4 D3 G3 B3 D4','四弦班卓 · 男高音':'C3 G3 D4 A4','琵琶':'A2 D3 E3 A3','中阮':'G2 D3 G3 D4','柳琴':'G3 D4 G4 D5','古琴 · 正调参考':'C2 D2 F2 G2 A2 C3 D3','古筝 · 21 弦 D 调':'D2 E2 F#2 A2 B2 D3 E3 F#3 A3 B3 D4 E4 F#4 A4 B4 D5 E5 F#5 A5 B5 D6'},
'通用':{'十二平均律 · 自由测音':'','自定义定弦':''}}
const presets=Object.assign({},...Object.values(bank))
const chrom='十二平均律 · 自由测音',custom='自定义定弦'
const names='C C# D Eb E F F# G Ab A Bb B'.split(' ')
function note(m){return names[m%12]+(Math.floor(m/12)-1)}
function midi(s){
 const a=/^([A-Ga-g])([#b]?)([0-7])$/.exec(s)
 if(!a)return NaN
 return 12*(1+Number(a[3]))+'C D EF G A B'.indexOf(a[1].toUpperCase())+({'':0,'#':1,b:-1}[a[2]])
}
// Search for a periodic waveform on a decimated signal, refine at native rate.
function pitch(x,sr){
 const step=Math.max(1,Math.floor(sr/24000)),rate=sr/step
 const n=Math.floor(x.length/step),y=new Float32Array(n)
 let power=0
 for(let i=0;i<n;i++){
  for(let j=0;j<step;j++)y[i]+=x[i*step+j]/step
  power+=y[i]*y[i]
 }
 if(power/n<.000003)return 0
 const limit=Math.ceil(rate/23)+2,len=Math.min(n-limit,Math.floor(rate*.085))
 if(len<rate*.04)return 0
 const diff=new Float64Array(limit+1)
 let total=0,best=0
 for(let t=1;t<=limit;t++){
  let v=0
  for(let i=n-len;i<n;i++){const z=y[i]-y[i-t];v+=z*z}
  total+=v
  diff[t]=total?v*t/total:1
  const k=t-1
  if(k<Math.floor(rate/2300)||diff[k]>=diff[t]||diff[k]>diff[k-1])continue
  const frac=.5*(diff[k-1]-diff[t])/(diff[k-1]+diff[t]-2*diff[k])
  const score=diff[k]-.25*frac*(diff[k-1]-diff[t])
  if(score<.17 && (!best || (Math.abs(k/best-2)<.08 && diff[best]>.03 && score<.18*diff[best] && best>40)))best=k
  if(best && k>best*2.2)break
 }
 if(!best)return 0
 const center=best*step
 const errors=[]
 let idx=0
 for(let t=center-step-1;t<=center+step+1;t++){
  let v=0
  for(let i=x.length-len*step;i<x.length;i+=step){const z=x[i]-x[i-t];v+=z*z}
  errors.push(v)
  if(v<errors[idx])idx=errors.length-1
 }
 if(!idx||idx===errors.length-1)return 0
 const l=errors[idx-1],m=errors[idx],r=errors[idx+1]
 let period=center-step-1+idx+.5*(l-r)/(l+r-2*m)
 // Estimate across several cycles to reduce interpolation bias at high notes.
 if(period<70){
  const cycles=12,mid=Math.round(period*cycles)
  const e=[]
  for(let t=mid-3;t<=mid+3;t++){
   let v=0
   for(let j=Math.max(mid+3,x.length-len*step);j<x.length;j+=step)v+=(x[j]-x[j-t])**2
   e.push(v)
  }
  const k=e.indexOf(Math.min(...e))
  if(k>0&&k<6)period=(mid-3+k+.5*(e[k-1]-e[k+1])/(e[k-1]+e[k+1]-2*e[k]))/cycles
 }
 const f=sr/period
 return f>=23&&f<=2300?f:0
}
function tickSeconds(bpm,signature){return 60/bpm*(signature==='6/8'?1/3:1)}
