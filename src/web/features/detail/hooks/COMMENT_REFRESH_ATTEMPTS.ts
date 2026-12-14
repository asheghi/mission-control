/**
 * How many reads a comment may follow a successful POST with. The first read
 * can be started before the comment write lands on the server, and a read is
 * always allowed to lose the race with a *newer* accepted mutation, so a
 * bounded number of attempts is what makes the comment appear reliably instead
 * of depending on one read winning that race.
 */
export const COMMENT_REFRESH_ATTEMPTS = 3;
