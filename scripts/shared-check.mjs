import fs from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
const root=dirname(dirname(fileURLToPath(import.meta.url)))
const src=join(root,'..','pac-shared','src')
const roots=fs.existsSync(src)?[root,src]:[root]
const manifest=JSON.parse(fs.readFileSync(join(root,'shared-content.json'),'utf8'))
for(const [file,expected] of Object.entries(manifest)){
 for(const dir of roots){
 const text=fs.readFileSync(join(dir,file),'utf8').replace(/\r\n/g,'\n')
 if(createHash('sha256').update(text).digest('hex')!==expected)throw Error('Shared file changed: '+join(dir,file)+'. Reconcile changes with pac-shared/src, then run node ../pac-shared/sync.mjs --apply from an app directory.')
 }
}
console.log('Verified',Object.keys(manifest).length,'shared files.')
