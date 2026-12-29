// The page and the sign-in gate for browser.mjs, without a server.
import { build } from "esbuild";
import { chromium } from "playwright-core";

const { outputFiles } = await build({
  bundle: true, write: false, outdir: "out", jsx: "automatic", external: ["/fonts/*", "/images/*"],
  define: { "process.env.NODE_ENV": '"production"' }, banner: { js: "var process = { env: {} };" },
  stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
    import "./app/globals.css";
    import { createRoot } from "react-dom/client";
    import { BrowserGate } from "./components/household/BrowserBoundary";
    import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
    import { LeavePage } from "./components/free-tools/LeavePage";
    import { LeaveNow } from "./features/something-happened/ui/leave";
    import { SomethingHappened } from "./features/something-happened/ui/path";
    const check = async () => {
      const slow = Number(document.cookie.match(/slow=(\\d+)/)?.[1] ?? 0);
      if (slow) await new Promise((done) => setTimeout(done, slow));
      const who = document.cookie.match(/who=(\\w+)/)?.[1];
      return who ? { owner: who, member: true, backup: btoa(who.repeat(32)), expires: Date.now() + 6e6, now: Number(document.cookie.match(/server=(\\d+)/)?.[1] ?? Date.now()) } : null;
    };
    if (!history.state) history.replaceState({}, "");
    // As app/library/layout.tsx and template.tsx do: the way out is outside the sign-in check.
    createRoot(document.getElementById("root")).render(location.pathname === "/emergency" ? <p id="other">Emergency help <LeavePage>Leave this page now</LeavePage></p>
      : <PathnameContext.Provider value={location.pathname}><LeaveNow path="/library/x/something-happened" /><BrowserGate checkAction={check}>
        {location.pathname.startsWith("/library/x") ? <><SomethingHappened /><p><a href="/emergency">Official help</a></p></> : <p id="other">Other page</p>}
        <form action="/auth/sign-out" method="post"><button>Sign out now</button></form>
      </BrowserGate></PathnameContext.Provider>);
  ` },
});
const css = outputFiles.find((file) => file.path.endsWith(".css")).text;
const js = outputFiles.find((file) => file.path.endsWith(".js")).text;

export const KEY = 'member:incident:money:v1', P = 'http://localhost/library/x/something-happened', out = [];
export const ok = (n, v, x = '') => out.push(`${v ? 'ok  ' : 'FAIL'} ${n} ${v ? '' : x}`);
export const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
export const choose = async (p, problem) => { if (problem) await p.getByRole('button', { name: problem }).click(); };
export async function world(opts = {}) {
  const c = await b.newContext({ viewport: { width: 375, height: 800 }, ...opts });
  c.setDefaultTimeout(6000);
  const sent = [], errs = [];
  await c.route('**/*', async (r) => {
    const q = r.request(), u = new URL(q.url());
    if (q.method() !== 'GET')
      sent.push((q.postData() || '') + u);
    if (u.pathname === '/out.js')
      return r.fulfill({ body: js, contentType: 'text/javascript' });
    if (u.pathname === '/out.css')
      return r.fulfill({ body: css, contentType: 'text/css' });
    if (u.pathname === '/auth/sign-out') {
      const form = new URLSearchParams(q.postData());
      return r.fulfill({ contentType: 'text/html', body: `<script>document.cookie="who=;max-age=0;path=/";location="/sign-in?signed_out=1&press=${form.get('press')}&adult=${form.get('owner')}"</script>` });
    }
    if (u.pathname.startsWith('/fonts') || u.pathname.startsWith('/images') || u.pathname.includes('favicon'))
      return r.fulfill({ status: 204, body: '' });
    return r.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><meta name=viewport content="width=device-width"><link rel=stylesheet href=/out.css><body><main id=root></main><script src=/out.js></script>' });
  });
  await c.addCookies([{ name: 'who', value: 'a', domain: 'localhost', path: '/' }]);
  /** With `runs`, the page's own timer goes on with its clock, so `p.clock.fastForward` is time really passing. */
  const open = async (url = P, t = '2027-01-11T10:00:00Z', problem = 'Money was sent', runs = false) => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); if (t)
    await p.clock[runs ? 'install' : 'setFixedTime'](runs ? { time: new Date(t) } : new Date(t)); await p.goto(url); await p.waitForSelector(url === P ? '#root h2' : '#other'); if (url === P) await choose(p, problem); await p.waitForTimeout(150); return p; };
  return { c, open, sent, errs };
}
