const {strings,detect,reading}=require('../pitch')
Page({
  data:Object.assign({strings,lock:-1,running:false,error:'',ticks:Array.from({length:41},(_,i)=>i%5===0?'major':'minor')},reading(0,-1)),
  select(e){
    const lock=Number(e.currentTarget.dataset.i)
    this.history=[]
    this.setData(Object.assign({lock,error:''},reading(0,lock)))
  },
  listen(){
    this.stop()
    const i=Math.max(0,this.data.active)
    this.select({currentTarget:{dataset:{i}}})
    if(this.sound)this.sound.destroy()
    if(!xhs.createInnerAudioContext)return this.setData({error:'请更新小红书后试听'})
    const sound=this.sound=xhs.createInnerAudioContext()
    sound.onError(()=>this.setData({error:'无法播放参考音，请检查媒体设置'}))
    sound.src='/notes/'+i+'.wav'
    sound.play()
  },
  toggle(){
    if(this.data.running)return this.stop()
    if(this.sound)this.sound.stop()
    this.history=[]
    this.buffer=new Float32Array(2048)
    this.count=0
    this.setData(Object.assign({running:true,error:''},reading(0,this.data.lock)))
    try{
      if(!this.rec){
        const rec=xhs.getRecorderManager()
        if(!rec.onFrameRecorded)throw Error()
        rec.onFrameRecorded(({frameBuffer})=>{
          if(!this.data.running || !frameBuffer || frameBuffer.byteLength%2)return
          clearTimeout(this.guard)
          const pcm=new Int16Array(frameBuffer)
          const n=Math.min(2048,pcm.length)
          this.buffer.copyWithin(0,n)
          for(let i=0;i<n;i++)this.buffer[2048-n+i]=pcm[pcm.length-n+i]/32768
          this.count+=n
          if(this.count>=2048)this.feed(detect(this.buffer,16000))
        })
        rec.onStart(()=>{
          if(!this.data.running)return rec.stop()
          this.guard=setTimeout(()=>this.stop('未收到音频帧，请改用参考音'),3500)
        })
        rec.onError(()=>this.stop('请检查麦克风权限或改用参考音'))
        rec.onStop(()=>{if(this.data.running)this.stop('本次监听结束，可重新开始',false)})
        this.rec=rec
      }
      this.rec.start({duration:60000,sampleRate:16000,numberOfChannels:1,format:'PCM',frameSize:4})
    }catch(e){this.stop('当前版本不支持实时调音，请试听参考音')}
  },
  feed(f){
    this.history.push(f)
    if(this.history.length>3)this.history.shift()
    const sorted=this.history.slice().sort((a,b)=>a-b)
    this.setData(reading(sorted[Math.floor(sorted.length/2)],this.data.lock))
  },
  stop(error='',halt=true){
    clearTimeout(this.guard)
    const was=this.data.running
    this.setData(Object.assign({running:false,error},reading(0,this.data.lock)))
    if(was && halt && this.rec)this.rec.stop()
  },
  onHide(){this.stop();if(this.sound)this.sound.stop()},
  onUnload(){this.onHide();if(this.sound)this.sound.destroy()}
})
