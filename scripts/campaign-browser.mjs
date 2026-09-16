import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {START_META} from '../src/data.js'
const output='.artifacts/campaigns';await fs.mkdir(output,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:process.env.POLISH_BROWSER||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
const meta=structuredClone(START_META);meta.completedCampaigns=['dawn'];meta.unlockedCampaigns=['dawn','firstcities']
const context=await browser.newContext(),page=await context.newPage(),errors=[],checks=[]
await context.addInitScript(meta=>localStorage.setItem('march-of-epochs-react-v017',JSON.stringify(meta)),meta)
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
try{
 await page.goto('http://127.0.0.1:5180/')
 for(const [width,height] of [[320,700],[393,852],[480,960],[600,900],[844,390]]){
  await page.setViewportSize({width,height})
  for(const campaign of ['dawn','firstcities']){
   const cover=page.locator('.campaign-art-img>img');await cover.evaluate(img=>img.decode())
   assert.ok((await cover.getAttribute('src')).includes(`/campaigns/${campaign}/cover.png`))
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true)
   const fits=await page.locator('.campaign-mobile-heading').evaluate(el=>{const title=el.querySelector('.campaign-title-block').getBoundingClientRect(),button=el.querySelector('button').getBoundingClientRect();return title.right<=button.left&&button.height>=44})
   assert.equal(fits,true,`${campaign} heading at ${width}`)
   assert.equal(await page.locator('img').evaluateAll(images=>images.every(img=>!img.getBoundingClientRect().height||img.complete&&img.naturalWidth>0)),true)
   await page.screenshot({path:`${output}/${campaign}-${width}.png`,animations:'disabled'})
   checks.push(`${campaign} at ${width}`)
   if(campaign==='dawn')await page.getByRole('button',{name:'Next campaign',exact:true}).click()
  }
  await page.getByRole('button',{name:'Previous campaign',exact:true}).click()
 }
 assert.deepEqual(errors,[])
 await fs.writeFile(`${output}/report.json`,JSON.stringify({checks,errors},null,2));console.log(JSON.stringify({passed:checks.length,errors}))
}finally{await browser.close()}
