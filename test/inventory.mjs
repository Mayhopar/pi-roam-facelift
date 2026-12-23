import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { expected } from './tokens.mjs';

export const selectors = {
  rail:'[data-coding-rail]',new:'[data-coding-new]',search:'[data-command-menu-button]',
  pinned:'[data-coding-pinned]',tree:'[data-coding-places]',archive:'[data-coding-archive-fold]',
  foot:'[data-coding-rail-foot]',pi:'[data-coding-pi-mark] svg',collapse:'[data-coding-rail-collapse]',
  inbox:'[data-coding-inbox-entry]',things:'[data-coding-things-switch]',settings:'[data-coding-pi-settings]',
  title:'[data-title-bar]',home:'[data-title-bar-home] svg',open:'[data-coding-rail-open]',
  more:'[data-title-bar-more]',end:'[data-title-bar-slot]:last-child',account:'[data-account]',
  tabs:'[data-coding-strip]',plus:'[data-coding-add]',share:'[aria-label^="Share"], [data-coding-here-share]',
  start:'[data-coding-start-composer]',mark:'[data-coding-start-composer] > div:first-child > svg',
  heading:'[data-coding-start-composer] h2',secondary:'[data-coding-start-places] > span',where:'[data-coding-where]',
  composer:'[data-composer]',panel:'[data-composer-field]',field:'[data-message][role=textbox]',
  attach:'[data-composer-attach]',send:'[data-composer-send]',footer:'[data-composer-footer]',
  model:'[data-providers-model-trigger]',thinking:'[data-providers-thinking]',
  location:'[data-composer-footer] > div:last-child > :not([data-composer-figures])',figures:'[data-composer-figures]',
};

export const sizes = {desktop:[1440,900], phone:[390,844]};
export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const names = Object.keys(sizes).flatMap(d => ['light','dark'].flatMap(s =>
  ['stock','on'].map(t => `${d}-${s}-${t}.png`)));

function contained(b,parent,key,bleed=0) {
  assert(b.x>=parent.x-bleed && b.y>=parent.y &&
    b.x+b.width<=parent.x+parent.width+bleed && b.y+b.height<=parent.y+parent.height,
    'same-places outside '+key);
}

// Compare center sides with a 6px alignment band rather than exact distances: text metrics can resize a region.
function places(o) {
  const width=o.controls.title.box.width, phone=width===sizes.phone[0];
  const viewport={x:0,y:0,width,height:sizes[phone?'phone':'desktop'][1]};
  for(const [key,c] of Object.entries(o.controls)) {
    const {visible,regions}=o.layout[key];
    if(!visible)continue;
    if(['model','thinking','location','figures'].includes(key))
      assert(regions.includes('footer'),'same-places '+key+' outside footer');
    if(key==='model')assert.equal(c.box.x,o.controls.footer.box.x,'same-places footer start');
    contained(c.box,viewport,key+' viewport');
    if(c.icon?.width)contained(c.icon,c.box,key+' icon');
    // Chromium rounds the stock heading text range up by one layout unit.
    if(c.label?.width)contained(c.label,{...c.box,height:c.box.height+1/64},key+' label');
    if(o.logos[key])assert(!c.clipped,'same-places clipped '+key);
    for(const region of regions) {
      // Stock desktop composer uses negative horizontal margins; phone footer does too.
      const composer=key==='composer'||regions.includes('composer');
      const footer=key==='footer'||regions.includes('footer');
      const bleed=!phone && region==='start' && composer ? 16 :
        phone && ['start','composer'].includes(region) && footer ? 6 : 0;
      contained(c.box,o.controls[region].box,key+' in '+region,bleed);
    }
  }
  const relations={};
  for(const [a,x] of Object.entries(o.controls)) if(o.layout[a].visible) {
    const {icon,label}=x;
    if(icon?.width && label?.width) {
      if(icon.x+icon.width<=label.x)relations[a+' icon before label']=true;
      if(label.x+label.width<=icon.x)relations[a+' label before icon']=true;
    }
    for(const [b,y] of Object.entries(o.controls)) if(o.layout[b].visible) {
      if (o.layout[a].regions?.includes(b) || o.layout[b].regions?.includes(a)) continue;
      // Compare edge separation within each region, not just center order.
      // Across regions (e.g. title vs rail) text resizing can change projections.
      if(o.layout[a].regions.at(-1)===o.layout[b].regions.at(-1)) {
        if(x.box.x+x.box.width<=y.box.x)relations[a+' clear left '+b]=true;
        if(x.box.y+x.box.height<=y.box.y)relations[a+' clear above '+b]=true;
      }
      if(x.box.cx+6<y.box.cx) relations[a+' left '+b]=true;
      if(x.box.cy+6<y.box.cy) relations[a+' above '+b]=true;
    }
  }
  return {layout:o.layout,logos:o.logos,relations};
}
export function samePlaces(a,b) {
  const before=places(a),after=places(b);
  for(const key of ['foot','pi','home','mark'])
    assert.deepEqual(b.controls[key]?.box,a.controls[key]?.box,'same-places '+key+' anchor');
  assert.deepEqual(after.layout,before.layout,'same-places layout');
  // Text may reflow by a line-height delta, but fixed horizontal anchors
  // and the ends of the composer rows must not move at all.
  for(const [key,c] of Object.entries(a.controls)) {
    if(!a.layout[key].visible)continue;
    const other=b.controls[key];
    for(const part of ['box','icon','label']) {
      const x=c[part],y=other[part];
      if(!x?.width && !y?.width)continue;
      assert(x && y && Math.abs(x.cx-y.cx)<=16 && Math.abs(x.cy-y.cy)<=16,
        `same-places ${key} ${part} displacement`);
    }
    if(['rail','new','search','tree','archive','collapse','inbox','things','settings',
        'start','composer','panel','field','attach','send','footer'].includes(key))
      assert.deepEqual([other.box.x,other.box.width],[c.box.x,c.box.width],'same-places '+key+' edges');
  }
  assert.deepEqual(after.logos,before.logos,'same-places logos');
  assert.deepEqual(Object.keys(after.relations).sort(),Object.keys(before.relations).sort(),'same-places relations');
}

// Pinned stock custom properties retain quotes that Chromium drops in computed font-family.
const stockField={family:'"Niphra Sans", "Helvetica Neue", Arial, sans-serif',size:'16px',line:'24px',weight:'400'};
// Pi 1.10.0 computed stock properties, grouped by identical light/dark values.
// A second device is not an independent oracle for a shared stylesheet.
function stockTokens(scheme) {
  const map={};
  function set(keys,light,dark=light) {
    for(const key of keys.split(' '))map['--semantic-'+key]=scheme==='dark'?dark:light;
  }
  set('font-family-ui','"Niphra Sans", "Helvetica Neue", "Arial", sans-serif');
  set('font-family-prose','"Niphra Serif", "Niphra Serif Fallback", "Georgia", serif');
  set('font-family-code','"Niphra Mono", "SFMono-Regular", ui-monospace, "Menlo", "Monaco", "Consolas", monospace');
  set('font-weight-emphasis font-weight-ui-emphasis','600');
  set('font-weight-ui-selected typography-ui-label-font-weight typography-ui-tertiary-font-weight','500');
  set('dimension-radius-small','0.1875rem');
  set('dimension-radius-medium','0.375rem');
  set('dimension-radius-large typography-ui-tertiary-font-size','0.75rem');
  set('dimension-size-medium','2rem');
  set('dimension-size-large','2.5rem');
  set('dimension-space-control-padding-block-small','0.25rem');
  set('typography-ui-primary-font-size typography-prose-primary-font-size','1rem');
  set('typography-code-primary-font-size typography-ui-label-font-size','1rem');
  set('typography-ui-primary-line-height typography-prose-primary-line-height','1.5');
  set('typography-code-primary-line-height typography-ui-label-line-height','1.5');
  set('typography-ui-primary-font-weight typography-ui-secondary-font-weight','400');
  set('typography-prose-primary-font-weight typography-prose-secondary-font-weight','400');
  set('typography-code-primary-font-weight typography-code-secondary-font-weight','400');
  set('typography-ui-lead-font-weight typography-ui-search-dialog-input-font-weight','400');
  set('typography-ui-secondary-font-size typography-prose-secondary-font-size','0.875rem');
  set('typography-code-secondary-font-size','0.875rem');
  set('typography-ui-secondary-line-height typography-prose-secondary-line-height','1.428571');
  set('typography-code-secondary-line-height','1.428571');
  set('typography-ui-tertiary-line-height typography-ui-lead-line-height','1.333333');
  set('typography-ui-search-dialog-input-line-height','1.333333');
  set('typography-ui-lead-font-size typography-ui-search-dialog-input-font-size','1.125rem');
  set('color-background-canvas','oklch(99.14% 0 0)','oklch(22.27% 0 0)');
  set('color-background-surface','oklch(98.28% 0 0)','oklch(20.1% 0 0)');
  set('color-background-activity','oklch(17.76% 0 0 / 0.04)','oklch(97.31% 0 0 / 0.04)');
  set('color-border-edge','oklch(17.76% 0 0 / 0.1)','oklch(97.31% 0 0 / 0.12)');
  set('color-border-secondary','oklch(91.41% 0 0)','oklch(39.29% 0 0)');
  set('color-border-primary color-background-switch','oklch(56.88% 0 0)','oklch(65.56% 0 0)');
  set('color-text-primary color-icon-primary','oklch(17.76% 0 0)','oklch(97.31% 0 0)');
  set('color-text-code','oklch(39.29% 0 0)','oklch(82.81% 0 0)');
  set('color-text-secondary color-icon-secondary','oklch(48.15% 0 0)','oklch(74.2% 0 0)');
  set('color-text-link color-icon-link color-text-information color-icon-information','oklch(48.15% 0.075 231.49)','oklch(74.2% 0.077 231.49)');
  set('color-focus-ring color-border-information','oklch(56.88% 0.0921 231.49)','oklch(65.56% 0.0959 231.49)');
  set('color-focus-halo','oklch(56.88% 0.0921 231.49 / 0.35)','oklch(65.56% 0.0959 231.49 / 0.5)');
  set('color-background-fill-primary color-background-fill-primary-information','oklch(48.15% 0.075 231.49)');
  set('color-background-fill-primary-neutral','oklch(48.15% 0 0)');
  set('color-background-fill-inverse','oklch(20.1% 0 0)','oklch(97.85% 0 0)');
  set('color-background-fill-primary-hover color-background-fill-primary-information-hover','oklch(44.62% 0.0663 231.49)','oklch(51.65% 0.0828 231.49)');
  set('color-background-fill-primary-neutral-hover','oklch(44.62% 0 0)','oklch(51.65% 0 0)');
  set('color-background-fill-inverse-hover','oklch(24.34% 0 0)','oklch(93.13% 0 0)');
  set('color-background-fill-primary-active color-background-fill-primary-information-active','oklch(41.07% 0.0571 231.49)','oklch(55.14% 0.0894 231.49)');
  set('color-background-fill-primary-neutral-active','oklch(41.07% 0 0)','oklch(55.14% 0 0)');
  set('color-background-fill-inverse-active','oklch(28.26% 0 0)','oklch(87.97% 0 0)');
  set('color-text-on-primary-fill color-icon-on-primary-fill','oklch(97.31% 0 0)');
  set('color-text-on-inverse-fill color-icon-on-inverse-fill','oklch(97.85% 0 0)','oklch(20.1% 0 0)');
  set('color-background-fill-selected color-background-switch-selected','oklch(56.88% 0.0921 231.49)');
  set('color-background-slider-progress','oklch(56.88% 0.0921 231.49)');
  set('color-background-fill-selected-hover color-background-slider-progress-hover','oklch(53.4% 0.0863 231.49)','oklch(60.36% 0.0958 231.49)');
  set('color-background-fill-selected-active color-background-slider-progress-active','oklch(49.9% 0.079 231.49)','oklch(63.83% 0.0967 231.49)');
  set('color-icon-on-selected-fill color-icon-checkbox-indicator color-icon-radio-indicator','oklch(97.31% 0 0)','oklch(17.76% 0 0)');
  set('color-background-switch-knob','oklch(97.31% 0 0)','oklch(17.76% 0 0)');
  set('color-text-on-secondary-fill color-icon-on-secondary-fill','oklch(48.15% 0 0)','oklch(82.81% 0 0)');
  set('color-text-on-secondary-fill-information color-icon-on-secondary-fill-information','oklch(48.15% 0.075 231.49)','oklch(82.81% 0.0407 231.49)');
  set('color-text-negative color-icon-negative','oklch(48.15% 0.1571 25)','oklch(74.2% 0.1087 25)');
  set('color-border-negative color-focus-ring-negative','oklch(56.88% 0.2013 25)','oklch(65.56% 0.1795 25)');
  set('color-background-fill-primary-negative','oklch(48.15% 0.1571 25)');
  set('color-background-fill-primary-negative-hover','oklch(44.62% 0.1343 25)','oklch(51.65% 0.1785 25)');
  set('color-background-fill-primary-negative-active','oklch(41.07% 0.1113 25)','oklch(55.14% 0.1955 25)');
  set('color-text-on-secondary-fill-negative color-icon-on-secondary-fill-negative','oklch(48.15% 0.1571 25)','oklch(82.81% 0.0491 25)');
  set('color-focus-halo-negative','oklch(56.88% 0.2013 25 / 0.35)','oklch(65.56% 0.1795 25 / 0.5)');
  set('color-text-warning color-icon-warning','oklch(48.15% 0.0971 82.36)','oklch(74.2% 0.1384 82.36)');
  set('color-border-warning color-focus-ring-warning','oklch(56.88% 0.1171 82.36)','oklch(65.56% 0.1325 82.36)');
  set('color-background-fill-primary-warning','oklch(48.15% 0.0971 82.36)');
  set('color-background-fill-primary-warning-hover','oklch(44.62% 0.0882 82.36)','oklch(51.65% 0.1056 82.36)');
  set('color-background-fill-primary-warning-active','oklch(41.07% 0.0789 82.36)','oklch(55.14% 0.1134 82.36)');
  set('color-text-on-secondary-fill-warning color-icon-on-secondary-fill-warning','oklch(48.15% 0.0971 82.36)','oklch(82.81% 0.1101 82.36)');
  set('color-text-positive color-icon-positive','oklch(48.15% 0.0826 158.68)','oklch(74.2% 0.0946 158.68)');
  set('color-border-positive color-focus-ring-positive','oklch(56.88% 0.1026 158.68)','oklch(65.56% 0.1101 158.68)');
  set('color-background-fill-primary-positive','oklch(48.15% 0.0826 158.68)');
  set('color-background-fill-primary-positive-hover','oklch(44.62% 0.0728 158.68)','oklch(51.65% 0.0916 158.68)');
  set('color-background-fill-primary-positive-active','oklch(41.07% 0.0627 158.68)','oklch(55.14% 0.0993 158.68)');
  set('color-text-on-secondary-fill-positive color-icon-on-secondary-fill-positive','oklch(48.15% 0.0826 158.68)','oklch(82.81% 0.0549 158.68)');
  set('color-background-fill-secondary','oklch(94.85% 0 0)','oklch(30.15% 0 0)');
  set('color-background-fill-secondary-information','oklch(94.85% 0.006 231.49)','oklch(30.15% 0.0305 231.49)');
  set('color-background-fill-secondary-positive','oklch(94.85% 0.0072 158.68)','oklch(30.15% 0.0332 158.68)');
  set('color-background-fill-secondary-negative','oklch(94.85% 0.0065 25)','oklch(30.15% 0.0508 25)');
  set('color-background-fill-secondary-warning','oklch(94.85% 0.0271 82.36)','oklch(30.15% 0.0511 82.36)');
  set('color-background-fill-secondary-hover','oklch(93.13% 0 0)','oklch(32.94% 0 0)');
  set('color-background-fill-secondary-information-hover','oklch(93.13% 0.009 231.49)','oklch(32.94% 0.0367 231.49)');
  set('color-background-fill-secondary-positive-hover','oklch(93.13% 0.0113 158.68)','oklch(32.94% 0.0401 158.68)');
  set('color-background-fill-secondary-negative-hover','oklch(93.13% 0.0099 25)','oklch(32.94% 0.064 25)');
  set('color-background-fill-secondary-warning-hover','oklch(93.13% 0.0376 82.36)','oklch(32.94% 0.0578 82.36)');
  set('color-background-fill-ghost-hover color-background-fill-ghost-information-hover','oklch(48.15% 0.075 231.49 / 0.08)','oklch(65.56% 0.0959 231.49 / 0.08)');
  set('color-background-fill-ghost-negative-hover','oklch(48.15% 0.1571 25 / 0.08)','oklch(65.56% 0.1795 25 / 0.08)');
  set('color-background-fill-ghost-warning-hover','oklch(48.15% 0.0971 82.36 / 0.08)','oklch(65.56% 0.1325 82.36 / 0.08)');
  set('color-background-fill-ghost-positive-hover','oklch(48.15% 0.0826 158.68 / 0.08)','oklch(65.56% 0.1101 158.68 / 0.08)');
  set('color-background-fill-ghost-neutral-hover','oklch(17.76% 0 0 / 0.08)','oklch(97.31% 0 0 / 0.08)');
  set('color-background-fill-secondary-active','oklch(91.41% 0 0)','oklch(35.68% 0 0)');
  set('color-background-fill-secondary-information-active','oklch(91.41% 0.0127 231.49)','oklch(35.68% 0.0434 231.49)');
  set('color-background-fill-secondary-positive-active','oklch(91.41% 0.0163 158.68)','oklch(35.68% 0.0474 158.68)');
  set('color-background-fill-secondary-negative-active','oklch(91.41% 0.0142 25)','oklch(35.68% 0.0786 25)');
  set('color-background-fill-secondary-warning-active','oklch(91.41% 0.049 82.36)','oklch(35.68% 0.0647 82.36)');
  set('color-background-fill-ghost-active color-background-fill-ghost-information-active','oklch(48.15% 0.075 231.49 / 0.14)','oklch(65.56% 0.0959 231.49 / 0.14)');
  set('color-background-fill-ghost-negative-active','oklch(48.15% 0.1571 25 / 0.14)','oklch(65.56% 0.1795 25 / 0.14)');
  set('color-background-fill-ghost-warning-active','oklch(48.15% 0.0971 82.36 / 0.14)','oklch(65.56% 0.1325 82.36 / 0.14)');
  set('color-background-fill-ghost-positive-active','oklch(48.15% 0.0826 158.68 / 0.14)','oklch(65.56% 0.1101 158.68 / 0.14)');
  set('color-background-fill-ghost-neutral-active','oklch(17.76% 0 0 / 0.14)','oklch(97.31% 0 0 / 0.14)');
  return map;
}

// CSS px at DPR 1. Native icon buttons use fixed boxes, not their UA line-height.
// Stock secondary and heading lines truncate to Chromium's 1/64px layout grid.
function measurements(on,phone) {
  const line=on&&!phone?20:24, small=on?16:20-1/64;
  const button=phone?40:32, tool=phone?32:24;
  const block=on?6:4;
  const action=phone?`${block}px 8px`:`${block}px 8px ${block}px 14px`;
  const panel=line+12+48, composer=panel+small+22;
  const padding={title:phone?'0px 4px':'0px 16px 0px 0px',account:phone?'0px':'0px 4px',
    rail:'0px 8px',new:action,search:action,archive:phone?'0px 8px':'0px 8px 0px 14px',
    foot:phone?'8px 16px 0px 14px':'16px 14px 0px 20px',start:'8px 0px',where:'0px 2px',
    composer:'6px 0px',panel:'5px',field:'6px 15px',model:'0px 7px'};
  const rounded='open more account new search archive collapse inbox things settings where panel attach send model'.split(' ');
  const rail=phone?318:303, content=phone?366:800;
  // Text-sized widths are checked against the measured text range below.
  const widths={title:phone?390:1440,open:48,more:0,rail,new:phone?254:257,search:rail-16,
    tree:rail-16,archive:rail-16,foot:rail,pi:20,collapse:tool,inbox:tool,things:tool,settings:tool,
    start:phone?366:768,mark:52,composer:content,panel:content,field:content-2,attach:32,send:32,
    footer:phone?378:784,...(phone?{account:44,end:44}:{})};
  const heights={title:phone?52:40,open:48,more:0,end:phone?44:40,account:phone?44:line,
    rail:2*button+(phone?48:40),new:button,search:button,tree:phone?40:32,archive:phone?40:32,
    foot:41,pi:20,collapse:tool,inbox:tool,things:tool,settings:tool,
    start:composer+small+(phone?200:188)-1/64,mark:52,heading:24-1/64,secondary:small,where:small,
    composer,panel,field:line+12,attach:32,send:32,footer:small+2,model:small+2};
  const primary=on?(phone?18:17):21, secondary=on?15:18;
  const text={account:phone?secondary:primary,new:primary,search:primary,archive:phone?primary:secondary,
    heading:on?21:24,secondary,where:secondary,model:secondary};
  const rangeOwner={title:'account',end:'account',rail:'new',tree:'archive',start:'heading',composer:'model',footer:'model'};
  const smallIcon=on?14.390625:16.796875;
  const icons={title:phone?20:0,more:0,open:20,rail:20,new:20,search:20,tree:20,archive:20,foot:20,
    collapse:20,inbox:20,things:20,settings:20,start:52,secondary:smallIcon,where:smallIcon,
    composer:20,panel:20,attach:20,send:20};
  return key=>({width:widths[key],height:heights[key],padding:padding[key]??'0px',
    radius:rounded.includes(key)?(on?'6px':'3px'):'0px',icon:icons[key],
    owner:rangeOwner[key],label:text[rangeOwner[key]??key]});
}

function checkMeasurements(c,layout,measure,context) {
  for(const [key,t] of Object.entries(c)) {
    const m=measure(key), id=context+' '+key;
    assert.deepEqual([t.radius,t.padding],[m.radius,m.padding],id+' radius/padding');
    const visible=layout[key].visible;
    assert.equal(t.box.height,visible?m.height:0,id+' height');
    if(!visible || m.width!==undefined)assert.equal(t.box.width,visible?m.width:0,id+' width');
    if(m.icon===undefined)assert.equal(t.icon,null,id+' icon');
    else {
      const side=visible?m.icon:0;
      assert.deepEqual([t.icon?.width,t.icon?.height],[side,side],id+' icon dimensions');
    }
    if(m.label===undefined)assert.equal(t.label,null,id+' label');
    else {
      assert.equal(t.label?.height,visible?m.label:0,id+' text height');
      assert(visible?t.label.width>=4:t.label.width===0,id+' text width');
      if(m.owner)assert.deepEqual(t.label,c[m.owner].label,id+' text range');
    }
  }
  for(const [key,extra] of Object.entries({heading:0,model:16,where:8+c.where.icon.width,secondary:2+c.where.box.width}))
    assert.equal(c[key].box.width,c[key].label.width+extra,context+' '+key+' text fit');
  if(c.title.box.width===sizes.desktop[0]) {
    assert.equal(c.account.box.width,c.account.label.width+8,context+' account width');
    if(c.end)assert.equal(c.end.box.width,c.account.box.width,context+' title end');
  }
}

// Native buttons keep Chromium defaults. Archive uses primary type on phone.
function typography(key,on,phone) {
  if(['more','open','collapse','inbox','things','settings','attach','send'].includes(key))
    return {family:'Arial',size:'13.3333px',line:'normal',weight:'400'};
  const small=['model','secondary','where'].includes(key) || key==='archive' && !phone;
  const [size,line]=key==='heading'?[18,24]:small?(on?[12,16]:[14,20]):on&&!phone?[14,20]:[16,24];
  return {family:on?'ui-sans-serif, system-ui, sans-serif':stockField.family,
    size:size+'px',line:line+'px',weight:key==='heading'?'550':key==='where'?'600':'400'};
}

export function rendered(o,device,on,drawer=false) {
  const c=o.controls,phone=device==='phone';
  assert.equal(c.title.box.width,sizes[device][0]);
  const requireVisible=keys=>{for(const k of keys)assert(o.layout[k]?.visible,`missing ${k}`)};
  if(!drawer) {
    assert.equal(o.layout.model.count,1);
    requireVisible(['title','account','mark','heading','field','secondary','where','attach','send','footer','model','panel']);
    assert(o.layout.model.regions.includes('footer') && !o.layout.model.regions.includes('title'));
    assert(c.model.box.y>=c.field.box.y+c.field.box.height);
    if(phone)requireVisible(['open']);
    if(o.layout.thinking)assert(o.layout.thinking.regions.includes('footer'));
    for(const k of ['location','figures'])if(o.layout[k])assert(o.layout[k].regions.includes('footer') && c[k].box.x>c.model.box.x);
  }
  if(!phone || drawer) {
    requireVisible(['new','search','archive','foot','pi','inbox','things','settings']);
    if(!phone) {
      requireVisible(['collapse']);
      assert.deepEqual([c.new,c.search,c.archive].map(row=>row.box.height),[32,32,32],'desktop rail rhythm');
    }
    assert(o.layout.pi.regions.includes('foot') && o.logos.pi.fills.length);
  }
  for(const [key,t] of Object.entries(c)) {
    const {family,size,line,weight}=t;
    assert.deepEqual({family,size,line,weight},typography(key,on,phone),
      `${device} ${o.scheme} ${on?'on':'stock'} ${drawer?'drawer':'start'} ${key} typography`);
  }
  checkMeasurements(c,o.layout,measurements(on,phone),
    `${device} ${o.scheme} ${on?'on':'stock'} ${drawer?'drawer':'start'}`);
  if(!on) {
    for(const [key,value] of Object.entries(stockTokens(o.scheme)))assert.equal(o.tokens[key],value,key);
    for(const [key,value] of Object.entries(stockField))assert.equal(c.field[key],value,'stock field '+key);
    return;
  }
  const dark=o.scheme==='dark',primary=dark?[234,232,230]:[44,42,40],secondary=dark?[168,165,163]:[98,95,93];
  const canvas=dark?[21,17,16]:[250,250,248];
  function type(key,color,size,line,weight) {
    const t=c[key]; assert.deepEqual(t.ink,color,key+' ink'); assert(t.ratio>=4.5,key+' contrast '+t.ratio);
    assert.deepEqual([t.size,t.line,t.weight,t.family],[size+'px',line+'px',String(weight),'ui-sans-serif, system-ui, sans-serif'],key+' typography');
  }
  if(!drawer) {
    assert.deepEqual(c.title.bg,canvas);assert.deepEqual(c.panel.bg,dark?[42,40,39]:[236,234,232]);
    type('field',primary,phone?16:14,phone?24:20,400);
    type('secondary',secondary,12,16,400); type('where',primary,12,16,600); type('model',primary,12,16,400);
    assert.deepEqual([c.attach.box.height,c.attach.radius,c.panel.radius],[32,'6px','6px']);
    assert(o.focus.style==='solid' && parseFloat(o.focus.width)>0 && o.focus.ratio>=3,'Attach focus '+JSON.stringify(o.focus));
    assert.deepEqual(o.focus.ring,o.focus.expected);
  }
  if(!phone || drawer){
    type('new',secondary,phone?16:14,phone?24:20,400);
    assert.equal(c.new.radius,'6px');assert.equal(c.new.box.height,phone?40:32);
  }
}

function rgb(value) {
  assert(Array.isArray(value) && value.length===3 && value.every(n=>Number.isInteger(n) && n>=0 && n<=255));
}

function contrast(a,b) {
  const lum=rgb=>rgb.reduce((v,c,i)=>v+[.2126,.7152,.0722][i]*(c<=10?c/3294.6:((c/255+.055)/1.055)**2.4),.05);
  return Math.max(lum(a),lum(b))/Math.min(lum(a),lum(b));
}

function geometry(b,visible,key) {
  assert([b.x,b.y,b.cx,b.cy,b.width,b.height].every(Number.isFinite),key);
  assert(b.width>=0 && b.height>=0 && (!visible || b.width*b.height>0),key);
  assert.equal(b.cx,b.x+b.width/2,key);
  assert.equal(b.cy,b.y+b.height/2,key);
}

// Pinned Chromium paints, including stock translucent focus and disabled Send.
// Each row is stock light, stock dark, plugin light, plugin dark.
function palette(scheme,on) {
  const i=Number(on)*2+Number(scheme==='dark');
  return {
    canvas:[[252,252,252],[27,27,27],[250,250,248],[21,17,16]][i],
    panel:[[238,238,238],[46,46,46],[236,234,232],[42,40,39]][i],
    primary:[[17,17,17],[246,246,246],[44,42,40],[234,232,230]][i],
    secondary:[[94,94,94],[171,171,171],[98,95,93],[168,165,163]][i],
    primaryCSS:['oklch(0.1776 0 0)','oklch(0.9731 0 0)'][i],
    secondaryCSS:['oklch(0.4815 0 0)','oklch(0.742 0 0)'][i],
    accent:['oklch(0.4815 0.075 231.49)','oklch(0.742 0.077 231.49)',
      'oklab(0.48603 -0.0390041 -0.156263)','oklab(0.776139 -0.0767159 -0.100565 / 0.9)'][i],
    account:[[42,101,129],[120,181,212],[8,92,183],[78,178,226]][i],
    send:[[160,183,195],[75,99,112],[144,177,212],[56,96,114]][i],
    ring:[[173,200,212],[61,101,120],[124,121,120],[140,139,138]][i],
    expected:[[51,128,164],[76,155,193],[124,121,120],[140,139,138]][i],
  };
}

function controlPaint(key,p) {
  const accent=key==='account'||key==='send';
  const role=['new','search','archive','secondary'].includes(key)?'secondary':'primary';
  const ink=accent?p[key]:p[role];
  const color=accent?p.accent:p[role+'CSS']??'rgb('+ink.join(', ')+')';
  const bg=['panel','field','attach','send'].includes(key)?p.panel:p.canvas;
  return {color,ink,bg,opacity:key==='send'?0.4:1};
}

const icons='new search tree archive collapse inbox things settings open attach send where'.split(' ');
const labels='new search tree archive account heading secondary where model'.split(' ');
function evidence(o, pair, device, scheme, on, drawer=false) {
  assert.deepEqual(Object.keys(o.layout).sort(),Object.keys(selectors).sort());
  assert.deepEqual(Object.keys(o.controls).sort(),Object.keys(o.layout).filter(k=>o.layout[k]!==null).sort());
  if(!on)assert.deepEqual(o.controls.title.bg,scheme==='light'?[252,252,252]:[27,27,27],'stock canvas');
  assert.equal(o.route,'coding-start');
  assert.equal(o.scheme,scheme);
  assert.equal(o.sheets,Number(on));
  const wanted=expected(scheme,device);
  assert.deepEqual(Object.keys(o.tokens).sort(),Object.keys(wanted).sort());
  for(const [key,value] of Object.entries(o.tokens)) {
    assert(typeof value==='string' && value.trim(),key);
    if(on && (!key.startsWith('--semantic-color-') || key==='--semantic-color-background-canvas'))
      assert.equal(value.replaceAll(' ',''),wanted[key].replaceAll(' ',''),key);
  }
  assert.notDeepEqual(o.tokens,pair.tokens);
  const p=palette(scheme,on);
  if(!drawer) {
    const f=o.focus;
    assert.deepEqual([f.width,f.bg,f.ring,f.expected],['3px',p.panel,p.ring,p.expected],'focus paints');
    assert.equal(f.style,'solid');
    assert.match(f.width,/^[\d.]+px$/);
    assert(Number(f.width.slice(0,-2))>0 && Number.isFinite(f.ratio) && f.ratio>0);
    rgb(f.ring); rgb(f.bg); rgb(f.expected);
    assert(Math.abs(f.ratio-contrast(f.ring,f.bg))<1e-9,'focus contrast');
  }
  rendered(o,device,on,drawer);
  for(const key of ['rail','new','search','tree','archive','foot','pi','inbox','things','settings','start','composer'])
    assert(o.layout[key],key);
  for(const [key,entry] of Object.entries(o.layout)) {
    if(entry===null)continue;
    assert(entry.parent && Array.isArray(entry.regions) && Number.isInteger(entry.order) && entry.count>0,key);
    assert.equal(typeof entry.visible,'boolean');
    const c=o.controls[key], b=c.box;
    geometry(b,entry.visible,key);
    for(const [part,required] of [['icon',icons],['label',labels]]) {
      if(c[part]===null && !required.includes(key) && pair.controls[key]?.[part]===null)continue;
      geometry(c[part],entry.visible && required.includes(key),key+' '+part);
    }
    assert(Number.isFinite(c.opacity) && c.opacity>=0 && c.opacity<=1,key);
    assert(c.color && c.family && c.size && c.line && c.weight && c.radius && c.padding,key);
    assert.equal(typeof c.clipped,'boolean');
    const {color,ink,bg,opacity}=c;
    assert.deepEqual({color,ink,bg,opacity},controlPaint(key,p),device+' '+scheme+' '+key+' paints');
    rgb(c.bg); rgb(c.ink);
    assert(Math.abs(c.ratio-contrast(c.ink,c.bg))<1e-9,key+' contrast');
    if(['pi','mark','home'].includes(key)) {
      const logo=o.logos[key];
      assert.match(logo.markup,/^<svg\b/);
      assert(logo.fills.length && logo.fills.every(Boolean));
      assert.deepEqual([logo.width,logo.height],[b.width,b.height]);
    }
  }
  samePlaces(o,pair);
}

function check(records, run) {
  assert(run && records.length === names.length);
  assert.deepEqual(records.map(r => r.path).sort(), [...names].sort());
  assert.equal(new Set(records.map(r => r.sha256)).size,8);
  for (const {device,scheme,state,path,width,height,sha256,observations:o,...rest} of records) {
    assert.deepEqual(rest,{run});
    assert.equal(path,`${device}-${scheme}-${state}.png`);
    assert.deepEqual([width,height],sizes[device]);
    assert.match(sha256,/^[a-f0-9]{64}$/);
    const pair = records.find(r => r.device === device && r.scheme === scheme && r.state !== state).observations;
    if(state==='stock') {
      const peer=records.find(r=>r.device!==device && r.scheme===scheme && r.state===state);
      assert.deepEqual(o.tokens,peer.observations.tokens,scheme+' stock token disagreement');
    }
    // Color preference cannot change layout on this same settled start screen.
    const other=records.find(r=>r.device===device && r.state===state && r.scheme!==scheme).observations;
    function compareGeometry(view,peer) {
      for(const [key,c] of Object.entries(view.controls)) {
        const p=peer.controls[key];
        assert(p,path+' missing '+key);
        for(const part of ['box','icon','label','clipped'])
          assert.deepEqual(c[part],p[part],`${path} ${key} ${part} across schemes`);
      }
    }
    evidence(o,pair,device,scheme,state==='on');
    compareGeometry(o,other);
    if(device==='phone') {
      assert.deepEqual(o.drawer.tokens,o.tokens);
      compareGeometry(o.drawer,other.drawer);
      evidence(o.drawer,pair.drawer,device,scheme,state==='on',true);
    } else assert.equal(o.drawer,undefined);

  }
}

// Decode the files read back from disk, not just the buffers returned by screenshot().
export async function validateInventory(dir, records, page) {
  check(records,basename(dir));
  assert.deepEqual(readdirSync(dir).filter(x=>/\.png$/i.test(x)).sort(),[...names].sort());
  const pixels = new Set();
  for (const r of records) {
    // Computed CSS and the oracle may spell equivalent colors differently.
    const wanted=expected(r.scheme,r.device);
    const errors=await page.evaluate(({tokens,wanted,on,title})=>{
      const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
      function paint(value) {
        if(!CSS.supports('color',value))throw Error('invalid color: '+value);
        ctx.clearRect(0,0,1,1); ctx.fillStyle=value; ctx.fillRect(0,0,1,1);
        return String(ctx.getImageData(0,0,1,1).data);
      }
      const errors=[];
      if(paint(tokens['--semantic-color-background-canvas'])!==String([...title,255]))errors.push('title');
      if(on)for(const key of Object.keys(wanted))
        if(key.startsWith('--semantic-color-') && paint(tokens[key])!==paint(wanted[key]))errors.push(key);
      return errors;
    },{tokens:r.observations.tokens,wanted,on:r.state==='on',title:r.observations.controls.title.bg});
    assert.deepEqual(errors,[],r.path+' paints');
    const bytes = readFileSync(join(dir,r.path));
    assert.equal(digest(bytes),r.sha256);
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    const hash = await page.evaluate(async ({data,width,height,background})=>{
      const image = new Image(); image.src = `data:image/png;base64,${data}`;
      await image.decode();
      if (image.width !== width || image.height !== height) throw Error('dimensions');
      const canvas = document.createElement('canvas'); canvas.width=width; canvas.height=height;
      const ctx = canvas.getContext('2d'); ctx.drawImage(image,0,0);
      const raw = ctx.getImageData(0,0,width,height).data.buffer;
      if (new Set(new Uint32Array(raw)).size < 32) throw Error('blank');
      const rgba=new Uint8Array(raw);
      let matches=0;
      for(let i=0;i<rgba.length;i+=4) {
        if(rgba[i]===background[0] && rgba[i+1]===background[1] && rgba[i+2]===background[2] && rgba[i+3]===255)matches++;
      }
      if(matches<width*height*.2)throw Error('PNG canvas mismatch');
      return String(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)));
    },{data:bytes.toString('base64'),width:r.width,height:r.height,background:r.observations.controls.title.bg});
    assert(!pixels.has(hash),'repeated image'); pixels.add(hash);
  }
}

// Review 3: replay each previously accepted edit independently against fresh captures.
export function rejectContradictions(records) {
  const translate=(keys,dx,dy)=>o=>{
    for(const key of keys.split(' ')) {
      const [name,part]=key.split('.');
      const c=o.controls[name];
      for(const b of (part?[c[part]]:[c.box,c.icon]).filter(Boolean)) {
        b.x+=dx;b.cx+=dx;b.y+=dy;b.cy+=dy;
      }
    }
  };
  // Review of 7d2a09f: these edits reached image processing with valid centers.
  const resize=(height,...paths)=>o=>{
    for(const path of paths) {
      const b=path.split('.').reduce((value,k)=>value[k],o.controls);
      b.height=height;b.y=b.cy-height/2;
    }
  };
  const change=(key,prop,value)=>o=>o.controls[key][prop]=value;
  const stock='desktop-light-stock',on='desktop-light-on',phone='phone-light-on';
  const drawer=edit=>o=>edit(o.drawer);
  const labels=resize(1,'composer.label','footer.label','model.label');
  const staleStock=(key,value)=>(o,get)=>{
    const mobile=get('phone-light-stock');
    for(const view of [o,mobile,mobile.drawer])view.tokens[key]=value;
  };
  for(const [target,edit] of [
    [phone,labels],[on,labels],[on,resize(1,'model.label')],
    [phone,resize(1,'field.box')],[on,resize(1,'field.box')],[phone,drawer(resize(1,'field.box'))],
    [stock,resize(24,'new.box')],[stock,resize(20,'attach.box')],[on,resize(20,'search.box')],
    [phone,drawer(resize(20,'attach.box'))],
    [stock,o=>{const b=o.controls.attach.box;b.cy-=3;b.height=26}],
    [on,change('new','padding','80px')],[on,change('new','padding','4px 8px 4px 14px')],
    [stock,change('new','padding','8px 8px 8px 14px')],[on,change('search','padding','4px 8px 4px 14px')],
    [stock,change('field','padding','invalid')],[on,change('field','padding','80px')],
    [on,change('attach','padding','80px')],[stock,change('new','radius','not-a-radius')],
    [stock,change('new','radius','6px')],[stock,change('attach','radius','6px')],
    [on,change('search','radius','3px')],[on,change('field','radius','invalid')],
    [phone,drawer(change('attach','radius','3px'))],
    [stock,staleStock('--semantic-dimension-radius-small','6px')],
    [stock,staleStock('--semantic-color-background-surface','oklch(20.1% 0 0)')],
    // Review of 3d5d125: these independent corruptions all passed.
    ...[['phone',128],['desktop',176]].map(([device,dx])=>[device+'-light-on',o=>{
      const b=o.controls.footer.box;
      b.x+=dx;b.width-=2*dx;
      translate('model.box model.label footer.label composer.label',dx,0)(o);
    }]),
    ['desktop-light-on',translate('send',-290,0)],
    ['desktop-light-on',translate('new.icon',120,0)],
    ...['text-secondary','focus-ring'].map(role=>['desktop-light-stock',(o,get)=>{
      const key='--semantic-color-'+role;
      o.tokens[key]=get('desktop-dark-stock').tokens[key];
    }]),
    ['desktop-light-stock',(o,get)=>o.controls.model.family=get('desktop-light-on').controls.model.family],
    ['phone-light-on',o=>o.drawer.controls.field.size='9px'],
    ['phone-light-on',translate('model.box model.label footer.label composer.label',128,0)],
    ['desktop-light-on',translate('model.box model.label footer.label composer.label',176,0)],
    ['desktop-light-stock',(o,get)=>o.tokens['--semantic-color-text-primary']=get('desktop-dark-stock').tokens['--semantic-color-text-primary']],
    ['desktop-light-stock',(o,get)=>o.tokens['--semantic-font-family-ui']=get('desktop-light-on').tokens['--semantic-font-family-ui']],
    ['desktop-light-stock',o=>o.controls.field.size='not-a-size'],
    ['desktop-light-stock',(o,get)=>{
      for(const key of ['family','size','line'])o.controls.field[key]=get('desktop-light-on').controls.field[key];
    }],
    ['desktop-light-on',translate('inbox',24,0)],
    ['desktop-light-on',translate('search search.label',0,24)],
    ['desktop-light-on',translate('send',80,0)],
    ['desktop-light-on',translate('settings',160,0)],
    ['desktop-light-on',translate('footer.box footer.label model.box model.label composer.label',0,240)],
    ['desktop-light-on',translate('pi.box foot.icon',-36,0)],
    ['desktop-light-on',translate('model.label',0,80)],
    ['desktop-light-on',o=>o.controls.pi.clipped=true],
    ['desktop-light-on',translate('foot pi collapse inbox things settings',0,-240)],
    ['desktop-light-on',(o,get)=>o.focus=get('desktop-dark-on').focus],
    ...['desktop','phone'].map(d=>[d+'-light-stock',(o,get)=>o.controls.field=get(d+'-dark-stock').controls.field]),
    ['desktop-light-on',o=>o.controls.secondary.color='rgb(168, 165, 163)'],
    ['desktop-light-on',o=>o.controls.field.opacity=0],
  ]) {
    const copy=structuredClone(records);
    const get=id=>copy.find(r=>r.path===id+'.png').observations;
    edit(get(target),get);
    assert.throws(()=>check(copy,records[0].run),assert.AssertionError,target+' contradiction');
  }
}

if (import.meta.main) {
  assert.equal(process.argv[2],'--self-test');
  const rows = names.map(path=>{
    const [device,scheme,state] = path.slice(0,-4).split('-');
    const [width,height] = sizes[device];
    const phone=device==='phone',dark=scheme==='dark',on=state==='on';
    const p=palette(scheme,on);
    const tokens=on?expected(scheme,device):stockTokens(scheme);
    const measure=measurements(on,phone);
    const layout=Object.fromEntries(Object.keys(selectors).map(k=>[k,null])),controls={},logos={};
    const keys='title account mark heading field secondary where attach send footer model panel rail new search tree archive foot pi inbox things settings start composer'.split(' ');
    keys.push(phone?'open':'collapse');
    for(const [order,k] of keys.entries()) {
      const regions=k==='model'?['footer']:k==='pi'?['foot']:[];
      layout[k]={parent:'div',regions,order,count:1,visible:true};
      const m=measure(k), cy=['model','footer'].includes(k)?245:200;
      const box=(width,height)=>({x:0,y:cy-height/2,width,height,cx:width/2,cy});
      const extra={model:16,where:8+m.icon,account:8,secondary:102}[k]??0;
      const w=m.width??(k==='secondary'?140:100);
      controls[k]={box:box(w,m.height),clipped:false,
        icon:m.icon===undefined?null:box(m.icon,m.icon),label:m.label?box(w-extra,m.label):null,
        ...controlPaint(k,p),...typography(k,on,phone),radius:m.radius,padding:m.padding};
      if(k==='heading' && !on){controls[k].label.y+=1/128;controls[k].label.cy+=1/128}
      if(['pi','mark'].includes(k))logos[k]={markup:'<svg><path/></svg>',fills:['black'],width:w,height:m.height};
    }
    for(const [k,c] of Object.entries(controls)) {
      const owner=measure(k).owner;
      if(owner)c.label={...controls[owner].label};
      c.ratio=contrast(c.ink,c.bg);
    }
    const observations={route:'coding-start',scheme,sheets:Number(on),tokens,layout,controls,logos};
    if(phone)observations.drawer=structuredClone(observations);
    observations.focus={style:'solid',width:'3px',ratio:contrast(p.ring,controls.panel.bg),ring:p.ring,expected:p.expected,bg:controls.panel.bg};
    return {device,scheme,state,path,width,height,sha256:digest(path),run:'fresh',observations};
  });
  check(rows.reverse(),'fresh');
  rejectContradictions(rows);
  for (const mutate of [a=>a.pop(),a=>a[0]=a[1],a=>a[0].run='old',a=>a[0].scheme='other',
    a=>a[0].width++,a=>a[0].sha256=a[1].sha256,a=>a[0].observations.layout.model.parent='title',
    a=>a[0].observations.route='home',a=>delete a[0].observations.controls.field]) {
    const copy=structuredClone(rows); mutate(copy); assert.throws(()=>check(copy,'fresh'));
  }
  // Review 2: corrupt one observation at a time, keeping pair identities valid.
  for(const mutate of [
    o=>{for(const b of [o.controls.model.box,o.controls.model.label]){b.y+=96;b.cy+=96}},
    o=>delete o.controls.attach.icon,o=>delete o.controls.new.label,
    o=>o.controls.new.label.cx++,o=>o.controls.attach.icon=null,
    (o,stock)=>{delete o.layout.share;delete stock.layout.share},
    o=>o.focus.bg=o.focus.ring,o=>o.controls.field.bg=o.controls.field.ink,
    (o,stock,dark)=>Object.assign(stock,dark,{scheme:'light'}),
  ]) {
    const copy=structuredClone(rows);
    const get=id=>copy.find(r=>r.path===`desktop-${id}.png`).observations;
    mutate(get('light-on'),get('light-stock'),get('dark-stock'));
    assert.throws(()=>check(copy,'fresh'),String(mutate));
  }
  // R3 review replay: each isolated corruption used to pass on phone-light-on.
  for(const mutate of [o=>delete o.drawer,o=>delete o.logos,o=>delete o.controls.new,
    o=>delete o.controls.field.size,o=>delete o.focus.width,o=>o.controls.field.box.height=0,
    o=>o.tokens['--semantic-color-background-canvas']='#151110',o=>delete o.drawer.logos.pi,
    o=>o.drawer.layout.pi.visible=false,o=>o.controls.title.bg=[21,17,16],
    o=>{for(const view of [o,o.drawer])view.tokens['--semantic-color-background-canvas']='#151110'}]) {
    const copy=structuredClone(rows);
    mutate(copy.find(r=>r.path==='phone-light-on.png').observations);
    assert.throws(()=>check(copy,'fresh'),String(mutate));
  }
  console.log('paired-inventory: reordered pass; inventory and observation mutations rejected');
}
