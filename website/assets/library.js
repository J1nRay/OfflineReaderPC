const $ = selector => document.querySelector(selector)
const spots=[...document.querySelectorAll('.spot')]
const marks=[...document.querySelectorAll('.stamps button')]
const unlit=marks.map(m=>m.firstElementChild.src)
const album=$('#ticket')
const messages=['台灯暖了起来，灯火印落在票上。','猫翻了个身，留下一枚小爪印。','书签滑出书页，背面藏着最后一行诗。']
const key='offlineReader:midnight-library:stamps'
let collected=0
try { collected=Number(localStorage.getItem(key)) & 7 } catch {}
let noticeTimer
function notice(message){
  const box=$('.notice')
  box.textContent=message
  box.classList.add('show')
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>box.classList.remove('show'),2600)
}
function setStamps(value){
  collected=value
  try { localStorage.setItem(key,String(value)) } catch {}
  let count=0
  spots.forEach((button,i)=>{
    const on=!!(value & (1<<i))
    const name=button.getAttribute('aria-label')
    button.setAttribute('aria-pressed',String(on))
    button.dataset.hint=on?name+' · 已收集':name
    const img=marks[i].querySelector('img')
    img.src=on?marks[i].dataset.lit:unlit[i]
    img.alt=(on?'已收集':'寻找')+name
    count+=Number(on)
  })
  $('#count').textContent=count+'/3'
  $('.clue span').textContent=count===3?'三印已齐，领取藏书票':count?'还差 '+(3-count)+' 枚藏书印':'点击闪光处，收集藏书印'
}
function openTicket(){
  const complete=collected===7
  $('.stamps').hidden=complete
  $('#reset').hidden=!collected
  $('#save').hidden=!complete
  $('#ticket canvas').hidden=!complete
  $('#hint').textContent=complete?'三枚藏书印都在这里了。今夜，书房为你留灯。':'在书房里找到台灯、橘猫和摊开的书。点下面的印章可以回到对应的位置。'
  if(!album.open) album.showModal()
  if(complete) drawCard()
}
async function drawCard(){
  const button=$('#save')
  button.disabled=true
  const c=$('#ticket canvas'),g=c.getContext('2d')
  try{
    await Promise.all([$('.scene'),$('h1 img'),...document.querySelectorAll('.stamps img')].map(img=>img.decode()))
    g.fillStyle='#ffdfaa';g.fillRect(0,0,1050,740)
    g.fillStyle='#171526';g.fillRect(6,6,1038,728)
    g.drawImage($('.scene'),20,20,1010,568)
    g.fillStyle='#ffe8b3'
    g.imageSmoothingEnabled=false
    g.drawImage($('h1 img'),48,612,291,57)
    g.imageSmoothingEnabled=true
    g.font='23px monospace'
    g.fillText('OFFLINEREADER  /  EX LIBRIS',49,699)
    marks.forEach((m,i)=>g.drawImage(m.firstElementChild,474+i*182,608,170,102))
    button.disabled=false
  }catch{
    $('#hint').textContent='插画加载失败，请重新打开藏书票。'
  }
}
$('#save').onclick=()=>{
  const link=document.createElement('a')
  link.download='OfflineReader-深夜图书馆.png'
  try{
    link.href=$('#ticket canvas').toDataURL('image/png')
    link.click()
  }catch{
    $('#hint').textContent='当前浏览器无法导出图片，请换用 Chrome 或 Edge 打开。'
  }
}
$('#reset').onclick=()=>{
  setStamps(0)
  album.close()
  notice('新的藏书票已经备好。')
}
$('#album').onclick=$('.clue').onclick=openTicket
$('#get').onclick=()=>$('#installer').showModal()
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{
  const box=d.getBoundingClientRect()
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom){
    if(e.target===d) d.close()
  }
}))
let burst=null
spots.forEach((button,i)=>{
  marks[i].onclick=()=>{
    album.close()
    button.focus({preventScroll:true})
    $('#home').scrollIntoView()
  }
  button.onclick=()=>{
    const next=collected|(1<<i)
    if(next===collected){
      if(next===7)openTicket()
      else notice('已收集'+button.getAttribute('aria-label')+'，再找找其他闪光处吧。')
      return
    }
    setStamps(next)
    const {x,y,width,height}=button.getBoundingClientRect()
    const rect=canvas.getBoundingClientRect()
    burst={x:(x+width/2-rect.x)*836/rect.width,y:(y+height/2-rect.y)*470/rect.height,start:performance.now()}
    if(next===7)openTicket()
    else notice(messages[i])
  }
})
function enter(){
  if(location.hash==='#ticket'){
    setStamps(7)
    history.replaceState(null,'',location.pathname+location.search+'#home')
    openTicket()
  }
}
setStamps(collected)
addEventListener('hashchange',enter)
enter()

const links=[...document.querySelectorAll('aside a')]
const chapters=[...document.querySelectorAll('article section')]
let current=-1
function showChapter(){
  const line=Math.max($('aside').getBoundingClientRect().bottom*(getComputedStyle($('.spread')).display==='block'?1:0)+84,innerHeight*.34)
  let index=Math.max(0,chapters.findLastIndex(s=>s.getBoundingClientRect().top<=line))
  if(scrollY+innerHeight>=document.documentElement.scrollHeight-4)index=chapters.length-1
  if(index===current)return
  current=index
  links.forEach((a,i)=>i===index?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'))
  $('.illustration').style.backgroundPosition=(index%2?'right':'left')+' '+(index>1?'bottom':'top')
}
addEventListener('scroll',showChapter,{passive:true})
addEventListener('resize',showChapter)
showChapter()

// The window, lamp and cup stay fixed in the artwork's coordinate system.
const canvas=$('.room canvas'),pen=canvas.getContext('2d')
const drops=Array.from({length:110},()=>[340+Math.random()*346,Math.random(),270+Math.random()*190])
let animation,visible=true,last=0
function paint(t){
  animation=requestAnimationFrame(paint)
  if(t-last<32)return
  last=t
  const now=t/1000
  pen.clearRect(0,0,836,470)
  pen.save()
  pen.beginPath()
  for(const [x,y,w,h] of [[343,18,66,88],[417,18,73,88],[498,18,84,88],[589,18,96,88],[343,115,66,91],[417,115,73,143],[498,115,84,143],[589,115,96,32]]){
    pen.rect(x,y,w,h)
  }
  pen.clip()
  pen.fillStyle='rgba(168,219,255,.5)'
  for(const [x,start,speed] of drops){
    const y=Math.floor((start*280+now*speed)%280)
    pen.fillRect(x|0,y,1,Math.round(speed/45))
    pen.fillRect(x|0,y-5,1,2)
  }
  pen.restore()
  for(let i=0;i<32;i++){
    const x=234+(i*113%573)+6*Math.sin(i+now*.42)
    const y=375-((i*42+now*(4+i%4))%220)
    pen.fillStyle='rgba(255,210,102,'+(.36+.34*Math.sin(i*9+now))+')'
    pen.fillRect(x|0,y|0,2,2)
  }
  for(let i=0;i<16;i++){
    const u=(now*.32+i/16)%1
    pen.fillStyle='rgba(250,223,197,'+(.27*(1-u))+')'
    pen.fillRect(701+Math.round(Math.sin(u*10+now)*5),319-Math.round(u*48),3,3)
  }
  if(burst && t-burst.start<720){
    const f=(t-burst.start)/720
    pen.fillStyle='rgba(255,228,137,'+(1-f)+')'
    for(let i=0;i<18;i++)pen.fillRect(burst.x+Math.cos(i*2.4)*f*68,burst.y+Math.sin(i*2.4)*f*55-f*30,3,3)
  }
}
function run(){
  cancelAnimationFrame(animation)
  if(!document.documentElement.classList.contains('calm') && visible && !document.hidden)animation=requestAnimationFrame(paint)
}
function motion(calm){
  document.documentElement.classList.toggle('calm',calm)
  const m=$('#motion')
  m.title=calm?'播放动画':'暂停动画'
  m.setAttribute('aria-label',m.title)
  m.querySelector('use').setAttribute('href',calm?'#play':'#pause')
  if(calm)pen.clearRect(0,0,836,470)
  run()
}
$('#motion').onclick=()=>motion(!document.documentElement.classList.contains('calm'))
motion(matchMedia('(prefers-reduced-motion:reduce)').matches)
new IntersectionObserver(([item])=>{visible=item.isIntersecting;run()}).observe(canvas)
document.addEventListener('visibilitychange',run)

// Filtered noise for optional rain ambience. No audio is loaded or started on entry.
let audio
$('#sound').onclick=async function(){
  try{
    if(!audio){
      audio=new AudioContext()
      const b=audio.createBuffer(2,audio.sampleRate*5,audio.sampleRate)
      for(let ch=0;ch<2;ch++){
        const data=b.getChannelData(ch)
        let low=0
        for(let j=0;j<data.length;j++){
          const noise=Math.random()-.5
          low=.966*low+.034*noise
          data[j]=.26*low+.013*noise
        }
        for(let j=0;j<260;j++){
          const start=Math.floor(Math.random()*(data.length-1800))
          const pitch=(750+Math.random()*2600)*2*Math.PI/audio.sampleRate
          for(let n=0;n<1800;n++)data[start+n]+=.018*Math.sin(n*pitch)*Math.exp(-n/320)
        }
      }
      const src=audio.createBufferSource()
      src.buffer=b;src.loop=true;src.connect(audio.destination);src.start()
    }
    const on=this.getAttribute('aria-pressed')!=='true'
    if(on)await audio.resume()
    else await audio.suspend()
    this.setAttribute('aria-pressed',String(on))
    this.querySelector('span').textContent=on?'雨声开':'雨声关'
    this.querySelector('use:last-child').setAttribute('href',on?'#loud':'#quiet')
  }catch{notice('当前浏览器未能播放雨声。')}
}
