import React from "react";
import { createRoot } from "react-dom/client";
import { HyperframesPlayer } from "@hyperframes/player";
import ScreeningRoom from "./screening-room.jsx";
import "./style.css";

if (!customElements.get("hyperframes-player")) {
  customElements.define("hyperframes-player", HyperframesPlayer);
}

const root = createRoot(document.querySelector("#root"));

root.render(<ScreeningRoom />);

async function loadManifest() {
  try {
    const response = await fetch("/data/manifest.json");

    if (!response.ok) {
      throw new Error("The coverage manifest is unavailable.");
    }

    const manifest = await response.json();
    root.render(<ScreeningRoom manifest={manifest} />);
  } catch (error) {
    root.render(<ScreeningRoom manifestError={error.message} />);
  }
}

void loadManifest();
