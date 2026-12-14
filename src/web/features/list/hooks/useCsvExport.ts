import { useCallback, useRef } from "preact/hooks";
import { localToday } from "../../../lib/dates/localToday";
import { safeErrorMessage } from "../../../shell/safe-error";
import { toast } from "../../../ui/toast/toast";
import { buildCsv } from "../csv/buildCsv";
import { CSV_EXPORT_CAP } from "../csv/CSV_EXPORT_CAP";
import { csvFilename } from "../csv/csvFilename";
import { listFiltersToQuery } from "../filters/listFiltersToQuery";
import { itemCount } from "../itemCount";
import { collectExportRows } from "./collectExportRows";
import { downloadText } from "./downloadText";
import { LIST_ERRORS } from "./LIST_ERRORS";
import type { ListCore } from "./types";

/** Export the filtered list (up to the cap) as a CSV download. */
export function useCsvExport(core: ListCore): () => void {
  const { active, failAuthentication, filtersRef, setExporting, mountedRef } = core;
  const exportingRef = useRef(false);
  return useCallback((): void => {
    if (!active() || exportingRef.current) return;
    exportingRef.current = true;
    setExporting(true);
    void (async () => {
      const today = localToday();
      try {
        const { rows, capped } = await collectExportRows(listFiltersToQuery(filtersRef.current, today), active);
        if (!active()) return;
        const exported = rows.slice(0, CSV_EXPORT_CAP);
        downloadText(buildCsv(exported), csvFilename(today), "text/csv;charset=utf-8");
        toast.success(
          `Exported ${itemCount(exported.length)}`,
          capped ? `Export is capped at ${CSV_EXPORT_CAP} rows; narrow the filters to export the rest.` : undefined,
        );
      } catch (caught: unknown) {
        if (!active() || failAuthentication(caught)) return;
        toast.error("Export failed", caught instanceof Error && (caught.message === LIST_ERRORS.data || caught.message === LIST_ERRORS.pagination)
          ? caught.message
          : safeErrorMessage(caught));
      } finally {
        exportingRef.current = false;
        if (mountedRef.current) setExporting(false);
      }
    })();
  }, [active, failAuthentication, filtersRef, setExporting, mountedRef]);
}
