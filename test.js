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
const html=fs.readFileSync('docs/index.html','utf8')
const root={addEventListener(){}}
vm.runInNewContext(html.split('<script>')[1].split('</script>')[0],{location:{protocol:"file:"},document:{querySelector:()=>root,addEventListener(){}}})
assert.equal(root.innerHTML.match(/class="key /g).length,6)
console.log(root.innerHTML.slice(-470))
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
