import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {read,host,isolated,groups,palette,expected,metrics,viewedSteps,corrections,assertTheme,mix} from './tokens.mjs';

async function browserCheck(run) {
  await isolated(async env=>{
    // Playwright itself allocates scratch files in the launcher's TMPDIR.
    assert(process.env.TMPDIR?.startsWith(process.cwd()+'/'));
    const {chromium} = await import(pathToFileURL(process.env.FACELIFT_PW));
    const browser = await chromium.launchPersistentContext(join(env.HOME,'profile'),{
      headless:true, env, executablePath:process.env.FACELIFT_CHROME, offline:true, timeout:20000,
    });
    try {
      console.log('Pi Roam 1.10.0 / Chromium', browser.browser().version());
      const page = await browser.newPage();
      page.setDefaultTimeout(5000);
      await run(page);
    } finally { await browser.close(); }
  });
}

// Paint from the bottom up, letting Chromium handle gamut mapping, rounding and alpha.
function measure({ref, groups, paths, viewed}) {
  const canvas = document.createElement('canvas');
  canvas.width=canvas.height=1;
  const ctx=canvas.getContext('2d',{willReadFrequently:true,colorSpace:'srgb'});
  function luminance(stack) {
    ctx.clearRect(0,0,1,1);
    for (const value of stack) {
      if (!CSS.supports('color',value)) throw Error(value);
      ctx.fillStyle=value;
      ctx.fillRect(0,0,1,1);
    }
    const [r,g,b,a]=ctx.getImageData(0,0,1,1).data;
    if (a!==255) throw Error('missing base');
    const linear = x=> x<=0.04045 ? x/12.92 : ((x+0.055)/1.055)**2.4;
    return .2126*linear(r/255)+.7152*linear(g/255)+.0722*linear(b/255);
  }
  const focus=[['background'],['card'],['secondary']];
  const surfaces=[...focus];
  for (const base of ['background','card']) surfaces.push([base,'fill-hover'],[base,'fill-selected']);
  const washes=[[],['fill-hover'],['fill-selected']];
  const noticeBases=['secondary','secondary-negative','secondary-warning'];
  const ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  const result={};
  for (const [name,{kind,source}] of Object.entries(groups)) {
    if (!kind) continue;
    const status=name.replace(/Secondary$/,'');
    const base=['positive','negative','warning'].includes(status)?'secondary-'+status:'secondary';
    const own=base==='secondary' ? ['secondary','accent','tertiary-active'] : [base,base+'-hover',base+'-active'];
    const backgrounds = kind==='focus' ? focus : kind==='button' ? [['background'],['card']]
      : kind==='secondary'||kind==='notice' ? own.map(k=>[k]) : [...surfaces];
    if (kind==='notice') for(const wash of washes) {
      backgrounds.push([base,...wash],[base,'activity',...wash]);
    }
    if (kind==='detail') for(const k of noticeBases) backgrounds.push([k],[k,'activity']);
    const pairs = backgrounds.map(keys=>{
      const stack=keys.map(k=>ref[k]);
      return {stack,base:luminance(stack),name:keys.join('+')};
    });
    // Include all 256 mask levels in the nearest-step search. Identical
    // sRGB pixels have identical paint under the same action foreground.
    const sweep=new Map();
    if (kind==='notice'||kind==='detail') {
      for(let i=0;i<=255;i++) {
        const overlay=`color-mix(in srgb, ${ref.activity} ${100*i/255}%, transparent)`;
        for(const k of kind==='detail'?noticeBases:[base]) for(const wash of kind==='detail'?[[]]:washes) {
          const stack=[ref[k],overlay,...wash.map(k=>ref[k])];
          sweep.set(luminance(stack),stack);
        }
      }
    }
    function ratios(value) {
      const ratios=Object.fromEntries(pairs.map(({stack,base,name})=>{
        const paint=luminance([...stack,value]);
        const ink=kind==='button'?luminance([...stack,value,ref['primary-foreground']]):base;
        return [name,ratio(ink,paint)];
      }));
      if (sweep.size) ratios.sweep=Math.min(...Array.from(sweep,([bg,stack])=>ratio(bg,luminance([...stack,value]))));
      return ratios;
    }
    const minimum = values=>Math.min(...Object.values(values));
    const limit=kind==='focus'?3:4.5;
    const before=ratios(ref[source]);
    const record={before,after:before,step:0,limit};
    if (minimum(before)<limit) {
      // Both rays start at the same OKLab coordinate. Compare the first
      // passing sample on each by Euclidean OKLab distance from that point.
      const probe=document.createElement('span');
      document.body.append(probe);
      probe.style.color=`oklab(from ${ref[source]} l a b)`;
      const [l,a,b]=getComputedStyle(probe).color.slice(6).split(' ').map(parseFloat);
      probe.remove();
      let best=Infinity;
      for (const direction of [-1,1]) {
        const length=Math.hypot(l-(direction>0?1:0),a,b);
        if (!Number.isFinite(length)) throw Error('OKLab conversion');
        for (let i=1;i<=1000 && i*length<best;i++) {
          const step=direction*i;
          const after=ratios(paths[source][step+1000]);
          if (minimum(after)>=limit) {
            best=i*length;
            Object.assign(record,{step,after});
            break;
          }
        }
      }
      if (!record.step) throw Error('no passing correction '+name);
    }
    if (viewed[name]) record.groupText=minimum(ratios(paths[source][1000+viewed[name]]));
    result[name]=record;
    record.sweep=record.after.sweep;
  }
  return result;
}
async function contrast(page,scheme) {
  const ref = palette(scheme);
  const paths = {};
  for (const {source,kind} of Object.values(groups)) if (kind)
    paths[source] ??= Array.from({length:2001},(_,i)=>mix(ref[source],i-1000));
  const results=await page.evaluate(measure,{ref,groups,paths,viewed:scheme==='dark'?viewedSteps:{}});
  console.log(scheme,JSON.stringify(results));
  if (scheme==='dark') for(const name of Object.keys(viewedSteps))
    requireRatio(results[name].groupText,4.5);
  for (const name of ['informationSecondary','negativeSecondary','warningSecondary']) {
    const {after,sweep}=results[name];
    const base=name==='informationSecondary'?'secondary':'secondary-'+name.replace('Secondary','');
    for (const suffix of ['+fill-hover','+fill-selected','+activity','+activity+fill-hover','+activity+fill-selected'])
      requireRatio(after[base+suffix],4.5);
    requireRatio(sweep,4.5);
  }
  // 360px open information Notice: Detail midpoint under 80% progress
  // and at one third of the sweep cycle (also require every mask level).
  const detail=results.muted;
  assert.equal(detail.step,0);
  requireRatio(detail.after['secondary+activity'],4.5);
  requireRatio(detail.sweep,4.5);
  const changes={};
  for (const [name,{step,before,after}] of Object.entries(results)) {
    if (!step) continue;
    changes[name]=step;
    const {source,keys,kind}=groups[name];
    const min=values=>Math.min(...Object.values(values)).toFixed(4);
    assert(read("README.md").includes(`| ${scheme} | ${keys.map(k=>'`'+k+'`').join(', ')} | ${source}: ${ref[source]} | ${mix(ref[source],step)} | ${kind} | ${min(before)} → ${min(after)} |`),name);
  }
  console.log('changes',scheme,JSON.stringify(changes));
  validateContrast(results,changes,corrections[scheme]);
  assert.throws(()=>validateContrast(results,changes,{...corrections[scheme],unknown:1}));
  if (scheme==="dark") {
    assert(results.focus.before.background<3);
    assert.throws(()=>requireRatio(results.focus.before.background,3));
    assert.throws(()=>validateContrast(results,changes,{...corrections.dark,focus:0}));
  }
}
function requireRatio(value,limit) {
  assert(Number.isFinite(value) && value>=limit,`${value} below ${limit}`);
}
function validateContrast(results,changes,declared) {
  assert.deepEqual(declared,changes);
  for (const {before,after,step,limit,sweep} of Object.values(results)) {
    assert.equal(Math.min(...Object.values(before))<limit,step!==0);
    if (sweep!==undefined) requireRatio(sweep,limit);
    requireRatio(Math.min(...Object.values(after)),limit);
  }
}
for (const limit of [3,4.5]) {
  requireRatio(limit,limit);
  assert.throws(()=>requireRatio(limit-.001,limit));
}

const brand=read(join(host,'../design-tokens/dist/pi/tokens.css'));
const elanor=read(join(host,'../elanor-react/dist/elanor.min.css'));
const pageCSS=read(join(host,'src/web/page.css'));
const override=pageCSS.match(/:root\s*\{\s*--semantic-font-family-ui:[^}]+\}/)[0];
const installed=new Set([...brand.matchAll(/^\s*(--semantic-[\w-]+):/gm)].map(m=>m[1]));
const candidate=read('facelift.css');

// Deliberately narrow grammar. CSSOM alone silently drops malformed declarations
// and folds duplicates, while computed styles can mask missing overrides.
function knownOnly(css) {
  assert(!css.includes('--semantic-color-logo-'),'Pi mark must stay stock');
  function consume(prefix) {
    css=css.trimStart();
    assert(css.startsWith(prefix),`expected ${prefix} at ${css.slice(0,70)}`);
    css=css.slice(prefix.length);
  }
  function rule(selector,wanted) {
    consume(selector+' {');
    const found={};
    while (!css.trimStart().startsWith('}')) {
      const match=css.match(/^\s*(--semantic-[\w-]+): ([^;{}\n]+);/);
      assert(match,css.slice(0,70));
      const [line,key,value]=match;
      assert(installed.has(key) && !(key in found),key);
      found[key]=value;
      css=css.slice(line.length);
    }
    consume('}');
    assert.deepEqual(found,wanted,selector);
  }
  const colors=scheme=>Object.fromEntries(Object.entries(expected(scheme,'desktop')).filter(([k])=>k.startsWith('--semantic-color-')));
  const desktop=metrics('desktop');
  rule(':root',desktop);
  rule(':root,\n:root[data-color-scheme="light"]',colors('light'));
  rule(':root[data-color-scheme="dark"]',colors('dark'));
  consume('@media (prefers-color-scheme: dark) {');
  rule(':root:not([data-color-scheme])',colors('dark'));
  consume('}');
  consume('@media (width < 48rem) {');
  rule(':root',Object.fromEntries(Object.entries(metrics('phone')).filter(([k,v])=>v!==desktop[k])));
  consume('}');
  assert.equal(css.trim(),'');
}
knownOnly(candidate);
for (const [scheme,muted] of [['light','#625f5d'],['dark','#a8a5a3']]) {
  const map=expected(scheme,'desktop');
  for(const role of ['text','icon']) assert.equal(map['--semantic-color-'+role+'-secondary'],muted);
}
for (const [from,to] of [
  ['--semantic-color-icon-primary','--semantic-invented'],
  [':root {',':root {\n  --semantic-color-logo-symbol-1: red;'],
  ['--semantic-color-background-canvas: #151110;',''],
  ['/ 90%', '/ 91%'], ['#e07850 4%', '#e07850 5%'],
  ['width < 48rem','max-width: 640px'], ['#00c950 12%', '#00c950 18%'],
  ['#2c2a28 90%', '#2c2a28 80%'], ['#a8a5a3','#aaaaaa'],
  ['#e07850','#e07851'], ['#2c2a28 4%','#2c2a28 7%'],
  ['ui-sans-serif','Niphra'], ['#e2e0de','#e2e0df'],
  ['#fafaf8;','#fafaf8;\n  --semantic-color-background-canvas: #fafaf8;'],
  ['#fafaf8;','var(--semantic-color-background-canvas);'],
  ['color-mix(in oklab, #3a3837, white 31.3%)','#3a3837'],
  ['--semantic-typography-ui-primary-font-size: 16px','--semantic-typography-ui-primary-font-size: 14px'],
]) {
  const bad=candidate.replace(from,to);
  assert.notEqual(bad,candidate,from);
  assert.throws(()=>knownOnly(bad),from);
}
console.log('known-only: installed semantic keys, exact blocks and negative controls passed');

async function controls(page,device) {
  const map=metrics(device);
  const classes=['button-module_root','input-module_control','search-module_input','composer-module_prompt','search-dialog-module_input'];
  const names=classes.map(name=>elanor.match(new RegExp(`\\.(${name}__[\\w-]+)\\{`))[1]);
  const {fonts,fields,buttons}=await page.evaluate(({names,map})=>{
    const box=document.createElement('section');
    document.body.append(box);
    function add(tag,cls='') {
      const el=document.createElement(tag);
      el.className=cls;
      box.append(el);
      return el;
    }
    function details(el) {
      const s=getComputedStyle(el);
      return [s.fontFamily,parseFloat(s.fontSize),parseFloat(s.lineHeight),s.fontWeight];
    }
    const fonts={};
    for (const key of Object.keys(map).filter(k=>k.endsWith('-font-size'))) {
      const stem=key.slice(0,-10);
      const el=add('span');
      el.style.font=`var(${stem})`;
      fonts[stem]=details(el);
    }
    const fields=names.slice(1).map(cls=>details(add(cls.includes('composer')?'textarea':'input',cls)));
    const buttons=['default','compact'].map(density=>{
      const button=add('button',names[0]);
      button.textContent='Send';
      Object.assign(button.dataset,{density,hierarchy:'primary',semantic:'neutral'});
      return {height:button.getBoundingClientRect().height,radius:getComputedStyle(button).borderRadius,font:details(button)};
    });
    box.remove();
    return {fonts,fields,buttons};
  },{names,map});
  for (const [stem,[family,size,line,weight]] of Object.entries(fonts)) {
    const kind=stem.split('typography-')[1].split('-')[0];
    assert.equal(family,map['--semantic-font-family-'+kind],stem);
    assert.equal(size+'px',map[stem+'-font-size'],stem);
    assert(Math.abs(line-size*Number(map[stem+'-line-height']))<.01,stem);
    assert.equal(weight,map[stem+'-font-weight'],stem);
  }
  const ui=fonts['--semantic-typography-ui-primary'];
  for (const [i,font] of fields.entries()) {
    assert.deepEqual(font,i===3?fonts['--semantic-typography-ui-search-dialog-input']:ui,classes[i+1]);
    if (device==='phone') assert(font[1]>=16);
  }
  assert.deepEqual(buttons,[{height:36,radius:'6px',font:ui},{height:ui[2],radius:'6px',font:ui}]);
}

// Changes dims the entire viewed row (including its selected background).
const viewedRoles={D:'negativeSecondary',A:'positiveSecondary',M:'informationSecondary','−1':'negative'};
function changesPaint(search) {
  const style=getComputedStyle(document.documentElement);
  const color=k=>style.getPropertyValue('--semantic-color-'+k).trim();
  const base=color('background-canvas');
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  function pixel(layer,opacity=1) {
    ctx.globalAlpha=1;
    ctx.fillStyle=base;
    ctx.fillRect(0,0,1,1);
    ctx.globalAlpha=opacity;
    if (!CSS.supports('color',layer)) throw Error(layer);
    ctx.fillStyle=layer;
    ctx.fillRect(0,0,1,1);
    return [...ctx.getImageData(0,0,1,1).data].slice(0,3);
  }
  const diff=['positive','negative','warning'].flatMap(status=>['','-hover','-active'].map(state=>
    pixel(color('background-fill-secondary-'+status+state)).join(',')));
  function lum(rgb) {
    const [r,g,b]=rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return .05+.2126*r+.7152*g+.0722*b;
  }
  const ink=lum(pixel(color('text-primary'),.55));
  const viewed=['transparent',color('background-fill-secondary-information')].map(fill=>{
    const bg=lum(pixel(fill,.55));
    return Math.max(bg/ink,ink/bg);
  });
  const black=lum(pixel('black',.55));
  const current=lum(pixel(color('background-fill-secondary-information'),.55));
  // Viewed non-stale file: opaque group first, then row opacity over canvas.
  const layer=document.createElement('canvas').getContext('2d');
  function grouped(...paints) {
    layer.clearRect(0,0,1,1);
    for(const paint of paints) {
      if(!CSS.supports('color',paint)) throw Error(paint);
      layer.fillStyle=paint;
      layer.fillRect(0,0,1,1);
    }
    pixel('transparent');
    ctx.globalAlpha=.55;
    ctx.drawImage(layer.canvas,0,0);
    return lum([...ctx.getImageData(0,0,1,1).data].slice(0,3));
  }
  const scores={}, repairs={};
  for(const [state,row] of Object.entries({rest:'transparent',hover:color('background-fill-secondary-hover'),current:color('background-fill-secondary-information')})) {
    const score=(label,ink,...fills)=>{
      const bg=grouped(row,...fills), fg=grouped(row,...fills,ink);
      const key=state+' '+label;
      scores[key]=Math.max(bg/fg,fg/bg);
      if (search && state==='rest' && search.paths[label]) {
        // A drop through 3:1 triggers restoration to the actual stock ratio.
        const target=search.stock[key];
        const path=search.paths[label];
        const ratio=paint=>grouped(row,...fills,paint)/bg;
        const previous=ratio(path[0]);
        if (!(previous<3 && target>=3)) throw Error('expected tier loss '+label);
        const index=path.findIndex(paint=>ratio(paint)>=target);
        if(index<1) throw Error('no viable repair '+label);
        repairs[label]={index,previous,paint:path[index],after:ratio(path[index])};
      }
    };
    for(const [letter,status] of Object.entries({D:'negative',A:'positive',M:'information','R/C':'warning'}))
      score(letter,color('text-on-secondary-fill-'+status),color('background-fill-secondary-'+status));
    score('−1',color('text-negative'));
    score('+1',color('text-positive'));
  }
  return {repairs,scores,diff,viewed,blackOnCurrent:current/black};
}
await browserCheck(async page=>{
  await page.setContent('<!doctype html><meta name="viewport" content="width=device-width"><body></body>');
  for (const content of [brand,elanor,override]) await page.addStyleTag({content});
  assert.match(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--semantic-font-family-ui')),/Niphra/);
  const pointer=await page.context().newCDPSession(page);
  const sheet=await page.addStyleTag({content:candidate});
  const logoKeys=[...installed].filter(key=>key.startsWith('--semantic-color-logo-'));
  assert(logoKeys.length>0);
  const logo=()=>page.evaluate(keys=>keys.map(key=>getComputedStyle(document.documentElement).getPropertyValue(key)),logoKeys);
  for (const scheme of ['light','dark']) {
    await contrast(page,scheme);
    for (const [width,height] of [[1440,900],[390,844],[667,375],[767,500],[768,500]]) {
      const device=width<768?'phone':'desktop';
      await page.setViewportSize({width,height});
      await pointer.send('Emulation.setTouchEmulationEnabled',{enabled:device==='phone'});
      if(device==='phone') assert(await page.evaluate(()=>matchMedia('(pointer: coarse)').matches));
      for (const mode of ['forced','system']) {
        const os=mode==='forced'?(scheme==='dark'?'light':'dark'):scheme;
        await page.emulateMedia({colorScheme:os});
        await page.evaluate(({mode,scheme})=>{
          const root=document.documentElement;
          if (mode==='forced') root.dataset.colorScheme=scheme;
          else root.removeAttribute('data-color-scheme');
        },{mode,scheme});
        await sheet.evaluate(node=>{node.disabled=true;});
        const stockLogo=await logo();
        const stock=await page.evaluate(changesPaint);
        assert(stockLogo.every(value=>value.trim()));
        await sheet.evaluate(node=>{node.disabled=false;});
        assert.deepEqual(await logo(),stockLogo);
        await assertTheme(page,scheme,device);
        await controls(page,device);
        const paths={};
        const search=scheme==='dark' && width===1440 && mode==='forced';
        if(search) for(const [label,name] of Object.entries(viewedRoles)) {
          const source=palette(scheme)[groups[name].source];
          const start=corrections.dark[name]??0;
          paths[label]=Array.from({length:1001-start},(_,i)=>mix(source,start+i));
        }
        const plugin=await page.evaluate(changesPaint,search?{paths,stock:stock.scores}:null);
        console.log('Changes',scheme,JSON.stringify({stock,plugin}));
        const docs=read('README.md');
        for(const [key,value] of Object.entries(plugin.scores)) {
          const baseline=stock.scores[key];
          requireRatio(value,Math.max(baseline*.95,baseline>=3?3:0));
          const [state,label]=key.split(' ');
          if(state==='rest' || label.endsWith('1')) {
            assert(docs.includes(`| ${scheme} | ${key} | ${baseline.toFixed(3)} | ${value.toFixed(3)} |`),key);
          } else assert.equal(value,plugin.scores['rest '+label]);
        }
        if(search) for(const [label,name] of Object.entries(viewedRoles)) {
          const {index,paint,previous,after}=plugin.repairs[label];
          assert.equal(index+(corrections.dark[name]??0),viewedSteps[name]);
          assert.equal(after,plugin.scores['rest '+label]);
          assert.throws(()=>requireRatio(previous,3));
          assert(docs.includes(`| ${label} | \`${groups[name].keys[0]}\` | ${paint} | ${previous.toFixed(3)} → ${after.toFixed(3)} |`));
        }
        if (scheme==='light') assert(plugin.blackOnCurrent<4.5);
        assert.equal(new Set(plugin.diff).size,9,'changed-line selection or status state lost');
        for (const [i,value] of plugin.viewed.entries()) {
          const baseline=stock.viewed[i];
          requireRatio(value,baseline>=4.5?4.5:3);
          const state=i?'current':'rest';
          assert(read('README.md').includes(`| ${scheme} | ${state} | ${baseline.toFixed(3)} | ${value.toFixed(3)} |`));
        }
        console.log('role-parity / type-and-control',scheme,device,width,mode,Object.keys(expected(scheme,device)).length,'passed');
      }
    }
  }
  console.log('contrast-boundaries: both themes passed');
});
