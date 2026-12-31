import {readFileSync, writeFileSync, mkdirSync, copyFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {marked} from 'marked'
import {stamps} from './src/art.mjs'

const read = path => readFileSync(path,'utf8')
// A local file:// image makes canvas export fail in Chrome. Inline the four card layers and title.
const inline = file => 'data:image/'+(file.endsWith('.svg')?'svg+xml':'png')+';base64,'+readFileSync('assets/'+file).toString('base64')
const pages = 'https://j1nray.github.io/OfflineReaderPC/'
const source = read('../README.md').replaceAll(pages,'index.html').replaceAll('src="website/assets/','src="assets/')
const release = 'https://github.com/J1nRay/OfflineReaderPC/releases/latest'
const version = JSON.parse(read('../package.json')).version
assert(source.includes(release) && source.includes('href="index.html#ticket"'))
assert.equal(source.match(/id="user-content-night-\d+"/g)?.length,8)

// Only render our checked-in Markdown. The README game stays in the repo view.
const body = source.match(/<!-- \/stamps -->([\s\S]+?)<!-- \/night-guide -->/)?.[1]
assert(body,'Missing illustrated guide in README.md')
const chapters = body.trim().split(/^## /m).slice(1).map((chunk,i)=>{
  const [name,scene,...lines] = chunk.split(/\r?\n\s*\r?\n/)
  const num='0'+(i+1)
  assert(scene.includes('href="index.html#chapter-'+num+'"'),'Missing illustrated chapter link for '+name)
  return {name:name.trim(),num,html:marked.parse(lines.join('\n\n'))}
})
assert.equal(chapters.length,4,'Each illustrated chapter needs a matching scene')
mkdirSync('dist/assets',{recursive:true})
const icons=stamps.flatMap(([key])=>[key+'0.svg',key+'1.svg'])
for(const file of ['site.css','library.js','library.png','chapters.png','cover.svg','ticket.svg','mark.svg',...icons]){
  copyFileSync('assets/'+file,'dist/assets/'+file)
}
function render(template,file,values){
  const page=read('src/'+template+'.html').replace(/\{\{(\w+)\}\}/g,(_,k)=>{
    assert(Object.hasOwn(values,k),k)
    return values[k]
  })
  writeFileSync('dist/'+file,page)
}
render('site','index.html',{
  library:inline('library.png'),title:inline('title.svg'),
  version:'v'+version,release,
  contents:chapters.map(c=>`<a href="#chapter-${c.num}"><span>${c.num}</span>${c.name}</a>`).join(''),
  chapters:chapters.map(c=>`<section id="chapter-${c.num}"><small>CHAPTER ${c.num}</small><h3>${c.name}</h3>${c.html}</section>`).join('\n'),
  hotspots:stamps.map(([key,name])=>`<button class="spot ${key}" aria-label="${name}印" data-hint="${name}印"><span></span></button>`).join(''),
  collection:stamps.map(([key,name])=>`<button data-lit="${inline(key+'1.svg')}"><img src="assets/${key}0.svg" alt="寻找${name}印"></button>`).join('')
})
function documentPage(file, name, markdown){
  const preview=marked.parse(markdown).replace(/<(h[1-3])>([^<]+)<\/\1>/g,(_,tag,label)=>{
    const id=label.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu,'').replaceAll(' ','-')
    return `<${tag} id="${id}">${label}</${tag}>`
  })
  render('preview',file,{preview,name})
}
documentPage('readme.html','README.md',source.replace('](RELEASING.md)','](releasing.html)'))
documentPage('releasing.html','RELEASING.md',read('../RELEASING.md'))
console.log('README → 4 chapters, 8 stamp states, index.html + readme.html')
