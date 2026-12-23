import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync, mkdtempSync, realpathSync, readdirSync, rmSync, mkdirSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {stripTypeScriptTypes} from 'node:module';

export const read = path => readFileSync(path, 'utf8');
export const host = resolve(process.execPath, '../../../pi-roam/node_modules/@earendil-works/pi-roam');
export async function isolated(run) {
  assert.equal(JSON.parse(read(join(host,'package.json'))).version, '1.10.0');
  const base = resolve('.pipeline-artifacts');
  mkdirSync(base, {recursive:true});
  assert.equal(realpathSync(base), base);
  const dir = mkdtempSync(join(base,'private-'));
  try {
    return await run({HOME:dir, XDG_CONFIG_HOME:dir, XDG_DATA_HOME:dir, XDG_STATE_HOME:dir,
      XDG_CACHE_HOME:dir, TMPDIR:dir, TMP:dir, TEMP:dir, PATH:'/usr/bin:/bin', NODE_ENV:'production', NODE_DISABLE_COMPILE_CACHE:'1'});
  } finally { rmSync(dir,{recursive:true}); }
}

function shape(maker, facet) {
  assert.equal(maker.trim(), `import { plugin } from "@earendil-works/pi-roam/v1";

export const faceliftPlugin = plugin("local.facelift");`);
  assert.equal(facet.trim(), `import { defineFacet } from "@earendil-works/pi-roam/v1";
import "./facelift.css";

export default defineFacet(() => {});`);
  for (const source of [maker, facet]) stripTypeScriptTypes(source);
}

async function pluginCheck() {
  const pkg = JSON.parse(read('package.json'));
  const manifest = JSON.parse(read('plugin.json'));
  assert.deepEqual(manifest, {name:'local.facelift', version:'0.1.0', title:'Paradev Facelift',
    description:'Paradev light and dark semantic tokens for Pi Roam.'});
  assert.equal(pkg.type,'module');
  assert.equal(pkg.version,manifest.version);
  assert.deepEqual(pkg.peerDependencies, {'@earendil-works/pi-roam':'^1.10.0'});
  assert.deepEqual(pkg.devDependencies, {'@earendil-works/pi-roam':'1.10.0'});
  assert.deepEqual(Object.keys(pkg).sort(), ['devDependencies','engines','name','peerDependencies','private','type','version']);
  assert.deepEqual(readdirSync('.').filter(f=>/\.[cm]?[jt]sx?$|\.css$/.test(f)).sort(), ['facelift.css','plugin.ts','web.tsx']);
  // Protect both the Pi colors and the size of the rail mark and its box.
  const stockMark = css => assert.doesNotMatch(css,/--semantic-(?:color-logo-|dimension-size-(?:icon|small)\s*:)/);
  stockMark(read('facelift.css'));
  assert.throws(()=>stockMark(':root { --semantic-color-logo-symbol-2: red; }'));
  const maker = read('plugin.ts'), facet = read('web.tsx');
  shape(maker,facet);
  assert.throws(()=>shape(maker.replace('local.', 'other.'),facet));
  assert.throws(()=>shape(maker,facet+'\nexport const state = {};'));
  await isolated(env=>{
    const result = execFileSync(process.execPath,[join(host,'dist/pi-roam.js'),'plugin','check',process.cwd()],
      {env, cwd:env.HOME, timeout:30000, encoding:'utf8'});
    assert.equal(result.trim(),`${process.cwd()}: no findings`);
    assert.deepEqual(readdirSync(env.HOME),[]);
    console.log('plugin-shape: Pi Roam 1.10.0 folder only, empty home;', result.trim());
  });
}

export function reference(scheme) {
  const blocks = [...read('docs/plans/paradev-values.md').matchAll(/```css\n([\s\S]*?)```/g)];
  assert.equal(blocks.length,2);
  const vars = new Map();
  for (const line of blocks[['light','dark'].indexOf(scheme)][1].trim().split('\n')) {
    const [,name,value] = line.match(/^--([\w-]+): (.+);$/);
    assert(!vars.has(name));
    vars.set(name,value);
  }
  function expand(name, seen=[]) {
    assert(vars.has(name) && !seen.includes(name),name);
    return vars.get(name).replace(/var\(--([\w-]+)\)/g,(_,key)=>expand(key,[...seen,name]));
  }
  return Object.fromEntries([...vars.keys()].map(k=>[k,expand(k)]));
}

// Group by actual use: the same Paradev source can need different contrast on
// a button, in a sentence, on a secondary control or in an outline.
export const groups = {};
function group(name, source, kind, ...roles) {
  groups[name] = {source, kind, keys:roles.map(role=>'--semantic-color-'+role)};
}
const states = stem => ['', '-hover', '-active'].map(s=>stem+s);
const pair = suffix => ['text-'+suffix,'icon-'+suffix];
const fill = 'background-fill-';
group('canvas','background',null,'background-canvas');
group('card','card',null,'background-surface');
group('activity','activity',null,'background-activity');
group('border','border',null,'border-edge','border-secondary');
group('input','input',null,'border-primary');
group('body','foreground','body',...pair('primary'),'text-code');
group('muted','muted-foreground','detail',...pair('secondary'));
group('link','link','body',...pair('link'));
group('focus','ring','focus','focus-ring');
group('halo','ring','focus','focus-halo');
for (const state of ['', '-hover','-active']) {
  group('primary'+state,'primary'+state,'button',...['primary','primary-neutral','inverse'].map(k=>fill+k+state));
}
group('content','primary-foreground',null,...pair('on-primary-fill'),...pair('on-inverse-fill'));
group('selected','primary','button',...states(fill+'selected'));
group('indicator','primary-foreground',null,'icon-on-selected-fill','icon-checkbox-indicator','icon-radio-indicator');
group('switch','primary',null,'background-switch-selected',...states('background-slider-progress'));
group('track','muted-foreground',null,'background-switch');
group('knob','primary-foreground',null,'background-switch-knob');
group('secondaryContent','secondary-foreground','secondary',...pair('on-secondary-fill'));
const variants = {information:'link',negative:'destructive',warning:'warning',positive:'success'};
for (const [status,source] of Object.entries(variants)) {
  group(status,source,'body',...pair(status));
  group(status+'Edge',source,null,'border-'+status);
  group(status+'Button',source,'button',...states(fill+'primary-'+status));
  group(status+'Secondary',source,status==='positive'?'secondary':'notice',...pair('on-secondary-fill-'+status));
  if (status!=='information') group(status+'Focus',source,'focus','focus-ring-'+status,
    ...(status==='negative'?['focus-halo-negative']:[]));
}
const qualifiers = ['',...Object.keys(variants).map(s=>'-'+s)];
for (const [state,source,wash] of [['','secondary',null],['-hover','accent','fill-hover'],['-active','tertiary-active','fill-selected']]) {
  group('secondary'+state,source,null,fill+'secondary'+state,fill+'secondary-information'+state);
  for (const status of ['positive','negative','warning']) {
    const key='secondary-'+status+state;
    group(key,key,null,fill+key);
  }
  if (wash) group('ghost'+state,wash,null,...[...qualifiers,'-neutral'].map(q=>fill+'ghost'+q+state));
}

export function palette(scheme) {
  const ref=reference(scheme);
  ref.activity=`color-mix(in oklab, ${ref.highlight} 4%, transparent)`;
  const blend=(color,pct)=>`color-mix(in oklab, ${color} ${pct}%, ${ref.background})`;
  ref['primary-hover']=blend(ref.primary,90);
  ref['primary-active']=blend(ref.primary,80);
  for (const status of ['positive','negative','warning']) {
    const start=scheme==='light'?12:18;
    states('secondary-'+status).forEach((key,i)=>{
      ref[key]=blend(ref[variants[status]],start+6*i);
    });
  }
  return ref;
}

export function metrics(device) {
  const sans = 'ui-sans-serif, system-ui, sans-serif';
  const map = {
    'font-family-ui':sans, 'font-family-prose':sans,
    'font-family-code':'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    'font-weight-emphasis':'600','font-weight-ui-emphasis':'600','font-weight-ui-selected':'500',
    'dimension-radius-small':'6px','dimension-radius-medium':'8px','dimension-radius-large':'10px',
    'dimension-size-medium':'32px','dimension-size-large':'40px',
    'dimension-space-control-padding-block-small':device==='phone'?'6px':'8px',
  };
  function type(role,size,height,weight=400) {
    const stem = 'typography-'+role;
    map[stem+'-font-size'] = size+'px';
    map[stem+'-line-height'] = String(height/size);
    map[stem+'-font-weight'] = String(weight);
  }
  for (const family of ['ui','prose','code']) {
    const field = family==='ui' && device==='phone';
    type(family+'-primary',field?16:14,field?24:20);
    type(family+'-secondary',12,16);
  }
  type('ui-label',14,20,500);
  type('ui-tertiary',11,16,500);
  type('ui-lead',16,24);
  type('ui-search-dialog-input',16,24);
  return Object.fromEntries(Object.entries(map).map(([k,v])=>['--semantic-'+k,v]));
}

// Signed tenths of a percent. parity.mjs independently derives these from paint.
export const corrections = {
  light: {
    informationSecondary:-36, negative:-55, negativeSecondary:-129, warning:-50,
    warningSecondary:-123, positive:-301, positiveButton:-257, positiveSecondary:-309, positiveFocus:-170,
  },
  dark: {
    focus:313, halo:313, informationSecondary:62, negative:285, negativeButton:66, negativeSecondary:339,
  },
};
// Changes dims text, not the matching icon roles. Keep the ordinary
// minima above for the latter and independently solve the grouped text.
export const viewedSteps = {
  negativeSecondary:548, positiveSecondary:294, informationSecondary:459, negative:366,
};
export function mix(value, step) {
  const end = step<0?'black':'white';
  const target = value.includes('/ 90%') ? `rgb(from ${end} r g b / 90%)` : end;
  return step ? `color-mix(in oklab, ${value}, ${target} ${Math.abs(step)/10}%)` : value;
}
export function expected(scheme,device) {
  const ref = palette(scheme), map = metrics(device);
  for (const [name,{source,keys}] of Object.entries(groups)) {
    assert(ref[source],source);
    for (const key of keys) {
      assert(!(key in map));
      const viewed = scheme==='dark' && key.startsWith('--semantic-color-text-') ? viewedSteps[name] : undefined;
      map[key] = mix(ref[source],viewed ?? corrections[scheme][name]);
    }
  }
  return map;
}

export async function assertTheme(page,scheme,device) {
  const wanted = expected(scheme,device);
  const mismatches = await page.evaluate(map=>{
    const style = getComputedStyle(document.documentElement);
    const ctx = document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    function paint(value) {
      if (!CSS.supports('color',value)) throw Error(value);
      ctx.clearRect(0,0,1,1);
      ctx.fillStyle=value;
      ctx.fillRect(0,0,1,1);
      return String(ctx.getImageData(0,0,1,1).data);
    }
    const errors = [];
    for (const [key,value] of Object.entries(map)) {
      const actual = style.getPropertyValue(key).trim();
      if (key.startsWith('--semantic-color-') ? paint(actual)!==paint(value) : actual.replaceAll(' ','')!==value.replaceAll(' ',''))
        errors.push({key,actual,value});
    }
    return errors;
  },wanted);
  assert.deepEqual(mismatches,[],`${scheme}/${device}: ${JSON.stringify(mismatches.slice(0,4))}`);
}
if (import.meta.main) {
  assert.equal(process.argv[2],'--test');
  await pluginCheck();
}
