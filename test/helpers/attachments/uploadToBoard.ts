import { streamBody } from "../../../src/api/response/streamBody";
import { MAX_UPLOAD_BYTES } from "../../../src/app/attachment-policy/MAX_UPLOAD_BYTES";
import type { BoardFixture } from "./makeBoard";

export function uploadToBoard(fixture: BoardFixture, bytes: Uint8Array, type = "image/png", filename = "a.png") {
  return fixture.service.uploadAttachment(fixture.actor, {
    itemId: fixture.itemId,
    declaredMediaType: type,
    filename,
    body: streamBody(new Request("http://localhost/upload", { method: "POST", body: new Blob([bytes]).stream() }), MAX_UPLOAD_BYTES, 64),
  });
}
