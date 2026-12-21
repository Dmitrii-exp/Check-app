import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import http from 'node:http';
const require=createRequire(import.meta.url);
let chromium;try{({chromium}=require('playwright'));}catch{({chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright'));}
const entries=new Map([['/',['index.html','text/html']],['/app/',['app/index.html','text/html']],['/assets/favicon.svg',['assets/favicon.svg','image/svg+xml']],['/assets/dashboard-sections-v1.webp',['assets/dashboard-sections-v1.webp','image/webp']]]);
const server=http.createServer(async(req,res)=>{
 try{const [file,type]=entries.get(new URL(req.url,'http://localhost').pathname)||[];if(!file){res.writeHead(404).end();return;}res.writeHead(200,{'content-type':type}).end(await readFile(file));}
 catch{res.writeHead(500).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port;
const shots=process.env.CHECK_LANDING_SHOTS;
if(shots)await mkdir(shots,{recursive:true});
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']});
 const context=await browser.newContext({colorScheme:'dark',reducedMotion:'reduce'});
 const page=await context.newPage();
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:width>1000?980:900});
  const [response]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('dashboard-sections-v1.webp')),page.goto(url)]);
  assert.equal(response.ok(),true);
  assert.equal(await page.locator('.work-tools>div').count(),6);
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'light');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width);
  const h=await page.locator('.hero h1').boundingBox(), f=await page.locator('.work-preview').boundingBox();
  assert.ok(width<=800 ? h.y+h.height<f.y : h.x+h.width<f.x, 'preview and title overlap at '+width);
  assert.ok(await page.locator('.work-tools>div').evaluateAll(tiles=>tiles.every(tile=>tile.scrollWidth<=tile.clientWidth)), 'tile text clipped at '+width);

  assert.equal(await page.locator('#register-hero').getAttribute('href'),'/app/#register');
  assert.equal(await page.getByRole('link',{name:'Войти',exact:true}).getAttribute('href'),'/app/');
  assert.equal(await page.getByRole('link',{name:'Скачать APK для Android'}).getAttribute('href'),'/downloads/Check-App.apk');
  assert.deepEqual((await page.locator('.price-card .amount').allTextContents()).map(x=>x.split('₽')[0].trim()),['0','490','990','1 790','2 990','4 990']);
  if(shots&&[390,1440].includes(width)){
   await page.screenshot({path:shots+'/Check-App-landing-'+width+'.png'});
   if(width===1440)await page.screenshot({path:shots+'/Check-App-landing-complete.png',fullPage:true});
  }
  await page.getByRole('link',{name:'Узнать возможности'}).click();
  assert.ok(page.url().endsWith('#features'));
 }
 await page.goto(url+'/#pricing');
 await page.evaluate(()=>localStorage.setItem('checkapp-auth-session','cached-demo-session'));
 await page.goto(url);
 await page.waitForURL(url+'/app/');
 await page.goto(url+'/#pricing');
 assert.ok(page.url().endsWith('#pricing'),'keep public deep links for signed-in visitors');
 assert.deepEqual(errors,[]);
 console.log('PASS: light landing, illustrations, layout at 320/390/768/1440, pricing, registration/APK routes and signed-in redirect');
}finally{if(browser)await browser.close();server.close();}
