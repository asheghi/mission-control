// Web UI end-to-end: sign-in, sign-out, the live event feed, and which server is under test.
// The browser is skipped, loudly, when this machine has no Chromium: set
// `WORKBOARD_CHROME` to point at one.
import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { e2ePaths } from "../helpers/e2e/e2ePaths";
import { skipWithoutChromium } from "../helpers/e2e/skipWithoutChromium";
import { useWebUi } from "../helpers/e2e/useWebUi";

const ui = useWebUi();

describe("web UI in a real browser", () => {
  test("serves the compiled binary when it is built, and the source otherwise", () => {
    if (skipWithoutChromium()) return;
    // The whole point of the fallback: a plain `bun test` still exercises the
    // real server, and a run after `bun run build` exercises the artifact that
    // actually ships.
    expect(ui.board.source).toBe(existsSync(e2ePaths.binary) ? "dist/workboard" : "src/entry.ts");
    expect(ui.browser.version).toStartWith("Chrome/");
  });

  test("signs in from a token link and shows the seeded backlog", async () => {
    if (skipWithoutChromium()) return;
    await ui.signIn();
    // The table shell renders immediately; the rows arrive from the API, so wait
    // for the seeded content rather than for the container.
    await ui.page.waitFor(`document.querySelectorAll("tr[data-row-id]").length > 0`, { description: "backlog rows" });

    // The token is a credential: it must be gone from the address bar, stored
    // instead, before the shell paints.
    const href = await ui.page.url();
    expect(href, "the token stayed in the address bar").not.toContain("token=");
    expect(href).toContain("#/backlog");
    expect(await ui.page.evaluate<string | null>(`localStorage.getItem("workboard.token")`)).toBe(ui.board.token);

    expect(await ui.page.text(".brand")).toContain("MissionControl");
    expect(await ui.page.allText(`nav[aria-label="Primary navigation"] a`)).toEqual(["Backlog", "Board", "All work", "My work", "Insights"]);
    expect(await ui.page.count(".live-indicator")).toBe(1);
    // The shell marks the current page, so the URL and the navigation agree.
    expect(await ui.page.text(`nav[aria-label="Primary navigation"] a[aria-current="page"]`)).toBe("Backlog");

    // The seeded board is really on screen: a top-level feature and its status.
    const rows = await ui.page.allText("tr[data-row-id] .backlog-item-title a");
    expect(rows.some((row) => row.includes("Backlog view with nested sub-tasks"))).toBe(true);
    expect(await ui.page.count("tr[data-row-id]")).toBeGreaterThan(5);

    // The event feed is connected, not merely open.
    await ui.page.waitFor(`document.querySelector(".live-indicator").dataset.connection === "connected"`, {
      description: "the live indicator to report a connected feed",
    });
    expect(await ui.page.text(".live-label")).toBe("Live");
    await ui.expectNoProblems();
  }, 60_000);

  test("live: a change made elsewhere appears without reloading", async () => {
    if (skipWithoutChromium()) return;
    await ui.signIn("#/board");
    await ui.page.waitFor(`document.querySelector(".live-indicator").dataset.connection === "connected"`, {
      description: "the live feed",
    });

    const title = "Created out of band";
    await ui.board.request("/api/items", { method: "POST", body: JSON.stringify({ title }) });
    // No reload and no navigation: the event stream has to carry the change.
    await ui.page.waitFor(
      `Array.from(document.querySelectorAll(".board-card-title")).some((link) => link.textContent.includes(${JSON.stringify(title)}))`,
      { description: "the new card from the live feed" },
    );
    await ui.expectNoProblems();
  }, 60_000);

  for (const status of [401, 403]) {
    test(`stops SSE reconnection after an established session receives ${status}`, async () => {
      if (skipWithoutChromium()) return;
      await ui.signIn();
      await ui.page.waitFor(`document.querySelector(".backlog-table") !== null`);
      await ui.signOut();
      await ui.page.waitFor(`document.querySelector(".login") !== null`);
      // Control only the event transport; authentication and view requests still
      // reach the disposable server. End a connected stream, then refuse retry.
      await ui.page.evaluate(`(() => {
        const original = window.fetch.bind(window);
        window.eventAttempts = 0;
        window.fetch = (input, init) => {
          if (input !== "/api/events") return original(input, init);
          window.eventAttempts++;
          if (window.eventAttempts > 1) return Promise.resolve(new Response("", { status: ${status} }));
          return Promise.resolve(new Response(new ReadableStream({ start(controller) {
            controller.enqueue(new TextEncoder().encode(": connected\\n\\n"));
            window.endEventStream = () => controller.close();
          } }), { headers: { "Content-Type": "text/event-stream" } }));
        };
      })()`);
      await ui.page.fill("#api-token", ui.board.token);
      await ui.page.click(".login button.primary");
      await ui.page.waitFor(`window.eventAttempts === 1 && document.querySelector(".live-indicator:not(.offline)") !== null`);
      await ui.page.evaluate(`window.endEventStream()`);
      await ui.page.waitFor(`window.eventAttempts === 2 && document.querySelector(".login") !== null`);
      expect(await ui.page.evaluate<string | null>(`localStorage.getItem("workboard.token")`)).toBeNull();
      // Observe longer than the next base retry interval, without real requests.
      expect(await ui.page.evaluate<number>(`new Promise(resolve => setTimeout(() => resolve(window.eventAttempts), 2200))`)).toBe(2);
      await ui.expectNoProblems();
    }, 60_000);
  }

  test("signs out, and refuses a token that is not accepted", async () => {
    if (skipWithoutChromium()) return;
    await ui.signIn();
    await ui.page.waitFor(`document.querySelector(".backlog-table") !== null`, { description: "the signed-in shell" });

    await ui.signOut();
    await ui.page.waitFor(`document.querySelector(".login") !== null`, { description: "the sign-in form" });
    expect(await ui.page.evaluate<string | null>(`localStorage.getItem("workboard.token")`)).toBeNull();

    // A wrong token is refused, with the failure where a keyboard user lands.
    await ui.page.fill("#api-token", "wb_not-a-real-token");
    await ui.page.click(".login button.primary");
    await ui.page.waitFor(`document.querySelector(".login .error").textContent.trim() !== ""`, {
      description: "the sign-in error",
    });
    expect(await ui.page.text(".login .error")).toBe("That token was not accepted.");
    expect(await ui.page.count(".backlog-table")).toBe(0);
  }, 60_000);
});
