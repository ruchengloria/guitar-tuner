const strings = ['E2','A2','D3','G3','B3','E4'].map((name,i)=>({
  name, num:6-i, hz:440*Math.pow(2,[-29,-24,-19,-14,-10,-5][i]/12)
}))
// Normalized difference, then parabolic interpolation at the first strong minimum.
function detect(samples,rate) {
  const step=Math.max(1,Math.floor(rate/15000))
  const n=Math.floor(samples.length/step), a=new Float32Array(n)
  rate/=step
  const end=Math.ceil(rate/65)+2, size=n-end
  if(size<rate/30)return 0
  let energy=0
  for(let i=0;i<n;i++){
    for(let k=0;k<step;k++)a[i]+=samples[i*step+k]/step
    energy+=a[i]*a[i]
  }
  if(energy/n<0.00001)return 0
  const d=new Float32Array(end+1)
  let sum=0
  for(let t=1;t<=end;t++){
    let v=0
    for(let i=0;i<size;i++){
      const diff=a[i]-a[i+t]
      v+=diff*diff
    }
    sum+=v
    d[t]=sum?v*t/sum:1
  }
  let best=0
  for(let t=Math.floor(rate/410);t<end;t++){
    if(d[t]<0.16 && d[t]<=d[t-1] && d[t]<d[t+1]){
      if(!best || (Math.abs(t/best-2)<.07 && d[t]<d[best]*.22 && d[best]>.025))best=t
    }
  }
  if(!best)return 0
  const l=d[best-1],m=d[best],r=d[best+1]
  const f=rate/(best+.5*(l-r)/(l+r-2*m))
  return f>=65 && f<=405?f:0
}
function reading(f,lock){
  const delta=strings.map(s=>1200*Math.log2(f/s.hz))
  const i=lock>=0?lock:!f?-1:delta.reduce((j,v,k)=>Math.abs(v)<Math.abs(delta[j])?k:j,0)
  const cents=f?Math.round(delta[i]):0
  const ok=!!f && Math.abs(cents)<=5
  return {active:i,note:i<0?'—':strings[i].name,target:i<0?'自动识别琴弦':strings[i].num+' 弦 · '+strings[i].hz.toFixed(2)+' Hz',
    hz:f?f.toFixed(1)+' Hz':'等待拨弦',offset:f?(cents>0?'+':'')+cents+' 音分':'',ok,
    pos:50+Math.max(-50,Math.min(50,cents)),
    hint:!f?'一次只拨一根空弦':ok?'已调准 ✓':Math.abs(cents)>150?'偏差较大，请核对弦号':cents<0?'偏低 · 慢慢拧紧':'偏高 · 稍微放松'}
}
module.exports={strings,detect,reading}
