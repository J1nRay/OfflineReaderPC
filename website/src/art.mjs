import { readFileSync, writeFileSync } from 'node:fs'

const save = (file, data) => writeFileSync('assets/' + file + '.svg', data)
const svg = (w,h,body) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`
const star = 'M3 0h2v2h1v1h2v2H6v1H5v2H3V6H2V5H0V3h2V2h1z'
const text = (x,y,size,s,color='#ffe7b5') => `<text x="${x}" y="${y}" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-weight="bold" font-size="${size}" text-anchor="middle" fill="${color}">${s}</text>`

// Five hand-lettered 18-pixel glyphs for the cover and the masthead.
const glyphs = [
`M0 0h2v1h1v1h1v2H2V3H1V2H0z M0 5h2v1h1v1h1v2H2V8H1V7H0z M3 10h1v3H3v2H2v2H0v-3h1v-2h1v-2h1z
M5 1h12v4h-2V3H7v2H5z M8 4h2v2H9v1H8v1H5V7h1V6h1V5h1z M12 4h2v1h1v1h2v2h-3V7h-1V6h-1z
M10 7h2v2h5v2h-4v1h1v1h1v1h2v3h-2v-1h-1v-1h-1v-1h-1v4h-2v-5H9v1H8v1H7v1H6v1H4v-2h1v-1h1v-1h1v-1h1v-1H5V9h5z`,
`M7 0h3v1h1v1h6v2H0V2h8V1H7z M4 5h3v1H6v2H5v10H3v-7H2v1H0V9h1V8h1V7h1V6h1z
M10 5h2v1h5v3h-1v2h-1v2h-1v1h1v1h2v3h-2v-1h-2v-1h-2v1H9v1H6v-2h2v-1h2v-1H9v-1H8v-2h2v1h1v1h1v-1h1v-2h1V8h-4v1H9v1H8v1H6V9h1V8h1V7h1V6h1z M11 9h2v2h-2z`,
`M0 0h17v18H0z M2 2v14h13V2z M6 3h2v1h5v2h-1v1h-1v1h-1v1h2v1h2v2h-3v-1H9v-1H7v1H5v1H3v-2h2V9h1V8H5V7H3V6h1V5h1V4h1z M7 6v1h2V6z M7 11h3v1h1v1H8v-1H7z M5 13h3v1h4v1H6v-1H5z`,
`M6 0h2v3h5v5h4v7h-1v2h-4v-2h2v-1h1v-4H8v8H6v-8H0V8h6V5H1V3h5z M8 5v3h3V5z M14 1h2v1h1v3h-2V4h-1z`,
`M2 0h2v2h2v4H5v1H4V4H3v2H2v2H0V5h1V3h1z M2 8h2v6h1v-1h1v-1h1v3H6v1H5v1H3v1H2z
M10 0h3v1h1v1h3v3h-2V4H9v1H7V2h4V1h-1z M8 6h8v5h-6v1h7v6h-2v-1h-5v1H8z M10 8v1h4V8z M10 14v1h5v-1z`
]
const letters = glyphs.map((d,i)=>`<path fill-rule="evenodd" transform="translate(${i*20} 0)" d="${d}"/>`).join('')
const title = `<g transform="translate(0 1)" fill="#8c4931">${letters}</g><g fill="#ffedc5">${letters}</g>`
save('title',svg(97,19,title))

const colors={d:'#25182b',b:'#603143',r:'#bc503e',p:'#ff8951',y:'#ffc05a',w:'#fff3c9',c:'#5396af',n:'#304669',g:'#b67245'}
const art={
  book:[
    '....................','...............y....','..dddddd......wyw...','.dwwwwwdd..dddwydd..','ddwyyyywwddwwwwwddd.',
    'dbwwwwwywdwwyyywwbd.','dbwyywwwydwywwwwwbd.','dbwwwyywwdwwyyywwbd.','dbwyywwwydwywwwwwbd.',
    'dbwwwwwwwdwwwwwwwbd.','dbdddddwwdwwdddddbd.','drrrprddddddrprrrrd.','ddddddrryrrrddddddd.',
    '......dddddd..drd...','..............drd...','....................'],
  lamp:[
    '........dd..........','.......dwwd.........','.....ddyyyydd.......','....dywywywyyd......',
    '....dywywywyyd......','...dywyywywyyyd.....','...dywyywywyyyd.....','..dyyyyyyyyyyyyd....',
    '..dwwwwwwwwwwwwd....','...ddddwywdddd......','.......dyd..g.......','.......dgd..g.......',
    '.......dyd..y.......','......ddgdd.........','....ddyyyyydd.......','....ddddddddd.......'],
  cat:[
    '....................','..dd...........dd...','..dpd.........dpd...','..drpdddddddddpbd...',
    '..drpyyyppyyypprd...','..dyyyyyppyyyyyyd...','.dpypyyyyyyyyypypd..','.dppyyddyyddyypppd..',
    '.dyyydwwddwwdyyyyd..','.dwwwywwrrwwywwwwd..','..dwwwbbwwbbwwwwd...','...ddwwwwwwwwwdd....',
    '..dywddyyyyyddwyd...','..dwwwdddddddwwwd...','...ddd.......ddd....','....................']
}
function sprite(key,x,y,k){
  let blocks = ''
  art[key].forEach((row,j)=>[...row].forEach((p,i)=>{
    if(p!=='.')blocks+=`<path fill="${colors[p]}" d="M${i} ${j}h1v1h-1z"/>`
  }))
  return `<g transform="translate(${x} ${y}) scale(${k})" shape-rendering="crispEdges">${blocks}</g>`
}
const css=`<style>
@keyframes bob{50%{transform:translateY(-5px)}}
@keyframes shine{50%{opacity:.18}}
@keyframes slide{from{transform:translateY(-46px)}to{transform:translateY(290px)}}
.bob{animation:bob 3s steps(5,end) infinite}.shine{animation:shine 3s ease-in-out infinite}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}
</style>`
save('mark',svg(20,16,sprite('book',0,0,1)))
export const stamps = [['lamp','灯火'],['cat','猫爪'],['book','书页']]
for(const [key,name] of stamps){
  for(let on=0;on<2;on++){
    const color=on?'#ffd682':'#7882a4'
    save(key+on,svg(300,180,`${css}<path fill="${on?'#412a31':'#11172b'}" d="M0 0h300v180H0z"/>
    <path fill="none" stroke="${color}" stroke-width="2" opacity=".7" d="M19 10h262v7h7v146h-7v7H19v-7h-7V17h7z"/>
    <g class="bob">${sprite(key,104,22,5)}</g>
    <g class="shine" fill="${color}"><path transform="translate(59,48) scale(1.7)" d="${star}"/><path transform="translate(213,80) scale(1.3)" d="${star}"/></g>
    ${text(150,142,22,name+'印  ·  '+(on?'已盖章':'点亮'),on?'#ffda89':'#e6e5f9')}`))
  }
}
save('ticket',svg(900,180,`${css}<path fill="#1e1830" d="M0 0h900v180H0z"/>
<path fill="#482833" stroke="#efb864" stroke-width="3" d="M27 11h846v12h14v134h-14v12H27v-12H13V23h14z"/>
<g class="bob">${sprite('cat',57,37,7)}${sprite('book',710,39,7)}</g>
<g fill="#ffd682" class="shine"><path transform="translate(237,75) scale(3)" d="${star}"/><path transform="translate(640,75) scale(3)" d="${star}"/></g>
${text(450,78,34,'深夜图书馆 · 藏书票')}${text(450,127,24,'三印已集齐　点击领取 →','#ffce78')}`))

const bg = readFileSync('assets/library.png').toString('base64')
const drops = Array.from({length:75},(_,i)=>`<path d="M${370+i*43%359} 0v${5+i%13}" stroke="#acdaff" stroke-opacity=".55" style="animation: slide ${.53+i%8/10}s linear -${i*.13}s infinite"/>`).join('')
save('cover',svg(900,460,`${css}
<defs>
 <linearGradient id="shade"><stop stop-color="#060920" stop-opacity=".86"/><stop offset=".33" stop-color="#060920" stop-opacity=".64"/><stop offset=".6" stop-color="#060920" stop-opacity="0"/></linearGradient>
 <clipPath id="window"><path d="M370 0h368v251H370z"/></clipPath>
</defs>
<image xlink:href="data:image/png;base64,${bg}" width="900" height="507" y="-22"/>
<g clip-path="url(#window)">${drops}</g><path fill="url(#shade)" d="M0 0h900v460H0z"/>
${sprite('book',55,107,2)}<text x="100" y="132" fill="#ffe9bf" font-family="monospace" font-size="22" font-weight="bold">OfflineReader</text>
<g transform="translate(55 170) scale(3.5)">${title}</g>
<g class="shine" fill="#ffc775"><path transform="translate(376 139) scale(2.3)" d="${star}"/><path transform="translate(398 124)" d="${star}"/></g>
<text x="56" y="270" fill="#ffe7bf" font-family="monospace" font-size="14" letter-spacing="5">MIDNIGHT LIBRARY</text>
<path fill="#ffd27d" d="M61 304h180v5h5v36h-5v5H61v-5h-5v-36h5z"/>
${text(151,334,18,'进入互动手册  →','#2c1e26')}`))
