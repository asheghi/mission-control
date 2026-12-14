export interface Options {
  readonly dataDir: string;
  readonly participant: string;
  readonly host: string;
  readonly port: number;
  readonly route: string;
  /** Fill the board with development data before serving. */
  readonly seed: boolean;
}
