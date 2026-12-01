import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { makeReel } from "../../src/reel.js";

interface CaptureWindow extends Window {
  __hf: { seek(seconds: number): void };
}

test("generated composition seeks to three opaque scenes", async ({ app, browser }) => {
  const sha = "a".repeat(40);

  const html = makeReel({
    name: "example-reel",
    full_name: "aranlucas/example-reel",
    visibility: "private",
    source_sha: sha,
    evidence_urls: [`https://github.com/aranlucas/example-reel/tree/${sha}`],
    purpose: "Introduce the example",
    description: "A synthetic composition fixture.",
    workflow: ["Read", "Review", "Use"],
    demo_title: "Demonstrate the workflow",
    change: "Describe the change",
  });

  await browser.route("**/generated-reel.html", (route) =>
    route.fulfill({ contentType: "text/html", body: html }),
  );
  await app.open("/generated-reel.html");
  await expect(browser.locator("[data-composition-id]")).toHaveAttribute("data-duration", "12");

  const samples = await browser.evaluate(() => {
    // SAFETY: the fixture's inline script registers this protocol before navigation completes.
    const { __hf: capture } = window as CaptureWindow;
    const scenes = document.querySelectorAll(".scene");
    const canvas = document.createElement("canvas");
    const pixel = canvas.getContext("2d");

    if (!pixel) {
      throw new Error("Cannot sample the scene background");
    }

    return [0.75, 5, 9].map((seconds) => {
      capture.seek(seconds);

      return scenes
        .values()
        .filter((scene) => getComputedStyle(scene).display !== "none")
        .map((scene) => {
          pixel.clearRect(0, 0, 1, 1);
          pixel.fillStyle = getComputedStyle(scene).backgroundColor;
          pixel.fillRect(0, 0, 1, 1);

          return {
            title: scene.querySelector("h1, h2")?.textContent ?? "",
            alpha: pixel.getImageData(0, 0, 1, 1).data[3],
          };
        })
        .toArray();
    });
  });

  expect(samples).toEqual([
    [{ title: "Introduce the example", alpha: 255 }],
    [{ title: "Demonstrate the workflow", alpha: 255 }],
    [{ title: "Describe the change", alpha: 255 }],
  ]);
});
