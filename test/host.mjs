import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { userInfo } from 'node:os';
import * as fs from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const checkout = resolve(import.meta.dirname, '..');
const base = join(checkout, '.pipeline-artifacts');
const node = process.execPath;
const runtime = resolve(node, '../../..');
const pi = join(runtime, 'pi-roam/node_modules/@earendil-works/pi-roam');
const cli = join(pi, 'dist/pi-roam.js');
const pw = process.env.FACELIFT_PW;
const chrome = process.env.FACELIFT_CHROME;
const version = '1.10.0';

function check(ok, reason = 'target guard') {
  if (!ok) throw new Error(reason);
}
function prerequisites() {
  const home = userInfo().homedir;
  check(runtime === fs.realpathSync.native(join(home,'Library/Application Support/Pi/runtime/410596a0ea9e89c8034eba25e23471fa093b3c32d0902e969c7d1fda50d30cf6')));
  check(node === join(runtime, 'node/bin/node'));
  check(JSON.parse(fs.readFileSync(join(pi, 'package.json'))).version === version);
  check(pw === join(home,'.bun/install/cache/playwright-core@1.65.2@@@1/index.mjs'));
  check(chrome === join(home,'Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'));
  fs.accessSync(cli); fs.accessSync(pw); fs.accessSync(chrome, fs.constants.X_OK);
}
function directory(path, privateMode = true) {
  const st = fs.lstatSync(path);
  check(st.isDirectory() && st.uid === process.getuid() && fs.realpathSync(path) === path);
  check(privateMode ? (st.mode & 0o777) === 0o700 : !(st.mode & 0o022));
  return st.ino;
}
function allocate() {
  directory(checkout, false);
  directory(base, false);
  const root = fs.mkdtempSync(join(base, 'host-'));
  const owned = new Map([[root, directory(root)]]);
  function folder(name) {
    const path = join(root, name);
    fs.mkdirSync(path, {mode: 0o700});
    owned.set(path, directory(path));
    return path;
  }
  const data = folder('data');
  const cwd = folder('work');
  const tmp = folder('tmp');
  const env = { PATH: `${dirname(node)}:/usr/bin:/bin:/usr/sbin:/sbin`, LANG: 'en_US.UTF-8',
    NODE_ENV: 'production', HOME: folder('home'), TMPDIR: tmp, TMP: tmp, TEMP: tmp,
    XDG_CACHE_HOME: folder('cache'), XDG_STATE_HOME: folder('state'), XDG_DATA_HOME: folder('share'),
    XDG_CONFIG_HOME: folder('config'), XDG_RUNTIME_DIR: folder('run'), npm_config_cache: folder('npm') };
  // Long socket paths are handled by Pi's built-in macOS short-link facility.
  let started = false, disposed = false;
  function validate() {
    check(!disposed);
    for (const [path, ino] of owned) check(directory(path) === ino);
  }
  function dispatch(argv, send) {
    validate();
    const [exe, entry, flag, target, ...args] = argv;
    check(exe === node && entry === cli && flag === '--dir' && target === data);
    if (args[0] === 'server') {
      check(!started && fs.readdirSync(data).length === 0);
      check(args.length === 3 && args[1] === '--port' && args[2] === '0');
      started = true;
    } else {
      check(started && approved(args));
    }
    return send(argv);
  }
  function dispose() {
    if (disposed) return;
    validate(); disposed = true;
    fs.rmSync(root, {recursive: true});
    check(!fs.existsSync(root));
  }
  return {data, cwd, env, validate, dispatch, dispose};
}
function approved(args) {
  return [['status'], ['apply'], ['plugin','list','--json'],
    ...['off','on'].map(x => ['plugin',x,'local.facelift','--only'])]
    .some(row => row.length === args.length && row.every((x,i) => x === args[i]));
}
function verify(text, data, pid, port) {
  check(Number.isInteger(port) && port > 0 && port <= 65535);
  const rows = text.trim().split('\n');
  check(rows.shift() === 'running');
  for (const [name,value] of Object.entries({'data directory':data, port, pid, workers:'none', version})) {
    check(rows.shift() === `  ${name.padEnd(16)}${value}`);
  }
  check(rows.length === 1 && rows[0].startsWith('  started'));
  return `http://127.0.0.1:${port}`;
}
function consume(origin, link) {
  const prefix = `${origin}/_pi-roam/sign-in/owner/#`;
  check(link.startsWith(prefix) && /^[a-zA-Z0-9_-]{20,}$/.test(link.slice(prefix.length)));
  return link;
}
function accepts(origin, url) {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' && !u.username && !u.password && u.origin === origin;
  } catch { return false; }
}
// Chromium Fetch pauses each hop, unlike Playwright route.continue on a redirect.
async function restrict(page, origin) {
  const session = await page.context().newCDPSession(page);
  session.on('Fetch.requestPaused', ({requestId, request}) => {
    const pass = accepts(origin, request.url);
    session.send(pass ? 'Fetch.continueRequest' : 'Fetch.failRequest', pass ? {requestId} :
      {requestId, errorReason:'BlockedByClient'}).catch(() => page.close().catch(() => {}));
  });
  await session.send('Fetch.enable', {patterns:[{urlPattern:'http://*'}, {urlPattern:'https://*'}]});
}
function bounded(work, ms) {
  let timer;
  return Promise.race([work, new Promise((_,reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  })]).finally(() => clearTimeout(timer));
}
function launch(target, args, children) {
  return target.dispatch([node, cli, '--dir', target.data, ...args], ([exe,...params]) => {
    const child = spawn(exe, params, {cwd:target.cwd, env:target.env, stdio:['ignore','pipe','ignore']});
    const record = {child, output:''};
    children.add(record);
    child.stdout.setEncoding('utf8').on('data', chunk => {
      if (record.output.length < 4_000_000) record.output += chunk;
    });
    child.on('error', () => { record.failed = true; });
    record.done = new Promise(resolve => child.once('close', code => {
      children.delete(record); resolve(code);
    }));
    return record;
  });
}
async function stop(record) {
  const {child,done} = record;
  if (child.pid && child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  try { return await bounded(done, 10000); }
  catch {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    return bounded(done, 3000);
  }
}
// Pi 1.10 canonicalizes --dir, then maps long socket names under Darwin's
// per-user temp. Inspect only our exact hash, never enumerate that folder.
function socketAlias(target) {
  const tmp = execFileSync('/usr/bin/getconf',['DARWIN_USER_TEMP_DIR'],
    {env:target.env, cwd:target.cwd, timeout:3000, encoding:'utf8'}).trim();
  check(tmp.startsWith('/'));
  const parent = fs.realpathSync(tmp);
  directory(parent);
  const folder = join(parent,'pi');
  const hash = createHash('sha256').update(target.data).digest('hex').slice(0,16);
  const alias = join(folder,hash);
  const stat = path => fs.lstatSync(path,{throwIfNoEntry:false});
  if (stat(folder)) directory(folder);
  check(!stat(alias));
  return () => {
    target.validate();
    if (!stat(folder)) return;
    directory(folder);
    const st = stat(alias);
    if (!st) return;
    check(st.isSymbolicLink() && st.uid === process.getuid() && fs.readlinkSync(alias) === target.data);
    fs.unlinkSync(alias);
  };
}
function install(target) {
  target.validate();
  const plugins = join(target.data, 'plugins');
  if (!fs.existsSync(plugins)) fs.mkdirSync(plugins,{mode:0o700});
  directory(plugins);
  const dest = join(plugins, 'local.facelift');
  fs.mkdirSync(dest, {mode:0o700});
  for (const name of ['package.json','plugin.json','plugin.ts','web.tsx','facelift.css','README.md','CHANGELOG.md']) {
    const source = join(checkout,name);
    check(fs.lstatSync(source).isFile());
    fs.copyFileSync(source,join(dest,name),fs.constants.COPYFILE_EXCL);
  }
}

async function withCleanup(run, cleanup) {
  try { return await run(); }
  finally { await cleanup(); }
}

export async function withHost(callback) {
  let stage = 'runtime prerequisites', target, server, browser, opening, auth, port, link;
  const children = new Set();
  let closed = false, unlinkSocket;
  let cancel;
  const interrupted = new Promise((_,reject) => { cancel = () => reject(new Error('interrupted')); });
  const signals = ['SIGTERM','SIGINT','SIGHUP'];
  for (const signal of signals) process.on(signal, cancel);
  function live() {
    check(!closed && children.has(server) && !server.failed && !server.child.killed &&
      server.child.exitCode === null && server.child.signalCode === null);
  }
  async function command(...args) {
    live();
    const call = launch(target,args,children);
    check(await bounded(call.done,35000) === 0 && !call.failed, 'private CLI failed');
    live(); return call.output;
  }
  async function status() {
    return verify(await command('status'),target.data,server.child.pid,port);
  }
  const host = {
    async cli(...args) {
      try { check(approved(args)); await status(); return await command(...args); }
      catch { throw new Error('private CLI rejected or failed'); }
    },
    async addPlugin() {
      live(); install(target); await host.cli('apply');
    },
    async withPage(device, osScheme, use) {
      stage = 'verified status';
      const origin = await status();
      check(['desktop','phone'].includes(device) && ['dark','light'].includes(osScheme));
      const mobile = device === 'phone';
      const context = await browser.newContext({viewport:mobile ? {width:390,height:844} : {width:1440,height:900},
        deviceScaleFactor:1, isMobile:mobile, hasTouch:mobile, colorScheme:osScheme,
        serviceWorkers:'block', storageState:auth});
      try {
        context.setDefaultTimeout(12000);
        const page = await context.newPage();
        await restrict(page,origin);
        stage = 'owner authentication';
        live();
        const url = auth ? origin : consume(origin, link);
        link = undefined;
        await page.goto(url,{waitUntil:'commit'});
        await page.waitForURL(u => u.origin === origin && u.pathname === '/', {waitUntil:'domcontentloaded'});
        await page.waitForFunction(() => localStorage.getItem('pi.sign-in') && !document.documentElement.hasAttribute('data-pi-roam-signed-out'));
        auth ??= await context.storageState();
        stage = 'authenticated page callback';
        return await use(page);
      } finally { await context.close(); }
    }
  };
  async function run() {
    prerequisites(); stage = 'private directories'; target = allocate();
    stage = 'socket isolation'; unlinkSocket = socketAlias(target);
    stage = 'foreground startup';
    server = launch(target,['server','--port','0'],children);
    for (let i=0; i<350 && !server.output.includes('. Open '); i++) { live(); await sleep(100); }
    live();
    const prefix = `Pi Roam on ${target.data}, port `;
    const line = server.output.split('\n').find(x => x.startsWith(prefix));
    const parts = line?.slice(prefix.length).match(/^(\d+)\. Open (\S+)$/);
    check(parts); port = Number(parts[1]);
    stage = 'verified status';
    const origin = await status();
    link = consume(origin, parts[2]); server.output = '';
    stage = 'browser launch';
    // Playwright itself creates its temporary browser profile in the parent TMPDIR.
    check(process.env.TMPDIR?.startsWith(`${base}/`));
    directory(process.env.TMPDIR,false);
    const {chromium} = await import(pathToFileURL(pw));
    live();
    // Deny even popup/worker requests outside this port. No proxy can resolve.
    opening = chromium.launch({executablePath:chrome, headless:true, env:target.env,
      handleSIGINT:false, handleSIGTERM:false, handleSIGHUP:false, timeout:20000,
      args:['--proxy-server=http://blocked.invalid:80','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
        `--proxy-bypass-list=<-loopback>;${origin};ws://127.0.0.1:${port}`]});
    browser = await opening;
    live();
    console.log(`Node ${process.version} Pi ${version} Chromium ${browser.version()}`);
    stage = 'host callback';
    const result = await callback(host);
    live(); return result;
  }
  return withCleanup(async () => {
    try { return await bounded(Promise.race([run(),interrupted]),205000); }
    catch { throw new Error(`isolated host failed: ${stage}`); }
  }, async () => {
    closed = true;
    try {
      let safe = true;
      try {
        if (opening) {
          const launched = await opening;
          await bounded(launched.close(),8000);
          safe = !launched.isConnected();
        }
      } catch { safe = false; }
      const exits = await Promise.allSettled([...children].map(stop));
      check(safe && !children.size && exits.every(x => x.status === 'fulfilled'), 'shutdown uncertain; quarantined');
      unlinkSocket?.();
      target?.dispose();
      if (server) check(server.child.exitCode === 0, 'unclean foreground shutdown');
    } catch { throw new Error('isolated host failed: shutdown or private cleanup'); }
    finally { for (const signal of signals) process.off(signal,cancel); }
  });
}

async function selfTest() {
  prerequisites();
  const target = allocate();
  const vector = [node,cli,'--dir',target.data,'server','--port','0'];
  const calls = [];
  const send = argv => calls.push(argv);
  try {
    const alias = join(target.cwd,'linked'); fs.symlinkSync(target.data,alias);
    const saved = join(target.cwd,'saved');
    fs.renameSync(target.data,saved);
    fs.symlinkSync(saved,target.data);
    assert.throws(() => target.dispatch(vector,send));
    fs.unlinkSync(target.data);
    fs.renameSync(saved,target.data);
    for (const bad of [vector.toSpliced(2,2), ...[base,alias,target.cwd,undefined].map(x => vector.with(3,x)),
      vector.with(6,'3001'), [...vector,'--dir',target.data], [...vector,'--port','0']]) {
      assert.throws(() => target.dispatch(bad,send));
    }
    assert.equal(calls.length,0);
    target.dispatch(vector,send);
    assert.throws(() => target.dispatch(vector,send));
    const origin = 'http://127.0.0.1:31000';
    const foreign = 'http://127.0.0.1:31001';
    assert.throws(() => consume(origin,foreign+'/_pi-roam/sign-in/owner/#'+'a'.repeat(32)));
    const running = `running\n  data directory  ${target.data}\n  port            31000\n  pid             42\n  workers         none\n  version         1.10.0\n  started         now`;
    assert.equal(verify(running,target.data,42,31000),origin);
    for (const changed of [running.replace(target.data,base),running.replace('31000','31001'),running.replace('42\n','43\n')]) {
      assert.throws(() => verify(changed,target.data,42,31000));
    }
    // Replay a redirect on the real pause handler, with no network calls.
    let pause;
    const session = {
      on(name,handler) { assert.equal(name,'Fetch.requestPaused'); pause = handler; },
      async send(method,params) { calls.push([method,params.requestId]); }
    };
    await restrict({context:() => ({newCDPSession:async () => session})},origin);
    for (const [requestId,url] of [origin,foreign,'https://127.0.0.1:31000'].entries()) {
      pause({requestId,request:{url},redirectedRequestId:requestId ? requestId-1 : undefined});
    }
    assert.deepEqual(calls,[vector,['Fetch.enable',undefined],['Fetch.continueRequest',0],
      ['Fetch.failRequest',1],['Fetch.failRequest',2]]);
    let cleanups = 0;
    await assert.rejects(withCleanup(async () => { throw new Error('interrupted'); },
      () => { cleanups++; target.dispose(); }), /interrupted/);
    assert.equal(cleanups,1);
    target.dispose(); assert.equal(fs.existsSync(target.data),false);
    assert.throws(() => target.dispatch(vector,send));
  } finally { target.dispose(); }
  console.log('guard-targets PASS: fresh scoped argv, escapes, overrides, redirects, stale link, interruption and double disposal');
}
if (import.meta.main) {
  try { check(process.argv[2] === '--self-test'); await selfTest(); }
  catch (e) { console.error('guard-targets failed',e.stack.match(/host\.mjs:[0-9]+/g)); process.exitCode = 1; }
}
