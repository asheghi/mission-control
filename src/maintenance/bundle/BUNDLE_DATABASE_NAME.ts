// Backup bundles: the database and the attachment bytes that belong to it.
//
// A `VACUUM INTO` snapshot alone would look like a successful backup and
// silently lose every attachment, because the bytes live outside SQLite. So a
// backup is a *bundle*: the snapshot, a manifest, and the referenced objects,
// with each object's size and hash verified as it is copied and again on
// restore. A backup that cannot be restored is worse than no backup at all.
//
// The same layout works for any backend, including S3: objects are streamed
// into the bundle rather than referenced, so a bundle stays portable and does
// not depend on a bucket still existing or still being reachable.

export const BUNDLE_DATABASE_NAME = "workboard.sqlite";
