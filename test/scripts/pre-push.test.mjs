import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "vitest";

test("pre-push rejects a failing outgoing commit even with a fixed working tree", ({
  onTestFinished,
}) => {
  const directory = mkdtempSync(join(tmpdir(), "reels-pre-push-"));
  onTestFinished(() => rmSync(directory, { recursive: true, force: true }));
  const hooks = join(directory, "hooks");
  const commands = join(directory, "bin");
  const remote = join(directory, "remote.git");
  const file = join(directory, "status.txt");
  const git = (...args) => execFileSync("git", args, { cwd: directory, encoding: "utf8" });

  mkdirSync(hooks);
  mkdirSync(commands);
  copyFileSync(resolve(".husky/pre-push"), join(hooks, "pre-push"));
  writeFileSync(
    join(commands, "pnpm"),
    `#!/bin/sh
case "$*" in
  "install --frozen-lockfile") exit 0 ;;
  "ci:check") cat status.txt; test "$(cat status.txt)" = passing ;;
  *) exit 2 ;;
esac
`,
    { mode: 0o755 },
  );
  git("init", "-q");
  git("init", "-q", "--bare", remote);
  git("config", "user.name", "Fixture");
  git("config", "user.email", "fixture@example.com");
  git("config", "commit.gpgsign", "false");
  git("config", "core.hooksPath", hooks);
  writeFileSync(file, "failing\n");
  git("add", file);
  git("commit", "-qm", "Failing commit");
  writeFileSync(file, "passing\n");

  const push = () =>
    spawnSync("git", ["push", remote, "HEAD:refs/heads/main"], {
      cwd: directory,
      encoding: "utf8",
      env: { ...process.env, PATH: commands + ":" + process.env.PATH },
    });

  const rejected = push();
  assert.equal(rejected.status, 1);
  assert.match(rejected.stdout, /^failing$/m);
  assert.equal(git("ls-remote", remote, "refs/heads/main"), "");

  git("add", file);
  git("commit", "-qm", "Passing commit");
  const accepted = push();
  assert.equal(accepted.status, 0, accepted.stderr);
  assert.match(accepted.stdout, /^passing$/m);
  assert.equal(
    git("ls-remote", remote, "refs/heads/main").trim(),
    git("rev-parse", "HEAD").trim() + "\trefs/heads/main",
  );
});
