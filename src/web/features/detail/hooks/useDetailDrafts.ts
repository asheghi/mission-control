import { useState } from "preact/hooks";
import type { DetailDrafts } from "./context";

/** The title and description as the user is typing them. */
export function useDetailDrafts(): DetailDrafts {
  const [titleDraft, setTitleDraftValue] = useState("");
  const [bodyDraft, setBodyDraftValue] = useState("");
  return { titleDraft, bodyDraft, setTitleDraftValue, setBodyDraftValue };
}
