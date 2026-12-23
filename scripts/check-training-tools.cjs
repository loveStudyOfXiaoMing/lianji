const assert = require('node:assert/strict')
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
async function run(browser,width){
 const p=await browser.newPage({viewport:{width,height:width===320?568:844},isMobile:true,hasTouch:true})
 p.setDefaultTimeout(12000)
 const btn=name=>p.getByRole('button',{name,exact:true}).first().click()
 const snap=async stage=>{await p.waitForTimeout(350);await p.screenshot({path:'test-results/tools-'+width+'-'+stage+'.png'})}
 const sample=structuredClone(require('./sample-state.json'))
 sample.sessions=[{date:'2025-01-02',id:'previous',name:'胸',createdAt:1,updatedAt:2,completedAt:2,exercises:[
 {id:'prev',name:'平板卧推',area:'chest',sets:[9,8,8,7].map((reps,i)=>({id:'a'+i,weight:65-i,reps,done:true}))}]}]
 await p.addInitScript(s=>{
  if(localStorage.getItem('lianji.state.v1'))return
  s.schedule.anchor=new Date().toLocaleDateString('sv-SE')
  localStorage.setItem('lianji.state.v1',JSON.stringify(s))
 },sample)
 await p.goto((process.env.UI_URL||'http://127.0.0.1:5187/')+'#/today')
 await btn('开始训练')
 await p.waitForSelector('.training-history')
 await snap('ready')
 assert.match(await p.innerText('.training-history'),/65×9/)
 await p.click('.training-history')
 await p.getByText('2025-01-02',{exact:true}).waitFor()
 await p.keyboard.press('Escape')
 await btn('热身计算')
 await snap('calc')
 await btn('使用热身计划')
 await p.reload()
 for(const weight of [25,40,52.5]){
  await btn('开始热身');await btn('结束本组')
  assert.equal(await p.inputValue('#workout-weight-input'),String(weight))
  await btn('确认热身记录');await btn('跳过休息')
 }
 await btn('开始本组');await btn('结束本组')
 assert.equal(await p.inputValue('#workout-weight-input'),'65')
 assert.equal(await p.inputValue('#workout-reps-input'),'9')
 await btn('确认记录');await btn('跳过休息')
 await btn('换动作');await p.waitForSelector('.training-choice')
 await snap('swap')
 await p.getByLabel('搜索替代动作').fill('哑铃卧推')
 await p.locator('.training-choice').filter({hasText:/^哑铃卧推/}).first().click()
 await p.waitForSelector('.workout-demo h1:text-is("哑铃卧推")')
 await p.reload();await p.waitForSelector('.workout-demo h1:text-is("哑铃卧推")')
 const s=await p.evaluate(()=>JSON.parse(localStorage.getItem('lianji.state.v1')))
 const [first,next]=s.sessions.find(s=>s.id!=='previous').exercises
 assert.equal(first.warmups.length,3);assert.equal(first.sets.length,1);assert.equal(first.sets[0].done,true)
 assert.equal(next.sets.length,3);assert.equal(next.sets[0].weight,null)
 assert.equal(s.routines[0].exercises[0].name,'杠铃卧推')
 await p.close();console.log(width,'training tools OK')
}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
 try{for(const width of [390,320])await run(browser,width)}finally{await browser.close()}
})()
