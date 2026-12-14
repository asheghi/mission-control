// Web UI end-to-end: the item detail view (rename, comments, tabs, links dialog).
import { join } from "node:path";
import { describe, expect, test } from "bun:test";
import { skipWithoutChromium } from "../helpers/e2e/skipWithoutChromium";
import { useWebUi } from "../helpers/e2e/useWebUi";

const ui = useWebUi();

describe("web UI in a real browser", () => {
  test("detail: renaming and commenting reach the server and the history", async () => {
    if (skipWithoutChromium()) return;
    const id = await ui.board.itemIdByTitle("Long titles overflow the board card");
    await ui.signIn(`#/item/${id}`);
    await ui.page.waitFor(`document.querySelector("#detail-title") !== null`, { description: "the detail view" });

    expect(await ui.page.text(".detail-page-title")).toBe(`Work item #${id}`);
    const titleValue = await ui.page.evaluate<string>(`document.querySelector("#detail-title").value`);
    expect(titleValue).toBe("Long titles overflow the board card");
    // The description renders as markdown, not as raw syntax.
    await ui.page.waitFor(`document.querySelector("#body-panel-preview .markdown") !== null`, {
      description: "the description preview",
    });

    // Rename it. The title saves on blur, so the edit has to be a real one.
    const renamed = "Long titles wrap onto a second line";
    await ui.page.click("#detail-title");
    await ui.page.fill("#detail-title", renamed);
    await ui.page.blur("#detail-title");
    // The save is debounced, so the assertion is on what the server holds once
    // the user has moved on — not on a transient status string.
    await ui.page.waitFor(
      `(async () => (await (await fetch("/api/items/${id}", { headers: { Authorization: "Bearer " + localStorage.getItem("workboard.token") } })).json()).data.item.title === ${JSON.stringify(renamed)})()`,
      { description: "the saved title", intervalMs: 200 },
    );
    const saved = await ui.board.request<{ item: { title: string } }>(`/api/items/${id}`);
    expect(saved.item.title).toBe(renamed);

    // A comment with a mention, through the composer and its autocomplete.
    await ui.page.fill("#detail-comment", "Reproduced at 1440px. cc @a");
    await ui.page.waitFor(`document.querySelector(".mention-list:not([hidden]) .mention-option") !== null`, {
      description: "the mention list",
    });
    const options = await ui.page.allText(".mention-option");
    expect(options.some((option) => option.includes("@ada"))).toBe(true);
    await ui.page.click(".mention-option");
    const draft = await ui.page.evaluate<string>(`document.querySelector("#detail-comment").value`);
    expect(draft, "choosing a mention should insert it").toContain("@ada");

    await ui.page.click(".composer button[type='submit']");
    await ui.page.waitFor(
      `Array.from(document.querySelectorAll(".detail-comments .comment")).some((comment) => comment.textContent.includes("Reproduced at 1440px"))`,
      { description: "the posted comment" },
    );
    const detail = await ui.board.request<{ comments: { body: string; author: { name: string } }[]; history: { field: string }[] }>(
      `/api/items/${id}`,
    );
    expect(detail.comments.some((comment) => comment.body.includes("@ada"))).toBe(true);
    expect(detail.history.some((entry) => entry.field === "title")).toBe(true);
    // The history is the audit trail of the rename the user just made.
    await ui.page.click("#detail-tab-2");
    await ui.page.waitFor(`document.querySelector(".detail-history").textContent.includes("title")`, {
      description: "the title change in history",
    });
    expect(await ui.page.count('.detail-history button[aria-expanded="true"]')).toBe(0);
    await ui.page.click(".detail-history .history-entry");
    expect(await ui.page.count('.detail-history button[aria-expanded="true"]')).toBe(1);
    await ui.expectNoProblems();
  }, 60_000);

  test("detail comments are newest-first and disclose older comments in keyboard-accessible batches", async () => {
    if (skipWithoutChromium()) return;
    const { item } = await ui.board.request<{ item: { id: number } }>("/api/items", {
      method: "POST", body: JSON.stringify({ title: "Long comment thread", body: "Thread fixture." }),
    });
    for (let index = 1; index <= 23; index += 1) {
      await ui.board.request(`/api/items/${item.id}/comments`, {
        method: "POST", body: JSON.stringify({ body: `Thread comment ${String(index).padStart(2, "0")}` }),
      });
    }
    const thread = await ui.board.request<{ comments: { body: string }[] }>(`/api/items/${item.id}`);
    expect(thread.comments).toHaveLength(23);
    await ui.signIn(`#/item/${item.id}`);
    await ui.page.waitFor(`document.querySelector("#detail-title") !== null`, { description: "the comment thread detail view" });
    await ui.page.waitFor(`document.querySelector(".detail-comments") !== null`, { description: "the comment thread" });
    expect(await ui.page.count(".detail-comments .comment")).toBe(10);
    expect(await ui.page.text(".detail-comments")).toContain("Thread comment 14");
    expect(await ui.page.text(".detail-comments")).toContain("Thread comment 23");
    expect(await ui.page.text(".detail-comments")).not.toContain("Thread comment 13");
    expect(await ui.page.evaluate<string[]>(`Array.from(document.querySelectorAll(".detail-comments .comment")).map((node) => node.textContent.match(/Thread comment \\d+/)[0])`))
      .toEqual(Array.from({ length: 10 }, (_, index) => `Thread comment ${String(23 - index).padStart(2, "0")}`));

    await ui.page.focus(".show-older-comments");
    await ui.page.press(".show-older-comments", "Enter");
    await ui.page.waitFor(`document.querySelectorAll(".detail-comments .comment").length === 20`, { description: "the next older batch" });
    expect(await ui.page.evaluate<string>(`document.querySelector(".detail-comments [role=status]").textContent`)).toBe("Showing 10 older comments.");
    expect(await ui.page.evaluate<string[]>(`Array.from(document.querySelectorAll(".detail-comments .comment")).map((node) => node.textContent.match(/Thread comment \\d+/)[0])`))
      .toEqual(Array.from({ length: 20 }, (_, index) => `Thread comment ${String(23 - index).padStart(2, "0")}`));
    await ui.page.click(".show-older-comments");
    await ui.page.waitFor(`document.querySelectorAll(".detail-comments .comment").length === 23`, { description: "the remaining comments" });
    expect(await ui.page.count(".show-older-comments")).toBe(0);
    await ui.expectNoProblems();
  }, 60_000);

  test("detail: compact tabs, links dialog, collapsed history and mobile layout", async () => {
    if (skipWithoutChromium()) return;
    const { item: created } = await ui.board.request<{ item: { id: number } }>("/api/items", { method: "POST", body: JSON.stringify({ title: "Compact detail fixture", body: "Short description." }) });
    const target = await ui.board.itemIdByTitle("Filter the backlog by label");
    await ui.page.setViewport(1440, 900);
    await ui.signIn(`#/item/${created.id}`);
    await ui.page.waitFor(`document.querySelector('#detail-title') !== null`, { description: "compact details" });
    expect(await ui.page.evaluate<string>(`document.querySelector('#detail-tab-0').getAttribute('aria-selected')`)).toBe("true");
    expect(await ui.page.count(".relationship-group")).toBe(0);
    expect(await ui.page.text(".detail-relationships")).toContain("No links.");
    expect(await ui.page.evaluate<boolean>(`(() => {
      const body = document.querySelector('.detail-body').getBoundingClientRect();
      const composer = document.querySelector('.composer').getBoundingClientRect();
      const links = document.querySelector('.detail-relationships').getBoundingClientRect();
      return composer.top - body.bottom < 40 && links.left > body.right;
    })()`)).toBe(true);
    await ui.page.fill("#detail-comment", "Draft survives switching tabs");
    await ui.page.press("#detail-tab-0", "ArrowRight");
    expect(await ui.page.evaluate<string>(`document.activeElement.id`)).toBe("detail-tab-1");
    await ui.page.press("#detail-tab-1", "End");
    expect(await ui.page.evaluate<boolean>(`document.querySelector('#detail-panel-2').hidden`)).toBe(false);
    expect(await ui.page.count('.detail-history button[aria-expanded="true"]')).toBe(0);
    await ui.page.click("#detail-tab-0");
    expect(await ui.page.evaluate<string>(`document.querySelector('#detail-comment').value`)).toBe("Draft survives switching tabs");

    await ui.page.click(".detail-add-link");
    expect(await ui.page.evaluate<boolean>(`document.querySelector('.link-dialog').open`)).toBe(true);
    await ui.page.press("#detail-relationship-name", "Escape");
    await ui.page.waitFor(`!document.querySelector('.link-dialog').open`, { description: "dialog dismissed" });
    await ui.page.waitFor(`document.activeElement.classList.contains('detail-add-link')`, { description: "focus returned to add link" });
    await ui.page.click(".detail-add-link");
    await ui.page.fill("#detail-relationship-item-id", String(target));
    await ui.page.click(".link-dialog button[type=submit]");
    await ui.page.waitFor(`!document.querySelector('.link-dialog').open && document.querySelector('.relationship-related a') !== null`, { description: "added link and closed dialog" });
    expect(await ui.page.count(".relationship-group")).toBe(1);
    await ui.page.click(".relationship-remove");
    await ui.page.waitFor(`document.querySelectorAll('.relationship-group').length === 0`, { description: "removed link" });

    // A pending request cannot dismiss the dialog; failure keeps its draft.
    await ui.page.evaluate(`(() => {
      const original = window.fetch;
      window.fetch = (url, init) => {
        if (String(url).endsWith('/relationships') && init?.method === 'POST') {
          return new Promise(resolve => { window.__finishLink = () => {
            window.fetch = original;
            resolve(new Response(JSON.stringify({ error: { code: 'VALIDATION', message: 'Rejected link' } }), { status: 400, headers: { 'Content-Type': 'application/json' } }));
          }; });
        }
        return original(url, init);
      };
    })()`);
    await ui.page.click(".detail-add-link");
    await ui.page.fill("#detail-relationship-item-id", String(target));
    await ui.page.click(".link-dialog button[type=submit]");
    await ui.page.waitFor(`typeof window.__finishLink === 'function'`, { description: "pending link request" });
    expect(await ui.page.evaluate<boolean>(`document.querySelector('[aria-label="Close add link"]').disabled`)).toBe(true);
    await ui.page.press("#detail-relationship-name", "Escape");
    expect(await ui.page.evaluate<boolean>(`document.querySelector('.link-dialog').open`)).toBe(true);
    await ui.page.evaluate(`window.__finishLink()`);
    await ui.page.waitFor(`document.querySelector('.link-dialog .error-banner') !== null`, { description: "inline link failure" });
    expect(await ui.page.text(".link-dialog .error-banner")).toContain("Check the item ID");
    expect(await ui.page.evaluate<string>(`document.querySelector('#detail-relationship-item-id').value`)).toBe(String(target));
    await ui.page.click('[aria-label="Close add link"]');

    // A long links column cannot create a blank gap before the composer.
    for (let i = 0; i < 8; i++) {
      await ui.board.request("/api/items", { method: "POST", body: JSON.stringify({ title: `Child ${i}`, parentId: created.id, type: "task" }) });
    }
    await ui.page.waitFor(`document.querySelectorAll('.relationship-list li').length === 8`, { description: "tall links column" });
    expect(await ui.page.evaluate<boolean>(`document.querySelector('.composer').getBoundingClientRect().top - document.querySelector('.detail-body').getBoundingClientRect().bottom < 40`)).toBe(true);
    for (const width of [421, 360]) {
      await ui.page.setViewport(width, 900);
      await ui.page.waitFor(`window.innerWidth === ${width}`, { description: "mobile viewport" });
      expect(await ui.page.evaluate<Array<{ tag: string; class: string; right: number; left: number }>>(`Array.from(document.querySelectorAll('body *')).filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > document.documentElement.clientWidth + 1 || r.left < -1); }).map(el => ({ tag: el.tagName, class: el.className, right: el.getBoundingClientRect().right, left: el.getBoundingClientRect().left }))`)).toEqual([]);
      expect(await ui.page.evaluate<boolean>(`document.querySelector('.composer').getBoundingClientRect().top - document.querySelector('.detail-body').getBoundingClientRect().bottom < 40`)).toBe(true);
      await ui.page.click(".detail-add-link");
      expect(await ui.page.evaluate<boolean>(`(() => { const r = document.querySelector('.link-dialog').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()`)).toBe(true);
      if (process.env["WORKBOARD_UI_SHOTS"]) await Bun.write(join(process.env["WORKBOARD_UI_SHOTS"], `detail-mobile-${width}.png`), await ui.page.screenshot());
      await ui.page.click('[aria-label="Close add link"]');
      if (process.env["WORKBOARD_UI_SHOTS"]) await Bun.write(join(process.env["WORKBOARD_UI_SHOTS"], `detail-mobile-closed-${width}.png`), await ui.page.screenshot());
    }
    await ui.expectNoProblems();
  }, 60_000);
});
