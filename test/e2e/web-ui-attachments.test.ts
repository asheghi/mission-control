// Web UI end-to-end: attachments uploaded, pasted, and rendered inline.
import { describe, expect, test } from "bun:test";
import { fixturePngBase64 } from "../helpers/e2e/fixturePngBase64";
import { pasteFilesScript } from "../helpers/e2e/pasteFilesScript";
import { selectFilesScript } from "../helpers/e2e/selectFilesScript";
import { skipWithoutChromium } from "../helpers/e2e/skipWithoutChromium";
import { useWebUi } from "../helpers/e2e/useWebUi";

const ui = useWebUi();

describe("web UI in a real browser", () => {
  test("uploads an attachment, pastes one into a comment, and renders it inline", async () => {
    if (skipWithoutChromium()) return;
    const id = await ui.board.itemIdByTitle("Filter the backlog by label");
    await ui.signIn(`#/item/${id}`);
    await ui.page.waitFor(`document.querySelector("#detail-tab-1") !== null`, { description: "the detail tabs" });
    await ui.page.click("#detail-tab-1");
    await ui.page.waitFor(`document.querySelector("#attachments-heading") !== null`, { description: "the attachments panel" });

    // A picked file uploads and appears in the list with its real size.
    expect(await ui.page.evaluate<string>(selectFilesScript("#detail-attachment-input", [
      { name: "picked shot.png", type: "image/png", base64: fixturePngBase64 },
    ]))).toBe("selected");
    await ui.page.waitFor(`document.querySelector(".attachment-row") !== null`, { description: "the uploaded attachment row" });
    expect(await ui.page.text(".attachment-row")).toContain("picked shot.png");
    expect(await ui.page.text(".attachment-row")).toContain("335 B");

    await ui.page.waitFor(`(() => { const img = document.querySelector('.attachment-thumbnail img'); return img && img.complete && img.naturalWidth > 0; })()`, { description: "the gallery thumbnail" });
    await ui.page.click("#detail-tab-0");
    const thumbnailUrl = await ui.page.evaluate<string>(`document.querySelector('.attachment-thumbnail img').src`);
    await ui.page.click("#detail-tab-1");
    expect(await ui.page.evaluate<string>(`document.querySelector('.attachment-thumbnail img').src`)).toBe(thumbnailUrl);
    await ui.page.click("#detail-tab-0");
    // Pasting into the comment box uploads and appends the markdown reference.
    expect(await ui.page.evaluate<string>(pasteFilesScript("#detail-comment", [
      { name: "clip.png", type: "image/png", base64: fixturePngBase64 },
    ]))).toBe("pasted");
    await ui.page.waitFor(
      `document.querySelector("#detail-comment").value.includes("![clip.png](/api/attachments/")`,
      { description: "the pasted reference in the comment draft" },
    );

    // An unsupported type is refused immediately, in the page, with a reason.
    await ui.page.click("#detail-tab-1");
    expect(await ui.page.evaluate<string>(selectFilesScript("#detail-attachment-input", [
      { name: "evil.svg", type: "image/svg+xml", base64: "PHN2Zy8+" },
    ]))).toBe("selected");
    await ui.page.waitFor(`document.querySelector(".attachment-notice") !== null`, { description: "the refusal notice" });
    expect(await ui.page.text(".attachment-notice")).toContain("not an accepted image or video");

    await ui.expectNoProblems();
  }, 60_000);

  test("renders an inline image in the description preview", async () => {
    if (skipWithoutChromium()) return;
    const id = await ui.board.itemIdByTitle("Filter the backlog by label");
    await ui.signIn(`#/item/${id}`);
    await ui.page.waitFor(`document.querySelector("#detail-tab-1") !== null`, { description: "the detail tabs" });
    await ui.page.click("#detail-tab-1");
    await ui.page.waitFor(`document.querySelector("#attachments-heading") !== null`, { description: "the attachments panel" });

    // Add a file, then insert its reference into the description.
    expect(await ui.page.evaluate<string>(selectFilesScript("#detail-attachment-input", [
      { name: "inline.png", type: "image/png", base64: fixturePngBase64 },
    ]))).toBe("selected");
    await ui.page.waitFor(`document.querySelector(".attachment-row") !== null`, { description: "the attachment row" });

    await ui.page.click("#detail-tab-0");
    await ui.page.click("#body-tab-edit");
    await ui.page.evaluate(pasteFilesScript("#detail-body-input", [
      { name: "inline.png", type: "image/png", base64: fixturePngBase64 },
    ]));
    await ui.page.waitFor(
      `document.querySelector("#detail-body-input").value.includes("![inline.png](/api/attachments/")`,
      { description: "the reference in the description draft" },
    );

    // Preview must show a real decoded image, not a broken placeholder.
    //
    // This is the assertion that would catch a regression to a plain `src`: the
    // content route is bearer-authenticated, so an unauthenticated request would
    // 401 and the image would never decode.
    await ui.page.click("#body-tab-preview");
    await ui.page.waitFor(
      `(() => { const img = document.querySelector("img.attachment-inline"); return img !== null && img.complete && img.naturalWidth > 0; })()`,
      { description: "the decoded inline image" },
    );
    const rendered = await ui.page.evaluate<{ src: string; width: number; height: number }>(
      `(() => { const img = document.querySelector("img.attachment-inline"); return { src: img.src.slice(0, 5), width: img.naturalWidth, height: img.naturalHeight }; })()`,
    );
    // A blob URL proves the bytes were fetched with the token and handed to the
    // DOM, rather than the element pointing at the authenticated route.
    expect(rendered.src).toBe("blob:");
    expect(rendered.width).toBe(32);
    expect(rendered.height).toBe(32);

    await ui.expectNoProblems();
  }, 60_000);
});
