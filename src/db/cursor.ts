// Opaque pagination cursors.
//
// Encoded shape: base64url(JSON array of tuple parts). Item lists use the
// [updatedAt, id] tuple (updated_at DESC, id DESC ordering); comments and
// history use [createdAt, id] (ascending); my_work uses [doneFlag, updatedAt, id].
// Cursors are opaque to clients: decode failures map to a validation error.

export type CursorPart = string | number | boolean;
