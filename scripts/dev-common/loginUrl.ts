import type { Options } from "../dev-common";
import { devOrigin } from "./devOrigin";

/** The signed-in URL: token in the fragment, then the in-app route. */
export function loginUrl(options: Options, token: string): string {
  const origin = devOrigin(options.host, options.port);
  return `${origin}/#token=${token}${options.route.startsWith("#") ? options.route : `#${options.route}`}`;
}
