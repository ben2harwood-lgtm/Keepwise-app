/** The command itself (scripts/delete-account.mjs). What it does is tested on a real database in tests-db/delete-account.test.ts. */
import { afterEach, expect, it, vi } from "vitest";
import { spawnSync } from "node:child_process";
import { projectHost, readSettings } from "../scripts/delete-account/run";

const run = (args: string[], input = "") => spawnSync(process.execPath, ["scripts/delete-account.mjs", ...args], { input, encoding: "utf8" });

it("never takes the address from the command line, where it would stay in the history", () => {
  const { status, stderr } = run(["someone@example.test"]);
  expect(status).toBe(1); expect(stderr).toContain("It asks for the address"); expect(stderr).not.toContain("someone@example.test");
});
it("runs only when a person can answer", () => {
  const { status, stdout, stderr } = run([], "someone@example.test\n1\nsomeone@example.test\n");
  expect(status).toBe(1); expect(stderr).toContain("Run this in a terminal"); expect(stdout).toBe("");
});

it("sends a key only to an https project, or to a test project on this computer", () => {
  expect(projectHost("https://madeup.example.test")).toBe("madeup.example.test"); expect(projectHost("http://127.0.0.1:54321")).toBe("127.0.0.1:54321");
  for (const address of ["http://madeup.example.test", "http://127.0.0.1.example.test", "https://key@madeup.example.test", "https://madeup.example.test/other", "madeup.example.test", "", undefined])
    expect(projectHost(address), String(address)).toBeNull();
});
afterEach(() => vi.unstubAllEnvs());
it.each([["https://madeup.example.test", "another.example.test"], ["http://madeup.example.test", "madeup.example.test"]])("never asks for the key when the project is wrong (%s, %s)", async (address, typed) => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "left-in-the-shell"); vi.stubEnv("SUPABASE_URL", "");
  const answers = [address, typed]; const secret = vi.fn(async () => "made-up-key");
  expect(await readSettings({ say: () => {}, ask: async () => answers.shift()!, secret })).toBe(false);
  expect(secret).not.toHaveBeenCalled(); expect(process.env.SUPABASE_SERVICE_ROLE_KEY).toBeUndefined();
});

/** Types into a real terminal: waits for each prompt, then sends its keys. Prints everything the screen showed. */
const TERMINAL = `
import json, os, pty, select, sys
steps = json.loads(sys.argv[1]); pid, fd = pty.fork()
if pid == 0: os.execv(sys.argv[2], [sys.argv[2], "scripts/delete-account.mjs"])
out = b""; mark = 0
while True:
    if not select.select([fd], [], [], 20)[0]: os.kill(pid, 9); break
    try: data = os.read(fd, 4096)
    except OSError: break
    if not data: break
    out += data
    if steps and steps[0][0].encode() in out[mark:]:
        mark = len(out); os.write(fd, steps.pop(0)[1].encode())
os.waitpid(pid, 0); sys.stdout.buffer.write(out)
`;
it.skipIf(spawnSync("python3", ["--version"]).status !== 0)("never shows a key, even one that was cleared and then called back with Ctrl+Y", () => {
  const steps = [["SUPABASE_URL: ", "https://madeup.example.test\r"], ["and type it: ", "madeup.example.test\r"],
    ["(won't show): ", "made-up-wrong-key\x15made-up-right-key\r"], ["(off, test or live): ", "\x19\x19seen\x03"]];
  const { stdout } = spawnSync("python3", ["-c", TERMINAL, JSON.stringify(steps), process.execPath], { encoding: "utf8" });
  expect(stdout).toContain("(off, test or live): "); expect(stdout).toContain("seen"); expect(stdout).toContain("Nothing was deleted.");
  expect(stdout).not.toContain("made-up-");
}, 40_000);
