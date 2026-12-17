const $=id=>document.getElementById(id)
const read=(key,d)=>{try{return localStorage.getItem('tuner:'+key)||d}catch{return d}}
function save(key,v){try{localStorage.setItem('tuner:'+key,v)}catch{}}
const inst=$('inst'),ref=$('ref'),keys=$('keys'),sig=$('sig')
let strings=[],lock=-1,active=-1,historyHz=[],ctx,stream,listenTimer,session=0,running=false,tone
function warn(msg=''){$('warn').textContent=msg}
const preferred=typeof navigator!=='undefined' && /^en/i.test(navigator.language)?'en':'zh'
const requested=typeof URLSearchParams==='undefined'?null:new URLSearchParams(location.search).get('lang')
let en=(['zh','en'].includes(requested)?requested:read('lang',preferred))==='en'
if(requested==='zh'||requested==='en')save('lang',requested)
const tr=s=>en?(english[s]??s):s
let offlineText='离线使用说明'
function localize(){
 if(document.documentElement){
  document.documentElement.lang=en?'en':'zh-CN'
  document.querySelector('link[rel=manifest]').href=en?'./en.webmanifest':'./app.webmanifest'
  document.title=en?'PurrTempo · Tuner & Metronome':'弦音 · 调音器与节拍器'
  for(const el of document.querySelectorAll('[data-en]')){
   el.dataset.zh??=el.textContent
   el.textContent=en?el.dataset.en:el.dataset.zh
  }
  for(const el of document.querySelectorAll('[aria-label],[placeholder]')){
   for(const key of ['aria-label','placeholder'])if(el.hasAttribute(key)){
    const original='data-original-'+key
    if(!el.hasAttribute(original))el.setAttribute(original,el.getAttribute(key))
    el.setAttribute(key,tr(el.getAttribute(original)))
   }
  }
 }
 $('lang').textContent=en?'中文':'EN'
 $('lang').title=en?'切换到中文':'Switch to English'
 $('offline').textContent=tr(offlineText)
 $('tapInfo').textContent=tr('跟着音乐连续点按，取最近几拍的平均速度。')
 $('run').textContent=tr(playing?'停止节拍':'开始节拍')
 $('start').textContent=tr(running?'停止监听':'开始调音')
 $('status').textContent=tr(!running?'○ 待机':stream?'● 监听中':'请求麦克风')
 $('unit').textContent=tr(sig.value==='6/8'?'附点四分音符 / 分钟 · 每拍三响':'四分音符 / 分钟')
 if(!playing)light(-1)
}
function options(){
 inst.replaceChildren()
 for(const [label,group] of Object.entries(bank)){
 const opt=document.createElement('optgroup')
 opt.label=en&&label==='低音'?'Bass':tr(label)
 for(const title of Object.keys(group))opt.append(new Option(tr(title),title))
 inst.append(opt)
}
}
options()
inst.value=read('inst',Object.keys(presets)[0])
if(!inst.value)inst.selectedIndex=0
for(let hz=415;hz<=466;hz++)ref.add(new Option(hz+' Hz',hz))
ref.value=read('ref',440)
$('notes').value=read('custom','D2 A2 D3 G3 A3 D4')
function freq(m){return +ref.value*2**((m-69)/12)}
// Keep the two strings in the same register so reference tones follow the display.
const register=$('register')
let ranges=[],autoRange=false
function setupRange(title){
 register.hidden=!title.startsWith('马头琴')
 autoRange=false
 if(register.hidden)return
 ranges=[-1,0,1,2].map(o=>strings.map(s=>note(midi(s)+12*o)))
 register.replaceChildren()
 register.add(new Option(tr('自动匹配八度'),'auto'))
 ranges.forEach(pair=>register.add(new Option(pair.join(' / '),pair.join(' '))))
 const fixed=ranges.find(pair=>pair.join(' ')===read('range:'+title,'auto'))
 autoRange=!fixed
 register.value=fixed?fixed.join(' '):'auto'
 if(fixed)strings=fixed
}
function matchRange(m){
 // With a locked string, compare only octaves of that pitch class.
 let best=strings,distance=Infinity
 for(const pair of ranges){
  for(let i=0;i<pair.length;i++){
   if(lock>=0&&i!==lock)continue
   const delta=Math.abs(m-midi(pair[i]))
   if(delta<distance){best=pair;distance=delta}
  }
 }
 if(best[0]===strings[0])return
 strings=best
 strings.forEach((s,i)=>{
  const b=keys.children[i],label=b.children[0]
  b.replaceChildren();b.textContent=s;b.append(label)
 })
 highlight(active)
}
register.onchange=()=>{
 stopTone();save('range:'+inst.value,register.value)
 const held=lock
 setup();choose(held)
}
function highlight(i){
 active=i
 Array.from(keys.children).forEach((b,k)=>b.classList.toggle('active',k===i))
 $('hear').textContent=tr('▷ 听 ')+(strings[i<0?0:i]||'A4')
}
function display(f){
 const m=f?69+12*Math.log2(f/ref.value):0
 if(f&&autoRange)matchRange(m)
 let i=lock
 if(i<0&&f&&strings.length)i=strings.reduce((j,s,k)=>Math.abs(m-midi(s))<Math.abs(m-midi(strings[j]))?k:j,0)
 const name=strings[i]||(f?note(Math.round(m)):'')
 const target=name?midi(name):0,c=Math.round((m-target)*100)
 const ok=!!f&&Math.abs(c)<=5
 $('face').classList.toggle('ok',ok)
 $('name').textContent=name||'♫'
 $('goal').textContent=name?tr('目标 ')+freq(target).toFixed(2)+' Hz':strings.length?tr('自动识别琴弦'):tr('自动识别音名')
 $('pin').style.left=(f?50+Math.max(-50,Math.min(50,c)):50)+'%'
 $('hint').textContent=!f?tr('一次只奏一根弦'):ok?tr('已调准 ✓'):Math.abs(c)>150?tr('偏差较大，请核对弦和八度'):c<0?tr('偏低 · 调高一点'):tr('偏高 · 调低一点')
 $('value').textContent=f?f.toFixed(2)+' Hz　'+(c>0?'+':'')+c+tr(' 音分'):tr('等待琴音')
 if(active!==i)highlight(i)
}
function choose(i){
 lock=i;historyHz=[]
 $('mode').textContent=!strings.length?tr('自由测音 · 十二平均律'):i<0?tr('自动选弦 · 点音名锁弦'):tr('手动锁弦')
 $('auto').hidden=i<0
 highlight(i);display(0)
}
function setup(){
 const title=inst.value
 $('edit').hidden=title!==custom
 const raw=title===custom?read('custom','D2 A2 D3 G3 A3 D4'):presets[title]
 strings=raw?raw.split(' '):[]
 setupRange(title)
 keys.replaceChildren()
 const n=strings.length
 keys.style.gridTemplateColumns='repeat('+(n===8?4:Math.min(n||1,6))+',1fr)'
 const ascending=/古琴|自定义/.test(title)
 strings.forEach((s,i)=>{
  const b=document.createElement('button'),num=document.createElement('small')
  b.textContent=s
  num.textContent=/马头琴/.test(title)?(i?tr('高音'):tr('低音')):title.includes('弦组')?(en?'P'+(n-i):(n-i)+'组'):ascending?tr('第')+(i+1)+tr('列'):(n-i)+tr('弦')
  if(title.includes('古琴'))num.textContent=(i+1)+tr('弦')
  b.append(num);b.onclick=()=>{stopTone();choose(i)};keys.append(b)
 })
 $('standard').textContent='A4 = '+ref.value+' Hz'
 $('help').textContent=(autoRange?tr('拉一根空弦，自动匹配八度。若读数跳动，请在上方选定音区。'):/马头琴|古琴|古筝|十二弦/.test(title)?tr('定弦仅供参考，请先核对琴型、音名和八度。'):!n?tr('按最近的半音显示偏差。也可选自定义定弦。'):tr('轻奏空弦，等指针稳定后微调。'))+tr(' 声音仅在本机处理。')
 choose(-1)
}
$('edit').onsubmit=e=>{
 e.preventDefault()
 const parts=$('notes').value.trim().replaceAll('♭','b').replaceAll('♯','#').split(/[，,\s]+/)
 if(parts.length>88||!parts.every(s=>midi(s)>=20&&midi(s)<=96))return warn(tr('请输入 1–88 个音名，例如 G2 C3 F#3 Bb3'))
 stopTone();warn();save('custom',parts.map(s=>s[0].toUpperCase()+s.slice(1)).join(' '));setup()
}
inst.onchange=()=>{stopTone();warn();save('inst',inst.value);setup()}
ref.onchange=()=>{stopTone();save('ref',ref.value);setup()}
$('auto').onclick=()=>choose(-1)
setup()
async function audio(){
 if(!ctx||ctx.state==='closed')ctx=new (window.AudioContext||window.webkitAudioContext)()
 if(ctx.state!=='running')await ctx.resume()
 return ctx
}
function sound(hz,time,duration,volume,type){
 const o=ctx.createOscillator(),g=ctx.createGain()
 o.type=type;o.frequency.value=hz
 g.gain.setValueAtTime(0,time)
 g.gain.linearRampToValueAtTime(volume,time+.003)
 g.gain.exponentialRampToValueAtTime(.0001,time+duration)
 o.connect(g);g.connect(ctx.destination);o.start(time);o.stop(time+duration+.01)
 return o
}
function stopTone(){if(tone){tone.stop();tone=null}}
function stop(){
 session++;clearInterval(listenTimer);stopTone()
 if(stream)stream.getTracks().forEach(t=>t.stop())
 stream=null;running=false
 $('start').textContent=tr('开始调音');$('status').textContent=tr('○ 待机')
 choose(lock)
}
$('hear').onclick=async()=>{
 const i=Math.max(active,0)
 stop();warn()
 if(strings.length)choose(i)
 const id=session
 try{
  await audio()
  if(id===session)tone=sound(freq(midi(strings[i]||'A4')),ctx.currentTime,2,.28,'triangle')
 }catch{warn(tr('请检查系统音频设置'))}
}
$('start').onclick=async()=>{
 if(running)return stop()
 stopTone();warn();running=true
 const id=++session
 $('start').textContent=tr('停止监听');$('status').textContent=tr('请求麦克风')
 try{
  await audio()
  if(id!==session)return
  const s=await navigator.mediaDevices.getUserMedia({audio:{autoGainControl:false,echoCancellation:false,noiseSuppression:false}})
  if(id!==session)return s.getTracks().forEach(t=>t.stop())
  stream=s
  s.getAudioTracks()[0].onended=()=>{if(id===session)stop()}
  const a=ctx.createAnalyser()
  a.fftSize=Math.min(32768,2**Math.ceil(Math.log2(ctx.sampleRate*.13)))
  ctx.createMediaStreamSource(s).connect(a)
  const buffer=new Float32Array(a.fftSize)
  $('status').textContent=tr('● 监听中')
  listenTimer=setInterval(()=>{
   a.getFloatTimeDomainData(buffer)
   historyHz.push(pitch(buffer,ctx.sampleRate))
   if(historyHz.length>3)historyHz.shift()
   display(historyHz.slice().sort((a,b)=>a-b)[Math.floor(historyHz.length/2)])
  },85)
 }catch{if(id===session){stop();warn(tr('请用 Safari 或 Chrome 打开，并在系统和浏览器中允许麦克风。'))}}
}
let speed=100,taps=[],playing=false,next=0,beat=0,timer,epoch=0
const clicks=new Set()
function bpm(v){
 speed=Math.min(260,Math.max(30,Math.round(Number(v)||speed)))
 $('range').value=$('bpm').value=speed
 save('speed',speed)
}
bpm(read('speed',100))
$('range').oninput=e=>bpm(e.target.value)
$('bpm').onchange=e=>bpm(e.target.value)
$('minus').onclick=()=>bpm(speed-1)
$('plus').onclick=()=>bpm(speed+1)
$('tap').onclick=()=>{
 const now=performance.now()
 if(now-taps[taps.length-1]>2200)taps=[]
 taps.push(now);if(taps.length>7)taps.shift()
 if(taps.length>1)bpm(60000*(taps.length-1)/(now-taps[0]))
 $('tapInfo').textContent=taps.length===1?tr('再点一次测速度'):tr('已测得 ')+speed+' BPM'
}
function light(i){
 Array.from($('lights').children).forEach((el,j)=>el.className=j!==i?'':i===0&&$('accent').checked?'lit strong':'lit')
 $('pulse').textContent=i<0?tr('准备'):tr('第 ')+(i+1)+tr(' 拍')
}
function end(){
 epoch++;playing=false;clearInterval(timer)
 clicks.forEach(o=>o.stop());clicks.clear()
 $('run').textContent=tr('开始节拍');light(-1)
}
function schedule(){
 if(next<ctx.currentTime-.05)next=ctx.currentTime+.015
 while(next<ctx.currentTime+.095){
  const i=beat,key=epoch,strong=i===0&&$('accent').checked
  const o=sound(strong?1450:sig.value==='6/8'&&i===3&&$('accent').checked?1150:900,next,.055,strong ? .35 : .24,'sine')
  clicks.add(o);o.onended=()=>clicks.delete(o)
  setTimeout(()=>{if(epoch===key)light(i)},Math.max(0,(next-ctx.currentTime)*1000))
  beat=(beat+1)%parseInt(sig.value)
  next+=tickSeconds(speed,sig.value)
 }
}
async function startBeat(){
 const id=++epoch
 playing=true;warn();$('run').textContent=tr('停止节拍')
 try{
  await audio()
  if(id!==epoch)return
  beat=0;next=ctx.currentTime+.04;schedule();timer=setInterval(schedule,25)
 }catch{end();warn(tr('请检查声音设置'))}
}
$('run').onclick=()=>playing?end():startBeat()
sig.value=read('signature','4/4')
sig.onchange=()=>{
 const restart=playing
 end();save('signature',sig.value)
 $('unit').textContent=sig.value==='6/8'?tr('附点四分音符 / 分钟 · 每拍三响'):tr('四分音符 / 分钟')
 $('lights').innerHTML='<i></i>'.repeat(parseInt(sig.value))
 if(restart)startBeat()
}
sig.onchange()
function tab(m){
 if($('tune').hidden===m)return
 end();stop();warn()
 $('tune').hidden=m;$('met').hidden=!m
 $('tTab').classList.toggle('on',!m);$('mTab').classList.toggle('on',m)
}
$('tTab').onclick=()=>tab(false);$('mTab').onclick=()=>tab(true)
localize()
$('lang').onclick=()=>{
 const selected=inst.value,held=lock
 en=!en
 const lang=en?'en':'zh'
 save('lang',lang)
 try{const url=new URL(location.href);url.searchParams.set('lang',lang);window.history.replaceState(null,'',url)}catch{}
 options();inst.value=selected;setup();choose(held);warn();localize()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();end()}})
if(location.protocol!=='file:'&&'serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(async()=>{
  if(await caches.match('./index.html'))$('offline').textContent=tr(offlineText='✓ 离线可用 · 添加到主屏幕')
 }).catch(()=>{$('offline').textContent=tr(offlineText='离线缓存未完成 · 查看说明')})
}
