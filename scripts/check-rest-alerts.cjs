// Run against a local preview with the same Playwright environment as check-ui.cjs.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

async function verifyAlerts(p) {
  const btn = name => p.getByRole('button', { name, exact: true }).first().click();
  const click = selector => p.locator(selector).first().click();
  const snap = name => p.screenshot({ path: 'test-results/' + name + '.png', animations: 'disabled' });
  await p.addInitScript(state => {
    if (localStorage.getItem('lianji.state.v1')) return;
    state.schedule.anchor = new Date().toLocaleDateString('sv-SE');
    localStorage.setItem('lianji.state.v1', JSON.stringify(state));
  }, require('./sample-state.json'));
  await p.goto((process.env.UI_URL || 'http://127.0.0.1:5187/') + '#/today');
  await p.waitForSelector('.home-page');
  await p.clock.install()
  const monitor=()=>p.evaluate(()=>{
    window.tones=[]
    const play=OscillatorNode.prototype.start
    OscillatorNode.prototype.start=function(t){window.tones.push([this.frequency.value,this.context.state]);return play.call(this,t)}
  })
  await monitor()
  const count=async n=>{await p.waitForTimeout(180);const tones=await p.evaluate(()=>window.tones);console.log(n,tones.length,tones.at(-1));assert.equal(tones.length,2*n)}
  const alert=async()=>await p.getByRole("dialog",{name:"休息结束"}).waitFor()
  await btn("开始训练");await btn("开始本组");await btn("结束本组");await btn("确认记录")
  await p.waitForSelector(".is-rest")
  await p.clock.setSystemTime(new Date(await p.evaluate(()=>Date.now()+151000)))
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
  await alert();await count(1);await snap("restDialog")
  await btn("再休息 30 秒");await p.waitForSelector(".is-rest")
  await p.clock.fastForward(31000);await alert();await count(2)
  await btn("开始下一组");await btn("结束本组")
  await p.fill("#workout-reps-input","5")
  await p.clock.fastForward(151000);await alert();await count(3)
  await btn("继续填写");assert.equal(await p.inputValue("#workout-reps-input"),"5")
  await btn("确认记录");await p.waitForSelector(".is-ready")
  await count(3);assert.equal(await p.locator(".sheet").count(),0)
  await btn("开始本组");await btn("结束本组");await btn("确认记录");await btn("跳过休息")
  await p.clock.fastForward(160000);await count(3)
  await click(".workout-exit");await btn("今日记录");await click(".set-check:not(.is-done)")
  await p.waitForSelector(".rest-timer");await p.clock.fastForward(155000);await alert();await count(4)
  await btn("再休息 30 秒");await p.clock.fastForward(31000);await alert();await count(5);await btn("知道了")
  await click(".bottom-nav-item:last-child");await btn("试听");await count(6)
  await click(".sound-switch");await snap("restSettings")
  await p.reload();await monitor();await p.waitForSelector(".sound-switch[aria-checked=false]")
  await click(".bottom-nav-item:first-child");await btn("继续训练")
  await btn("开始本组");await btn("结束本组");await btn("确认记录")
  await p.clock.fastForward(160000);await alert();await count(0);console.log("muted ok")
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: {width:390, height:844}, reducedMotion:'reduce' });
    page.setDefaultTimeout(5000);
    page.on('pageerror', err => { console.error(err); process.exitCode = 1; });
    await verifyAlerts(page);
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
