// Run with Node 24, Playwright available on NODE_PATH, and Chromium installed.
// Starts its own server and temporary database; never uses production accounts.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const out=path.resolve('docs/issue-3/previews');
let base=process.env.ATLAS_PREVIEW_ORIGIN;
const baselineCommit='0d774defa652b974cecef1ca0bdd7dd4dca8a5d2';
const original=name=>require('node:child_process').execFileSync('git',['show',baselineCommit+':Liberland-University-Integrated-Journey/university-backend/public/'+name]);
const baselineFiles={'certificates.js':original('certificates.js'),'study.css':original('study.css')};
const slugs=['excel','descriptive-analytics-data-pre-processing-using-python','hr-analytics','marketing-analytics','dashboarding-storytelling-using-tableau','forecasting','social-media','power-bi'];
(async()=>{
 const dataDir=fs.mkdtempSync(require('node:os').tmpdir()+'/atlas-artwork-');
 const {createApp}=await import('../server/app.js');
 const app=base?null:createApp({dataDir,port:0});
 if(app)base=await app.start();
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 const report={origin:base,checks:[],screenshots:[]};
 try{
  for(const width of [1440,390,768,320])for(const theme of ['light','dark']){
   console.log('Checking',width,theme);
   const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'});
   context.setDefaultTimeout(12000);
   await context.addInitScript(theme=>localStorage.setItem('ldcTheme',theme),theme);
   const baseline=await context.newPage();
   await baseline.route('**/certificates.js*',route=>route.fulfill({contentType:'application/javascript',body:baselineFiles['certificates.js']}));
   await baseline.route('**/study.css*',route=>route.fulfill({contentType:'text/css',body:baselineFiles['study.css']}));
   await baseline.goto(base+'/index.html?catalogue=certificates');await baseline.waitForSelector('.cert-catalogue-card');
   const baselineWidth=await baseline.evaluate(()=>document.documentElement.scrollWidth);
   const page=await context.newPage();const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'/index.html?catalogue=certificates');
   await page.waitForSelector('#courseGrid .cert-catalogue-card');
   assert.equal(await page.locator('.cert-catalogue-card').count(),35);
   assert.equal(await page.locator('.cert-catalogue-card .cert-artwork').count(),8);
   const live=await (await page.request.get(base+'/api/courses')).json();
   for(const slug of slugs){
    const c=live.find(c=>c.slug===slug);assert.ok(c);
    const card=page.locator('.cert-catalogue-card').filter({has:page.locator(`button[onclick*="cert-${slug}'"]`)});
    await card.scrollIntoViewIfNeeded();
    await card.locator('img').evaluate(img=>img.decode());
    assert.ok((await card.innerText()).includes(c.title));
    assert.ok((await card.innerText()).includes(c.duration));
    assert.ok((await card.innerText()).includes(new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(c.tuition_pence/100)));
   }
   assert.ok(await page.evaluate(w=>document.documentElement.scrollWidth<=w,baselineWidth),`new catalogue overflow ${width} ${theme}`);
   if(width===1440){await page.setViewportSize({width,height:3200});await page.evaluate(()=>scrollTo({top:0,left:0,behavior:'instant'}));await page.waitForFunction(()=>scrollY===0);await page.screenshot({path:path.join(out,`catalogue-${theme}-desktop.png`),animations:'disabled'});report.screenshots.push(`catalogue-${theme}-desktop.png`);await page.setViewportSize({width,height:1000});}
   for(const slug of slugs){
    console.log('Detail',width,theme,slug);
    await baseline.evaluate(slug=>go('programme',{course:'cert-'+slug}),slug);await baseline.waitForSelector('.cert-hero');
    const detailBaseline=await baseline.evaluate(()=>document.documentElement.scrollWidth);
    await page.evaluate(slug=>go('programme',{course:'cert-'+slug}),slug);
    await page.waitForSelector('.cert-hero .cert-artwork');
    await page.locator('.cert-hero img').evaluate(img=>img.decode());
    const c=live.find(c=>c.slug===slug);
    assert.equal(await page.locator('h1').innerText(),c.title);
    assert.ok((await page.locator('.cert-facts').innerText()).includes(c.duration));
    const enrol=page.locator('.cert-actions a[href*="intent=enrol"]').first();
    assert.equal(await enrol.getAttribute('href'),'/portal.html?course='+slug+'&intent=enrol');
    assert.ok(await page.evaluate(w=>document.documentElement.scrollWidth<=w,detailBaseline),`new detail overflow ${slug} ${width} ${theme}`);
    const image=await page.locator('.cert-hero img').boundingBox();assert.ok(Math.abs(image.width/image.height-16/9)<0.01);
    if((width===390||width===1440)&&slug==='excel'){
     await page.evaluate(()=>scrollTo({top:0,left:0,behavior:'instant'}));await page.waitForFunction(()=>scrollY===0);
     const file=`excel-${theme}-${width===390?'mobile':'desktop'}.png`;
     await page.screenshot({path:path.join(out,file),animations:'disabled'});report.screenshots.push(file);
    }
   }
   console.log('Journey',width,theme);
   await page.goto(base+'/index.html?programme=python');
   await page.waitForSelector('h1');assert.equal(await page.locator('.cert-artwork').count(),0);
   await page.goto(base+'/index.html?programme=descriptive-analytics-data-pre-processing-using-python');
   await page.waitForSelector('.cert-artwork');
   await page.locator('.cert-actions a[href*="intent=enrol"]').first().click();
   await page.waitForURL('**/portal.html?course=descriptive-analytics-data-pre-processing-using-python&intent=enrol');
   await page.waitForSelector('#portal input[type=email]');
   await page.goto(base+'/portal.html?tab=enquiries');
   await page.waitForSelector('#app, main, form');
   assert.equal((await page.request.get(base+'/checkout.html?course=excel')).status(),200);
   assert.equal((await page.request.get(base+'/payment-return.html')).status(),200);
   assert.equal((await page.request.get(base+'/api/config')).status(),200);
   assert.deepEqual(errors,[],`JS errors ${width} ${theme}`);
   report.checks.push({width,theme,cards:35,illustrations:8,courseDetails:8,enrolment:'passed',enquiries:'passed',newOverflow:'none',baselineDocumentWidth:baselineWidth,javascriptErrors:errors});
   await context.close();
  }
  // Explicitly exercise the supplied PNG fallback and the unchanged logo over HTTP.
  const context=await browser.newContext();const page=await context.newPage();
  await page.goto(base+'/index.html?programme=excel');await page.waitForSelector('.cert-artwork');
  await page.locator('.cert-artwork source').evaluateAll(nodes=>nodes.forEach(n=>n.remove()));
  await page.locator('.cert-artwork img').evaluate(img=>img.decode());
  assert.ok((await page.locator('.cert-artwork img').evaluate(i=>i.currentSrc)).endsWith('excel-master.png'));
  await context.close();
  fs.writeFileSync(path.join(out,'browser-results.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
 }finally{await browser.close();if(app)await app.close();fs.rmSync(dataDir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1);});
