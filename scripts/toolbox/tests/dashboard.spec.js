const {test,expect}=require('@playwright/test');
test('dashboard filters, dates, missing metrics and mobile layout',async({page})=>{
  await page.setViewportSize({width:360,height:780});
  await page.emulateMedia({colorScheme:'dark'});
  await page.route('https://gateway-us.umami.is/**',route=>{
    const u=new URL(route.request().url());
    if(u.searchParams.get('type')==='device')return route.fulfill({status:503});
    const json=u.pathname.includes('/share/')?{websiteId:'test',token:'test'}:
      u.pathname.endsWith('stats')?{pageviews:8,visitors:3,visits:4,bounces:2,totaltime:10}:
      u.pathname.endsWith('pageviews')?{pageviews:[]}: [];
    return route.fulfill({json});
  });
  await page.goto('/toolbox-stats/');
  await expect(page.locator('#devices')).toContainText('不可用');
  await expect(page.locator('#totals')).toContainText('50.0%');
  await page.getByText('文章分析',{exact:true}).click();
  await page.click('#tool-trigger');
  await page.fill('.picker input','pending');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/pod-pending/);
  await page.click('[data-tab=tools]');
  await page.click('#tool-trigger');
  await page.fill('.picker input','tpys');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/compress/);
  await page.click('#period-trigger');
  await page.getByText('自定义',{exact:true}).last().click();
  await expect(page.locator('#range')).toBeVisible();
  await expect(page.locator('#report')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
