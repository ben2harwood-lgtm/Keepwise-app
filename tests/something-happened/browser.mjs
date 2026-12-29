// Run with node tests/something-happened/browser.mjs (set PLAYWRIGHT_CHROMIUM_EXECUTABLE if needed). Opens the real
// path inside the real sign-in gate, without a server, and tries every way a kept record can stay, change or go.
import { b, choose, KEY, ok, out, P, world } from "./browser-world.mjs";

/** A kept record opens only from the list, never from an ordinary choice. */
const carryOn = async (p) => { await p.getByRole('button', { name: 'Open a saved record' }).click(); await p.getByRole('button', { name: /^Carry on/ }).first().click(); await p.waitForTimeout(250); };
const landed = p => p.evaluate(() => { const at = document.activeElement; return at.tagName === 'H2' && at.closest('div').nextElementSibling?.textContent.includes('999') ? at.textContent : `${at.tagName} ${at.id}`; });
const raw = p => p.evaluate(k => localStorage.getItem(k), KEY), txt = p => p.locator('#keep-money').innerText(), next = p => p.locator('#next-money').innerText();
const bank = async (p, r = 'AB 123') => { await p.locator('#money-bank input[type=text]').fill(r); await p.getByRole('button', { name: /I've called the bank/ }).click(); };
/** From the panel at the end. The open step has the same button (see 'refresh'). */
const keep = p => p.locator('[id^=keep-]').getByRole('button', { name: 'Keep this on this device' }).and(p.locator(':visible')).click();
const run = (n, f) => f().catch(e => ok(n + ' threw', false, e.message.slice(0, 300)));
await Promise.all([
  run('basic', async () => {
    const w = await world({ deviceScaleFactor: 2 });
    let p = await w.open();
    ok('no keep button before anything is typed', await p.getByRole('button', { name: 'Keep this on this device' }).count() === 0);
    await bank(p);
    ok('nothing kept before pressing', await raw(p) === null && !(await p.evaluate(() => JSON.stringify(localStorage))).includes('AB 123'));
    await keep(p); await p.waitForTimeout(150);
    ok('kept on press', (await raw(p)).includes('AB 123'));
    ok('says kept', (await txt(p)).includes('Kept on this device.'));
    ok('focus on heading', await p.evaluate(() => document.activeElement.id) === 'keep-heading-money');
    await p.getByRole('button', { name: /Secure your accounts/ }).first().click();
    await p.locator('#money-secure input').first().check();
    ok('later tick kept', (await raw(p)).includes('"secure":["password"]'));
    ok('no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0);
    const before = await raw(p);
    await p.reload();
    await choose(p, 'Money was sent');
    await p.waitForTimeout(300);
    ok('an ordinary choice never opens what is kept', !(await p.locator('body').innerText()).includes('AB 123') && (await txt(p)).includes('Open the kept record') && await raw(p) === before);
    await p.getByRole('button', { name: 'Choose a different problem' }).and(p.locator(':visible')).click();
    await carryOn(p);
    ok('comes back', await next(p) === 'Secure your accounts' && (await p.locator('#money-bank').innerText()).includes('AB 123'));
    ok('opening changes nothing', await raw(p) === before);
    await p.emulateMedia({ media: 'print' });
    ok('print shows the facts only', /AB 123/.test(await p.locator('body').innerText()) && !/Hang up/.test(await p.locator('body').innerText()), await p.locator('body').innerText());
    await p.emulateMedia({ media: 'screen' });
    await p.getByRole('button', { name: 'Delete this record' }).click();
    ok('focus on cancel', await p.evaluate(() => document.activeElement.textContent) === 'Don’t delete it');
    ok('still there while asking', await raw(p) !== null);
    await p.getByRole('button', { name: 'Don’t delete it' }).click();
    await p.waitForTimeout(100);
    ok('cancel keeps it', await raw(p) === before);
    await p.getByRole('button', { name: 'Delete this record' }).click();
    await p.getByRole('button', { name: 'Delete it now' }).click(); await p.waitForTimeout(300);
    ok('deleted', await raw(p) === null && await next(p) === 'Contact the bank or payment provider' && (await txt(p)).includes('Deleted from this browser profile'));
    ok('form blank', await p.locator('#money-bank input[type=text]').inputValue() === '');
    await p.waitForTimeout(200);
    ok('not written back', await raw(p) === null);
    await bank(p, 'ZZ 9');
    ok('after delete nothing kept again', await raw(p) === null);
    ok('nothing sent', w.sent.length === 0, w.sent.join());
    ok('no page errors', !w.errs.length, w.errs.join('|').slice(0, 400));
    await w.c.close();
  }),
  run('leave', async () => {
    const w = await world();
    for (const [problem, id] of [[null, ''], ['Money was sent', 'money'], ['A phone is lost', 'phone'], ['Someone got into', 'account'], ['bullied online', 'bullying'], ["picture is being shared", 'picture'], ['spent money', 'spending']]) {
      const p = await w.c.newPage();
      await p.goto('http://localhost/library');
      await p.goto(P); await p.waitForSelector('#root h2');
      if (problem) await p.getByRole('button', { name: problem }).click();
      await p.waitForTimeout(100);
      const exit = p.getByRole('link', { name: 'Leave this page now' });
      ok(`one way out, in view at the top (${id})`, await exit.count() === 1 && await exit.evaluate((e) => e.getBoundingClientRect().bottom < innerHeight));
      await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(50);
      ok(`and still in view at the end (${id})`, await exit.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom < innerHeight && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e; }));
      if (id === 'money') await p.locator('#money-bank input[type=text]').fill('AB 123');
      // As Next does when it refreshes the page: the tab's state is written afresh.
      if (id === 'spending') { await p.reload(); await p.waitForSelector('#root h2'); await p.waitForTimeout(100); await p.evaluate(() => history.replaceState({ router: 'new' }, '')); }
      if (id === 'phone') await p.evaluate(() => history.replaceState({ router: 'new' }, ''));
      await exit.click();
      await p.waitForURL('https://www.bbc.co.uk/weather');
      ok(`nothing to go forward to (${id})`, await p.goForward() === null);
      await p.goBack();
      if (id) { ok(`back finds the first page of the site (${id})`, new URL(p.url()).pathname === '/', p.url()); await p.goBack(); }
      ok(`then the page before (${id})`, new URL(p.url()).pathname === '/library', p.url());
      await p.close();
    }
    await w.c.close();
  }),
  run('leave from anywhere', async () => {
    const w = await world();
    const weather = 'https://www.bbc.co.uk/weather';
    // By keyboard, before the sign-in check has finished (roll-61 Q03 J01-1).
    await w.c.addCookies([{ name: 'slow', value: '3000', domain: 'localhost', path: '/' }]);
    let p = await w.c.newPage();
    await p.goto('http://localhost/library'); await p.goto(P);
    await p.getByRole('link', { name: 'Leave this page now' }).waitFor();
    await p.keyboard.press('Tab');
    ok('reached by keyboard while the sign-in is checked', await p.evaluate(() => !!document.querySelector('[data-kw-checking]') && document.activeElement.textContent === 'Leave this page now'), await p.evaluate(() => document.activeElement.outerHTML.slice(0, 100)));
    await p.keyboard.press('Enter');
    await p.waitForURL(weather); await p.goBack();
    ok('and Back finds the page before', new URL(p.url()).pathname === '/library', p.url());
    await p.close();
    await w.c.clearCookies({ name: 'slow' });
    // Through emergency help, from its three places, by any number of steps (roll-61 Q03 J01-2).
    for (const [name, steps] of [['Official help', 3], ['Official help', 0], ['See emergency help.', 2]]) {
      p = await w.c.newPage();
      await p.goto('http://localhost/library'); await p.goto(P); await p.waitForSelector('#root h2');
      if (steps) { await choose(p, 'Money was sent'); await p.locator('#money-bank input[type=text]').fill('AB 123'); await p.getByRole('button', { name: 'Choose a different problem' }).click(); }
      if (steps === 3) await choose(p, 'bullied online');
      await p.getByRole('link', { name }).and(p.locator(':visible')).first().click();
      await p.waitForURL(/\/emergency/); await p.waitForSelector('#other');
      ok(`emergency help opens (${name} ${steps})`, (await p.locator('body').innerText()).includes('Emergency help') && (name === 'Official help' || p.url().endsWith('#grooming')), p.url());
      ok(`with nothing ahead (${name} ${steps})`, await p.goForward() === null);
      await p.goBack();
      ok(`Back from it doesn't find the plan (${name} ${steps})`, new URL(p.url()).pathname === '/', p.url());
      await p.goForward(); await p.waitForSelector('#other');
      await p.getByRole('link', { name: 'Leave this page now' }).click();
      await p.waitForURL(weather);
      ok(`nor Forward after leaving (${name} ${steps})`, await p.goForward() === null);
      const seen = [];
      for (let n = 0; n < 2; n += 1) { await p.goBack(); seen.push(new URL(p.url()).pathname); }
      ok(`nor Back after leaving (${name} ${steps})`, seen.join() === '/,/library', seen.join());
      await p.close();
    }
    // Help was asked for and never came, then the reader goes on. The links must still work, and lead back the same way.
    p = await w.c.newPage(); let stopped = true;
    await p.route('**/emergency*', (route) => stopped ? route.fulfill({ status: 204 }) : route.fallback());
    await p.goto('http://localhost/library'); await p.goto(P); await p.waitForSelector('#root h2');
    await choose(p, 'Money was sent'); await p.locator('#money-bank input[type=text]').fill('AB 123');
    // Pressed from inside the page, because Playwright's own clicks wait for the page that never comes.
    const press = async (name) => { await p.evaluate((words) => [...document.querySelectorAll('a, button')].find((each) => each.textContent.includes(words) && each.offsetParent).click(), name); await p.waitForTimeout(400); };
    await press('Official help'); await press('Official help');
    ok('help that never came leaves the page as it was', await p.evaluate(() => document.querySelector('#money-bank input[type=text]').value) === 'AB 123');
    await press('Choose a different problem'); await press('bullied online');
    stopped = false;
    await press('Official help'); await p.waitForURL(/\/emergency/); await p.waitForSelector('#other');
    await p.goBack();
    ok('and pressed again later it opens, with no plan behind it', new URL(p.url()).pathname === '/', p.url());
    await p.goBack(); ok('nor behind that', new URL(p.url()).pathname === '/library', p.url());
    await p.close();
    // The same, then the browser's own Back: it returns to the question, not to another page.
    p = await w.c.newPage(); stopped = true;
    await p.route('**/emergency*', (route) => stopped ? route.fulfill({ status: 204 }) : route.fallback());
    await p.goto('http://localhost/library'); await p.goto(P); await p.waitForSelector('#root h2');
    await choose(p, 'Money was sent'); await press('Official help'); await press('Choose a different problem'); await press('bullied online');
    ok('after help that never came the address is this page again', await p.evaluate(() => location.pathname) === new URL(P).pathname);
    await p.evaluate(() => history.back()); await p.waitForTimeout(300);
    ok('and Back returns to the question', await p.evaluate(() => location.pathname + document.querySelector('#root h2').textContent) === `${new URL(P).pathname}What happened?`);
    await p.close();
    // Leave pressed while a slow browser is still on its way to help: the way out wins, and nothing is passed over.
    p = await w.c.newPage();
    await p.goto('http://localhost/library'); await p.goto(P); await p.waitForSelector('#root h2');
    await choose(p, 'Money was sent'); await p.getByRole('button', { name: 'Choose a different problem' }).click();
    await p.evaluate(() => { const go = history.go.bind(history); history.go = (by) => { setTimeout(() => go(by), 400); }; });
    await p.evaluate(() => { const link = (words) => [...document.querySelectorAll('a')].find((each) => each.textContent.includes(words)); link('Official help').click(); setTimeout(() => link('Leave this page now').click(), 20); });
    await p.waitForURL(weather);
    const past = []; for (let n = 0; n < 2; n += 1) { await p.goBack(); past.push(new URL(p.url()).pathname); }
    ok('Leave pressed on the way to help still leaves, past nothing it should not', past.join() === '/,/library', past.join());
    await p.close();
    // Before the sign-in check has finished, with steps from before a refresh.
    p = await w.c.newPage();
    await p.goto('http://localhost/library'); await p.goto(P); await p.waitForSelector('#root h2'); await choose(p, 'Money was sent');
    await w.c.addCookies([{ name: 'slow', value: '5000', domain: 'localhost', path: '/' }]);
    await p.reload(); await p.getByRole('link', { name: 'Leave this page now' }).waitFor();
    await p.evaluate(() => { const link = document.createElement('a'); link.href = '/emergency'; link.textContent = 'band'; document.body.prepend(link); });
    await p.getByRole('link', { name: 'band' }).click(); await p.waitForURL(/\/emergency/); await p.waitForSelector('#other');
    await p.goBack(); await p.waitForTimeout(100); const one = new URL(p.url()).pathname; await p.goBack();
    ok('a link above the page does the same while the sign-in is checked', one === '/' && new URL(p.url()).pathname === '/library', `${one} ${p.url()}`);
    await p.close();
    await w.c.close();
  }),
  run('refresh', async () => {
    const w = await world({ deviceScaleFactor: 2 });
    const p = await w.open();
    const step = p.locator('#money-bank'), button = step.getByRole('button', { name: 'Keep this on this device' });
    ok('says a refresh loses it before anything is typed', (await step.innerText()).includes("If you refresh or close this page, you may lose") && await button.count() === 0);
    await bank(p);
    ok('then offers to keep it in the same step, with who could see it', await button.isVisible() && (await step.innerText()).includes('Anyone using this browser may see'));
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/keep-in-step.png`, fullPage: true });
    ok('still nothing kept without asking', await raw(p) === null);
    await button.click(); await p.waitForTimeout(200);
    ok('kept from there', (await raw(p)).includes('AB 123') && await button.count() === 0 && !(await step.innerText()).includes('you may lose'));
    ok('and says so there, with the focus', await p.evaluate(() => document.activeElement.textContent) === 'Kept on this device.');
    ok('the next press lands, wherever the page is', await (async () => {
      const header = p.locator('button[aria-controls=money-secure]'), box = await header.boundingBox();
      await p.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7); await p.waitForTimeout(100);
      return await header.getAttribute('aria-expanded') === 'true' && await step.isHidden();
    })());
    ok('the link to the panel moves there and leaves the address alone', await (async () => {
      await p.getByRole('link', { name: 'Keep, print or clear this' }).first().click(); await p.waitForTimeout(50);
      const at = await p.evaluate(() => [document.activeElement.id, location.hash].join());
      return at === 'keep-heading-money,';
    })());
    await p.reload(); await carryOn(p);
    ok('a refresh then loses nothing', (await step.innerText()).includes('AB 123'));
    await w.c.close();
  }),
  run('signout', async () => {
    const w = await world();
    const p = await w.open();
    await bank(p);
    await keep(p); await p.waitForTimeout(150);
    await p.getByRole('button', { name: 'Sign out now' }).click();
    await p.waitForSelector('#other');
    await p.waitForTimeout(300);
    ok('sign-out clears it', await raw(p) === null);
    await w.c.addCookies([{ name: 'who', value: 'a', domain: 'localhost', path: '/' }]);
    const q = await w.open();
    ok('same adult back: gone', await next(q) === 'Contact the bank or payment provider');
    ok('sign-out sent no record', !w.sent.join().includes('AB'));
    await w.c.close();
  }),
  run('other adult', async () => { const w = await world(); const p = await w.open(); await bank(p); await keep(p); await p.waitForTimeout(150); await w.c.addCookies([{ name: 'who', value: 'b', domain: 'localhost', path: '/' }]); const q = await w.open(); ok('another adult sees nothing', await raw(q) === null && await next(q) === 'Contact the bank or payment provider'); await p.waitForTimeout(600); ok('old tab dropped it too', !(await p.locator('body').innerText()).includes('AB 123') && await raw(p) === null); await w.c.close(); }),
  run('expired session', async () => { const w = await world(); const p = await w.open(); await bank(p); await keep(p); await p.waitForTimeout(150); await w.c.clearCookies(); await p.goto(P); await p.waitForTimeout(500); ok('ended session hides it', !(await p.locator('body').innerText()).includes('AB 123')); await w.c.addCookies([{ name: 'who', value: 'a', domain: 'localhost', path: '/' }]); const q = await w.open(P, '2027-01-11T10:00:00Z', null); await carryOn(q); ok('back after signing in', (await p.evaluate(k => localStorage.getItem(k), KEY)).includes('AB 123') && await next(q) === 'Secure your accounts'); await w.c.close(); }),
  run('two tabs', async () => {
    const w = await world();
    const p = await w.open(), q = await w.open();
    await bank(p);
    await bank(q, 'QQ 1');
    await keep(p); await p.waitForTimeout(150);
    await q.waitForTimeout(200);
    ok('second tab told', (await txt(q)).includes('already kept'));
    await q.getByRole('button', { name: 'Open the kept record' }).click();
    await q.waitForTimeout(300);
    ok('second tab opens it', (await q.locator('#money-bank').innerText()).includes('AB 123'));
    await q.getByRole('button', { name: /Secure your accounts/ }).first().click();
    await q.locator('#money-secure input').first().check();
    await p.waitForTimeout(200);
    ok('first tab follows', (await txt(p)).includes('another tab'));
    await p.getByRole('button', { name: /Secure your accounts/ }).first().click();
    ok('tick arrived', await p.locator('#money-secure input').first().isChecked());
    await p.getByRole('button', { name: 'Delete this record' }).click();
    await p.getByRole('button', { name: 'Delete it now' }).click(); await p.waitForTimeout(300);
    await q.waitForTimeout(200);
    ok('deleted in both', await next(q) === 'Contact the bank or payment provider' && (await txt(q)).includes("isn't in this browser profile any more"), `${await next(q)} ${await txt(q)}`);
    await q.locator('#money-secure input').nth(1).check({ force: true }).catch(() => { });
    ok('never comes back', await raw(q) === null);
    ok('tabs no errors', !w.errs.length, w.errs.join('|'));
    await w.c.close();
  }),
  run('time', async () => { const w = await world(); const p = await w.open(); await bank(p); await keep(p); await p.waitForTimeout(150); await p.close(); let q = await w.open('http://localhost/library', '2028-01-10T10:00:00Z'); ok('kept at 12 months less a day', await raw(q) !== null); await q.close(); q = await w.open('http://localhost/library', '2028-01-11T10:00:00Z'); await q.waitForTimeout(200); ok('gone at 12 months from another page', await raw(q) === null); await w.c.close(); }),
  run('damaged', async () => { const w = await world(); let p = await w.open(); await p.evaluate(k => localStorage.setItem(k, '{oops'), KEY); await p.reload(); await choose(p, 'Money was sent'); await p.waitForTimeout(400); ok('damaged explained', (await txt(p)).includes('can\'t be opened')); await bank(p); await p.getByRole('button', { name: /Report it/ }).first().click(); await p.getByLabel('Scotland').check(); await p.locator('#money-report input[type=text]').fill('HALF 2'); ok('damaged is emptied, not overwritten', !/oops|AB/.test(await raw(p)) && (await raw(p)).includes('"plans":null')); await p.getByRole('button', { name: 'Delete this record' }).click(); await p.getByRole('button', { name: 'Delete it now' }).click(); await p.waitForTimeout(300); await p.waitForTimeout(150); ok('damaged deleted', await raw(p) === null); ok('and a plan started beside it stays, with what is half-typed (roll-31 Q04 J01-10)', (await p.locator('#money-bank').innerText()).includes('AB 123') && await p.locator('#money-report input[type=text]').inputValue() === 'HALF 2' && await p.locator('#keep-money').getByRole('button', { name: 'Keep this on this device' }).isVisible()); await w.c.close(); }),
  run('full', async () => { const w = await world(); const p = await w.open(); await bank(p); await p.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; }); await keep(p); await p.waitForTimeout(150); ok('full storage explained', (await txt(p)).includes("couldn't be kept") && await raw(p) === null); await w.c.close(); }),
  run('app', async () => { const w = await world({ userAgent: 'Mozilla KeepWiseApp/1' }); const p = await w.open(); await bank(p); ok('no print button in the apps', await p.getByRole('button', { name: 'Print a copy' }).count() === 0 && !/print/i.test((await p.locator('#root').innerText()).replace('or printed', ''))); await w.c.close(); }),
  run('behind', async () => { const w = await world(); const p = await w.open(); await bank(p); await keep(p); await p.waitForTimeout(150); await p.evaluate(() => { const real = Storage.prototype.setItem; window.mend = () => { Storage.prototype.setItem = real; }; Storage.prototype.setItem = () => { throw new Error('full'); }; }); await p.getByRole('button', { name: /Secure your accounts/ }).first().click(); await p.locator('#money-secure input').first().check(); const all = await p.locator('body').innerText(); ok('a change that is not kept is never called kept', !all.includes('Changes you make are kept') && !all.includes('Kept on this device') && all.split("latest changes aren't kept").length === 2); await p.evaluate(() => window.mend()); await p.getByRole('button', { name: 'Try again' }).click(); await p.waitForTimeout(150); ok('try again keeps it', (await raw(p)).includes('"password"') && (await txt(p)).includes('Kept on this device')); await w.c.close(); }),
  run('replaced date', async () => {
    const w = await world();
    const kept = await w.open();
    await kept.locator('#money-bank input[type=date]').fill('2027-01-08');
    await bank(kept, 'OLD 1');
    const p = await w.open();
    await bank(p, 'NEW 1');
    const chase = async (page) => {
      await page.getByRole('button', { name: /Follow up the money/ }).first().click();
      await page.getByLabel(/A card payment someone/).check();
    };
    await chase(p);
    await p.getByLabel(/When did the bank say/).fill('2027-02-26');
    await chase(kept);
    await keep(kept);
    await p.getByRole('button', { name: 'Open the kept record' }).click();
    await p.waitForTimeout(200);
    ok('a replaced date is gone', await p.getByLabel(/When did the bank say/).inputValue() === '' && (await raw(p)).includes('"promisedOn":null'));
    await p.getByLabel(/When did the bank say/).fill('2027-02-25');
    await kept.waitForTimeout(200);
    ok('the other tab gets the next date', await kept.getByLabel(/When did the bank say/).inputValue() === '2027-02-25');
    await w.c.close();
  }),
  run('problems', async () => {
    const w = await world();
    const p = await w.open(P, '2027-01-11T10:00:00Z', null);
    const shot = (name) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
    const step = (name) => p.getByRole('button', { name }).first().click();
    const wide = async () => await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) > 0;
    const keys = () => p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('member:incident')).sort().join());
    await shot('start');
    ok('asks what happened first', (await p.locator('h2:visible').allInnerTexts()).join() === 'What happened?' && !(await wide()));
    await choose(p, 'being bullied online');
    ok('focus lands above the lines about danger', (await landed(p)).includes('bullied online'), await landed(p));
    ok('opens at the question about danger', await p.locator('#bullying-crime').isVisible() && (await p.locator('section', { has: p.locator('#next-bullying') }).innerText()).includes('meet'));
    await step(/Listen first/);
    for (const box of await p.locator('#bullying-listen input').all()) await box.check();
    await shot('bullying-1');
    await step(/Check whether to tell the police/);
    await p.getByLabel("Yes, or I'm not sure").first().check();
    ok('the police come first', await p.locator('#next-bullying').innerText() === 'Tell the police');
    await shot('bullying-2');
    ok('999 and 101 are one tap away, at the top and beside the answer', await p.locator('section a.button[href="tel:999"]:visible').count() === 1 && await p.locator('#bullying-crime a.button[href="tel:999"]:visible').count() === 1 && await p.locator('a.button[href="tel:101"]:visible').count() === 2);
    await p.getByLabel('No, none of these').check();
    await step(/Keep what you'll need/);
    ok('the image warning is the first thing in the step', (await p.locator('#bullying-keep').innerText()).startsWith("Don't open, save, screenshot"));
    for (const box of await p.locator('#bullying-keep input').all()) await box.check();
    await shot('bullying-3');
    await step(/Stop it reaching them/);
    for (const box of await p.locator('#bullying-app input').all()) await box.check();
    await step(/Tell the school/);
    await p.locator('#bullying-school').getByLabel("Yes, or I'm not sure").check();
    await p.locator('#bullying-school').getByLabel('Wales').check();
    await p.getByRole('button', { name: "I've told the school" }).click();
    ok('suggests a day and says it is ours', (await p.locator('#bullying-school').innerText()).includes("we've suggested a week") && (await p.locator('#bullying-school').innerText()).includes('Monday 18 January 2027'));
    await p.getByLabel('The day you agreed to look at it again').fill('2027-01-14');
    await shot('bullying-5');
    await p.getByLabel("No, it's still happening").check();
    await p.getByRole('button', { name: "I've asked them to look again" }).click();
    await p.getByLabel(/final answer/).check();
    ok('names who comes next in Wales', (await p.locator('#bullying-school').innerText()).includes('ask your local council'));
    await shot('bullying-5b');
    await step(/Look after your child/);
    const home = p.locator('#bullying-after').getByRole('group', { name: 'Where do you live?' });
    ok('bullying: starts from where the school is', await home.getByLabel('Wales').isChecked());
    await home.getByLabel('Northern Ireland').check();
    ok('bullying: another nation changes the helpline', (await p.locator('#bullying-after').innerText()).includes('Parentline NI'));
    await home.getByLabel('Scotland').check();
    ok('bullying: a wrong nation can be put right', (await p.locator('#bullying-after').innerText()).includes('Children First') && !(await p.locator('#bullying-after').innerText()).includes('Parentline NI'));
    ok('bullying: and leaves the school where it is', await p.locator('#bullying-school').getByLabel('Wales').isChecked());
    await shot('bullying-6');
    ok('no sideways scroll in bullying', !(await wide()));
    ok('nothing about bullying kept yet', await keys() === '');
    await p.locator('#keep-bullying').getByRole('button', { name: 'Keep this on this device' }).click();
    await p.locator('#keep-bullying').getByText('Kept on this device.', { exact: true }).waitFor();
    ok('kept under its own key', await keys() === 'member:incident:bullying:v1');
    await p.emulateMedia({ media: 'print' });
    const paper = await p.locator('body').innerText();
    ok('prints its own facts', /Told the school/.test(paper) && !/No reference yet|Choose a different|Childline/.test(paper), paper);
    await p.emulateMedia({ media: 'screen' });

    await p.goBack();
    await p.locator('h2', { hasText: 'What happened?' }).waitFor();
    await p.getByRole('button', { name: 'Open a saved record' }).waitFor();
    ok('back returns to the question without naming what is kept', await p.getByRole('button', { name: 'Open a saved record' }).isVisible() && !/Carry on|Kept/.test(await p.locator('section:visible').first().innerText()));
    await choose(p, 'got into an account');
    ok('the address never names the problem', p.url() === P);
    await p.getByLabel("Yes, or I'm not sure").and(p.locator('#account-money input')).check();
    await p.locator('#account-money input[type=text]').fill('HALF 1');
    await shot('account-1');
    await p.getByRole('button', { name: 'Choose a different problem' }).and(p.locator(':visible')).click();
    await choose(p, 'got into an account');
    ok('a plan that is still open is never shown without asking', !(await p.locator('#account-money').isVisible()));
    await p.getByRole('button', { name: 'Go back to it' }).click();
    ok('nothing typed is lost by looking elsewhere', await p.locator('#account-money input[type=text]').inputValue() === 'HALF 1');
    await p.getByRole('button', { name: "I've called the bank" }).and(p.locator(':visible')).click();
    await step(/Take the account back/);
    ok('the warning about someone at home is in view', (await p.locator('body').innerText()).includes('alert someone you fear'));
    await p.getByText('Who to call').first().click();
    await p.getByLabel('Yes, and nobody else can use it').check();
    await p.getByLabel("No, I'm locked out").check();
    await p.getByRole('button', { name: "I've asked for the account back" }).click();
    await p.getByLabel(/hear by/).and(p.locator('#account-access input')).fill('2027-01-13');
    await shot('account-2');
    await step(/Close the other ways in/);
    await shot('account-3');
    for (const box of await p.locator('#account-others input').all()) await box.check();
    await step(/Warn people and report it/);
    await p.locator('#account-report input[type=checkbox]').first().check();
    await p.locator('#account-report').getByLabel('England or Wales').check();
    await p.locator('#account-report').getByLabel(/not recording a report/).check();
    await shot('account-4');
    ok('waits for the service', await p.locator('#next-account').innerText() === 'Wait for the service');
    ok('no sideways scroll in account', !(await wide()));
    ok('typing in one keeps nothing new', await keys() === 'member:incident:bullying:v1');
    await p.reload();
    await p.locator('h2', { hasText: 'What happened?' }).waitFor();
    ok('the browser history never names the problem', !/account|bullying|money/.test(await p.evaluate(() => JSON.stringify(history.state))));
    await p.goto('http://localhost/library');
    await p.goto(P);
    await carryOn(p);
    await p.waitForFunction(() => document.querySelector('#next-bullying').innerText === 'Take it further');
    ok('bullying comes back', true);
    ok('problems: nothing sent, no errors', !w.sent.length && !w.errs.length, w.errs.join('|').slice(0, 300));
    await w.c.close();
  }),
  run('picture', async () => {
    const w = await world();
    const p = await w.open(P, '2027-01-11T10:00:00Z', "A child's picture");
    const shot = (name) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
    const step = (name) => p.getByRole('button', { name }).first().click();
    ok('the warning is in the top card', (await p.locator('section', { has: p.locator('#next-picture') }).innerText()).includes("Don't open, save, screenshot"), await p.locator('section', { has: p.locator('#next-picture') }).innerText());
    await shot('picture-1');
    await step(/Stay with your child/);
    for (const box of await p.locator('#picture-child input').all()) await box.check();
    await step(/Say what's happened/);
    await p.getByLabel(/^Nude, partly nude/).check();
    await p.getByRole('group', { name: 'Is any of this happening?' }).getByLabel("Yes, or I'm not sure").check();
    ok('picture: the police come first', await p.locator('#next-picture').innerText() === 'Tell the police');
    await shot('picture-2');
    ok('picture: 999, 101 and CEOP are all there', await p.locator('#picture-what a.button[href="tel:999"]').isVisible() && await p.locator('#picture-what a.button[href="tel:101"]').isVisible() && await p.locator('#picture-what a[href*="ceop"]').isVisible());
    await p.getByRole('group', { name: 'Is any of this happening?' }).getByLabel('No, none of these').check();
    await step(/Ask for it to be taken down/);
    ok('picture: nothing about removal before every answer', (await p.locator('#picture-remove').innerText()).includes('answer every question in step 2') && await p.locator('#picture-remove a[href*="takeitdown"]').count() === 0);
    await step(/Say what's happened/);
    await p.getByRole('group', { name: 'Is any of this true?' }).getByLabel('No, none of these').check();
    await shot('picture-2b');
    await step(/Ask for it to be taken down/);
    await p.getByRole('button', { name: "It's been reported" }).click();
    ok('picture: a day to check', (await p.locator('#picture-remove').innerText()).includes('Thursday 14 January 2027'));
    await shot('picture-3');
    await step(/Tell the school/);
    await p.getByLabel(/Yes, I'm not sure, or my child/).check();
    await shot('picture-4');
    await p.getByRole('button', { name: "I've told the school" }).click();
    await step(/Look after your child/);
    ok('picture: no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0);
    await p.locator('#keep-picture').getByRole('button', { name: 'Keep this on this device' }).click();
    await p.locator('#keep-picture').getByText('Kept on this device.', { exact: true }).waitFor();
    const kept = await p.evaluate(() => localStorage.getItem('member:incident:picture:v1'));
    ok('picture: never kept what it shows', kept.includes('removal') && !/sexual|"(kind|pressure|advice)":"/.test(kept));
    await p.reload();
    await carryOn(p);
    await p.waitForFunction(() => document.querySelector('#next-picture').innerText === "Say what's happened");
    ok('picture: asks again after coming back', true);
    await p.emulateMedia({ media: 'print' });
    ok('paper never says what it shows', !/nude|sexual|fake/i.test(await p.locator('body').innerText()));
    // A new threat, and the school wasn't told about it: the next talk starts from today, not from the old one's date.
    await p.emulateMedia({ media: 'screen' });
    await p.clock.setFixedTime(new Date('2027-01-20T10:00:00Z'));
    await p.reload();
    await carryOn(p);
    if (!await p.getByLabel(/^Nude, partly nude/).isVisible()) await step(/Say what's happened/);
    await p.getByLabel(/^Nude, partly nude/).check();
    await p.getByRole('group', { name: 'Is any of this happening?' }).getByLabel("Yes, or I'm not sure").check();
    if (!await p.locator('#picture-school').isVisible()) await p.getByRole('button', { name: /^Step 4/ }).click();
    await p.locator('#picture-school').getByRole('group', { name: /Does the school know/ }).getByLabel(/^No/).click();
    ok('picture: a second talk with the school starts from today', await p.locator('#picture-school input[type=date]').first().inputValue() === '2027-01-20');
    ok('picture: nothing sent, no errors', !w.sent.length && !w.errs.length, w.errs.join('|').slice(0, 300));
    await w.c.close();
  }),
  run('coming back', async () => {
    const w = await world();
    const p = await w.open(P, '2027-01-11T10:00:00Z', 'spent money without asking');
    ok('no privacy note above step 1', !(await p.locator('#next-spending').evaluate((h) => { const all = [...h.closest('section').parentElement.children]; return all.slice(all.indexOf(h.closest('section')), all.findIndex((e) => e.tagName === 'OL')).map((e) => e.textContent).join(); })).includes('Nothing you type'));
    ok('the note is in the open step', (await p.locator('#spending-stop').innerText()).includes('Nothing you type here is sent'));
    await p.locator('#spending-stop input').first().check();
    await p.locator('#keep-spending').getByRole('button', { name: 'Keep this on this device' }).click();
    await p.reload();
    await p.getByRole('button', { name: 'Open a saved record' }).waitFor();
    ok('the page doesn\'t say what was kept until asked', !(await p.locator('body').innerText()).includes('Carry on'));
    await p.getByRole('button', { name: 'Open a saved record' }).click();
    const first = p.locator('section button').first();
    await p.waitForFunction(() => document.querySelector('section button').textContent.startsWith('Carry on'));
    ok('a kept problem comes first', (await first.innerText()).startsWith('Carry on: a child has spent money'));
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/back.png` });
    await first.click();
    await p.waitForTimeout(200);
    ok('and opens what was kept', await p.locator('#spending-stop input').first().isChecked());
    await w.c.close();
  }),
  run('phone and spending', async () => {
    const w = await world();
    const p = await w.open(P, '2027-01-11T10:00:00Z', 'phone is lost');
    const shot = (name) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
    const step = (name) => p.getByRole('button', { name }).and(p.locator(':visible')).first().click();
    const pick = (box, name) => p.locator(box).getByLabel(name).check();
    const wide = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await pick('#phone-lock', /marked as lost/);
    await shot('phone-1');
    ok('phone: asks if anyone could get in', await p.locator('#next-phone').innerText() === 'Could someone use it?');
    await step(/Protect your money/);
    const money = p.locator('#phone-money'), stepTwo = p.getByRole('button', { name: /Protect your money/ });
    await pick('#phone-money', 'Lost, as far as I know');
    await pick('#phone-money', /No, it was locked/);
    ok('phone: answering never marks the money step complete', !/by you/.test(await stepTwo.innerText()) && await p.locator('#next-phone').innerText() === 'Are there bank cards to protect?');
    await shot('phone-2-card');
    await money.getByRole('group', { name: /physical bank card/ }).getByLabel("Yes, or I'm not sure").check();
    ok('phone: a card with it means calling the bank', await p.locator('#next-phone').innerText() === 'Call the bank' && await money.getByRole('button', { name: "I've called the bank" }).isVisible());
    await money.getByRole('group', { name: /physical bank card/ }).getByLabel('No', { exact: true }).check();
    await money.getByRole('group', { name: /banking apps/ }).getByLabel('No', { exact: true }).check();
    ok('phone: says it was answered, not marked', (await stepTwo.innerText()).includes('Answered by you') && await p.locator('#next-phone').innerText() === 'Call the mobile network');
    await pick('#phone-money', 'Stolen');
    ok('phone: the bank comes next', await p.locator('#next-phone').innerText() === 'Call the bank');
    await shot('phone-2');
    await step(/^Step 4: Report it/);
    ok('phone: a theft shows 999 and 101 in the report step', await p.locator('#phone-report a.button[href="tel:999"]').isVisible() && await p.locator('#phone-report a.button[href="tel:101"]').isVisible());
    await pick('#phone-report', /Yes, or I'll check/);
    await shot('phone-4');
    ok('phone: no sideways scroll', await wide() <= 0);
    await p.getByRole('button', { name: 'Choose a different problem' }).and(p.locator(':visible')).click();
    await choose(p, 'spent money without asking');
    ok('focus follows to the new problem', (await landed(p)).includes('spent money'), await landed(p));
    await shot('spending-1');
    for (const box of await p.locator('#spending-stop input').all()) await box.check();
    await step(/Ask for the money back/);
    await pick('#spending-refund', 'Google Play, on an Android');
    await shot('spending-2');
    await p.getByRole('button', { name: "I've asked for a refund" }).click();
    await step(/Follow it up/);
    ok('spending: uses the published day', (await p.locator('#spending-answer').innerText()).includes('Friday 15 January 2027'));
    await pick('#spending-answer', 'They said no');
    await shot('spending-3');
    await p.locator('#spending-answer').getByRole('button', { name: "I've asked again" }).click();
    ok('spending: asking again starts a new wait', (await p.locator('#spending-answer').innerText()).includes('Monday 18 January 2027'));
    ok('spending: no sideways scroll', await wide() <= 0);
    ok('phone and spending: nothing sent, no errors', !w.sent.length && !w.errs.length, w.errs.join('|').slice(0, 300));
    await w.c.close();
  }),
  run('dates', async () => {
    const w = await world();
    const p = await w.open();
    await bank(p);
    await p.getByRole('button', { name: /Follow up the money/ }).first().click();
    await p.getByLabel(/A card payment someone/).check();
    const box = p.getByLabel(/When did the bank say/);
    await box.fill('2027-01-20');
    await keep(p); await p.waitForTimeout(150);
    await box.fill('');
    await box.blur();
    ok('emptying a date keeps the saved one and says so', (await raw(p)).includes('"promisedOn":"2027-01-20"') && (await p.locator('#money-chase').innerText()).includes('is still saved'));
    await box.fill('2026-01-02');
    await box.blur();
    ok('a date that can\'t be right keeps the saved one', (await raw(p)).includes('"promisedOn":"2027-01-20"') && (await p.locator('#money-chase').innerText()).includes('Choose Monday 11 January 2027 or later'));
    await p.getByRole('button', { name: /Remove this date/ }).click();
    ok('only the button removes it', (await raw(p)).includes('"promisedOn":null') && await box.inputValue() === '');
    ok('159 is never a link', await p.locator('a[href="tel:159"]').count() === 0);
    ok('dates: no errors', !w.errs.length, w.errs.join('|').slice(0, 300));
    await w.c.close();
  }),
  run('runs out while open', async () => {
    const w = await world();
    const first = await w.open();
    await bank(first);
    await keep(first); await first.waitForTimeout(150);
    await first.close();
    const p = await w.open(P, '2028-01-10T23:30:00Z', null, true);
    await carryOn(p);
    ok('still there on its last evening', (await p.locator('#money-bank').innerText()).includes('AB 123'));
    await p.clock.fastForward('40:00');
    await p.getByRole('button', { name: 'Choose a different problem' }).and(p.locator(':visible')).click();
    ok('a record past its time goes from the list', await p.getByRole('button', { name: 'Open a saved record' }).count() === 0 && await raw(p) === null);
    await choose(p, 'Money was sent');
    await p.waitForTimeout(200);
    ok('and from the page that was open', !(await p.locator('#root').evaluate((root) => root.innerHTML)).includes('AB 123') && await next(p) === 'Contact the bank or payment provider' && !(await txt(p)).includes('Open the kept record'), await txt(p));
    await p.waitForTimeout(100);
    ok('and never comes back', await raw(p) === null);
    await w.c.close();
  }),
  run('clear open pages', async () => {
    const w = await world();
    const p = await w.open(P, '2027-01-11T10:00:00Z', null);
    ok('nothing to clear at first', await p.getByRole('button', { name: "Clear what's open on this page" }).count() === 0);
    await choose(p, 'Money was sent');
    await bank(p);
    await p.goBack();
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/clear-open.png`, fullPage: true });
    await p.getByRole('button', { name: "Clear what's open on this page" }).click();
    ok('focus goes to the question', await p.evaluate(() => document.activeElement.textContent) === 'What happened?');
    ok('it is gone from the page', !(await p.locator('#root').evaluate((root) => root.innerHTML)).includes('AB 123'));
    await choose(p, 'Money was sent');
    ok('and the problem starts again', await next(p) === 'Contact the bank or payment provider');
    await w.c.close();
  }),
  run('opening another copy', async () => {
    const w = await world();
    const p = await w.open(), q = await w.open();
    await bank(p);
    await keep(p); await p.waitForTimeout(150);
    await q.locator('#money-bank input[type=text]').fill('HALF');
    await q.getByRole('button', { name: /Report it/ }).first().click();
    await q.getByLabel('Scotland').check();
    await q.locator('#money-report input[type=text]').fill('OTHER INCIDENT');
    await q.getByRole('button', { name: 'Open the kept record' }).click();
    await q.waitForTimeout(150);
    await q.getByLabel('Scotland').check();
    ok('half-typed words never join another record', await q.locator('#money-report input[type=text]').inputValue() === '');
    await w.c.close();
  }),
  run('signed in again after a sleep', async () => {
    const w = await world();
    const p = await w.open();
    await bank(p);
    await keep(p); await p.waitForTimeout(150);
    await p.getByRole('button', { name: /Report it/ }).first().click();
    await p.getByLabel('Scotland').check();
    await p.locator('#money-report input[type=text]').fill('CR 7');
    await w.c.addCookies([{ name: 'slow', value: '250', domain: 'localhost', path: '/' }]);
    await p.clock.setFixedTime(new Date('2027-01-11T14:00:00Z'));
    await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); });
    await p.waitForTimeout(900);
    ok('a renewed sign-in keeps what is typed', await p.locator('#money-report input[type=text]').inputValue() === 'CR 7' && (await p.locator('#money-bank').innerText()).includes('AB 123') && (await txt(p)).includes('Kept on this device'), await txt(p));
    await p.getByRole('button', { name: /I've reported it/ }).click();
    await p.waitForTimeout(200);
    ok('and goes on keeping it', (await raw(p)).includes('CR 7'));
    await w.c.close();
  }),
  run('wrong clock', async () => {
    const w = await world();
    const p = await w.open();
    await bank(p);
    await keep(p); await p.waitForTimeout(150);
    await p.close();
    await w.c.clearCookies();
    const out = await w.open('http://localhost/sign-in', '2028-02-11T10:00:00Z');
    await out.waitForTimeout(300);
    ok('signed out, a clock a year fast deletes nothing', (await raw(out) ?? '').includes('AB 123'));
    await w.c.addCookies([{ name: 'who', value: 'a', domain: 'localhost', path: '/' }, { name: 'server', value: String(Date.parse('2027-01-12T10:00:00Z')), domain: 'localhost', path: '/' }]);
    const q = await w.open('http://localhost/library', '2028-02-11T10:00:00Z');
    await q.waitForTimeout(300);
    ok('signed in, the server says what day it is', (await raw(q) ?? '').includes('AB 123'));
    await w.c.close();
  }),
  run('someone else', async () => {
    const w = await world();
    const p = await w.open();
    const top = () => p.locator('section', { has: p.locator('#next-money') }).innerText(), called = () => p.locator('#money-bank').innerText();
    const pick = (name) => p.locator('#money-after').getByLabel(name, { exact: true }).click(), after = p.getByRole('button', { name: /Look after the person/ }).first();
    await bank(p);
    await after.click();
    await pick('Me');
    await keep(p); await p.waitForTimeout(150);
    const before = await raw(p);
    await pick('A child');
    ok('a different person is asked about before anything changes', (await p.locator('#money-after').innerText()).includes('Is this about a different person?') && await raw(p) === before && (await called()).includes('AB 123'));
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/someone-else-ask.png`, fullPage: true });
    await p.getByRole('button', { name: 'Go back without changing anything' }).click();
    ok('going back changes nothing', await raw(p) === before && await p.locator('#money-after').getByLabel('Me', { exact: true }).isChecked());
    await pick('A child');
    await p.getByRole('button', { name: "It's the same person" }).click();
    ok('a wrong choice can be put right', (await called()).includes('AB 123') && await p.locator('#money-after').getByLabel('A child', { exact: true }).isChecked());
    // Two children are both "a child" (roll-31 Q03 J01-2).
    await p.getByRole('button', { name: 'Start a plan for someone else' }).click();
    ok('a second child starts a plan of their own', await next(p) === 'Contact the bank or payment provider' && !(await called()).includes('AB 123') && await p.locator('#money-bank input[type=text]').inputValue() === '');
    await bank(p, 'CD 456');
    await p.getByRole('button', { name: /Report it/ }).first().click();
    await p.getByLabel('Scotland').check();
    await p.locator('#money-report input[type=text]').fill('HALF 2');
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/someone-else.png`, fullPage: true });
    ok('what is left for the first stays in the top card', /Plan 1: A child, started Monday 11 January 2027\s+Secure your accounts/.test(await top()), await top());
    await p.waitForTimeout(150);
    ok('and both are kept, each with its own call', JSON.parse(await raw(p)).plans.map((plan) => plan.record.contacts.bank.ref).join() === 'AB 123,CD 456', await raw(p));
    await p.getByRole('button', { name: /Open this plan/ }).click();
    ok('going back finds the first', (await called()).includes('AB 123') && !(await called()).includes('CD 456') && (await top()).includes("isn't added yet"));
    await p.getByRole('button', { name: /Open this plan/ }).click();
    ok('and what was half-typed for the second is still there (roll-31 Q04 J01-8)', await p.locator('#money-report input[type=text]').inputValue() === 'HALF 2');
    await p.locator('#money-report').getByLabel(/not recording a report/).check();
    await p.locator('#money-report').getByLabel(/not recording a report/).uncheck();
    ok('even when an answer hides its form for a while (roll-31 Q04 J01-9)', await p.locator('#money-report input[type=text]').inputValue() === 'HALF 2');
    ok('says that the other plan isn\'t printed', (await txt(p)).includes('This prints only the plan on the screen'));
    await p.emulateMedia({ media: 'print' });
    const paper = await p.locator('body').innerText();
    ok('paper has only the plan on the screen, under its own name (G06 J01-3)', /Plan 2/.test(paper) && /CD 456/.test(paper) && !/Plan 1|AB 123/.test(paper), paper);
    await p.emulateMedia({ media: 'screen' });
    await p.getByRole('button', { name: 'Start a plan for someone else' }).click();
    ok('and nothing is offered for a plan with nothing on it', await p.getByRole('button', { name: 'Print a copy' }).count() === 0);
    ok('someone else: no errors', !w.errs.length, w.errs.join('|').slice(0, 300));
    await w.c.close();
  }),
  run('a saved record asked for beside new work', async () => {
    const w = await world();
    const p = await w.open();
    const other = () => p.getByRole('button', { name: 'Choose a different problem' }).and(p.locator(':visible')).click();
    const body = () => p.locator('#root').innerText();
    await bank(p, 'OLD 1'); await keep(p); await p.waitForTimeout(150);
    await p.reload(); await choose(p, 'Money was sent'); await p.waitForTimeout(150);
    await bank(p, 'NEW 2');
    await other();
    const ask = async () => { if (await p.getByRole('button', { name: 'Open a saved record' }).count()) await p.getByRole('button', { name: 'Open a saved record' }).click(); await p.getByRole('button', { name: /^Carry on/ }).click(); };
    await ask();
    ok('says what opening it would do, and opens nothing yet (roll-61 Q02 J01-3)', (await body()).includes("Opening it replaces what's on this page now") && !/OLD 1|NEW 2/.test(await body()), await body());
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/saved-beside-new.png`, fullPage: true });
    await p.getByRole('button', { name: 'Go back without changing anything' }).click();
    ok('and can be cancelled', !(await body()).includes('Opening it replaces'));
    await ask(); await p.getByRole('button', { name: 'Go back to it' }).click();
    ok('or go back to the new work', (await body()).includes('NEW 2') && !(await body()).includes('OLD 1'));
    await other(); await ask(); await p.getByRole('button', { name: 'Open the kept record' }).click(); await p.waitForTimeout(250);
    ok('or open the saved one, and only that', (await body()).includes('OLD 1') && !(await body()).includes('NEW 2') && (await txt(p)).includes('Kept on this device'));
    await w.c.close();
  }),
  run('a saved record that will not open', async () => {
    const w = await world();
    const p = await w.open(), q = await w.open('http://localhost/library');
    await bank(p, 'OLD 1'); await keep(p); await p.waitForTimeout(150);
    await p.reload(); await choose(p, 'Money was sent'); await p.waitForTimeout(150); await bank(p, 'NEW 2');
    await p.getByRole('button', { name: 'Choose a different problem' }).and(p.locator(':visible')).click();
    await p.getByRole('button', { name: 'Open a saved record' }).click(); await p.getByRole('button', { name: /^Carry on/ }).click();
    await q.evaluate(() => { navigator.locks.request('keepwise:incidents', () => new Promise(() => {})); });
    await p.getByRole('button', { name: 'Open the kept record' }).click();
    await p.getByText("We couldn't finish that just now").and(p.locator(':visible')).waitFor({ timeout: 8000 });
    ok('stays on the list and says so, never showing the other work instead', !/OLD 1|NEW 2/.test(await p.locator('#root').innerText()) && await p.locator('#root h2').first().innerText() === 'What happened?');
    await w.c.close();
  }),
  run('a saved record that waits for its turn', async () => {
    const w = await world();
    const p = await w.open(), q = await w.open('http://localhost/library');
    const body = () => p.locator('#root').innerText();
    const hold = () => q.evaluate(() => new Promise((held) => { navigator.locks.request('keepwise:incidents', () => new Promise((done) => { window.letGo = done; held(); })); }));
    const letGo = async () => { await q.evaluate(() => window.letGo()); await p.waitForTimeout(400); };
    const button = (name) => p.getByRole('button', { name }).and(p.locator(':visible'));
    const other = () => button('Choose a different problem').click();
    const ask = async () => { if (await button('Open a saved record').count()) await button('Open a saved record').click(); await button(/^Carry on/).click(); };
    const both = async () => { await other(); await ask(); await hold(); await button('Open the kept record').click(); };
    await bank(p, 'OLD 1'); await keep(p); await p.waitForTimeout(150);
    await p.reload(); await choose(p, 'Money was sent'); await p.waitForTimeout(150); await bank(p, 'NEW 2');
    await both(); await button('Go back without changing anything').click(); await letGo();
    ok('cancelled while it waits, it never opens (roll-106 Q12 J01-1)', !/OLD 1|NEW 2/.test(await body()) && !(await txt(p)).includes('Kept on this device'), await body());
    await button(/^Money was sent/).click(); await button('Go back to it').click();
    ok('and the new work is still there', (await body()).includes('NEW 2') && !(await body()).includes('OLD 1'));
    await both(); await button('Go back to it').click(); await letGo();
    ok('nor after going back to the new work', (await body()).includes('NEW 2') && !(await body()).includes('OLD 1'), await body());
    await both(); await choose(p, 'A phone is lost'); await letGo();
    ok('nor after choosing another problem', await p.locator('#phone-lock').isVisible() && !/OLD 1|NEW 2/.test(await body()), await body());
    await both(); await button("Clear what's open on this page").click(); await letGo();
    ok('nor after clearing', !/OLD 1|NEW 2/.test(await body()) && await p.locator('#root h2').first().innerText() === 'What happened?', await body());
    // From the page itself, then something more is typed.
    await button(/^Money was sent/).click(); await p.waitForTimeout(150);
    await hold(); await button('Open the kept record').click();
    await p.locator('#money-bank input[type=text]').fill('HALF 3'); await letGo();
    ok('nor over something typed while it waits', !(await body()).includes('OLD 1') && await p.locator('#money-bank input[type=text]').inputValue() === 'HALF 3' && (await txt(p)).includes("We couldn't finish that just now"), await txt(p));
    await p.locator('#money-bank input[type=text]').fill(''); await bank(p, 'NEW 4'); await hold();
    await button('Open the kept record').click(); await button('Add this to the kept record').click(); await letGo();
    const refs = async () => JSON.parse(await raw(p)).plans.map((plan) => plan.record.contacts.bank.ref).join();
    ok('Add, pressed after Open, keeps both', await refs() === 'OLD 1,NEW 4' && (await txt(p)).includes('Kept on this device'), await raw(p));
    await p.reload(); await choose(p, 'Money was sent'); await p.waitForTimeout(150); await bank(p, 'NEW 5'); await hold();
    await button('Add this to the kept record').click(); await other(); await button("Clear what's open on this page").click(); await letGo();
    ok('clearing drops an Add that is still waiting', await refs() === 'OLD 1,NEW 4', await raw(p));
    await p.evaluate((k) => localStorage.removeItem(k), KEY); await p.reload(); await choose(p, 'A phone is lost'); await p.waitForTimeout(150);
    await p.locator('#phone-lock').getByLabel(/marked as lost/).check(); await hold();
    await button('Keep this on this device').first().click(); await other(); await button("Clear what's open on this page").click(); await letGo();
    ok('and a Keep', await p.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('member:incident')).length) === 0);
    await p.reload(); await choose(p, 'Money was sent'); await p.waitForTimeout(150); await bank(p, 'OLD 1'); await keep(p); await p.waitForTimeout(150);
    // Asked for from the list, then the browser's own Back.
    await p.reload(); await p.waitForSelector('#root h2'); await p.waitForTimeout(150);
    await button('Open a saved record').click(); await hold(); await button(/^Carry on/).click(); await p.waitForTimeout(100);
    await p.goBack(); await letGo();
    ok('nor on a page the reader has gone back from', !(await p.evaluate(() => document.getElementById('root').innerHTML)).includes('OLD 1'));
    await ask(); await p.waitForTimeout(400);
    ok('and it opens when asked for again', (await body()).includes('OLD 1'), await body());
    ok('waiting: no errors', !w.errs.length, w.errs.join('|').slice(0, 300));
    await w.c.close();
  }),
  run('corrected on opening', async () => {
    const w = await world();
    const p = await w.open(P, '2027-01-11T10:00:00Z', null);
    await choose(p, 'Money was sent'); await bank(p); await keep(p); await p.waitForTimeout(200);
    await p.evaluate((k) => { const all = JSON.parse(localStorage.getItem(k)); all.plans[0].done = true; localStorage.setItem(k, JSON.stringify(all)); }, KEY);
    await p.reload(); await carryOn(p);
    ok('an old note that it was finished is put right (roll-61 Q01 J01-1)', (await raw(p)).includes('"done":false') && !(await raw(p)).includes('"done":true'));
    await w.c.close();
  }),
  run('eight plans', async () => {
    const w = await world();
    const p = await w.open();
    for (let n = 1; n <= 8; n += 1) { await bank(p, `REF ${n}`); if (n < 8) await p.getByRole('button', { name: 'Start a plan for someone else' }).click(); }
    await p.getByRole('button', { name: 'Choose a different problem' }).click();
    await choose(p, 'Money was sent');
    const body = await p.locator('#root').innerText();
    ok('says there is no room, and shows nobody else\'s plan (roll-61 Q02 J01-2)', body.includes("There's room for eight plans here") && !/REF \d/.test(body) && await p.getByRole('button', { name: 'Start a plan for someone else' }).count() === 0, body);
    await p.getByRole('button', { name: 'Go back to it' }).click();
    ok('and can still go back to them', /REF 8/.test(await p.locator('#root').innerText()));
    await w.c.close();
  }),
  run('clear everything', async () => {
    const w = await world();
    const p = await w.open();
    const other = () => p.getByRole('button', { name: 'Choose a different problem' }).and(p.locator(':visible')).click();
    const html = () => p.locator('#root').evaluate((root) => root.innerHTML);
    await bank(p, 'OTHER 7');
    await other(); await choose(p, 'A phone is lost');
    await p.locator('#phone-lock').getByLabel(/marked as lost/).check();
    ok('says it clears what is not showing too', (await p.locator('#keep-phone').innerText()).includes("including any that isn't showing"));
    await p.getByRole('button', { name: 'Clear everything on this page' }).and(p.locator(':visible')).click();
    ok('every problem open here goes, not only the one on show (roll-61 Q06 J01-7)', !(await html()).includes('OTHER 7') && await p.getByRole('button', { name: "Clear what's open on this page" }).count() === 0);
    ok('and the focus is on the question', await p.evaluate(() => document.activeElement.textContent) === 'What happened?');
    await p.goBack(); await p.waitForTimeout(100);
    ok('Back doesn\'t bring one back', !(await html()).includes('OTHER 7') && await p.locator('#root h2').first().innerText() === 'What happened?');
    // A kept record on show, with something else still open behind it.
    await choose(p, 'Money was sent'); await bank(p, 'OTHER 8'); await other();
    await choose(p, 'A phone is lost'); await p.locator('#phone-lock').getByLabel(/marked as lost/).check(); await keep(p); await p.waitForTimeout(200);
    await p.getByRole('button', { name: 'Clear everything on this page' }).and(p.locator(':visible')).click(); await p.waitForTimeout(200);
    ok('it can go from a kept one too, which stays kept', !(await html()).includes('OTHER 8') && await p.evaluate(() => /"locked":"done"|"locked":"yes"|"locked"/.test(localStorage.getItem('member:incident:phone:v1') ?? '')));
    // The list of saved records closes too, because it names them.
    await choose(p, 'Money was sent'); await bank(p, 'OTHER 9'); await other();
    await p.getByRole('button', { name: 'Open a saved record' }).click();
    await p.getByRole('button', { name: "Clear what's open on this page" }).click();
    ok('and the saved list closes with it', !(await p.locator('#root').innerText()).includes('Carry on'));
    await w.c.close();
  }),
  run('a new refund request', async () => {
    const w = await world();
    const p = await w.open(P, '2027-01-11T10:00:00Z', 'spent money without asking');
    const step = (name) => p.getByRole('button', { name }).first().click();
    await step(/Ask for the money back/); await p.locator('#spending-refund').getByLabel('Apple, on an iPhone').check();
    await p.getByRole('button', { name: "I've asked for a refund" }).click();
    await step(/Follow it up/); await p.locator('#spending-answer').getByLabel('They said no').check();
    await p.locator('#spending-answer input[type=text]').fill('APPLE 9');
    await step(/^Step 2/); await p.locator('#spending-refund').getByLabel('Google Play, on an Android').check();
    await p.getByRole('button', { name: "It's a new request" }).click();
    await p.getByRole('button', { name: "I've asked for a refund" }).click();
    await step(/^Step 3/); await p.locator('#spending-answer').getByLabel('They said no').check();
    ok("the old company's half-typed reference doesn't come back (roll-61 Q02 J01-5)", await p.locator('#spending-answer input[type=text]').inputValue() === '');
    await w.c.close();
  }),
  run('chosen again', async () => {
    const w = await world();
    const p = await w.open();
    const other = () => p.getByRole('button', { name: 'Choose a different problem' }).and(p.locator(':visible')).click();
    await bank(p);
    await keep(p); await p.waitForTimeout(150);
    await p.getByRole('button', { name: /Report it/ }).first().click();
    await p.getByLabel('Scotland').check();
    await p.locator('#money-report input[type=text]').fill('HALF 5');
    await other();
    await choose(p, 'Money was sent');
    ok('chosen again, an open plan is asked about first (roll-31 Q04 J01-6)', !(await p.locator('#root').innerText()).includes('AB 123'));
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/chosen-again.png`, fullPage: true });
    await p.getByRole('button', { name: 'Start a plan for someone else' }).click();
    ok('and someone else gets a blank one', await p.locator('#money-bank input[type=text]').inputValue() === '' && !(await p.locator('#money-bank').innerText()).includes('AB 123'));
    await other();
    await p.getByRole('button', { name: "Clear what's open on this page" }).click();
    await choose(p, 'Money was sent');
    await p.waitForTimeout(300);
    ok('after clearing, an ordinary choice opens nothing kept', !(await p.locator('#root').evaluate((root) => root.innerHTML)).includes('AB 123') && (await txt(p)).includes('Open the kept record'));
    await w.c.close();
  }),
  run('beside a kept record', async () => {
    const w = await world();
    const first = await w.open();
    await bank(first);
    await keep(first); await first.waitForTimeout(150);
    await first.close();
    const p = await w.open();
    await bank(p, 'CD 456');
    await p.getByRole('button', { name: /Report it/ }).first().click();
    await p.getByLabel('Scotland').check();
    await p.locator('#money-report input[type=text]').fill('HALF 3');
    await p.getByRole('button', { name: 'Add this to the kept record' }).click();
    await p.waitForTimeout(150);
    ok('a new plan can join the kept record', JSON.parse(await raw(p)).plans.map((plan) => plan.record.contacts.bank.ref).join() === 'AB 123,CD 456', await txt(p));
    ok('and nothing half-typed goes', await p.locator('#money-report input[type=text]').inputValue() === 'HALF 3' && (await p.locator('#money-bank').innerText()).includes('CD 456'));
    const q = await w.open();
    await bank(q, 'EF 7');
    await q.getByRole('button', { name: 'Start a plan for someone else' }).click();
    await q.locator('#money-bank input[type=text]').fill('HALF 8');
    await q.getByRole('button', { name: 'Add this to the kept record' }).click();
    await q.waitForTimeout(200);
    ok('a plan with only half-typed words in it stays on the page too', await q.locator('#money-bank input[type=text]').inputValue() === 'HALF 8' && JSON.parse(await raw(q)).plans.length === 3 && (await txt(q)).includes('Kept on this device'), await txt(q));
    await q.getByRole('button', { name: /I've called the bank/ }).click();
    await q.waitForTimeout(200);
    ok('and is kept once it is added', JSON.parse(await raw(q)).plans.length === 4 && (await raw(q)).includes('HALF 8'), await txt(q));
    await w.c.close();
  }),
  run('kept, then out of reach', async () => {
    const w = await world();
    const p = await w.open(), q = await w.open('http://localhost/library');
    await bank(p);
    await p.locator('#money-bank').getByRole('button', { name: 'Keep this on this device' }).click(); await p.waitForTimeout(200);
    ok('the step says it is kept', (await p.locator('#money-bank').innerText()).includes('Kept on this device.'));
    await q.evaluate(() => { navigator.locks.request('keepwise:incidents', () => new Promise(() => {})); });
    await p.evaluate(() => window.dispatchEvent(new Event('focus')));
    await p.getByRole('button', { name: 'Check again' }).first().waitFor({ timeout: 15000 });
    const now = await p.locator('#money-bank').innerText();
    ok('and stops saying so once it can\'t be checked (roll-61 Q02 J01-4)', !now.includes('Kept on this device.') && now.includes("We can't check the kept record right now"), now);
    await w.c.close();
  }),
  run('out of reach', async () => {
    const w = await world();
    const p = await w.open(), q = await w.open('http://localhost/library');
    await bank(p);
    await keep(p); await p.waitForTimeout(150);
    await p.getByRole('button', { name: /Report it/ }).first().click();
    await p.getByLabel('Scotland').check();
    await p.locator('#money-report input[type=text]').fill('HALF 4');
    // Another tab holds the turn and never gives it back, so nothing here can be checked.
    await q.evaluate(() => { navigator.locks.request('keepwise:incidents', () => new Promise((done) => { window.letGo = done; })); });
    await p.evaluate(() => window.dispatchEvent(new Event('focus')));
    await p.getByRole('button', { name: 'Check again' }).first().waitFor({ timeout: 15000 });
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/unsure.png`, fullPage: true });
    ok('a copy nothing can vouch for is never printed or called kept (roll-31 Q04 J01-7)', await p.getByRole('button', { name: 'Print a copy' }).count() === 0 && !(await txt(p)).includes('Kept on this device') && !/you/.test(await p.getByRole('button', { name: /^Step 1/ }).innerText()), await p.locator('#root').innerText());
    ok('and what is half-typed stays', await p.locator('#money-report input[type=text]').inputValue() === 'HALF 4');
    await q.evaluate(() => window.letGo());
    await p.getByRole('button', { name: 'Check again' }).first().waitFor({ state: 'detached' });
    ok('once it can be checked, all is as it was', (await txt(p)).includes('Kept on this device') && await p.locator('#money-report input[type=text]').inputValue() === 'HALF 4' && await p.getByRole('button', { name: 'Print a copy' }).count() === 1, await txt(p));
    await w.c.close();
  }),
  run('left and held', async () => {
    const w = await world();
    const p = await w.open();
    await bank(p);
    // What a browser does when it holds a page to give back with its Back button.
    await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
    ok('leaving empties the page before the browser can hold it (roll-31 Q04 J01-11)', !(await p.evaluate(() => document.getElementById('root').innerHTML)).includes('AB 123'));
    await w.c.close();
  }),
  run('saved list left open', async () => {
    const w = await world();
    const p = await w.open();
    await bank(p); await keep(p); await p.waitForTimeout(150);
    await p.reload(); await p.getByRole('button', { name: 'Open a saved record' }).click();
    ok('the list shows when asked', (await p.locator('#root').innerText()).includes('Carry on'));
    await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
    ok('and is hidden again once the page is left (roll-61 Q02 J01-6)', !(await p.evaluate(() => document.getElementById('root').innerHTML)).includes('Carry on'));
    await w.c.close();
  }),
  run('how it was paid', async () => {
    const w = await world();
    const p = await w.open(), box = p.locator('#money-chase');
    await bank(p);
    await p.getByRole('button', { name: /Follow up the money/ }).first().click();
    await box.getByLabel(/A card payment someone/).click();
    await box.getByLabel(/When did the bank say/).fill('2027-01-20');
    const other = box.getByRole('group', { name: 'How was the money paid?' }).getByRole('radio').first();
    await other.click();
    ok('another way of paying is asked about while the bank has answered', (await box.innerText()).includes('Is this the same payment?') && !(await other.isChecked()));
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/payment.png`, fullPage: true });
    await box.getByRole('button', { name: "It's a different payment" }).click();
    ok('and a different one gets a plan of its own', await next(p) === 'Contact the bank or payment provider' && !(await p.locator('#money-bank').innerText()).includes('AB 123'), await next(p));
    await p.getByRole('button', { name: /Open this plan/ }).click();
    await p.getByRole('button', { name: /Follow up the money/ }).first().click();
    ok('and the first keeps its call and its day', (await p.locator('#money-bank').innerText()).includes('AB 123') && await box.getByLabel(/When did the bank say/).inputValue() === '2027-01-20');
    await w.c.close();
  }),
  run('taking turns', async () => {
    const w = await world();
    const p = await w.open(), q = await w.open();
    await bank(p);
    await keep(p); await p.waitForTimeout(150);
    await q.reload();
    await carryOn(q);
    // One tab holds the turn while the other has a change waiting. The record is deleted first.
    await p.evaluate((k) => { navigator.locks.request('keepwise:incidents', () => new Promise((done) => { window.letGo = () => { localStorage.removeItem(k); setTimeout(done, 50); }; })); }, KEY);
    await q.getByRole('button', { name: /Secure your accounts/ }).first().click();
    await q.locator('#money-secure input').first().check();
    await q.waitForTimeout(100);
    ok('a change waits its turn', !(await raw(q)).includes('"secure":["password"]'));
    await p.evaluate(() => window.letGo());
    await q.waitForTimeout(300);
    ok('a change that waited never brings back a deleted record', await raw(q) === null);
    ok('turns: no errors', !w.errs.length, w.errs.join('|').slice(0, 300));
    await w.c.close();
  }),
  run('phone back', async () => {
    const w = await world();
    const p = await w.open(P, '2027-01-11T10:00:00Z', 'phone is lost');
    await p.getByRole('button', { name: /Look again later/ }).first().click();
    await p.locator('#phone-after').getByLabel('The phone is back.').check();
    ok('phone back: asks who had it', await p.locator('#next-phone').innerText() === 'Did someone else have it?');
    await p.locator('#phone-after').getByLabel("Yes, or I'm not sure").check();
    ok('phone back: used means the bank', await p.locator('#next-phone').innerText() === 'Call the bank');
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/phone-back.png`, fullPage: true });
    await w.c.close();
  }),
  run('half typed', async () => { const w = await world(); const p = await w.open(), q = await w.open(); await bank(p); await p.getByRole('button', { name: /Report it/ }).first().click(); await p.getByLabel('Scotland').check(); const ref = p.locator('#money-report input[type=text]'); await ref.fill('CR 999'); ok('beside the form', (await p.locator('#money-report').innerText()).includes('Not added yet')); await keep(p); await p.waitForTimeout(150); ok('says it is not kept', (await txt(p)).includes("isn't kept or printed yet")); await q.waitForTimeout(200); await q.getByRole('button', { name: 'Open the kept record' }).click(); await q.getByRole('button', { name: /Secure your accounts/ }).first().click(); await q.locator('#money-secure input').first().check(); await p.waitForTimeout(200); ok('another tab leaves it there', await ref.inputValue() === 'CR 999'); ok('an older copy says so, and can\'t be kept or printed', (await txt(p)).includes('an older copy') && await p.getByRole('button', { name: 'Keep this on this device' }).count() === 0 && await p.getByRole('button', { name: 'Print a copy' }).count() === 0, await txt(p)); await p.getByRole('button', { name: /I've reported it/ }).click(); await p.waitForTimeout(200); ok('an older copy never replaces the newer one', !(await raw(p)).includes('CR 999') && (await raw(p)).includes('"password"')); await p.getByRole('button', { name: 'Open the kept record' }).click(); await p.waitForTimeout(200); await p.getByLabel('Scotland').check(); await ref.fill('CR 999'); await p.getByRole('button', { name: /I've reported it/ }).click(); await p.waitForFunction(() => localStorage.getItem('member:incident:money:v1').includes('CR 999')); await p.waitForTimeout(150); ok('then kept', (await raw(p)).includes('CR 999') && (await raw(p)).includes('"password"') && !(await txt(p)).includes("isn't kept or printed yet"), await txt(p)); await w.c.close(); }),
]);
console.log(out.join('\n'));
await b.close();
process.exitCode = out.some((line) => line.startsWith('FAIL')) ? 1 : 0;
