import { build } from 'esbuild'
import { mkdir, copyFile, readFile, readdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

await mkdir('dist/assets',{recursive:true})
// `node build.js --local` uses the Firebase emulators on this computer.
const LOCAL=String(process.argv.includes('--local'))
await build({entryPoints:['src/game.js','src/cloud.js'],bundle:true,external:['./cloud.js'],define:{LOCAL},format:'esm',target:'es2022',minify:true,outdir:'dist'})
const files=['index.html','style.css','manifest.webmanifest',
  'assets/icon-192.png','assets/icon-512.png','assets/grit.png',
  ...Array.from({length:8},(_,i)=>`assets/cover-${i+1}.webp`),'assets/ridge.webp','assets/rifle.glb','assets/guard.glb','assets/loadout.glb','assets/hands.glb','assets/field.glb','assets/props.glb',
  'assets/hauler.glb','assets/watchtower.glb','assets/interceptor.glb','assets/hangar.glb','assets/aurel.glb',
  'assets/nature.glb','assets/branches.webp','assets/bark.webp',
  'assets/grove.glb','assets/foliage.webp','assets/sycamore.webp',
  'assets/spruce.webp','assets/snow.webp','assets/granite.webp','assets/concrete.webp','assets/siding.webp','assets/ripstop.webp']
for (const folder of ['assets/sky','assets/tex']) {
  await mkdir('dist/'+folder,{recursive:true})
  for (const name of (await readdir(folder)).sort()) files.push(folder+'/'+name)
}
for (const file of files) await copyFile(file,'dist/'+file)
await copyFile('node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2','dist/assets/anton.woff2')
await copyFile('node_modules/@fontsource/anton/LICENSE','dist/anton-license.txt')
await copyFile('node_modules/three/LICENSE','dist/three-license.txt')
await copyFile('node_modules/three-mesh-bvh/LICENSE','dist/three-mesh-bvh-license.txt')

const assets=[...files,'game.js','cloud.js','assets/anton.woff2']
const hash=createHash('sha256')
for (const file of assets) hash.update(await readFile('dist/'+file))
const worker=await readFile('src/sw.js','utf8')
const version=hash.update(worker).digest('hex').slice(0,16)
await writeFile('dist/sw.js','const version='+JSON.stringify(version)+', files='+JSON.stringify(assets)+'\n'+worker)
