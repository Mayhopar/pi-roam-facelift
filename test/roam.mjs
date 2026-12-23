import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { join, basename } from 'node:path';
import { withHost } from './host.mjs';
import { expected, assertTheme } from './tokens.mjs';
import { selectors, sizes, digest, validateInventory, rejectContradictions, samePlaces, rendered } from './inventory.mjs';

// Runs in Chromium. Store no text or IDs from the private account.
function observe({selectors,keys,scheme}) {
  const root=document.documentElement;
  if (root.hasAttribute('data-pi-roam-signed-out') || !document.querySelector('[data-coding-start] [data-message]').isContentEditable ||
      document.querySelector('[data-home-view], [data-coding-start-denied], [data-coding-start-login]')) throw Error('not coding start');
  const style=getComputedStyle(root);
  const tokens=Object.fromEntries(keys.map(k=>[k,style.getPropertyValue(k).trim()]));
  const sheets=[...document.styleSheets].filter(sheet=>[...sheet.cssRules].some(rule=>
    rule.style?.getPropertyValue('--semantic-color-background-canvas').trim()==='#fafaf8')).length;
  const canvas=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  function paint(...layers) {
    canvas.clearRect(0,0,1,1);
    for (const [color,alpha=1] of layers) {
      canvas.fillStyle=color; canvas.globalAlpha=alpha; canvas.fillRect(0,0,1,1);
    }
    return [...canvas.getImageData(0,0,1,1).data].slice(0,3);
  }
  function contrast(a,b) {
    const lum=rgb=>rgb.reduce((sum,c,i)=>{
      const x=c/255; return sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
    },.05);
    return Math.max(lum(a),lum(b))/Math.min(lum(a),lum(b));
  }
  function box(n) {
    if (!n) return null;
    const {x,y,width,height}=n.getBoundingClientRect();
    return {x,y,width,height,cx:x+width/2,cy:y+height/2};
  }
  const nodes=Object.fromEntries(Object.entries(selectors).map(([k,s])=>[k,document.querySelector(s)]));
  const entries=Object.entries(nodes).filter(([,n])=>n).sort(([,a],[,b])=>a.compareDocumentPosition(b)&2?1:-1);
  const layout={},controls={},logos={};
  for (const k in nodes) layout[k]=null;
  for (const [order,[k,n]] of entries.entries()) {
    const chain=[];
    for(let p=n.parentElement;p && p!==document.body;p=p.parentElement) chain.unshift(p);
    const parent=chain.map(p=>p.localName+':'+[...p.parentElement.children].indexOf(p)).join('/');
    const regions=entries.filter(([,a])=>a!==n && a.contains(n)).map(([key])=>key);
    const b=box(n),s=getComputedStyle(n);
    const visible=n.checkVisibility({opacityProperty:true,visibilityProperty:true}) && b.width>0 && b.height>0 &&
      b.x<innerWidth && b.y<innerHeight && b.x+b.width>0 && b.y+b.height>0;
    layout[k]={parent,regions,visible,order,count:document.querySelectorAll(selectors[k]).length};
    const layers=[...chain,n].map(a=>[getComputedStyle(a).backgroundColor]);
    const bg=paint(...layers),opacity=[...chain,n].reduce((v,a)=>v*Number(getComputedStyle(a).opacity),1);
    const ink=paint(...layers,[s.color,opacity]);
    const text=document.createTreeWalker(n,NodeFilter.SHOW_TEXT).nextNode();
    const range=document.createRange(); if(text) range.selectNodeContents(text);
    controls[k]={box:b,icon:box(n.querySelector('svg')),label:text?box(range):null,
      clipped:n.scrollWidth>n.clientWidth+1 || n.scrollHeight>n.clientHeight+1,
      color:s.color,bg,ink,opacity,ratio:contrast(ink,bg),family:s.fontFamily,size:s.fontSize,line:s.lineHeight,
      weight:s.fontWeight,radius:s.borderRadius,padding:s.padding};
    if (['pi','home','mark'].includes(k)) logos[k]={markup:n.outerHTML,width:b.width,height:b.height,
      fills:[...n.querySelectorAll('*')].map(a=>getComputedStyle(a).fill)};
  }
  return {route:'coding-start',scheme,sheets,tokens,layout,controls,logos};
}

function negatives(stock) {
  for(const edit of [o=>o.layout.model.regions=['title'],o=>o.layout.share.visible=false,
    o=>[o.controls.model,o.controls.figures]=[o.controls.figures,o.controls.model]]) {
    const fixture=structuredClone(stock);
    for (const k of ['share','figures']) {
      fixture.layout[k]={visible:true,regions:[]}; fixture.controls[k]={box:{x:100,y:400,cx:115,cy:410,width:30,height:20}};
    }
    const f=fixture.controls.footer.box;
    fixture.controls.figures.box={...f,x:f.x+f.width-30,cx:f.x+f.width-15,width:30};
    fixture.layout.figures.regions=['footer'];
    samePlaces(fixture,fixture);
    const moved=structuredClone(fixture); edit(moved); assert.throws(()=>samePlaces(fixture,moved),/same-places/);
  }
}
async function settle(page) {
  await page.locator(selectors.model).waitFor();
  await page.evaluate(async()=>{
    await document.fonts.ready;
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    await frame(); await frame();
    await Promise.allSettled(document.getAnimations().filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished));
    await frame();
  });
}
async function keyboard(page) {
  await page.locator(selectors.field).focus(); await page.keyboard.press('Tab'); await settle(page);
  return page.evaluate(()=>{
    const n=document.querySelector('[data-composer-attach]:focus-visible');
    if(!n) throw Error('Attach not keyboard focused');
    const s=getComputedStyle(n);
    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const stack=[]; for(let p=n.parentElement;p;p=p.parentElement)stack.unshift(getComputedStyle(p).backgroundColor);
    function rgb(...colors){
      for(const color of colors){ctx.fillStyle=color;ctx.fillRect(0,0,1,1)}
      return [...ctx.getImageData(0,0,1,1).data].slice(0,3);
    }
    const bg=rgb(...stack),ring=rgb(s.outlineColor);
    const lum=a=>a.reduce((v,c,i)=>v+[.2126,.7152,.0722][i]*(c<=10?c/3294.6:((c/255+.055)/1.055)**2.4),.05);
    return {bg,ring,style:s.outlineStyle,width:s.outlineWidth,ratio:Math.max(lum(bg),lum(ring))/Math.min(lum(bg),lum(ring)),
      expected:rgb(s.getPropertyValue('--semantic-color-focus-ring'))};
  });
}

const app='/?app=pi.coding.app';
async function preference(page,mode) {
  const origin=new URL(page.url()).origin;
  await page.goto(origin+app+'&modal=pi.chrome.me/preferences');
  const choice=page.locator('[data-preference-choice="pi.chrome.theme"]');
  await choice.click(); await page.getByText(mode[0].toUpperCase()+mode.slice(1),{exact:true}).click();
  await page.locator(mode==='system'?'html:not([data-color-scheme])':`html[data-color-scheme=${mode}]`).waitFor();
  await page.goto(origin+app); await settle(page);
}
const start=Date.now();
let dir='.pipeline-artifacts';
for(const part of ['facelift','replay']) {
  dir=join(dir,part); if(!fs.existsSync(dir))fs.mkdirSync(dir,{mode:0o700});
  assert.equal(fs.realpathSync(dir),join(process.cwd(),dir));
}
dir=fs.mkdtempSync(join(dir,'run-'));
const run=basename(dir),records=[],samples=[],errors=[];
console.log(dir);
const bases={},active={};
let stage='startup';
async function measure(page,device,scheme,state,phase) {
  const on=state.startsWith('on'),key=device+'-'+scheme;
  stage=`${key}-${state} ${phase}`;
  const args={selectors,scheme,keys:Object.keys(expected(scheme,device))};
  await page.mouse.move(1,1);
  await page.waitForFunction(({on,scheme,phase})=>{
    const root=document.documentElement;
    return root.getAttribute('data-color-scheme')===(phase==='forced'||phase==='reload-choice'?scheme:null) &&
      getComputedStyle(root).getPropertyValue('--semantic-font-family-ui').includes('ui-sans-serif')===on;
  },{on,scheme,phase});
  await settle(page);
  if(on)await assertTheme(page,scheme,device);
  const o=await page.evaluate(observe,args);
  assert.equal(await page.evaluate(()=>devicePixelRatio),1);
  assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight]),sizes[device]);
  assert.equal(o.sheets,Number(on),'sheet count');
  const capture=phase==='forced' && ['stock','on'].includes(state);
  let png;
  if(capture) {
    // The host derives a display name from the OS. Redact only the account label.
    png=await page.screenshot({animations:'disabled',mask:[page.locator('[data-account] > span')],maskColor:'#888888'});
  }
  o.focus=await keyboard(page);
  rendered(o,device,on);
  if(device==='phone') {
    await page.locator(selectors.open).click();await page.locator(selectors.pi).waitFor();await settle(page);
    o.drawer=await page.evaluate(observe,args); rendered(o.drawer,device,on,true);
    await page.keyboard.press('Escape');await page.locator(selectors.pi).waitFor({state:'hidden'});
  }
  if(capture) {
    const path=`${key}-${state}.png`; fs.writeFileSync(join(dir,path),png,{flag:'wx'});
    const [width,height]=sizes[device];
    records.push({run,device,scheme,state,path,width,height,sha256:digest(png),observations:o});
    if(!on){bases[key]=o; negatives(o)} else active[key]=o;
  } else samples.push({device,scheme,state,phase,observations:o});
  const stock=bases[key];
  samePlaces(stock,o); if(o.drawer)samePlaces(stock.drawer,o.drawer);
  if(on){
    assert.notDeepEqual(stock.controls.title.bg,o.controls.title.bg);
    assert.notEqual(stock.controls.field.family,o.controls.field.family);
  }
  const ref=on?active[key]:stock;
  assert.deepEqual(o.tokens,ref.tokens,'map');
  for (const k in ref.controls) {
    assert.deepEqual(o.controls[k],ref.controls[k],k+' restoration');
    if(o.drawer)assert.deepEqual(o.drawer.controls[k],ref.drawer.controls[k],k+' drawer restoration');
  }
  assert.deepEqual(o.focus,ref.focus,'focus');
  assert(!errors.length,'browser error');
  console.log(stage,'PASS',o.sheets,'sheet(s), focus',o.focus.ratio.toFixed(3));
}
async function replay(host,pages) {
  for(const p of Object.values(pages)) {
    p.on('pageerror',e=>errors.push(e.name)); p.on('crash',()=>errors.push('crash'));
    p.on('console',m=>{if(m.type()==='error')errors.push('console')});
  }
  const id='local.facelift';
  const documents=new Map();
  for(const state of ['stock','on','off','on2','off2']) {
    stage='CLI '+state;
    const on=state.startsWith('on');
    if(state==='on')await host.addPlugin();
    else if(state!=='stock') {
      await host.cli('plugin',on?'on':'off',id,'--only'); await host.cli('apply');
    }
    const rows=JSON.parse(await host.cli('plugin','list','--json')).plugins.filter(x=>x.name===id);
    assert.equal(rows.length,state==='stock'?0:1);
    if(rows.length){assert.equal(rows[0].state,on?'loaded':'off');assert.equal(rows[0].switch.on,on)}
    const order=state.endsWith('2')?['dark','light']:['light','dark'];
    for(const [device,p] of Object.entries(pages)) {
      stage=`${device} ${state}`;
      if(state!=='stock') {
        const doc=documents.get(p);
        assert(await doc.evaluate(d=>d===document),'unexpected navigation during switch');
        await doc.dispose();
        if(state==='on')await assertTheme(p,'light',device);
      }
      if(!['stock','on'].includes(state)) {
        // Both contexts are parked on System; no navigation between CLI and these samples.
        for(const scheme of order){await p.emulateMedia({colorScheme:scheme});await measure(p,device,scheme,state,'hot')}
        await p.reload();await measure(p,device,order[1],state,'reload');
      }
      for(const scheme of order){
        stage=`${device} ${state} choose ${scheme}`;
        await p.emulateMedia({colorScheme:scheme==='dark'?'light':'dark'});
        await preference(p,scheme);await measure(p,device,scheme,state,'forced');
      }
      if(on){await p.reload();await measure(p,device,order[1],state,'reload-choice')}
      await preference(p,'system');
      for(const scheme of [...order,order[0]]){
        await p.emulateMedia({colorScheme:scheme});await measure(p,device,scheme,state,'system');
      }
      documents.set(p,await p.evaluateHandle(()=>document));
    }
  }
  stage='inventory';
  fs.writeFileSync(join(dir,'records.json'),JSON.stringify(records));
  fs.writeFileSync(join(dir,'samples.json'),JSON.stringify(samples));
  await validateInventory(dir,JSON.parse(fs.readFileSync(join(dir,'records.json'))),pages.desktop);
  rejectContradictions(records);
  // Review 2: swap real PNG payloads and their matching digests, not just filenames.
  const scratch=fs.mkdtempSync(join(dir,'negative-'));
  try {
    const swapped=structuredClone(records);
    for(const row of swapped) {
      row.run=basename(scratch);
      const source=row.device==='desktop' && row.state==='stock'
        ? records.find(r=>r.device===row.device && r.state===row.state && r.scheme!==row.scheme) : row;
      row.sha256=source.sha256;
      fs.copyFileSync(join(dir,source.path),join(scratch,row.path));
    }
    await assert.rejects(validateInventory(scratch,swapped,pages.desktop),/PNG canvas mismatch/);
  } finally { fs.rmSync(scratch,{recursive:true}); }
  assert(!errors.length);
}
await withHost(host=>host.withPage('desktop','dark',desktop=>host.withPage('phone','dark',async phone=>{
  try {await replay(host,{desktop,phone})} catch(e){
    console.error(stage,errors,e.name,e.stack.match(/(?:roam|inventory|tokens)\.mjs:\d+/g));
    if(e.code==='ERR_ASSERTION')console.error(e.message.slice(0,800),JSON.stringify(e.actual)?.slice(0,500));
    throw e;
  }
})));
console.log('stock-on-off, mode-reversal, rendered-controls, same-places, paired-inventory PASS',(Date.now()-start)/1000,'s');
