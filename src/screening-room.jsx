import React, { useEffect, useRef, useState } from "react";

function sourceStatus({ source_sha, reviewed_source_sha }) {
  if (reviewed_source_sha === undefined) {
    return "Source not reviewed";
  }

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- reject non-string manifest values before regex coercion
  if (typeof reviewed_source_sha !== "string" || !/^[a-f0-9]{40}$/.test(reviewed_source_sha)) {
    return "Source unavailable";
  }

  return reviewed_source_sha === source_sha ? "Matches reviewed source" : "Out of date";
}

export default function ScreeningRoom({ manifest = null, manifestError = "" }) {
  const [selected, setSelected] = useState(
    () => new URLSearchParams(location.search).get("repo") || "react-hook-form-mantine",
  );

  const [error, setError] = useState("");
  const player = useRef(null);

  const clip = manifest?.clips.find((c) => c.name === selected) || manifest?.clips[0];

  useEffect(() => {
    const element = player.current;

    if (!element) {
      return;
    }

    const posterStyle = document.createElement("style");
    posterStyle.textContent = ".hfp-poster{width:100%;height:100%}";
    element.shadowRoot?.append(posterStyle);

    const onError = (e) => setError(e.detail?.message || "This film could not be played.");

    element.addEventListener("error", onError);

    return () => {
      element.removeEventListener("error", onError);
      posterStyle.remove();
    };
  }, [clip?.name]);

  function selectFilm(name) {
    setSelected(name);
    setError("");
    const url = new URL(location.href);
    url.searchParams.set("repo", name);
    history.replaceState(null, "", url);
  }

  return (
    <div className="room">
      <header>
        <span className="brand">Repository reels</span>
        <span>
          Private drafts /{" "}
          {manifest
            ? new Date(manifest.captured_at).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                timeZone: "America/Los_Angeles",
              })
            : "Loading"}
        </span>
      </header>
      <div className="layout">
        <FilmCollection manifest={manifest} selected={clip?.name} onSelect={selectFilm} />
        <main>
          <h1>Source. Into motion.</h1>
          <p className="lead">Short, truthful films about what each project does.</p>
          {(manifestError || error) && (
            <div role="alert" className="error">
              {manifestError || error}
            </div>
          )}
          {clip && (
            <>
              <div className="screen">
                {clip.render_status === "passed" ? (
                  <hyperframes-player
                    key={clip.name}
                    ref={player}
                    type="video/webm"
                    src={clip.render_url}
                    poster={clip.poster_url}
                    width="960"
                    height="540"
                    controls
                    low-power-idle
                    audio-locked
                  />
                ) : (
                  <div className="waiting">
                    <h2>{clip.purpose}</h2>
                    <p>
                      {clip.render_status === "failed"
                        ? "Render needs attention."
                        : "This film is queued for a local render."}
                    </p>
                    <p>{clip.render_error}</p>
                  </div>
                )}
              </div>
              <div className="download-row">
                <span>
                  <strong className="film-name">{clip.name}</strong>
                  {clip.render_status === "passed" && <strong>{sourceStatus(clip)} / </strong>}
                  {clip.genre} / {clip.source_sha.slice(0, 7)} /{" "}
                  {clip.review_mode === "metadata-and-structure-only"
                    ? "contents withheld"
                    : clip.source_still
                      ? "source screenshot"
                      : "synthetic workflow"}
                </span>
                {clip.render_status === "passed" && (
                  <a download href={clip.render_url}>
                    ↓ Download WebM
                  </a>
                )}
              </div>
              <FilmDetails clip={clip} capturedAt={manifest.captured_at} />
            </>
          )}
          <footer>
            <span>Local rendering · one process</span>
            <a href="/data/manifest.json" target="_blank" rel="noreferrer">
              Open coverage manifest ↗
            </a>
          </footer>
        </main>
      </div>
    </div>
  );
}

function FilmDetails({ clip, capturedAt }) {
  return (
    <div className="details">
      <section>
        <h2>Evidence</h2>
        <p>
          {clip.review_mode === "metadata-and-structure-only"
            ? "Pinned metadata + structure."
            : "Pinned README + source structure."}
        </p>
        <p className="revision">
          {clip.render_status === "passed" ? "Recorded revision" : "Pinned revision"}:{" "}
          <code>{clip.source_sha}</code>
        </p>
        <details>
          <summary>Inspect sources</summary>
          <ul>
            {clip.evidence_urls.map((url, i) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noreferrer">
                  {i === 0
                    ? "Captured commit"
                    : i === 1
                      ? "Pinned tree"
                      : url.includes("/pull/")
                        ? "Change status"
                        : "Source evidence"}{" "}
                  ↗
                </a>
              </li>
            ))}
          </ul>
        </details>
      </section>
      <section>
        <h2>State</h2>
        <p>{clip.change_state.replaceAll(" · ", " / ").toLowerCase()}.</p>
        <p className="limit">{clip.limit}</p>
        <p className="limit">
          Source snapshot:{" "}
          {new Date(capturedAt).toLocaleString("en-GB", {
            timeZone: "America/Los_Angeles",
          })}{" "}
          Pacific.
        </p>
      </section>
    </div>
  );
}

function FilmCollection({ manifest, selected, onSelect }) {
  const [query, setQuery] = useState("");
  const searchInput = useRef(null);
  const count = manifest?.clips.filter((c) => c.render_status === "passed").length || 0;

  const priority = [
    "react-hook-form-mantine",
    "shipshape-mcp",
    "delivery-dash",
    "janella-cookbook",
    "agents",
  ];

  const clips = manifest
    ? manifest.clips.toSorted((a, b) => {
        const ai = priority.indexOf(a.name);
        const bi = priority.indexOf(b.name);

        return (ai < 0 ? 100 : ai) - (bi < 0 ? 100 : bi) || a.name.localeCompare(b.name);
      })
    : [];

  const matchingClips = clips.filter((c) =>
    c.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <aside className="collection">
      <h2>The collection</h2>
      <label className="search">
        <span className="sr-only">Find a repository</span>
        <input
          ref={searchInput}
          placeholder="Find a repository"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <span aria-hidden="true">⌕</span>
      </label>
      <nav aria-label="Repository films">
        {matchingClips.map((c) => (
          <button
            type="button"
            key={c.name}
            className={selected === c.name ? "selected" : ""}
            aria-current={selected === c.name ? "true" : undefined}
            onClick={() => onSelect(c.name)}
          >
            <span>{c.name}</span>
            <span aria-label={c.render_status === "passed" ? "render passed" : "not rendered"}>
              {c.render_status === "passed" ? "↗" : "·"}
            </span>
          </button>
        ))}
      </nav>
      {manifest && query.trim() && matchingClips.length === 0 && (
        <div className="empty-search">
          <p role="status">No films match your search.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              searchInput.current?.focus();
            }}
          >
            Clear search
          </button>
        </div>
      )}
      <p>
        {count} / {manifest?.clips.length || 0} included films rendered
        {manifest?.inventory_audit && (
          <>
            <br />
            {manifest.inventory_audit.pending.length} newer repositories awaiting films.
          </>
        )}
      </p>
    </aside>
  );
}
