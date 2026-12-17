import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const workflow = read("../../.github/workflows/mobile-release.yml");
const sha = "a".repeat(40);
const repo = "example/fixture";

test("version is validated before signing and passed only as data", () => {
  const guard = workflow.split("\n  android:")[0];
  const command = guard.match(/          (\[\[ .*\$KW_VERSION_NAME.*)$/m)?.[1];
  assert.ok(command);
  for (const version of ["1.0", "12.34.5", "0.1"]) {
    assert.equal(spawnSync("bash", ["-c", command], { env: { KW_VERSION_NAME: version } }).status, 0);
  }
  for (const version of ["", "v1", "1..0", "1.2.3.4", "1.2\n3", "1.0$(false)", '1.0"']) {
    assert.equal(spawnSync("bash", ["-c", command], { env: { KW_VERSION_NAME: version } }).status, 1);
  }
  for (const line of workflow.split("\n").filter(line => line.includes("inputs.version"))) {
    assert.match(line, /^\s+(KW_VERSION_NAME|VERSION): \$\{\{ inputs.version \}\}$/);
  }
  assert.match(workflow, /play-upload\.mjs .* "KeepWise \$KW_VERSION_NAME \(\$KW_VERSION_CODE\)"/);
});

test("both signing jobs depend on native evidence, with read-only access in the guard", () => {
  assert.match(workflow.split("\n  android:")[0], /actions: read[\s\S]*bash scripts\/check-native-ci.sh/);
  for (const job of ["android", "ios"]) {
    assert.match(workflow.split("\n  " + job + ":")[1].split("steps:")[0], /needs: guard\s+runs-on: .*\s+environment: store-release/);
  }
});

test("Android always removes the keystore and verifies the built artifact before publication", () => {
  const android = workflow.split("\n  android:")[1].split("\n  ios:")[0];
  assert.match(android, /ANDROID_UPLOAD_CERT_SHA256: \$\{\{ vars.ANDROID_UPLOAD_CERT_SHA256 \}\}/);
  assert.match(android, /bundleRelease[\s\S]*if: always\(\)\s+run: rm -f "\$RUNNER_TEMP\/upload.jks"/);
  const beforeUpload = android.split("uses: actions/upload-artifact")[0];
  assert.match(beforeUpload, /java scripts\/VerifyBundle.java android\/app\/build\/outputs\/bundle\/release\/app-release.aab/);
  assert.match(workflow, /bash tests\/verify-bundle.sh/);
});

test("release instructions distinguish environment secrets from the approved repository variable", () => {
  const docs = read("../../docs/mobile/RELEASE.md");
  assert.match(docs, /environment secrets/);
  assert.doesNotMatch(docs, /repository secrets/);
  assert.match(docs, /ANDROID_UPLOAD_CERT_SHA256/);
});

// Only invoke a fixture gh. No real credentials, keys, API calls or repository writes.
function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), "kw-release-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "key.json"), '{"private_key":"fixture"}');
  writeFileSync(join(dir, "gh"), `#!/bin/bash
echo "$*" >&2
case "$*" in
  "api user --jq .id") echo "\${ACTOR:-42}" ;;
  *" -X PUT "*) exit 0 ;;
  *" -X POST "*) exit "\${CREATE_STATUS:-0}" ;;
  *deployment-branch-policies*)
    if [[ "$CREATE" && ! -f "$HOME/queried" ]]; then
      touch "$HOME/queried"
      echo '{"total_count":0,"branch_policies":[]}'
    else echo "$POLICIES"; fi ;;
  *environments/store-release*) echo "$ENVIRONMENT_JSON" ;;
  *actions/workflows/mobile.yml/runs*) echo "$RUNS" ;;
  *actions/runs/17/jobs*) echo "$JOBS" ;;
  "secret set PLAY_SERVICE_ACCOUNT_JSON --env store-release "*) cat >/dev/null ;;
  *) exit 2 ;;
esac
`, { mode: 0o700 });
  return (args, env) => spawnSync("bash", args, {
    cwd: new URL("../", import.meta.url), encoding: "utf8",
    env: { PATH: dir + ":" + process.env.PATH, HOME: dir, GITHUB_SHA: sha, GITHUB_REPOSITORY: repo,
      BEN_GITHUB_ID: "42", KEY_FILE: join(dir, "key.json"), ...env },
  });
}

test("native CI needs both green jobs on this ultimate revision from the same repository", t => {
  const run = setup(t);
  const evidence = { id: 17, head_sha: sha, head_branch: "ultimate", head_repository: { full_name: repo },
    event: "push", status: "completed", conclusion: "success" };
  const jobs = ["android", "ios"].map(name => ({ name, conclusion: "success", head_sha: sha }));
  const check = (changes, results = jobs) => run(["scripts/check-native-ci.sh"], {
    RUNS: JSON.stringify({ workflow_runs: [{ ...evidence, ...changes }] }), JOBS: JSON.stringify({ jobs: results }),
  });
  for (const event of ["workflow_dispatch", "push"]) assert.equal(check({ event }).status, 0);
  for (const changes of [{ head_sha: "b".repeat(40) }, { event: "pull_request" }, { head_branch: "other" },
    { head_repository: { full_name: "fork/fixture" } }, { conclusion: "failure" }, { status: "queued" }]) {
    assert.notEqual(check(changes).status, 0);
  }
  assert.notEqual(check({}, jobs.slice(1)).status, 0);
  assert.notEqual(check({}, [jobs[0], { ...jobs[1], conclusion: "skipped" }]).status, 0);
});

test("setup checks Ben and the complete ultimate-only branch policy before writing any secrets", t => {
  const run = setup(t);
  const reviewer = { type: "User", reviewer: { id: 42 } };
  const policy = { type: "branch", name: "ultimate" };
  const check = ({ reviewers = [reviewer], policies = [policy], total_count = policies.length, custom = true, ...env } = {}) =>
    run(["-c", 'bash scripts/setup-store-release.sh play --json-file "$KEY_FILE"'], {
      ENVIRONMENT_JSON: JSON.stringify({ protection_rules: [{ type: "required_reviewers", reviewers }],
        deployment_branch_policy: { protected_branches: false, custom_branch_policies: custom } }),
      POLICIES: JSON.stringify({ total_count, branch_policies: policies }), ...env,
    });
  const good = check();
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stderr, /api .*deployment-branch-policies[\s\S]*secret set PLAY_SERVICE_ACCOUNT_JSON --env store-release/);
  assert.doesNotMatch(good.stderr, /-X POST/);
  const created = check({ CREATE: "1" });
  assert.equal(created.status, 0, created.stderr);
  assert.match(created.stderr, /-X POST .*name=ultimate .*type=branch[\s\S]*api .*deployment-branch-policies[\s\S]*secret set/);
  for (const invalid of [{ ACTOR: "13" }, { BEN_GITHUB_ID: "" }, { reviewers: [] }, { reviewers: [reviewer, reviewer] },
    { reviewers: [{ ...reviewer, type: "Team" }] }, { reviewers: [{ ...reviewer, reviewer: { id: 13 } }] },
    { custom: false }, { policies: [{ ...policy, type: "tag" }] }, { policies: [{ ...policy, name: "*" }] },
    { policies: [policy, policy] }, { total_count: 2 }, { policies: [] }, { policies: [], CREATE_STATUS: "1" }]) {
    const bad = check(invalid);
    assert.notEqual(bad.status, 0, JSON.stringify(invalid));
    assert.doesNotMatch(bad.stderr, /secret set/);
  }
});
