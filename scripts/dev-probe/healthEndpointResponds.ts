import { devOrigin } from "../dev-common/devOrigin";
import { TIMEOUT_MS } from "./TIMEOUT_MS";

export async function healthEndpointResponds(host: string, port: number): Promise<boolean> {
  try {
    const response = await fetch(`${devOrigin(host, port)}/api/health`, {
      redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return response.ok;
  } catch { return false; }
}
