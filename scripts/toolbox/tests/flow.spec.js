const {test,expect}=require('@playwright/test');
test('JSON → YAML → TypeScript → diff stays in memory',async({page})=>{
 await page.goto('json/');
 await page.fill('#utility-input','{"private":42}');
 for(const name of ['YAML','TypeScript','文本对比']){
   await page.click('#utility button.primary');
   const next=page.waitForEvent('popup');
   await page.getByText('传到'+name,{exact:true}).click();
   page=await next;
   await expect(page.locator('#utility-input,#compare-left')).toHaveValue(/private/);
   expect(page.url()).not.toContain('private');
   expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).not.toContain('private');
 }
 await expect(page.locator('#compare-left')).toHaveValue(/number/);
});
test('all tools have linked next steps',async({page})=>{
 await page.goto('./');
 for(const url of await page.locator('.tool-card').evaluateAll(links=>links.map(a=>a.href))){
   const html=await (await page.request.get(url)).text();
   expect(html,url).toMatch(/id=.?transfer[\s\S]*?<a href=.?\/tools\//);
 }
});
