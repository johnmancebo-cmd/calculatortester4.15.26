// Headless acceptance checks for dist/index.html. Run: node test.cjs
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const URL = 'file://' + path.resolve(__dirname, 'dist/index.html');
const SHOTS = path.resolve(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass: !!pass, detail: String(detail) });

async function helpers(page) {
  return {
    stats: () => page.$$eval('.stat', (els) => els.map((e) => Number(e.querySelector('.sv').textContent))),
    bars: () => page.$$eval('.bar', (els) => els.map((e) => `${e.dataset.county} ${parseInt(e.querySelector('.bn').textContent, 10)}`)),
    rows: () => page.$$eval('.reg tbody .num', (els) => els.map((e) => e.textContent)),
    text: (sel) => page.$eval(sel, (e) => e.innerText),
    focusedOpen: () => page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-open')),
  };
}

(async () => {
  const browser = await chromium.launch();

  // ---------- Desktop, keyboard and mouse, in a far-west time zone ----------
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Pacific/Honolulu' });
  const page = await ctx.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => requests.push(r.url()));
  await page.goto(URL);
  await page.waitForSelector('.stat');
  const h = await helpers(page);

  // Check 1: initial view
  check('1. Initial cards 12 / 4 / 2 / 3', JSON.stringify(await h.stats()) === '[12,4,2,3]', await h.stats());
  check('1. County bars Westchester 4, Orange 3, Rockland 3, Putnam 2',
    JSON.stringify(await h.bars()) === JSON.stringify(['Westchester 4', 'Orange 3', 'Rockland 3', 'Putnam 2']), await h.bars());
  const initialRows = await h.rows();
  check('1. Register shows all 12, sorted by firm matter number as text',
    initialRows.length === 12 && initialRows.join() === initialRows.slice().sort().join(), initialRows.join(' '));
  check('1. Column order', (await page.$$eval('.reg thead th', (t) => t.map((x) => x.textContent))).join('|') ===
    'Firm matter number|Caption|Senior attorney|Associate|Court|County');
  const split = await page.evaluate(() => {
    const a = document.querySelector('.reg-panel').getBoundingClientRect();
    const s = document.querySelector('.split').getBoundingClientRect();
    const c = document.querySelector('.chart').getBoundingClientRect();
    return { reg: a.width / s.width, chartBeside: c.left > a.right };
  });
  check('1. Register about two-thirds width, chart beside it', split.reg > 0.6 && split.reg < 0.7 && split.chartBeside, JSON.stringify(split));
  check('1. Headings and badge', (await h.text('.head')).includes('PARTNER DESK / 01 PORTFOLIO') &&
    (await h.text('h1')) === 'Matters I supervise' && (await h.text('.badge')).includes('Prototype · Fictional data'));
  check('1. Register note text', (await h.text('.note p')) ===
    'Staffing blanks mean not listed, not unassigned. Next action and verified deadline are not supplied. The official docket controls.');
  await page.screenshot({ path: path.join(SHOTS, 'desktop-initial.png'), fullPage: true });

  // Check 2: Westchester then Counsel A, open 0001, back
  await page.click('.bar[data-county="Westchester"]');
  const w = await h.stats();
  check('2. Westchester bar: 4 matters, 2 senior not listed', w[0] === 4 && w[2] === 2, w);
  check('2. Bar marks selection (aria-pressed + County dropdown in sync)',
    (await page.getAttribute('.bar[data-county="Westchester"]', 'aria-pressed')) === 'true' && (await page.inputValue('#f-county')) === 'Westchester');
  await page.selectOption('#f-senior', 'Counsel A');
  check('2. + Senior = Counsel A leaves only 0001-DEMO', (await h.rows()).join() === '0001-DEMO', await h.rows());
  await page.focus('[data-open="0001-DEMO"]');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mcap');
  check('2. Enter on 0001-DEMO opens that file', (await h.text('.mcap')) === 'Alder Works / loading bay' && (await h.text('h1')) === 'Matter detail');
  check('2. Detail shows kept filters', (await h.text('#kept')).includes('County: Westchester') && (await h.text('#kept')).includes('Senior attorney: Counsel A'), await h.text('#kept'));
  await page.click('#back-btn');
  await page.waitForSelector('.reg');
  check('2. Back restores filters and single row', (await h.rows()).join() === '0001-DEMO' &&
    (await page.inputValue('#f-county')) === 'Westchester' && (await page.inputValue('#f-senior')) === 'Counsel A');
  check('2. Back returns keyboard focus to the opened matter number', (await h.focusedOpen()) === '0001-DEMO', await h.focusedOpen());

  // Bar toggle preserves the other filters
  await page.click('.activebar .btn');
  await page.selectOption('#f-court', 'Supreme Court');
  await page.click('.bar[data-county="Westchester"]');
  const supWest = await h.rows();
  await page.click('.bar[data-county="Westchester"]');
  check('Bar toggle: second click clears County only, Court stays', supWest.join() === '0001-DEMO,0005-DEMO' &&
    (await page.inputValue('#f-county')) === '' && (await page.inputValue('#f-court')) === 'Supreme Court' && (await h.rows()).length === 8,
    `${supWest.join()} then ${(await h.rows()).length} rows`);

  // Check 3: search 0003, choose, open
  await page.click('.activebar .btn');
  check('3. Clear filters restores 12', (await h.rows()).length === 12);
  await page.click('#f-matter');
  await page.keyboard.type('0003');
  const opts = await page.$$eval('#matter-options [role=option] .on', (e) => e.map((x) => x.textContent));
  check('3. Typing 0003 narrows options to 0003-DEMO', opts.join() === '0003-DEMO', opts.join());
  check('3. Typing alone does not filter the register', (await h.rows()).length === 12);
  await page.click('#matter-options [role=option]');
  check('3. Choosing 0003-DEMO filters the register', (await h.rows()).join() === '0003-DEMO');
  await page.click('[data-open="0003-DEMO"]');
  await page.waitForSelector('.mcap');
  const venue = await h.text('.g-venue'), team = await h.text('.g-team'), dates = await h.text('.g-dates'), docket = await h.text('.g-docket');
  check('3. Cedar Quay / easement, Rockland, Counsel A', (await h.text('.mcap')) === 'Cedar Quay / easement' && venue.includes('Rockland') && team.includes('Counsel A'));
  check('3. Associate shows Not listed', /Associate\s+Not listed/.test(team), team.replace(/\n/g, ' / '));
  check('3. Source Matter ID shows Not supplied', /Source Matter ID\s+Not supplied/.test(venue), venue.replace(/\n/g, ' / '));
  check('3. RJI shows Jun 5, 2026 (no time-zone shift, Honolulu clock)', /Request for Judicial Intervention\)\s+Jun 5, 2026/.test(dates), dates.replace(/\n/g, ' / '));
  const bodyText = await page.innerText('body');
  check('3. Jun 5, 2026 appears once, only under Source dates / not deadlines',
    bodyText.split('Jun 5, 2026').length === 2 && !docket.includes('Jun'), docket.replace(/\n/g, ' / '));
  check('3. Docket check: Next action / Next verified deadline Not supplied',
    docket.includes('Next action: Not supplied') && docket.includes('Next verified deadline: Not supplied'));
  await page.screenshot({ path: path.join(SHOTS, 'desktop-detail-0003.png'), fullPage: true });

  // Check 4: shared source ID S-06
  await page.selectOption('#d-sel', '0006-DEMO');
  const c6 = await h.text('.mcap'), v6 = await h.text('.g-venue');
  await page.selectOption('#d-sel', '0007-DEMO');
  const c7 = await h.text('.mcap'), v7 = await h.text('.g-venue');
  check('4. 0006 and 0007 share S-06 but show different captions and counties',
    c6 === 'Finch Yard / access lane' && v6.includes('Putnam') && c7 === 'Grove Lane / service agreement' && v7.includes('Rockland') &&
    v6.includes('S-06') && v7.includes('S-06'), `${c6} (${v6.includes('Putnam') ? 'Putnam' : '?'}) vs ${c7} (${v7.includes('Rockland') ? 'Rockland' : '?'})`);
  const d12 = await (async () => { await page.selectOption('#d-sel', '0012-DEMO'); return h.text('.g-dates'); })();
  check('Dates format: 0012 Nov 4, 2025 / Feb 9, 2026 / Sep 10, 2026 / Jul 17, 2025',
    ['Nov 4, 2025', 'Feb 9, 2026', 'Sep 10, 2026', 'Jul 17, 2025'].every((d) => d12.includes(d)), d12.replace(/\n/g, ' / '));
  await page.click('#back-btn');
  check('4. Switching files on detail did not change filters', (await h.rows()).join() === '0003-DEMO' && (await page.inputValue('#f-matter')) === '0003-DEMO');

  // Check 5: City Court + Putnam
  await page.click('.activebar .btn');
  await page.selectOption('#f-court', 'City Court');
  check('5. Non-county filter rescales bars (City Court)', JSON.stringify(await h.bars()) === JSON.stringify(['Westchester 1', 'Orange 1', 'Rockland 0', 'Putnam 0']), await h.bars());
  await page.click('.bar[data-county="Putnam"]');
  check('5. City Court + Putnam: no rows, message, four zeros', (await h.rows()).length === 0 &&
    (await h.text('.empty-t')) === 'No matters match these filters' && JSON.stringify(await h.stats()) === '[0,0,0,0]', await h.stats());
  check('5. Controls stay available on empty result', (await page.isEnabled('#f-court')) && (await page.isVisible('.bar[data-county="Putnam"]')));
  await page.screenshot({ path: path.join(SHOTS, 'desktop-empty.png'), fullPage: false });
  await page.click('.empty .btn');
  check('5. Clear filters restores all 12', (await h.rows()).length === 12 && JSON.stringify(await h.stats()) === '[12,4,2,3]');

  check('No runtime or console errors', errors.length === 0, errors.join(' | '));
  check('No network beyond the page and its two local React files', requests.every((u) => u.startsWith('file://')) && requests.length === 3, requests.length + ' requests');
  await ctx.close();

  // ---------- Direct entry to detail, far-east time zone ----------
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Pacific/Kiritimati' });
  const p2 = await ctx2.newPage();
  await p2.goto(URL);
  await p2.waitForSelector('.tab');
  await p2.click('.tab:has-text("Matter detail")');
  check('Direct detail entry: "Select one matter number." and no file chosen',
    (await p2.innerText('.pick-t')) === 'Select one matter number.' && (await p2.$('.mcap')) === null && (await p2.inputValue('#d-sel')) === '');
  await p2.selectOption('#d-sel', '0003-DEMO');
  check('Dates stable in UTC+14 too (RJI Jun 5, 2026)', (await p2.innerText('.g-dates')).includes('Jun 5, 2026'));
  await ctx2.close();

  // ---------- Check 6: narrow screen, keyboard only ----------
  const ctx3 = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true });
  const m = await ctx3.newPage();
  await m.goto(URL);
  await m.waitForSelector('.stat');
  const hm = await helpers(m);
  const noHScroll = () => m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  check('6. No horizontal page scroll (register, 375px)', await noHScroll());
  const layout = await m.evaluate(() => {
    const s = [...document.querySelectorAll('.stat')].map((e) => e.getBoundingClientRect());
    const f = [...document.querySelectorAll('.fgrid .field')].map((e) => e.getBoundingClientRect());
    const b = document.querySelector('.mlink').getBoundingClientRect();
    return { twoPerRow: s[0].top === s[1].top && s[2].top > s[0].top && s[2].top === s[3].top, stacked: f.every((r) => Math.abs(r.left - f[0].left) < 1), tapH: b.height, tapW: b.width };
  });
  check('6. Two summary cards per row, filters stacked', layout.twoPerRow && layout.stacked, JSON.stringify(layout));
  check('6. Matter number tap target at least 44px tall', layout.tapH >= 44, `${layout.tapH}px x ${layout.tapW}px`);
  await m.screenshot({ path: path.join(SHOTS, 'mobile-register.png'), fullPage: true });

  let tabs = 0;
  while (tabs < 80 && !(await m.evaluate(() => document.activeElement && document.activeElement.dataset.county === 'Westchester'))) { await m.keyboard.press('Tab'); tabs++; }
  await m.keyboard.press('Enter');
  check('6. Keyboard: Tab to Westchester bar, Enter selects it', (await hm.rows()).length === 4 && (await m.inputValue('#f-county')) === 'Westchester', `${tabs} tabs`);
  let back = 0;
  while (back < 20 && (await hm.focusedOpen()) !== '0005-DEMO') { await m.keyboard.press('Shift+Tab'); back++; }
  await m.keyboard.press('Enter');
  await m.waitForSelector('.mcap');
  check('6. Keyboard: Enter on 0005-DEMO opens Elm Hall / entryway', (await m.innerText('.mcap')) === 'Elm Hall / entryway');
  check('6. No horizontal page scroll (detail, 375px)', await noHScroll());
  await m.screenshot({ path: path.join(SHOTS, 'mobile-detail.png'), fullPage: true });
  await m.keyboard.press('Tab');
  const onBack = await m.evaluate(() => document.activeElement.id);
  await m.keyboard.press('Enter');
  await m.waitForSelector('.reg');
  check('6. Keyboard: Tab reaches Back, Enter returns with county kept and focus on 0005-DEMO',
    onBack === 'back-btn' && (await hm.rows()).length === 4 && (await m.inputValue('#f-county')) === 'Westchester' && (await hm.focusedOpen()) === '0005-DEMO',
    `focus after back: ${await hm.focusedOpen()}`);
  await ctx3.close();
  await browser.close();

  const failed = results.filter((r) => !r.pass);
  for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.pass ? '' : '  -> ' + r.detail}`);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
