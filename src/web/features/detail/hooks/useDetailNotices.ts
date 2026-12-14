import { useCallback, useState } from "preact/hooks";
import { toast } from "../../../ui/toast/toast";
import type { DetailNotices, NoticeTone } from "./context";

/**
 * One announcement channel: a status write records the message, and the single
 * polite live region renders it. Title/body statuses stay inline next to their
 * own control, so they are visible without being announced twice.
 */
export function useDetailNotices(): DetailNotices {
  const [notice, setNoticeState] = useState("");
  const [announcement, setAnnouncementState] = useState("");
  const [titleStatus, setTitleStatusState] = useState("");
  const [bodyStatus, setBodyStatusState] = useState("");
  const [labelNotice, setLabelNoticeState] = useState("");

  const announce = useCallback((message: string): void => {
    if (message === "") return;
    setAnnouncementState(message);
  }, []);
  /**
   * Report an outcome. Routine confirmations ("Saved.") are announced through
   * the polite live region only; failures also raise an error toast, and a
   * `success` tone raises a confirmation toast for discrete user actions.
   */
  const setNotice = useCallback((value: string, tone: NoticeTone = "info"): void => {
    setNoticeState(value);
    if (value === "") return;
    if (tone === "error") toast.error(value);
    else if (tone === "success") toast.success(value);
    announce(value);
  }, [announce]);
  const setTitleStatus = useCallback((value: string): void => {
    setTitleStatusState(value);
    if (value !== "" && value !== "Edited") announce(`Title: ${value}`);
  }, [announce]);
  const setBodyStatus = useCallback((value: string): void => {
    setBodyStatusState(value);
    if (value !== "" && value !== "Edited") announce(`Description: ${value}`);
  }, [announce]);
  /**
   * A rejected label write is final, not a status update: it must survive the
   * refresh that follows it, which clears statuses because the value it repaints
   * is authoritative. Keeping it separate is what guarantees the failure stays
   * on screen.
   */
  const setLabelNotice = useCallback((value: string): void => {
    setLabelNoticeState(value);
    if (value !== "") {
      toast.error(value);
      announce(value);
    }
  }, [announce]);

  return {
    notice,
    announcement,
    titleStatus,
    bodyStatus,
    labelNotice,
    setNotice,
    setTitleStatus,
    setBodyStatus,
    setTitleStatusQuiet: setTitleStatusState,
    setBodyStatusQuiet: setBodyStatusState,
    setLabelNotice,
  };
}
