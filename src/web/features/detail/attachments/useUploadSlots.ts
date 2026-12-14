import { useCallback, useRef } from "preact/hooks";
import { MAX_CONCURRENT_UPLOADS } from "./MAX_CONCURRENT_UPLOADS";

/**
 * The hook's single pool of upload slots.
 *
 * It lives on the hook, not inside one `uploadFiles` call: a paste, a drop,
 * and a file-picker selection started close together each used to build their
 * own four workers, so the documented limit of four could be exceeded three
 * times over. Callers now take a slot before starting an upload and return it
 * when that upload settles.
 */
export function useUploadSlots() {
  const slotsRef = useRef<{ active: number; waiting: Array<() => void> }>({ active: 0, waiting: [] });

  /**
   * Take one of the shared upload slots, waiting if all are busy.
   *
   * A waiter is resolved by `releaseSlot` handing its slot over, so this
   * increments the count only on the immediate path. Incrementing after the
   * await would double-count: the released slot could be taken by a third
   * caller in the gap before this one woke, pushing the total past the bound.
   */
  const acquireSlot = useCallback(async (): Promise<void> => {
    const slots = slotsRef.current;
    if (slots.active < MAX_CONCURRENT_UPLOADS) {
      slots.active += 1;
      return;
    }
    await new Promise<void>((resolve) => slots.waiting.push(resolve));
    // The slot is already counted: it was transferred, not re-acquired.
  }, []);

  /**
   * Return a slot, transferring it to the next waiter if there is one.
   *
   * Transferring rather than decrement-then-wake is what keeps the bound exact:
   * a decrement is visible to every other caller, so a third upload could take
   * the freed slot while the woken waiter also claimed it.
   */
  const releaseSlot = useCallback((): void => {
    const slots = slotsRef.current;
    const next = slots.waiting.shift();
    if (next !== undefined) {
      // The slot never becomes free: it changes hands.
      next();
      return;
    }
    slots.active = Math.max(0, slots.active - 1);
  }, []);

  return { acquireSlot, releaseSlot };
}
