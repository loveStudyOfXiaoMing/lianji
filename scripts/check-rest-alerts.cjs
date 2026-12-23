// Run against a local preview with the same Playwright environment as check-ui.cjs.
const {chromium, webkit, devices} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

async function verifyAlerts(p) {
  const btn = name => p.getByRole('button', { name, exact: true }).first().click();
  const click = selector => p.locator(selector).first().click();
  const snap = name => p.screenshot({ path: 'test-results/' + name + '.png', animations: 'disabled', scale:'css' });
  await p.addInitScript(state => {
    window.locks = 0
    Object.defineProperty(navigator, 'wakeLock', {value:{request:async()=>{
      window.locks++
      return {released:false,async release(){if(!this.released)window.locks--;this.released=true}}
    }}})
    if (localStorage.getItem('lianji.state.v1')) return;
    state.settings.restKeepAwake = true
    state.schedule.anchor = new Date().toLocaleDateString('sv-SE');
    localStorage.setItem('lianji.state.v1', JSON.stringify(state));
  }, require('./sample-state.json'));
  await p.goto((process.env.UI_URL || 'http://127.0.0.1:5187/') + '#/today');
  await p.waitForSelector('.home-page');
  await p.clock.install()
  const monitor=()=>p.evaluate(forceFallback=>{
    window.tones=[]
    window.rings=[]
    const media=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(){
      if(this.src.includes('/rest-') || this.src.includes('/rest.wav')){
        if(forceFallback)return Promise.reject(new Error('simulated rejection'))
        window.rings.push({player:this,loop:this.loop})
      }
      return media.call(this)
    }
    if (!window.OscillatorNode) return
    const play=OscillatorNode.prototype.start
    OscillatorNode.prototype.start=function(t){window.tones.push([this.frequency.value,this.context.state]);return play.call(this,t)}
  }, process.env.FALLBACK==='1')
  const silent=async()=>{
    assert.ok(await p.evaluate(()=>window.rings.every(r=>r.player.paused&&!r.player.loop)))
    const before=await p.evaluate(()=>window.tones.length)
    await p.clock.fastForward(2500)
    assert.equal(await p.evaluate(()=>window.tones.length),before)
  }
  let repeats=0
  await monitor()
  const count=async n=>{
    await p.waitForTimeout(180)
    const played=await p.evaluate(()=>window.rings.map(r=>r.loop))
    const tones=await p.evaluate(()=>window.tones.length)
    assert.equal(tones/2+played.length,n+(n?repeats:0))
    if(played.length)assert.equal(played.at(-1),n!==7)
  }
  const alert=async()=>await p.getByRole("dialog",{name:"休息结束"}).waitFor()
  await btn("开始训练");await btn("开始本组");await btn("结束本组");await btn("确认记录")
  await p.waitForSelector(".is-rest")
  await p.waitForFunction(()=>window.locks===1)
  if(process.env.FOREGROUND==='1'){
    await p.clock.fastForward(151000)
  } else {
  await p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true})
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await p.clock.setSystemTime(new Date(await p.evaluate(()=>Date.now()+151000)))
  await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
  await p.waitForSelector('.is-ready')
  await count(0)
  assert.equal(await p.locator('dialog[open]').count(),0)
  await p.evaluate(()=>{
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  }
  await alert();await count(1);await snap("restDialog")
  if(process.env.FALLBACK==='1'){
    await p.clock.fastForward(2100);repeats++
    await count(1)
  }else{
    let last=0,wrapped=false
    for(let i=0;i<32;i++){
      const pos=await p.evaluate(()=>window.rings[0].player.currentTime)
      if(last>1 && pos<last){wrapped=true;break}
      last=pos;await p.waitForTimeout(100)
    }
    assert.ok(wrapped,'Audio should loop past the first chime')
  }
  assert.equal(await p.evaluate(()=>window.locks),0)
  await btn("再休息 30 秒");await p.waitForSelector(".is-rest")
  await silent()
  await p.clock.fastForward(31000);await alert();await count(2)
  await btn("开始下一组");await silent();await btn("结束本组")
  await p.fill("#workout-reps-input","5")
  await p.clock.fastForward(151000);await alert();await count(3)
  await btn("继续填写");await silent();assert.equal(await p.inputValue("#workout-reps-input"),"5")
  await btn("确认记录");await p.waitForSelector(".is-ready")
  await count(3);assert.equal(await p.locator(".sheet").count(),0)
  await btn("开始本组");await btn("结束本组");await btn("确认记录");await btn("跳过休息")
  await p.clock.fastForward(160000);await count(3)
  await click(".workout-exit");await btn("今日记录");await click(".set-check:not(.is-done)")
  await p.waitForSelector(".rest-timer");await p.clock.fastForward(155000);await alert();await count(4)
  await btn("再休息 30 秒");await p.clock.fastForward(31000);await alert();await count(5);await btn("知道了")
  await silent()
  await click(".set-check:not(.is-done)");await p.waitForSelector(".rest-timer")
  await p.clock.fastForward(155000);await alert();await count(6)
  await p.locator('.rest-popup-close').click();await silent()
  await click(".bottom-nav-item:last-child");await btn("试听");await count(7)
  await click(".sound-switch");await snap("restSettings")
  await p.reload();await monitor();await p.waitForSelector(".sound-switch[aria-checked=false]")
  await click(".bottom-nav-item:first-child");await btn("继续训练")
  await btn("开始本组");await btn("结束本组");await btn("确认记录")
  await p.clock.fastForward(160000);await alert();await count(0);console.log("muted ok")
  await p.reload();await alert();await btn('关闭')
  await p.reload();await p.waitForSelector('.is-ready')
  assert.equal(await p.locator('dialog[open]').count(),0)
}

(async () => {
  const iphone = process.env.TEST_WEBKIT === '1';
  const browser = iphone ? await webkit.launch() : await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ ...(iphone ? devices['iPhone 13'] : {}), viewport: {width:390, height:844}, reducedMotion:'reduce' });
    page.setDefaultTimeout(15000);
    page.on('pageerror', err => { console.error(err); process.exitCode = 1; });
    await verifyAlerts(page);
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
