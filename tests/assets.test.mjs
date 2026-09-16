import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
const root=process.cwd()
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()&&!['retired'].includes(e.name)?files(path.join(dir,e.name)):e.isFile()?[path.join(dir,e.name)]:[])}
test('runtime artwork references exist and never import retired sources',()=>{
 const sources=[...files('src').filter(p=>/\.(jsx?|css|html)$/.test(p)),'index.html']
 let checked=0
 for(const source of sources){
  const text=fs.readFileSync(source,'utf8')
  for(const match of text.matchAll(/["'(]((?:\.{1,2}\/|\/src\/)[^"'()\r\n]+?\.(?:png|svg|webp|json|jpe?g))["')]/g)){
   const target=match[1].startsWith('/src/')?path.join(root,match[1].slice(1)):path.resolve(path.dirname(source),match[1])
   assert.ok(fs.existsSync(target),`${source}: missing ${match[1]}`)
   assert.ok(!target.split(path.sep).includes('retired'),`${source}: retired art imported`)
   checked++
  }
 }
 assert.ok(checked>100,'checks the full runtime asset surface')
})
test('artwork has only ages, shared, and retired roots',()=>{
 assert.deepEqual(fs.readdirSync('src/assets',{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort(),['ages','retired','shared'])
})
