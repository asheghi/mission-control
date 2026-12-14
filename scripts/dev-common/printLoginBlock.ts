import type { Options } from "../dev-common";
import { loginUrl } from "./loginUrl";
import { devOrigin } from "./devOrigin";

/**
 * Print the ready-to-open login block. The token lives in the URL fragment, so
 * it never reaches the server, and the web client strips it from the address
 * bar on load (see consumeTokenFromHash in src/web/api/consumeTokenFromHash.ts).
 */
export function printLoginBlock(options: Options, token: string, header: string): void {
  console.log("");
  console.log(`  ${header}`);
  console.log(`  data    ${options.dataDir}`);
  console.log(`  as      ${options.participant}`);
  console.log("");
  console.log("  Open this URL — it signs you in and then removes the token from the address bar:");
  console.log("");
  console.log(`    ${loginUrl(options, token)}`);
  console.log("");
  console.log("  Plain URL (signs in with the token already in this browser):");
  console.log(`    ${devOrigin(options.host, options.port)}/`);
  console.log("");
  console.log("  This link is a live credential. Revoke it with:");
  console.log(`    bun run workboard -- --data ${options.dataDir} token revoke --id <token-id>`);
  console.log("");
}
