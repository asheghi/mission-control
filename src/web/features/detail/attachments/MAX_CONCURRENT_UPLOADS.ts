/**
 * Concurrent uploads are capped well below what a browser would allow.
 *
 * Each upload holds a stream open on the server and a connection in the
 * browser, and the board is backed by one SQLite file. Four keeps a batch
 * visibly parallel without turning a drop of thirty files into thirty
 * simultaneous writes.
 */
export const MAX_CONCURRENT_UPLOADS = 4;
