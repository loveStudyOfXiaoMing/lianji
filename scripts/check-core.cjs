const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const base = process.env.UI_URL || 'http://127.0.0.1:4196/';
const examples = [
  ['0472','悬垂举腿','hanging-leg-raise'],
  ['0687','俄罗斯转体','russian-twist'],
  ['0276','死虫式','dead-bug'],
  ['0857','健腹轮','ab-wheel-rollout'],
];
async function check(browser) {
  const page = await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(18000);
  const hit = name => page.getByRole('button',{name,exact:true}).first().click();
  const row = id => page.locator('[data-exercise-id="'+id+'"]');
  const search = text => page.fill('input[type=search]',text);
  const decode = async (image, path) => {
    await image.evaluate(el=>el.decode());
    assert.ok((await image.getAttribute('src')).endsWith(path+'.webp'), path);
  };
  await page.goto(base+'#/today');
  await hit('动作库');
  await page.waitForFunction(()=>document.querySelector('.picker-hint')?.textContent.includes('2,065'));
  console.log(await page.locator('script[src]').first().getAttribute('src'));
  await page.locator('.picker-images-toggle').click();
  await page.waitForFunction(()=>document.querySelector('.picker-hint')?.textContent.includes('1,163'));
  await page.selectOption('[aria-label="筛选部位"]','core');
  for (const [id,,slug] of examples) await decode(row(id).locator('img'),'/thumb/'+slug);
  await page.screenshot({path:'test-results/core-check.png'});
  for (const [id,name,slug] of [...examples,['oe-ab-wheel-rollout','跪姿健腹轮','ab-wheel-rollout']]) {
    await search(name);
    await row(id).click();
    await page.waitForSelector('.guide-steps');
    await decode(page.locator('.animated-pose img'),'/poses/'+slug);
    console.log(id,name,slug);
    await hit('关闭');
    assert.equal(await page.inputValue('input[type=search]'),name);
  }
  await hit('关闭');
  await hit('训练计划');
  await hit('新建训练模板');
  await page.fill('#routine-name','核心示范回归');
  for (const [id,name,slug] of examples) {
    await page.locator('.editor-heading-actions .btn-soft').click();
    await search(name);
    await decode(row(id).locator('img'),'/thumb/'+slug);
    await row(id).click();
    await hit('保存这个动作');
  }
  await hit('保存模板');
  await page.waitForSelector('.routine-template-row');
  await decode(page.locator('.routine-template-row img').first(),'/thumb/hanging-leg-raise');
  console.log('template OK');
  await page.close();
}
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try { await check(b); } finally { await b.close(); }
})();
