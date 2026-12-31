import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {mkdirSync, readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const out='checks/output/'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({reducedMotion:'reduce'})
const url=f=>pathToFileURL(resolve('dist',f)).href
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
page.setDefaultTimeout(4500)
const shot=name=>page.screenshot({path:out+name+'.png'})
try{
  await page.goto(url('index.html'))
  await page.click('#motion')
  await page.waitForFunction(()=>document.querySelector('.room canvas').getContext('2d').getImageData(0,0,836,470).data.some(x=>x>0))
  await page.setViewportSize({width:1366,height:768})
  await shot('library')
  await page.click('#motion')
  for(const [width,height] of [[1440,900],[390,844],[820,1100],[1024,768],[360,690]]){
    await page.setViewportSize({width,height})
    await shot('home-'+width)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    for(const btn of await page.locator('.spot').all())assert(await btn.evaluate(e=>{
      const b=e.getBoundingClientRect()
      return b.x>=0 && b.right<=innerWidth
    }))
  }
  for (const [width,height] of [[1440,900],[390,844]]){
    await page.setViewportSize({width,height})
    await page.goto(url('readme.html'))
    assert.equal(await page.locator('script').count(),0)
    assert.equal(await page.locator('article h2').count(),readFileSync('../README.md','utf8').match(/^## /gm).length)
    assert.equal(await page.locator('article table').count(),3)
    assert.equal(await page.locator('article pre span').count(),8)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      [...document.querySelectorAll('a[href^="#"]')].every(a=>document.getElementById(decodeURIComponent(a.hash.slice(1)))) &&
      [...document.images].every(img=>img.naturalWidth>0)))
    await page.click('a[href="releasing.html"]')
    await page.waitForSelector('h1')
    assert.match(await page.textContent('h1'),/Windows 更新与本地发布/)
    await page.goto(url('readme.html'))
    assert(await page.evaluate(()=>[...document.querySelectorAll('pre span')].every((group,i)=>
      group.id==='user-content-night-'+i && (i===7 ? group.querySelector('a').hash==='#ticket' :
      [...group.querySelectorAll('a')].every((a,n)=>a.hash==='#user-content-night-'+(i^(1<<n)))))))
    await page.click('a[href="index.html#chapter-03"]')
    await page.waitForSelector('aside a[aria-current][href="#chapter-03"]')
    await page.goto(url('readme.html'))
    await shot('readme-'+width)
    for (const [state,id,next] of [[0,1,2],[2,0,3],[3,2,7]]){
      const target=page.locator('#user-content-night-'+state+' a').nth(id)
      await target.click()
      assert(page.url().endsWith('#user-content-night-'+next))
      const pos=await page.locator('#user-content-night-'+next).evaluate(el=>{
        const pre=el.closest('pre').getBoundingClientRect(),r=el.getBoundingClientRect()
        return [r.x-pre.x,r.right-pre.right]
      })
      assert(Math.abs(pos[0])<60 && Math.abs(pos[1])<60)
    }
    await shot('solved-'+width)
    await page.locator('#user-content-night-7 a').click()
    await page.locator('#ticket[open]').waitFor()
    await shot('ticket-'+width)
    await page.click('#reset')
    await page.click('.spot.cat')
    await page.reload()
    assert.equal(await page.textContent('#count'),'1/3')
    await page.click('.spot.lamp')
    await page.click('.spot.book')
    await page.waitForSelector('#ticket[open]')
    await page.click('#reset')
    await page.click('#get')
    assert.equal(await page.locator('#installer a').getAttribute('href'),'https://github.com/J1nRay/OfflineReaderPC/releases/latest')
    await page.keyboard.press('Escape')
    await page.click('#motion')
    await page.click('#motion')
    await page.click('#sound')
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true')
    await page.click('#sound')
    await page.click('.actions a')
    for(const n of [1,2,3,4]){
      await page.click('aside a:nth-child('+n+')')
      await page.waitForSelector('aside a[aria-current][href="#chapter-0'+n+'"]')
      if(n===2)await shot('guide-'+width)
    }
    await page.click('.manual-bar a')
    await page.click('#album')
    if(await page.isVisible('#reset'))await page.click('#reset')
    else await page.keyboard.press('Escape')
  }
  await page.goto(url('index.html')+'#ticket')
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
  await file.saveAs(out+'card.png')
  assert(readFileSync(out+'card.png').length>10000)
  assert.deepEqual(errors,[])
  console.log('Passed local Chrome checks for layout, rain, both manuals, stamps and PNG export.')
}finally{await browser.close()}
