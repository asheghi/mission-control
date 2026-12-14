import { composeRequests } from "./composeRequests";

export function openCompose(defaults: { readonly parentId?: number } = {}): void {
  composeRequests.emit(defaults);
}
