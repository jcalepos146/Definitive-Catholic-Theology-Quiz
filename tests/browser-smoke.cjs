const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const root = path.resolve(__dirname,'..');
const publicFiles = new Set(['index.html','portraits.js','GOURGEOUS LOGO.png']);
const server = http.createServer((req,res)=>{
  let name;
  try { name = decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1)) || 'index.html'; }
  catch {res.writeHead(400);res.end();return;}
  if(!publicFiles.has(name)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type', name.endsWith('.html')?'text/html;charset=utf-8':name.endsWith('.js')?'text/javascript':'image/png');
  fs.createReadStream(path.join(root,name)).pipe(res);
});
async function main() {
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'});
  let errors=[];
  async function makePage(width,height){
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    page.on('pageerror',e=>errors.push(String(e)));
    await page.route('**/*',r=>r.request().url().startsWith(base) ? r.continue() : r.abort());
    page.on('dialog',d=>d.accept());
    return page;
  }
  async function fits(page){
    const metrics = await page.evaluate(()=>{
      const width=window.innerWidth;
      return {width,scrollWidth:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.right>width+2||r.left<-2)&&!e.closest('.timeline-container,.category-nav')}).slice(0,20).map(e=>[e.tagName,e.id,typeof e.className==='string'?e.className:'svg',Math.round(e.getBoundingClientRect().right)])};
    });
    assert.ok(metrics.scrollWidth<=metrics.width+1,'horizontal overflow '+JSON.stringify(metrics));
  }
  try {
    const page=await makePage(1440,960);
    await page.goto(base);
    await page.getByText('Choose your depth',{exact:true}).first().click();
    await page.locator('label.length-option').filter({hasText:'Essential'}).click();
    await page.getByRole('button',{name:'Begin assessment'}).click();
    assert.equal(await page.locator('#question-nav button').count(),30);
    await page.locator('#options label').first().click();
    assert.equal(await page.locator('#options input:checked').count(),1);
    const radio=page.locator('#options input').first();
    await radio.focus(); await page.keyboard.press('ArrowDown');
    assert.equal(await page.locator('#options input:checked').getAttribute('value'),'1');
    await page.getByRole('button',{name:'Flag for review'}).click();
    await page.getByRole('button',{name:'Next unanswered'}).click();
    await page.getByRole('button',{name:'I don’t know / no settled position'}).click();
    await page.reload();
    await page.getByRole('button',{name:'Resume',exact:true}).click();
    assert.match(await page.locator('#navigator-summary').textContent(),/1 flagged/);
    assert.equal(await page.locator('#idk-btn').getAttribute('aria-pressed'),'true');
    await page.locator('#quiz-navigator summary').click();
    await page.locator('#question-nav button').last().click();
    await page.getByRole('button',{name:'View profile'}).click();
    assert.match(await page.locator('#top-match-container').textContent(),/No supported family match yet/);
    assert.equal(await page.locator('.doctrine-axis-card').count(),12);
    await page.getByRole('button',{name:'Review or change answers'}).click();
    assert.equal(await page.locator('#quiz-screen').isVisible(),true);
    // Exercise all rendering paths with a complete sample and ensure real photos are loaded after the defer script.
    await page.evaluate(()=>{answers=selectedQuestions.map(()=>0);intensities=answers.map(()=>1);showResults()});
    assert.match(await page.locator('#coverage-content').textContent(),/30 \/ 30/);
    assert.equal(await page.locator('.doctrine-axis-card').count(),12);
    await page.getByRole('button',{name:'Challenge a friend'}).click();
    const link=await page.getByRole('textbox',{name:'Challenge link'}).inputValue();
    assert.match(link,/#challenge=/);
    await fits(page);
    const mobile=await makePage(375,812);
    await mobile.goto(link);
    await mobile.getByRole('button',{name:'Begin shared assessment'}).click();
    await fits(mobile);
    await mobile.evaluate(()=>{answers=selectedQuestions.map(()=>0);intensities=answers.map(()=>1);showResults()});
    assert.match(await mobile.locator('#challenge-comparison').textContent(),/100%/);
    await fits(mobile);
    await mobile.locator('.results-explore summary').click();
    await fits(mobile);
    assert.deepEqual(errors,[]);
    console.log('Desktop and mobile browser smoke passed');
  } finally {await browser.close();server.close();}
}
main().catch(e=>{console.error(e);server.close();process.exitCode=1;});
