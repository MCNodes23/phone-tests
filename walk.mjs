// Uses the site as a visitor on a simulated phone would. Photographs every screen and lists what is wrong.
// It never asks for a login code, never claims a book, and marks itself as already counted so visitor numbers stay true.
import {writeFileSync} from 'node:fs';
import {remote} from 'webdriverio';
const SITE='https://zarshbooks.com',IOS=process.env.PLATFORM==='ios';
const problems=[];let shots=0;
const phone=await remote({hostname:'127.0.0.1',port:4723,logLevel:'warn',connectionRetryTimeout:900000,capabilities:IOS
 ?{platformName:'iOS',browserName:'Safari','appium:automationName':'XCUITest','appium:deviceName':process.env.DEVICE,'appium:platformVersion':process.env.OS,'appium:nativeWebTap':true,'appium:wdaLaunchTimeout':600000,'appium:simulatorStartupTimeout':400000,'appium:newCommandTimeout':300}
 :{platformName:'Android',browserName:'Chrome','wdio:enforceWebDriverClassic':true,'appium:noReset':true,'appium:automationName':'UiAutomator2','appium:nativeWebScreenshot':true,'appium:chromeOptions':{args:['--disable-fre','--no-first-run','--no-default-browser-check']},'appium:uiautomator2ServerInstallTimeout':180000,'appium:adbExecTimeout':180000,'appium:newCommandTimeout':300}});
const wait=ms=>new Promise(done=>setTimeout(done,ms));
const shot=async name=>writeFileSync(`out/${String(++shots).padStart(2,'0')}-${name}.png`,await phone.takeScreenshot(),'base64');
const check=async where=>{
 const bad=await phone.execute(()=>{
  const list=[],seen=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
  if(document.documentElement.scrollWidth>innerWidth+1)list.push(`page is ${document.documentElement.scrollWidth} wide on a ${innerWidth} screen`);
  for(const img of document.images)if(seen(img)&&img.getBoundingClientRect().top<innerHeight&&img.getBoundingClientRect().bottom>0&&!(img.complete&&img.naturalWidth))list.push(`picture not loaded: ${img.src.split('/').pop()}`);
  for(const e of document.querySelectorAll('a,button'))if(seen(e)&&getComputedStyle(e).overflow!=='visible'){const words=document.createRange(),box=e.getBoundingClientRect();words.selectNodeContents(e);if([...words.getClientRects()].some(r=>r.width>1&&(r.right>box.right+1||r.left<box.left-1)))list.push(`text cut off: ${e.textContent.slice(0,40)}`);}
  return list;
 });
 bad.forEach(text=>{problems.push(`${where}: ${text}`);});
};
const open=async path=>{
 await phone.url(SITE+path);
 await phone.execute(()=>{sessionStorage.setItem('zb-counted','1');});
 await wait(2500);
};
const step=async(name,run)=>{
 try{await run();console.log('ok',name);}
 catch(error){problems.push(`${name}: ${String(error.message).split('\n')[0]}`);await shot(`failed-${name}`).catch(()=>{});}
};
// A direct link has to land on its own part of the page, not at the top.
const landed=async(where,id)=>{
 const look=()=>phone.execute(id=>{const e=document.getElementById(id);return {top:e?Math.round(e.getBoundingClientRect().top):null,scrollY:Math.round(scrollY),tall:document.documentElement.scrollHeight,innerHeight,type:performance.getEntriesByType('navigation')[0]?.type,path:location.pathname,back:history.scrollRestoration,at:document.activeElement?.id};},id);
 const first=await look();if(first.top!==null&&Math.abs(first.top)<150)return;
 const instant=await phone.execute(id=>{document.getElementById(id)?.scrollIntoView({behavior:'instant'});return Math.round(scrollY);},id);
 await wait(1500);console.log(where,'landed',JSON.stringify({first,instant,later:await look()}));
 problems.push(`${where}: a direct link opened in the wrong place, ${JSON.stringify(first)}`);
};
const down=async(name,most=14)=>{
 for(let i=1;i<=most;i++){
  const more=await phone.execute(()=>{const from=scrollY;scrollBy({top:innerHeight*.8,behavior:'instant'});return scrollY>from+4;});
  if(!more)break;
  await wait(1100);await shot(`${name}-${i}`);await check(`${name} ${i}`);
 }
};
// A borrowed Mac can be very slow at first, so the first visit gets several tries. It sets the counted flag; the reload below starts clean.
await phone.setTimeout({script:120000,pageLoad:180000});
for(let left=5;;left--){try{await open('/');break;}catch(error){if(!left)throw error;console.log('not ready',String(error.message).split('\n')[0]);await wait(20000);}}
if(!IOS){ // Chrome's own question about notifications covers the page on Android 13
 await wait(6000);const web=await phone.getContext();await phone.switchContext('NATIVE_APP');
 const no=await phone.$('//*[@text="No thanks"]');if(await no.isExisting()){await no.click();console.log('closed the Chrome question');}
 await phone.switchContext(web);
}
await step('front',async()=>{await open('/');await wait(7000);await shot('front');
 const about=await phone.execute(()=>({agent:navigator.userAgent,screen:`${innerWidth}x${innerHeight}`,book3d:!!document.querySelector('.is-deep')}));
 console.log(JSON.stringify(about));writeFileSync('out/phone.json',JSON.stringify(about,null,1));
 await down('front');await check('front');});
await step('menu',async()=>{await open('/');await (await phone.$('.menu-button')).click();await wait(900);await shot('menu');});
await step('quiz',async()=>{await open('/quiz');await shot('quiz');await landed('quiz','quiz');const answer=async()=>{await phone.execute(()=>scrollBy({top:document.querySelector('.option').getBoundingClientRect().top-innerHeight*.3,behavior:'instant'}));await wait(800);await (await phone.$$('.option')[0]).click();await wait(1200);return phone.execute(()=>!!document.querySelector('.option.right,.option.wrong'));};
 // Safari's own tip bubble covers the lower half of the screen, so the answers are scrolled above it first.
 if(!await answer()&&!await answer())throw new Error('a tap on an answer did nothing');
 await shot('quiz-answer');await check('quiz');});
await step('books',async()=>{await open('/books');await wait(1500);await shot('books');await landed('books','books');await check('books');});
await step('menu-link',async()=>{await open('/');await (await phone.$('.menu-button')).click();await wait(900);
 await phone.execute(()=>[...document.querySelectorAll('a[href="/quiz"]')].find(a=>a.offsetWidth).click());await wait(2500);await shot('menu-link');await landed('menu link','quiz');});
await step('book-page',async()=>{const path=await phone.execute(()=>document.querySelector('.collection li a').getAttribute('href'));await open(path);await shot('book-page');await down('book-page',6);await check('book page');});
await step('chapter-one',async()=>{await open('/read/ai-from-zero');await wait(3000);await shot('reader-cover');
 await (await phone.$('button[aria-label="Contents"]')).click();await wait(700);await shot('reader-contents');
 await (await phone.$('button*=Your first useful hour')).click();await wait(3000);await shot('reader-page-7');await check('reader');
 const at=()=>phone.execute(()=>document.querySelector('.track-place').textContent),before=await at();
 await (await phone.$('button[aria-label="Next page"]')).click();await wait(1500);await shot('reader-next');
 if(await at()===before)throw new Error('the next page button did nothing');});
await step('free-copy',async()=>{await open('/?free');await wait(1500);await shot('free-copy');
 const email=await phone.$('.overlay input[type=email]');
 if(!await email.isExisting()){const other=await (await phone.$('.overlay')).$('button=Use my email instead');await other.click();await wait(700);}
 await (await phone.$('.overlay input[type=email]')).click();await wait(1800);await shot('free-copy-keyboard');await check('free copy');});
await step('small-print',async()=>{await open('/privacy');await shot('privacy');await check('privacy');await open('/nosuch');await shot('lost');await check('lost page');});
await step('sideways',async()=>{await open('/');await phone.setOrientation('LANDSCAPE');await wait(5000);await shot('sideways');await check('sideways');
 const words=await phone.execute(()=>{const copy=document.querySelector('.hero .beat-copy');if(!copy)return null;const box=copy.getBoundingClientRect();return {opacity:+getComputedStyle(copy).opacity,top:box.top,height:box.height,scrollY,innerHeight,seen:visualViewport.height,above:visualViewport.offsetTop};});
 console.log('sideways',JSON.stringify(words));if(words&&words.opacity<.95)problems.push(`sideways: the headline is washed out ${JSON.stringify(words)}`);
 await phone.setOrientation('PORTRAIT');await wait(1000);});
await phone.deleteSession().catch(()=>{});
writeFileSync('out/problems.txt',problems.join('\n')||'none');
console.log(problems.length?`PROBLEMS\n${problems.join('\n')}`:'no problems found');
process.exitCode=problems.length?1:0;
