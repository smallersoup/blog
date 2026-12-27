const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch();
 for(const path of ['/','/posts/pod-pending/','/tools/latex/']){
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const origin=process.env.BASE||'http://127.0.0.1:8431';
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  const sizes=[];
  page.on('response',r=>sizes.push(r.body().then(b=>b.length).catch(()=>0)));
  await page.addInitScript(()=>{
    window.metrics={CLS:0};
    new PerformanceObserver(l=>metrics.LCP=l.getEntries().at(-1).startTime).observe({type:'largest-contentful-paint',buffered:true});
    new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput)metrics.CLS+=e.value})).observe({type:'layout-shift',buffered:true});
  });
  await page.goto(origin+path);
  if(path.includes('latex')){
   await page.waitForSelector('#tex-output svg');
   if(process.env.STARTER){
    const result=await page.evaluate(async()=>{
     const {createRenderer}=await import('/tools/math-render.js');
     const source=document.querySelector('#tex-output svg').getAttribute('aria-label');
     const {svg,mathml}=await createRenderer()(source,{display:true,reset:true});
     return {source,svg,mathml};
    });
    require('fs').writeFileSync('../../../static/tools/starter.json',JSON.stringify(result));
   }
  }
  await page.waitForLoadState('networkidle');
  console.log(path,sizes.length,(await Promise.all(sizes)).reduce((x,y)=>x+y,0),await page.evaluate(()=>window.metrics));
  await page.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
