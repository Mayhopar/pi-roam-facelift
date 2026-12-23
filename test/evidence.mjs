import assert from 'node:assert/strict';
import {readFileSync, readdirSync, lstatSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sizes, digest} from './inventory.mjs';
import {read, isolated, corrections, groups, palette, mix} from './tokens.mjs';

const report=read('docs/verification.md'), readme=read('README.md');
assert(readme.includes('](docs/verification.md)'));
for(const scheme of ['light','dark']) {
  const ref=palette(scheme);
  for(const [role,step] of Object.entries(corrections[scheme])) {
    const {source,keys}=groups[role];
    const cells=[scheme,keys.map(k=>'`'+k+'`').join(', '),`${source}: ${ref[source]}`,mix(ref[source],step)];
    const row=readme.split('\n').find(line=>line.startsWith('| '+cells.join(' | ')+' | '));
    assert.match(row,/\| (body|notice|button|focus|secondary) \| \d+\.\d+ → \d+\.\d+ \|$/);
  }
}
const dir='docs/screenshots';
assert(lstatSync(dir).isDirectory());
const names=[], hashes=new Set();
const backgrounds={light:['fcfcfc','fafaf8'],dark:['1b1b1b','151110']};
const panels={light:['eeeeee','eceae8'],dark:['2e2e2e','2a2827']};
function capture(device,scheme,state) {
  const id=`${device}-${scheme}-${state}`, name=id+'.png', path=join(dir,name);
  names.push(name);
  assert(lstatSync(path).isFile());
  const png=readFileSync(path), hash=digest(png);
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert(report.includes(`| [${id}](screenshots/${name}) | \`${hash}\` |`),name);
  hashes.add(hash);
  return png.toString('base64');
}

// Decode offline. Verify paint independently of the link labels and file hashes.
async function compare({images,width,height,canvas,panel}) {
  const frames=[];
  for(const [index,data] of images.entries()) {
    const img=new Image(); img.src='data:image/png;base64,'+data;
    await img.decode();
    if(img.naturalWidth!==width || img.naturalHeight!==height)throw Error('wrong viewport');
    const surface=document.createElement('canvas'); surface.width=width; surface.height=height;
    const ctx=surface.getContext('2d'); ctx.drawImage(img,0,0);
    const rgba=ctx.getImageData(0,0,width,height).data;
    const pixels=new Uint32Array(width*height), counts=new Map();
    for(let i=0;i<pixels.length;i++) {
      const p=i*4, rgb=rgba[p]*65536+rgba[p+1]*256+rgba[p+2];
      if(rgba[p+3]!==255)throw Error('transparent capture');
      pixels[i]=rgb; counts.set(rgb,(counts.get(rgb)??0)+1);
    }
    if(counts.size<100 || !(counts.get(parseInt(canvas[index],16))>pixels.length*.5) ||
       !(counts.get(parseInt(panel[index],16))>pixels.length*.02))throw Error('blank or wrong mode');
    frames.push(pixels);
  }
  return frames[0].reduce((n,color,i)=>n+Number(color!==frames[1][i]),0);
}
await isolated(async env=>{
  assert(process.env.TMPDIR?.startsWith(process.cwd()+'/'));
  const {chromium}=await import(pathToFileURL(process.env.FACELIFT_PW));
  const browser=await chromium.launchPersistentContext(join(env.HOME,'profile'),{
    env,offline:true,headless:true,executablePath:process.env.FACELIFT_CHROME,timeout:20000,
  });
  try {
    const page=await browser.newPage();
    for(const [device,[width,height]] of Object.entries(sizes))for(const scheme of ['light','dark']) {
      const images=['stock','on'].map(state=>capture(device,scheme,state));
      const changed=await page.evaluate(compare,{images,width,height,canvas:backgrounds[scheme],panel:panels[scheme]});
      assert(changed>width*height*.5);
      console.log(device,scheme,width,height,changed,'changed pixels');
    }
  } finally {await browser.close()}
});
assert.deepEqual(readdirSync(dir).sort(),names.sort());
assert.equal(hashes.size,8);
assert.equal(report.match(/\]\(screenshots\//g)?.length,8);

// Pin measured rows, including stock-only absences, not just report headings.
for(const scheme of ['light','dark']) {
  assert(report.includes(`| desktop-${scheme} | −0.5 → −0.5 | −1 → −0.5 | −0.992 → −0.5 | 16/24 → 14/20 | 32 → 32 | 409.16 → 401.17 |`));
  assert(report.includes(`| phone-${scheme} | −0.5 → 0 | −0.5 → 0 | −0.992 → −0.5 | 16/24 → 16/24 | 40 → 40 | 287.97 → 283.98 |`));
}
for(const observation of [
  'Light | #fcfcfc → #fafaf8 → #fcfcfc | #625f5d | 1.510 → 3.599 → 1.510',
  'Dark | #1b1b1b → #151110 → #1b1b1b | #a8a5a3 | 2.154 → 4.314 → 2.154',
  'System removed the attribute','absent → loaded → off → loaded → off','on open pages and after reload',
  'New, Search, tree with Archive','Pinned | absent | absent','Rail foot Pi mark, Collapse, Inbox, Things, Settings',
  'Title bar and end','Title Pi mark | absent | absent','Session tabs, + and Share | absent | absent',
  'Composer field, Attach, Send','below field, model at start | below field, model at start',
  'Thinking at start, location and figures at end | absent | absent','52×52 start, 20×20 rail foot',
  '8.5px below the foot center desktop and 4.5px phone','Field padding stays 6px 15px',
  'Scroll overflow','16px each side','6px beyond composer','1.800 → 1.857 light and 2.146 → 2.155 dark',
])assert(report.includes(observation),observation);
console.log('evidence-complete PASS');
