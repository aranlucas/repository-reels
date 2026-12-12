import { test, vi } from "vitest";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ScreeningRoom from "@/screening-room.jsx";

const recorded = "a".repeat(40);

function renderFilm(reviewed) {
  const clip = {
    name: "sample",
    source_sha: recorded,
    reviewed_source_sha: reviewed,
    change_state: "SOURCE CAPTURE",
    evidence_urls: [`/commit/${recorded}`],
    render_status: "passed",
    render_url: "/renders/sample.webm",
  };

  const manifest = { captured_at: "2026-01-01T00:00:00Z", clips: [clip] };

  vi.stubGlobal("location", new URL("http://localhost/"));

  try {
    return renderToStaticMarkup(createElement(ScreeningRoom, { manifest }));
  } finally {
    vi.unstubAllGlobals();
  }
}

test("a changed source flags the film while keeping the recorded revision, evidence and player", () => {
  const html = renderFilm("a".repeat(39) + "b");

  assert.match(html, /Out of date/);
  assert.ok(html.replaceAll(/<[^>]+>/g, "").includes(`Recorded revision: ${recorded}`));
  assert.ok(html.includes(`href="/commit/${recorded}"`));
  assert.match(html, /<hyperframes-player[^>]*src="\/renders\/sample.webm"/);
  assert.match(html, /<a download="" href="\/renders\/sample.webm"/);
});

test.each([
  [recorded, "Matches reviewed source"],
  [undefined, "Source not reviewed"],
  [null, "Source unavailable"],
  ["main", "Source unavailable"],
  [[recorded], "Source unavailable"],
])("reviewed revision %j shows %s without a stale warning", (sha, status) => {
  const html = renderFilm(sha);
  assert.ok(html.includes(status));
  assert.doesNotMatch(html, /Out of date/);
});
