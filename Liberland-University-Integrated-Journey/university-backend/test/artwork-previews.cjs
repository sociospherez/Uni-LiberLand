// Recreate settled, top-of-page visual previews without rerunning the browser matrix.
const {chromium}=require('playwright');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
(async()=>{
 const {createApp}=await import('../server/app.js');
 const dataDir=fs.mkdtempSync(os.tmpdir()+'/atlas-previews-');
 const app=createApp({dataDir,port:0}),base=await app.start();
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 const out=path.resolve('docs/issue-3/previews');
 try{
  for(const width of [1440,390])for(const theme of ['light','dark']){
   const context=await browser.newContext({viewport:{width,height:1100},reducedMotion:'reduce'});
   await context.addInitScript(t=>localStorage.setItem('ldcTheme',t),theme);
   const page=await context.newPage();
   if(width===1440){
    await page.setViewportSize({width,height:3200});
    await page.goto(base+'/index.html?catalogue=certificates');await page.waitForSelector('.cert-catalogue-card');
    for(const img of await page.locator('.cert-artwork img').all()){await img.scrollIntoViewIfNeeded();await img.evaluate(i=>i.decode());}
    await page.evaluate(()=>scrollTo({top:0,left:0,behavior:'instant'}));await page.waitForFunction(()=>scrollY===0);
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:path.join(out,`catalogue-${theme}-desktop.png`),animations:'disabled'});
    await page.setViewportSize({width,height:1100});
   }
   await page.goto(base+'/index.html?programme=excel');await page.waitForSelector('.cert-hero .cert-artwork');
   await page.locator('.cert-artwork img').evaluate(i=>i.decode());
   await page.evaluate(()=>scrollTo({top:0,left:0,behavior:'instant'}));await page.waitForFunction(()=>scrollY===0);
   await page.evaluate(()=>document.fonts.ready);
   await page.screenshot({path:path.join(out,`excel-${theme}-${width===390?'mobile':'desktop'}.png`),animations:'disabled'});
   await context.close();console.log('Captured',width,theme);
  }
 }finally{await browser.close();await app.close();fs.rmSync(dataDir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1);});
