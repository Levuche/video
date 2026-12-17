// usage: node stills.cjs <manifest.json> <outdir> <t1,t2,...>
const { chromium } = require('playwright');
const fs = require('fs');
const log = (...a) => fs.writeSync(2, a.join(' ') + '\n');
(async () => {
  const [mf, dir, ts] = process.argv.slice(2);
  const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
  const { width: W, height: H } = m.output;
  const sc = m.scenes[0];
  const page = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#0D0E26}${sc.css}</style></head><body><div id="root" style="position:relative;width:${W}px;height:${H}px;overflow:hidden">${sc.html}</div></body></html>`;
  fs.writeFileSync(dir + '.html', page);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('pageerror', e => log('pageerror', e.message));
  log('goto');
  await p.goto('file://' + require('path').resolve(dir + '.html'), { waitUntil: 'load', timeout: 30000 });
  log('loaded', await p.evaluate(() => typeof window.__timelines?.main));
  fs.mkdirSync(dir, { recursive: true });
  const times = ts.split(',').map(Number);
  for (const [i, t] of times.entries()) {
    await p.evaluate(t => { window.__timelines.main.seek(t, false); }, t);
    fs.writeFileSync(`${dir}/${String(i).padStart(2, '0')}.png`, await p.screenshot({ type: 'png', timeout: 20000 }));
    log('shot', t);
  }
  await b.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
