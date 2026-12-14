import { useEffect, useState } from "preact/hooks";
import { directoryStore } from "./directoryStore";
import type { Directory } from "./directoryTypes";
import { refreshDirectory } from "./refreshDirectory";

export function useDirectory(): Directory {
  const [value, setValue] = useState(directoryStore.snapshot);
  useEffect(() => {
    directoryStore.listeners.add(setValue);
    setValue(directoryStore.snapshot);
    if (!directoryStore.snapshot.loaded && directoryStore.inflight === null) void refreshDirectory();
    return () => { directoryStore.listeners.delete(setValue); };
  }, []);
  return value;
}
