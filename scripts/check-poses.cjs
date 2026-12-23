const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const {preview}=await import('vite');const server=await preview({preview:{port:4218,strictPort:true,host:'127.0.0.1'}});
try {
const p=await b.newPage({viewport:{width:390,height:844}});
p.on('pageerror',e=>{console.error(e);process.exitCode=1});
p.setDefaultTimeout(10000);
const go=async r=>{await p.goto('http://127.0.0.1:4218/#/'+r);await p.waitForSelector('h1')};
const snap=async name=>{await p.waitForTimeout(500);await p.screenshot({path:'test-results/'+name+'.png'});};
const click=async s=>p.locator(s).first().click(),btn=async name=>p.getByRole('button',{name,exact:true}).first().click(),log=async()=>console.log(await p.locator('body').innerText());
await go('today');
const assert=require('node:assert/strict')
const seen=[]
p.on('request',r=>{if(r.url().includes('/poses/'))seen.push(r.url())})
const open=()=>btn('动作库')
const rows=p.locator('.picker-item')
const body=p.locator('.sheet-body')
const search=q=>p.fill('input[type=search]',q)
const wait=()=>p.waitForSelector('.picker-more')
const check=async n=>{
 while(await rows.count()<n){
 const before=await rows.count()
 await body.evaluate(el=>el.scrollTop=el.scrollHeight)
 await p.waitForFunction(n=>document.querySelectorAll('.picker-item').length>n,before)
 }
 const ids=await rows.evaluateAll(items=>items.map(item=>item.dataset.exerciseId))
 assert.equal(new Set(ids).size,n)
 assert.equal(ids.length,n)
 console.log(await p.innerText('.picker-hint'))
}
await p.waitForFunction(()=>navigator.serviceWorker.controller !== null)
await open();await wait();await p.waitForFunction(()=>document.querySelector('.picker-hint')?.textContent.includes('2,065'))
await snap('library-new')
assert.equal(await rows.count(),50)
assert.ok(!seen.some(x=>!x.includes('/thumb/')))
await p.selectOption('[aria-label=筛选部位]','chest')
await p.selectOption('[aria-label=筛选器械]','固定器械')
await search('器械坐姿推胸')
assert.equal(await rows.count(),1)
await click('.picker-item')
const src=await p.locator('.animated-pose img').getAttribute('src')
assert.ok(src.endsWith('/machine-chest-press.webp'))
await p.locator('.animated-pose img').evaluate(el=>el.decode())
await snap('press-new')
await btn('停止演示');await btn('播放演示');await btn('关闭')
assert.equal(await p.inputValue('input[type=search]'),'器械坐姿推胸')
await search('');await p.selectOption('[aria-label=筛选器械]','');await p.selectOption('[aria-label=筛选部位]','')
await click('.picker-images-toggle');await check(1163)
await body.evaluate(el=>el.scrollTop=el.scrollHeight)
await rows.last().click();await p.waitForSelector('.guide-steps');await btn('关闭')
await p.waitForSelector('.picker-end')
assert.ok(await body.evaluate(el=>el.scrollTop>10000))
await click('.picker-images-toggle');await check(2065)
await btn('关闭')
await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
await p.reload();await p.waitForSelector('.home-page')

const cached = name => p.evaluate(async name=>!!(await caches.match(new URL('./poses/'+name+'.webp', location.href))), name)
assert.ok(await cached('machine-chest-press'))
assert.ok(!await cached('elliptical'))
await server.close();assert.equal(server.httpServer.listening,false)
await p.reload();await open();await wait();await search('器械坐姿推胸');await click('.picker-item')
await p.waitForSelector('.guide-steps')
await p.locator('.animated-pose img').evaluate(el=>el.decode())
await btn('关闭');await search('椭圆机步行');await click('.picker-item');await p.waitForSelector('.guide-steps');await p.waitForSelector('.pose-unavailable',{timeout:14000})
await snap('offline-open')
console.log('offline cached + fallback OK')

}finally{await b.close();if(server.httpServer.listening)await server.close()}
})()
