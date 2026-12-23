import { withHost } from './host.mjs';
import * as fs from 'node:fs';
import { join, relative } from 'node:path';
import assert from 'node:assert/strict';

const start = performance.now();
let stage = 'startup';
try {
  await withHost(host => host.withPage('desktop','light',async page => {
    stage = 'preferences';
    const origin = new URL(page.url()).origin;
    await page.goto(`${origin}/?modal=pi.chrome.me/preferences`);
    const choice = page.locator('[data-preference-choice="pi.chrome.theme"]');
    await choice.waitFor();
    stage = 'font measurement';
    const widths = await page.evaluate(async () => {
      await document.fonts.ready;
      const ctx = document.createElement('canvas').getContext('2d');
      return ['system-ui','ui-monospace'].map(face => {
        ctx.font = `16px ${face}`;
        const sample = 'Rendered Pi 01234';
        const m = ctx.measureText(sample);
        return document.fonts.check(ctx.font,sample) && m.actualBoundingBoxAscent > 0 && m.width;
      });
    });
    assert(widths.every(n => n > 0));
    console.log('font widths system-ui, ui-monospace',widths);
    stage = 'dark choice';
    await choice.click();
    await page.getByText('Dark',{exact:true}).click();
    await page.locator('html[data-color-scheme="dark"]').waitFor();
    stage = 'system choice';
    await choice.click();
    await page.getByText('System',{exact:true}).click();
    await page.locator('html:not([data-color-scheme])').waitFor();
    stage = 'private capture';
    // Capture only the theme picker, never the owner's name in the surrounding chrome.
    assert.match((await choice.textContent()).replace(/\s/g,''), /^ThemeSystem$/);
    const png = await choice.screenshot({animations:'disabled'});
    console.log("capture size",png.readUInt32BE(16),png.readUInt32BE(20));
    const ok = await page.evaluate(async data => {
      const img = new Image(); img.src = `data:image/png;base64,${data}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width; canvas.height = img.height;
      const ctx = canvas.getContext('2d'); ctx.drawImage(img,0,0);
      const pixels = ctx.getImageData(0,0,img.width,img.height).data;
      return img.width > 40 && img.height > 10 && new Set(new Uint32Array(pixels.buffer)).size > 16;
    },png.toString('base64'));
    assert(ok);
    stage = 'writable output';
    const folder = join(import.meta.dirname,'../.pipeline-artifacts');
    let dest = folder;
    for (const part of ['facelift','smoke']) {
      dest = join(dest,part);
      if (!fs.existsSync(dest)) fs.mkdirSync(dest,{mode:0o700});
      assert.equal(fs.realpathSync(dest),dest);
    }
    const file = join(fs.mkdtempSync(join(dest,'stock-')),'theme.png');
    fs.writeFileSync(file,png,{flag:'wx'});
    assert(fs.readFileSync(file).equals(png));
    console.log(relative(join(import.meta.dirname,'..'),file));
    stage = 'shutdown';
  }));
  console.log(`stock-smoke PASS: authenticated, dark → system, fonts, decoded PNG, shutdown (${((performance.now()-start)/1000).toFixed(1)}s)`);
} catch (e) {
  console.error('stock-smoke failed:',stage,e.message.startsWith('isolated host failed:') ? e.message : 'prerequisite or teardown');
  process.exitCode = 1;
}
