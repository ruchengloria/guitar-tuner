const {detect,strings,reading}=require('./mini/pitch')
const assert=require('assert')
let count=0,max=0
for(const rate of [16000,44100,48000])for(const [i,s] of strings.entries())for(const c of [-90,-25,-6,0,6,25,90]){
 const f=s.hz*2**(c/1200)
 const a=Float32Array.from({length:rate===16000?2048:8192},(_,j)=>{
  const x=2*Math.PI*f*j/rate
  return (.22*Math.sin(x)+.36*Math.sin(2*x)+.1*Math.sin(3*x))*Math.exp(-2*j/rate)+.003*Math.sin(j*j)
 })
 const measured=detect(a,rate),err=Math.abs(1200*Math.log2(measured/f))
 max=Math.max(max,err)
 assert(err<2,[rate,f,measured,err])
 assert.equal(reading(measured,-1).active,i)
 count++
}
assert.equal(detect(new Float32Array(2048),16000),0)
console.log(count,max)
const fs=require('fs'),vm=require('vm')
let page,frame
const rec={onFrameRecorded(fn){frame=fn},onStart(){},onStop(){},onError(){},start(){},stop(){}}
global.xhs={getRecorderManager:()=>rec}
global.Page=p=>page=p
require('./mini/pages/tuner')
page.setData=change=>Object.assign(page.data,change)
page.toggle()
for(let i=0;i<6;i++){
 const bytes=fs.readFileSync('mini/notes/'+i+'.wav')
 const input=new Int16Array(bytes.buffer,bytes.byteOffset+44,22050)
 const pcm=Int16Array.from({length:2048},(_,j)=>input[Math.floor(j*22050/16000)])
 for(let k=0;k<3;k++)frame({frameBuffer:pcm.buffer})
 assert.equal(page.data.active,i)
 assert(page.data.ok)
}
page.select({currentTarget:{dataset:{i:'2'}}})
page.feed(140)
assert(page.data.hint.includes('拧紧'))
page.onHide()
assert(!page.data.running)
console.log('reference tones and page flow passed')
const dsp=vm.runInNewContext(fs.readFileSync('web/audio.js','utf8')+';({pitch,midi,note,presets,tickSeconds})')
let errors=[],peak=0,tests=0
for(let m=20;m<=96;m++)for(const rate of [16000,44100,48000,96000])for(const c of [-15,0,10]){
 const f=440*2**((m-69+c/100)/12)
 const a=Float32Array.from({length:2**Math.ceil(Math.log2(rate*.13))},(_,i)=>{
  const p=2*Math.PI*f*i/rate
  return .2*Math.sin(p)+.28*Math.sin(2*p)+.1*Math.sin(3*p)+.002*Math.sin(i*i)
 })
 const measured=dsp.pitch(a,rate),err=Math.abs(1200*Math.log2(measured/f))
 tests++
 if(err>3)errors.push([m,rate,c,measured,err])
 else peak=Math.max(peak,err)
}
console.log(tests,errors.length,peak,errors.slice(-6),Object.keys(dsp.presets).length)
for(const notes of Object.values(dsp.presets))if(notes)for(const n of notes.split(' '))assert(Number.isFinite(dsp.midi(n)))
assert.equal(dsp.tickSeconds(120,'4/4'),.5)
assert.equal(dsp.tickSeconds(120,'6/8'),1/6)
assert.equal(dsp.pitch(new Float32Array(8192),48000),0)
assert.equal(errors.length,0)
// Exercise the shipped page with a fake audio clock and microphone.
async function testPage(){
 const elements={},tones=[],tasks=new Map()
 let stopped=false,time=0
 function element(){
  return {children:[],classList:{toggle(){}},style:{},append(el){this.children.push(el)},replaceChildren(){this.children=[]},add(){},hidden:false,checked:true}
 }
 function get(id){return elements[id]||(elements[id]=element())}
 class Audio{
  constructor(){this.state='running';this.currentTime=0;this.sampleRate=48000}
  createOscillator(){const o={frequency:{},connect(){},start(t){tones.push([this.frequency.value,t])},stop(){}};return o}
  createGain(){return {connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}}}
  createAnalyser(){return {}}
  createMediaStreamSource(){return {connect(){}}}
 }
 const track={stop(){stopped=true}}
 const box={document:{getElementById:get,createElement:element,addEventListener(){}},location:{protocol:'file:'},window:{AudioContext:Audio},Option:class{},navigator:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[track],getAudioTracks:()=>[track]})}},performance:{now:()=>time},setInterval(f){tasks.set(f,f);return f},clearInterval(f){tasks.delete(f)},setTimeout(){}}
 const page=fs.readFileSync('docs/index.html','utf8').split('<script>')[1].split('</script>')[0]
 box.URLSearchParams=URLSearchParams
 box.location.search='?lang=en'
 const saved={}
 box.localStorage={getItem:k=>saved[k],setItem:(k,v)=>saved[k]=v}
 vm.runInNewContext(page,box)
 assert.equal(get('start').textContent,'Start tuning')
 assert.equal(saved['tuner:lang'],'en')
 assert(vm.runInNewContext('Object.keys(presets).every(k=>english[k])',box))
 get('keys').children[1].onclick()
 get('lang').onclick()
 assert.equal(get('name').textContent,'A2')
 assert.equal(get('mode').textContent,'手动锁弦')
 assert.equal(saved['tuner:lang'],'zh')
 get('lang').onclick()
 vm.runInNewContext('display(110)',box)
 assert.equal(get('hint').textContent,'In tune ✓')
 console.log('English link, language preference, all presets and locked string passed')
 for(const title of Object.keys(dsp.presets)){
  get('inst').value=title;get('inst').onchange()
  if(dsp.presets[title])assert.equal(get('keys').children.length,dsp.presets[title].split(' ').length)
 }
 await get('start').onclick()
 get('mTab').onclick()
 assert(stopped)
 for(time=0;time<=1500;time+=500)get('tap').onclick()
 assert.equal(get('bpm').value,120)
 await get('run').onclick()
 assert.equal(tones[0][0],1450)
 vm.runInNewContext('ctx.currentTime=.5;schedule()',box)
 assert.equal(tones[1][0],900)
 assert.equal(tones[1][1]-tones[0][1],.5)
 get('tTab').onclick()
 assert.equal(tasks.size,0)
 console.log('controls, tap, beats, mic shutdown passed')
}
testPage().catch(e=>{console.error(e);process.exitCode=1})
