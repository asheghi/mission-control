// Shell-level commands any view can trigger without prop drilling are built
// from these tiny publish/subscribe channels.
type Listener<T> = (value: T) => void;

export function channel<T>() {
  const listeners = new Set<Listener<T>>();
  return {
    emit(value: T): void {
      for (const listener of listeners) listener(value);
    },
    listen(listener: Listener<T>): () => void {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
