// Opening the same data directory from several processes at once is normal for
// this CLI (a PM plus its workers), so a transient open failure is retried.
export const OPEN_ATTEMPTS = 3;
