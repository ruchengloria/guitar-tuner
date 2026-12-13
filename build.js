const fs=require('fs'),read=p=>fs.readFileSync('mini/'+p,'utf8')
const audio=Array.from({length:6},(_,i)=>'data:audio/wav;base64,'+fs.readFileSync('mini/notes/'+i+'.wav').toString('base64'))
let markup=read('pages/tuner.xhsml')
.replace(/<view class="tick.*?<\/view>/,'{{ticks.map(item=>\'<div class="tick \'+item+\'"></div>\').join("")}}')
.replace(/<view xhs:for=[^>]+>[^]*?\n  <\/view>/,m=>Array.from({length:6},(_,i)=>m.replace(/xhs:for=.*?class=/,'class=').replaceAll('index',i).replaceAll('item.', 'strings['+i+'].')).join(''))
.replaceAll('bindtap','tabindex="0" role="button" data-act').replaceAll(/<(\/?)view/g,'<$1div').replaceAll(/<(\/?)text/g,'<$1span').replace(/{{(.*?)}}/g,'${$1}')
const css=read('pages/tuner.css').replace('page','body').replace(/([.\d]+)rpx/g,(_,x)=>'calc(var(--u) * '+x+')')
fs.writeFileSync('docs/index.html',`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#f6f3ea"><link rel="manifest" href="./app.webmanifest"><link rel="apple-touch-icon" href="./icon-192.png"><title>六弦调音器</title>
<style>body{margin:auto;--u:min(.133333vw,.56px);max-width:420px}[data-act]{cursor:pointer;user-select:none}${css}body{--u:min(.133333vw,.126svh,.60px);max-width:calc(750 * var(--u));padding-bottom:env(safe-area-inset-bottom)}
@media(max-height:540px){body{--u:min(.133333vw,.5px)}}
[data-act]{touch-action:manipulation}
details{font:14px/1.7 system-ui;color:#41574d;text-align:center;margin:0 18px 24px}
summary{cursor:pointer}
</style><main></main><details><summary id="cache">离线使用说明</summary>首次联网时等到显示「离线可用」。在 iPhone 的 Safari 分享菜单中选择「添加到主屏幕」，在安卓 Chrome 菜单选择「添加到主屏幕」或「安装应用」。从主屏幕联网打开一次再断网。清除网站数据后需重新联网下载。若无法录音，请在系统浏览器中打开并允许麦克风。</details><script>
if(location.protocol!=='file:' && 'serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(async reg=>{
  const cache=await caches.open('six-strings-v1')
  if(await cache.match('./index.html'))document.querySelector('#cache').textContent='✓ 离线可用 · 添加到主屏幕'
 }).catch(()=>document.querySelector('#cache').textContent='离线缓存未完成 · 查看说明')
}
const module={},require=()=>module.exports
${read('pitch.js')}
const clips=${JSON.stringify(audio)}
const root=document.querySelector('main')
function Page(p){
 p.setData=function(change){
  Object.assign(p.data,change)
  const {strings,note,target,running,ok,pos,offset,hint,hz,active,lock,error,ticks}=p.data
  const html=\`${markup}\`
  if(!root.firstChild)root.innerHTML=html
  else{
   const next=document.createElement('main')
   next.innerHTML=html
   const nodes=root.querySelectorAll('*')
   next.querySelectorAll('*').forEach((el,i)=>{
    const cur=nodes[i]
    if(cur.className!==el.className)cur.className=el.className
    if(el.style.left)cur.style.left=el.style.left
    if(!el.children.length && el.textContent!==cur.textContent)cur.textContent=el.textContent
   })
  }
 }
 p.listen=function(){
   const i=Math.max(0,p.data.active)
   p.stop()
   p.select({currentTarget:{dataset:{i}}})
   if(p.sound)p.sound.pause()
   p.sound=new Audio(clips[i])
   p.sound.play().catch(()=>p.setData({error:'请检查声音设置'}))
 }
 let session=0
 const reset=p.stop.bind(p)
 p.stop=function(msg){
   session++
   clearInterval(p.timer)
   if(p.stream)p.stream.getTracks().forEach(t=>t.stop())
   if(p.ctx)p.ctx.close().catch(()=>{})
   p.stream=p.ctx=null
   reset(msg)
 }
 p.toggle=async function(){
   if(p.data.running)return p.stop()
   if(p.sound)p.sound.pause()
   const id=++session
   p.history=[]
   p.setData({running:true,error:''})
   try{
    const ctx=p.ctx=new AudioContext()
    await ctx.resume()
    if(id!==session)return
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})
    if(id!==session)return stream.getTracks().forEach(t=>t.stop())
    p.stream=stream
    stream.getAudioTracks()[0].onended=()=>{if(id===session)p.stop('麦克风已断开，请重新开始')}
    const a=ctx.createAnalyser()
    a.fftSize=ctx.sampleRate>64000?16384:8192
    ctx.createMediaStreamSource(stream).connect(a)
    const buf=new Float32Array(a.fftSize)
    p.timer=setInterval(()=>{a.getFloatTimeDomainData(buf);p.feed(detect(buf,ctx.sampleRate))},90)
   }catch(e){if(id===session)p.stop('请在 Chrome 和系统设置中允许麦克风访问')}
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden){p.stop();if(p.sound)p.sound.pause()}})
 root.addEventListener('keydown',e=>{
   if(e.target.dataset.act && ['Enter',' '].includes(e.key)){e.preventDefault();e.target.click()}
 })
 root.onclick=e=>{const el=e.target.closest('[data-act]');if(el)p[el.dataset.act]({currentTarget:el})}
 p.setData({})
}
;(function(){
${read('pages/tuner.js')}
})()
</script></html>`)
