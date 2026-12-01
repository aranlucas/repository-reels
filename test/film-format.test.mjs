import { test } from "vitest";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { compositionFormat, sceneSampleFrames } from "@/film-format.js";

const run = promisify(execFile);

test("scene evidence samples remain at the reviewed times when the frame rate changes", () => {
  assert.deepEqual(sceneSampleFrames(12), [9, 60, 108]);
  assert.deepEqual(sceneSampleFrames(24), [18, 120, 216]);
});

test("the published collection matches the pipeline manifest and composition format", async () => {
  const working = await readFile("manifest.json", "utf8");
  const published = await readFile("public/data/manifest.json", "utf8");
  const manifest = JSON.parse(working);

  assert.equal(published, working);
  assert.equal(manifest.width, compositionFormat.width);
  assert.equal(manifest.height, compositionFormat.height);
  assert.equal(manifest.fps, compositionFormat.fps);
  assert.equal(manifest.duration, compositionFormat.duration);
});

test("composing a protected proposal publishes matching manifests and a disclosed reel", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "reels-compose-"));
  const repo = "elsewhere-by-post";
  const protectedRepo = "oral-board-local-lab";
  const sha = "a".repeat(40);

  try {
    await mkdir(join(cwd, "evidence"));
    await writeFile(
      join(cwd, "evidence/source-review.json"),
      JSON.stringify({
        captured_at: "2026-10-01T12:00:00Z",
        repos: [
          {
            name: repo,
            full_name: `aranlucas/${repo}`,
            visibility: "private",
            source_sha: sha,
            evidence_urls: [`https://github.com/aranlucas/${repo}/tree/${sha}`],
          },
          {
            name: protectedRepo,
            full_name: `aranlucas/${protectedRepo}`,
            visibility: "private",
            review_mode: "metadata-and-structure-only",
            source_sha: sha,
            evidence_urls: [`https://github.com/aranlucas/${protectedRepo}/tree/${sha}`],
          },
        ],
      }),
    );
    await writeFile(
      join(cwd, "evidence/pr-status.json"),
      JSON.stringify({
        prs: [
          {
            repo: protectedRepo,
            merged: false,
            url: `https://github.com/aranlucas/${protectedRepo}/pull/1`,
          },
        ],
      }),
    );

    await run(process.execPath, [resolve("scripts/compose.mjs")], { cwd });

    const working = await readFile(join(cwd, "manifest.json"), "utf8");
    const published = await readFile(join(cwd, "public/data/manifest.json"), "utf8");
    const manifest = JSON.parse(working);
    const html = await readFile(join(cwd, `compositions/${protectedRepo}.html`), "utf8");
    assert.equal(published, working);
    assert.equal(manifest.clips.length, 2);
    assert.equal(manifest.clips[0].name, repo);
    assert.equal(manifest.clips[0].source_sha, sha);
    assert.equal(manifest.clips[0].render_status, "pending");
    assert.equal(manifest.clips[0].change_state, "SOURCE CAPTURE · DEPLOYMENT UNVERIFIED");
    assert.equal(manifest.clips[1].name, protectedRepo);
    assert.equal(manifest.clips[1].change_state, "PROPOSAL · UNMERGED");
    assert.match(html, /PROPOSAL · UNMERGED/);
    assert.match(html, /STRUCTURE ONLY · CONTENT WITHHELD/);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
