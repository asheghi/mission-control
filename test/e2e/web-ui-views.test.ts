// Web UI end-to-end: the backlog, board, list, and My work views, plus the optional visual review capture.
import { describe, expect, test } from "bun:test";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { e2ePaths } from "../helpers/e2e/e2ePaths";
import { skipWithoutChromium } from "../helpers/e2e/skipWithoutChromium";
import { useWebUi } from "../helpers/e2e/useWebUi";

const ui = useWebUi();

describe("web UI in a real browser", () => {
  test("backlog: children are hidden until expanded, and a new item is saved", async () => {
    if (skipWithoutChromium()) return;
    await ui.signIn();
    await ui.page.waitFor(`document.querySelectorAll("tr[data-row-id]").length > 0`, { description: "backlog rows" });

    const parentId = await ui.board.itemIdByTitle("Backlog view with nested sub-tasks");
    const childTitle = "Reorder a row without a pointer";

    // Children are loaded but collapsed: the hierarchy is on purpose, not a
    // flat list, so the parent must start closed.
    expect(await ui.page.count(`tr[aria-level="2"]`)).toBe(0);
    expect(await ui.page.count(`tr[data-row-id="${parentId}"] .backlog-toggle`)).toBe(1);

    await ui.page.click(`tr[data-row-id="${parentId}"] .backlog-toggle`);
    await ui.page.waitFor(`document.querySelectorAll('tr[aria-level="2"]').length > 0`, { description: "expanded children" });
    const children = await ui.page.allText(`tr[aria-level="2"] .backlog-item-title a`);
    expect(children.some((row) => row.includes(childTitle))).toBe(true);
    // The disclosure reports what it controls.
    const expanded = await ui.page.evaluate<string | null>(
      `document.querySelector('tr[data-row-id="${parentId}"] .backlog-toggle').getAttribute("aria-expanded")`,
    );
    expect(expanded).toBe("true");

    // Collapse again: the toggle is a disclosure, not a one-way door.
    await ui.page.click(`tr[data-row-id="${parentId}"] .backlog-toggle`);
    await ui.page.waitFor(`document.querySelectorAll('tr[aria-level="2"]').length === 0`, { description: "collapsed children" });

    // Add an item through the form the user has.
    const title = "Written by the browser test";
    await ui.page.fill("#backlog-add-title", title);
    await ui.page.click(`.backlog-add button[type="submit"]`);
    await ui.page.waitFor(
      `Array.from(document.querySelectorAll("tr[data-row-id] .backlog-item-title a")).some((a) => a.textContent.includes(${JSON.stringify(title)}))`,
      { description: "the new backlog row" },
    );
    // The row is a real item on the server, not an optimistic ghost.
    const created = await ui.board.request<{ id: number; title: string }[]>(`/api/items?limit=100&q=${encodeURIComponent(title)}`);
    expect(created.map((item) => item.title)).toEqual([title]);
    // The input is cleared so the next item starts from empty.
    const cleared = await ui.page.evaluate<string>(`document.querySelector("#backlog-add-title").value`);
    expect(cleared).toBe("");
    await ui.expectNoProblems();
  }, 60_000);

  test("board: a card moves between columns and the server agrees", async () => {
    if (skipWithoutChromium()) return;
    await ui.signIn("#/board");
    await ui.page.waitFor(`document.querySelectorAll(".board-column").length === 4`, { description: "four columns" });
    await ui.page.waitFor(`document.querySelectorAll(".board-card:not(.board-card-skeleton)").length > 0`, {
      description: "board cards",
    });

    const columns = await ui.page.allText(".board-column-title");
    for (const label of ["To do", "Doing", "Blocked", "Done"]) {
      expect(columns.some((column) => column.startsWith(label)), `missing column ${label}`).toBe(true);
    }

    const id = await ui.board.itemIdByTitle("Filter the backlog by label");
    const before = await ui.board.request<{ item: { status: string } }>(`/api/items/${id}`);
    expect(before.item.status).toBe("todo");
    expect(await ui.page.count(`.board-cards[data-status="todo"] .board-card[data-id="${id}"]`)).toBe(1);

    // The card's own status control, exactly as a keyboard user would use it.
    await ui.page.select(`.board-card[data-id="${id}"] select`, "doing");
    await ui.page.waitFor(
      `document.querySelector('.board-cards[data-status="doing"] .board-card[data-id="${id}"]') !== null`,
      { description: "the card in the Doing column" },
    );
    const after = await ui.board.request<{ item: { status: string } }>(`/api/items/${id}`);
    expect(after.item.status, "the card moved on screen but not on the server").toBe("doing");
    await ui.expectNoProblems();
  }, 60_000);

  test("board: moving a card on mobile switches to its lane before restoring focus", async () => {
    if (skipWithoutChromium()) return;
    const { item } = await ui.board.request<{ item: { id: number } }>("/api/items", {
      method: "POST", body: JSON.stringify({ title: "Mobile move focus fixture" }),
    });
    await ui.page.setViewport(390, 844);
    await ui.signIn("#/board");
    await ui.page.waitFor(`document.querySelector('.board[data-mobile-status="todo"] .board-card[data-id="${item.id}"]') !== null`, {
      description: "the mobile fixture card in To do",
    });

    await ui.page.focus(`.board-card[data-id="${item.id}"] select`);
    await ui.page.select(`.board-card[data-id="${item.id}"] select`, "doing");
    await ui.page.waitFor(`document.querySelector('.board-card[data-id="${item.id}"]')?.dataset.status === "doing"`, { description: "updated card" });
    // The board reloads (open items plus recent done) before focus returns,
    // so wait for the card's control in its visible lane to hold focus.
    await ui.page.waitFor(`(() => {
      const card = document.querySelector('.board-card[data-id="${item.id}"]');
      const control = card?.querySelector('[data-focus-target="status"]');
      return card !== null && control !== null && getComputedStyle(card.closest('.board-column')).display !== 'none' &&
        control === document.activeElement && control.getBoundingClientRect().width > 0;
    })()`, { description: "focus restored on the moved card in its lane" });
    expect((await ui.board.request<{ item: { status: string } }>(`/api/items/${item.id}`)).item.status).toBe("doing");
    await ui.expectNoProblems();
  }, 60_000);

  test("board mobile status switcher exposes each lane without page overflow", async () => {
    if (skipWithoutChromium()) return;
    await ui.page.setViewport(390, 844);
    await ui.signIn("#/board");
    await ui.page.waitFor(`document.querySelectorAll('.board-status-button').length === 4`, { description: "mobile status switcher" });
    await ui.page.waitFor(`document.querySelector('.board-column[data-status="todo"]') !== null`, { description: "To do column" });

    for (const status of ["doing", "blocked"] as const) {
      await ui.page.click(`.board-status-button[data-status="${status}"]`);
      await ui.page.waitFor(
        `document.querySelector('.board[data-mobile-status="${status}"] .board-column[data-status="${status}"]') !== null &&
         getComputedStyle(document.querySelector('.board-column[data-status="${status}"]')).display !== 'none'`,
        { description: `${status} column` },
      );
      expect(await ui.page.evaluate<string>(`document.querySelector('.board-status-button[aria-pressed="true"]').textContent.trim().toLowerCase().startsWith("${status}") ? "${status}" : "wrong"`)).toBe(status);
      expect(await ui.page.evaluate<number>(`document.documentElement.scrollWidth`)).toBeLessThanOrEqual(390);
    }
    expect(await ui.page.evaluate<number>(`document.documentElement.scrollWidth`)).toBeLessThanOrEqual(390);
    await ui.expectNoProblems();
  }, 60_000);

  test("list: filters, search, and pagination all change what is shown", async () => {
    if (skipWithoutChromium()) return;
    await ui.signIn("#/list");
    await ui.page.waitFor(`document.querySelectorAll(".list-table tbody tr[data-id]").length > 0`, {
      description: "list rows",
    });

    // The seeded board is bigger than one page, so the footer counts what is
    // loaded and offers the rest.
    expect(await ui.page.text(".list-footer .muted")).toBe("25 items loaded");
    expect(await ui.page.count(".list-footer button")).toBe(1);
    await ui.page.click(".list-footer button");
    await ui.page.waitFor(`document.querySelectorAll(".list-table tbody tr[data-id]").length === 50`, {
      description: "the second page",
    });
    expect(await ui.page.text(".list-footer .muted")).toBe("50 items loaded");

    // The status filter narrows the table and is reflected in the URL, so the
    // view can be shared or reloaded.
    await ui.page.click(`.list-toolbar [data-facet="status"]`);
    await ui.page.waitFor(`document.querySelector(".ui-popover:popover-open [role=option]") !== null`, { description: "the status facet" });
    await ui.page.evaluate(`[...document.querySelectorAll(".ui-popover:popover-open [role=option]")].find((option) => option.textContent.includes("Blocked")).click()`);
    await ui.page.waitFor(
      `document.querySelectorAll(".list-table tbody tr[data-id]").length > 0 &&
       Array.from(document.querySelectorAll(".list-table tbody tr[data-id]")).every((row) => row.querySelector(".status-blocked") !== null)`,
      { description: "only blocked items" },
    );
    expect(await ui.page.url()).toContain("status=blocked");

    // Clearing filters restores the whole board.
    await ui.page.click(".list-toolbar .clear-filters");
    await ui.page.waitFor(`!location.hash.includes("status=blocked")`, { description: "the cleared filter" });
    await ui.page.waitFor(`document.querySelectorAll(".list-table tbody tr[data-id]").length === 25`, {
      description: "the unfiltered first page",
    });

    // A header click sorts on the server, marks the column, and lands in the URL.
    await ui.page.click(`.list-table th[data-sort="title"] button`);
    await ui.page.waitFor(`location.hash.includes("sort=title")`, { description: "the sort in the URL" });
    await ui.page.waitFor(
      `(() => {
         const titles = [...document.querySelectorAll(".list-table tbody tr[data-id] .list-item-title")].map((el) => el.textContent.toLowerCase());
         return titles.length === 25 && titles.every((title, index) => index === 0 || titles[index - 1] <= title);
       })()`,
      { description: "rows in title order" },
    );
    expect(await ui.page.evaluate<string | null>(`document.querySelector('.list-table th[data-sort="title"]').getAttribute("aria-sort")`)).toBe("ascending");

    // Search is debounced, so this is the slow path a user actually waits on.
    await ui.page.fill(`.list-toolbar input[name="title-search"]`, "Backlog order jumps");
    await ui.page.waitFor(
      `document.querySelectorAll(".list-table tbody tr[data-id]").length === 1 &&
       document.querySelector(".list-table tbody tr[data-id] .list-item-title").textContent.includes("Backlog order jumps")`,
      { description: "the searched row" },
    );
    await ui.expectNoProblems();
  }, 60_000);

  test("my work: shows assigned and mentioned items and opens item details", async () => {
    if (skipWithoutChromium()) return;
    const participants = await ui.board.request<{ id: number; name: string }[]>("/api/participants");
    const ada = participants.find((participant) => participant.name.toLowerCase() === "ada");
    expect(ada).toBeDefined();
    const assignedTitle = "My work assigned triage fixture";
    const mentionedTitle = "My work mention triage fixture";
    const assigned = await ui.board.request<{ item: { id: number } }>("/api/items", {
      method: "POST", body: JSON.stringify({ title: assignedTitle, assigneeId: ada!.id }),
    });
    const mentioned = await ui.board.request<{ item: { id: number } }>("/api/items", {
      method: "POST", body: JSON.stringify({ title: mentionedTitle }),
    });
    await ui.board.request(`/api/items/${mentioned.item.id}/comments`, {
      method: "POST", body: JSON.stringify({ body: "For @ada: please review this fixture." }),
    });

    await ui.signIn("#/mine");
    await ui.page.waitFor(`document.querySelector('.mine-view') !== null`, { description: "the My work view" });
    await ui.page.waitFor(`document.querySelectorAll('.mine-list > li').length >= 2 || document.querySelector('.error-banner') !== null`, { description: "My work items or an error" });
    expect(await ui.page.count(".error-banner")).toBe(0);
    expect(await ui.page.text('nav[aria-label="Primary navigation"] a[aria-current="page"]')).toBe("My work");
    expect(await ui.page.text(`.mine-list li:has(a[href="#/item/${assigned.item.id}"])`)).toContain(assignedTitle);
    expect(await ui.page.text(`.mine-list li:has(a[href="#/item/${assigned.item.id}"]) .mine-reasons`)).toContain("Assigned");
    expect(await ui.page.text(`.mine-list li:has(a[href="#/item/${mentioned.item.id}"])`)).toContain(mentionedTitle);
    expect(await ui.page.text(`.mine-list li:has(a[href="#/item/${mentioned.item.id}"]) .mine-reasons`)).toContain("Mentioned");

    // Hash-based filters are accepted as view state and retained by the shell.
    await ui.page.evaluate(`location.hash = "#/mine?status=done"`);
    await ui.page.waitFor(`location.hash === "#/mine?status=done"`, { description: "the status URL" });
    await ui.page.evaluate(`location.hash = "#/mine"`);
    await ui.page.waitFor(`document.querySelector('.mine-list a[href="#/item/${assigned.item.id}"]') !== null`, { description: "the restored My work list" });

    await ui.page.click(`.mine-list a[href="#/item/${assigned.item.id}"]`);
    await ui.page.waitFor(`location.hash === "#/item/${assigned.item.id}" && document.querySelector("#detail-title") !== null`, { description: "the assigned item detail" });
    expect(await ui.page.evaluate<string>(`document.querySelector("#detail-title").value`)).toBe(assignedTitle);
    await ui.expectNoProblems();
  }, 60_000);

  test("captures visual review pages when requested", async () => {
    const configuredDir = process.env["WORKBOARD_VISUAL_REVIEW_DIR"];
    if (configuredDir === undefined || configuredDir.trim() === "") return;
    if (skipWithoutChromium()) return;

    // Screens are taken only from this test's isolated seeded board. The output
    // directory and filenames contain no participant token or sign-in URL.
    const outputDir = resolve(e2ePaths.repoRoot, configuredDir);
    mkdirSync(outputDir, { recursive: true });
    const detailId = await ui.board.itemIdByTitle("Filter the backlog by label");
    const views = [
      { name: "backlog", route: "#/backlog", ready: 'document.querySelectorAll(".backlog-table tr[data-row-id]").length > 0' },
      { name: "my-work", route: "#/mine", ready: 'document.querySelectorAll(".mine-list > li").length > 0' },
      { name: "list", route: "#/list", ready: 'document.querySelectorAll(".list-table tbody tr").length > 0' },
      { name: "board", route: "#/board", ready: 'document.querySelector(".board")?.getAttribute("aria-busy") === "false" && document.querySelectorAll(".board-column").length === 4' },
      { name: "detail", route: `#/item/${detailId}`, ready: 'document.querySelector("#detail-title") !== null' },
    ];
    await ui.signIn();
    for (const theme of ["light", "dark"] as const) {
      await ui.page.evaluate(`localStorage.setItem("workboard.theme", ${JSON.stringify(theme)}); location.reload()`);
      await ui.page.waitFor(`document.documentElement.getAttribute("data-theme") === ${JSON.stringify(theme)}`, {
        description: `${theme} visual-review theme`,
      });
      for (const [size, width, height] of [["desktop", 1440, 900], ["mobile", 390, 844]] as const) {
        await ui.page.setViewport(width, height);
        for (const view of views) {
          await ui.page.evaluate(`location.hash = ${JSON.stringify(view.route)}`);
          // Let hash routing and its effects commit before accepting old DOM
          // from the preceding route as a readiness signal.
          await ui.page.evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
          await ui.page.waitFor(view.ready, { description: `${view.name} visual-review view in ${theme}` });
          await ui.page.waitFor(`!document.querySelector('.list-status')?.textContent.includes('Loading') && !document.querySelector('.list-status')?.textContent.includes('Refreshing')`, { description: "settled view data" });
          expect(await ui.page.evaluate<boolean>(`document.documentElement.scrollWidth <= window.innerWidth + 1`)).toBe(true);
          expect(await ui.page.count('nav[aria-label="Primary navigation"] a[aria-current="page"]')).toBe(1);
          await Bun.write(join(outputDir, `${view.name}-${size}-${theme}.png`), await ui.page.screenshot());
        }
      }
    }
    await ui.expectNoProblems();
  }, 60_000);
});
