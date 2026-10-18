import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync, mkdirSync } from 'fs'
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe'
const [,,pdfPath,outDir,pagesArg,scaleArg]=process.argv
mkdirSync(outDir,{recursive:true})
const b64=readFileSync(pdfPath).toString('base64')
const b=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--allow-file-access-from-files','--no-sandbox']})
const p=await b.newPage()
await p.goto('about:blank')
await p.addScriptTag({url:'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'})
await p.evaluate(()=>{window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'})
await p.evaluate(async(b64)=>{
  const bin=atob(b64); const arr=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i)
  window.__doc=await window.pdfjsLib.getDocument({data:arr}).promise
},b64)
const pages=pagesArg.split(',').map(Number)
const scale=Number(scaleArg||1.5)
for(const n of pages){
  const data=await p.evaluate(async(n,scale)=>{
    const pg=await window.__doc.getPage(n)
    const vp=pg.getViewport({scale})
    const c=document.createElement('canvas'); c.width=vp.width; c.height=vp.height
    await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise
    return c.toDataURL('image/png')
  },n,scale)
  writeFileSync(`${outDir}/p${String(n).padStart(2,'0')}.png`,Buffer.from(data.split(',')[1],'base64'))
  console.log('rendered',n)
}
await b.close()
