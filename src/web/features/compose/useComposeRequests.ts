import { useEffect, useRef } from "preact/hooks";
import { getItem } from "../../api/getItem";
import { composeRequests } from "../../lib/bus/composeRequests";

/**
 * Listens for "open compose" requests from anywhere in the app. When the
 * request names a parent item, its title is fetched for the dialog heading.
 */
export function useComposeRequests(
  onRequest: (parentId: number | undefined) => void,
  onParentTitle: (id: number, title: string) => void,
): void {
  const handlers = useRef({ onRequest, onParentTitle });
  handlers.current = { onRequest, onParentTitle };
  useEffect(() => composeRequests.listen((defaults) => {
    handlers.current.onRequest(defaults.parentId);
    const id = defaults.parentId;
    if (id === undefined) return;
    getItem(id).then(
      (response) => { handlers.current.onParentTitle(id, (response.data as { item: { title: string } }).item.title); },
      () => undefined,
    );
  }), []);
}
