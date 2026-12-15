const fs=require('fs')
const read=p=>fs.readFileSync('web/'+p,'utf8')
fs.writeFileSync('docs/index.html',read('page.html').replace('/*CODE*/',()=>read('audio.js')+'\n'+read('app.js')))
