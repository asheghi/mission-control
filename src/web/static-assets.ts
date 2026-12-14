import type { StaticAsset } from "../api/app/types";
import { webJavaScript, webStylesheet } from "../../.generated/web-assets";
import indexHtml from "./index.html" with { type: "text" };

// Bun types a text import as `any`; pin it to a string once here.
const indexBody = String(indexHtml);

export const STATIC_ASSETS: Readonly<Record<string, StaticAsset>> = {
  "/": { body: indexBody, contentType: "text/html; charset=utf-8" },
  "/index.html": { body: indexBody, contentType: "text/html; charset=utf-8" },
  "/assets/app.js": { body: webJavaScript, contentType: "text/javascript; charset=utf-8" },
  "/assets/styles.css": { body: webStylesheet, contentType: "text/css; charset=utf-8" },
};
