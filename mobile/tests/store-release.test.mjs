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
  assert.match(workflow, /play-upload\.mjs .* "KeepWise \$KW_VERSION_NAME \(\$RELEASE_NUMBER\)"/);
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
function setup(t, dir = mkdtempSync(join(tmpdir(), "kw-release-"))) {
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "key.json"), '{"private_key":"fixture"}');
  writeFileSync(join(dir, "gh"), `#!/bin/bash
echo "$*" >&2
case "$*" in
  "api user --jq .id") echo "\${ACTOR:-42}" ;;
  *" -X PUT "*) exit 0 ;;
  *" -X DELETE "*) [[ "$FAIL" != delete ]] || { echo "delete failed" >&2; exit 1; } ;;
  *" -X POST "*) exit "\${CREATE_STATUS:-0}" ;;
  *deployment-branch-policies*)
    if [[ "$INITIAL" && ! -f "$HOME/queried" ]]; then
      touch "$HOME/queried"
      echo "$INITIAL"
      if [[ "$FAIL" == list ]]; then echo "list failed" >&2; exit 1; fi
    elif [[ "$FAIL" == readback ]]; then echo "readback failed" >&2; exit 1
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

const reviewer = { type: "User", reviewer: { id: 42 } };
const policy = { type: "branch", name: "ultimate" };
function checkSetup(t, { reviewers = [reviewer], policies = [policy], total_count = policies.length,
  custom = true, CREATE, ...env } = {}) {
  const run = setup(t);
  return run(["-c", 'bash scripts/setup-store-release.sh play --json-file "$KEY_FILE"'], {
    ENVIRONMENT_JSON: JSON.stringify({ protection_rules: [{ type: "required_reviewers", reviewers }],
      deployment_branch_policy: { protected_branches: false, custom_branch_policies: custom } }),
    INITIAL: CREATE ? '{"total_count":0,"branch_policies":[]}' : "",
    POLICIES: JSON.stringify({ total_count, branch_policies: policies }), ...env,
  });
}

test("setup checks Ben and the complete ultimate-only branch policy before writing any secrets", t => {
  const check = options => checkSetup(t, options);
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

const stale = [
  { id: 11, type: "branch", name: "*" },
  { id: 12, type: "tag", name: "ultimate" },
];
const pages = stale.map(rule => JSON.stringify({ total_count: 2, branch_policies: [rule] })).join("\n");

test("setup clears all pages of stale branches and tags, then verifies both restrictions", t => {
  const result = checkSetup(t, { INITIAL: pages });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /api .*--paginate.*deployment-branch-policies/);
  assert.match(result.stderr, /-X DELETE .*deployment-branch-policies\/11\n.*-X DELETE .*deployment-branch-policies\/12\n.*-X POST .*name=ultimate .*type=branch/);
  assert.match(result.stderr, /-X POST .*\napi .*deployment-branch-policies\napi .*environments\/store-release\nsecret set/);
});

test("policy errors and mismatched read-backs block secret writes", t => {
  for (const FAIL of ["list", "delete", "readback"]) {
    const result = checkSetup(t, { INITIAL: pages, FAIL });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, new RegExp(FAIL + " failed"));
    assert.doesNotMatch(result.stderr, /secret set/);
    if (FAIL === "list") assert.doesNotMatch(result.stderr, /-X DELETE/);
    if (FAIL !== "readback") assert.doesNotMatch(result.stderr, /-X POST/);
  }
  for (const mismatch of [{ reviewers: [] }, { policies: [policy, stale[1]] }, { policies: [] }]) {
    const result = checkSetup(t, { INITIAL: pages, ...mismatch });
    assert.match(result.stderr, /-X POST/);
    assert.notEqual(result.status, 0);
    assert.doesNotMatch(result.stderr, /secret set/);
  }
});

test("setup rejects incomplete lists and invalid policy IDs before any deletion", t => {
  for (const branch_policies of [[stale[0]], [stale[0], { ...stale[1], id: "../other" }]]) {
    const result = checkSetup(t, { INITIAL: JSON.stringify({ total_count: 2, branch_policies }) });
    assert.notEqual(result.status, 0);
    assert.doesNotMatch(result.stderr, /-X DELETE|-X POST|secret set/);
  }
});

test("Android passes the generated password only through the keytool environment", t => {
  const dir = mkdtempSync(join(tmpdir(), "kw-keytool-"));
  const run = setup(t, dir);
  const password = "fixture".repeat(4) + "1234";
  writeFileSync(join(dir, "openssl"), `#!/bin/bash
echo ${password}
`, { mode: 0o700 });
  writeFileSync(join(dir, "keytool"), `#!/bin/bash
set -eu
[[ "$*" != *"${password}"* ]]
while (( $# )); do
  case "$1" in
    -keystore) file=$2 ;;
    -storepass:env) store=$2 ;;
    -keypass:env) key=$2 ;;
  esac
  shift
done
[[ "\${!store}" == "${password}" && "\${!key}" == "${password}" ]]
if [[ "$FAIL" == keytool ]]; then exit 23; fi
echo fixture > "$file"
`, { mode: 0o700 });
  const android = FAIL => run(["scripts/setup-store-release.sh", "android"], {
    KEYS_DIR: dir, DRY_RUN: "1", FAIL,
  });
  const failed = android("keytool");
  assert.equal(failed.status, 23);
  assert.doesNotMatch(failed.stderr, /secret set/);
  const result = android("");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(dir, "keepwise-upload.password"), "utf8"), password);
  assert.ok(!(result.stderr + result.stdout).includes(password));
});
