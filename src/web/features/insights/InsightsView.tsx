// Insights: a shadcn-style dashboard over GET /api/insights — KPI cards, then
// a responsive grid of chart and list cards. Charts are plain HTML/CSS bars
// coloured only through design tokens, each paired with a visually hidden
// data table so screen readers get the numbers rather than the picture.
import { localToday } from "../../lib/dates/localToday";
import type { ViewComponentProps } from "../../shell/types";
import { Button } from "../../ui/primitives/Button";
import { Card } from "../../ui/primitives/Card";
import { EmptyState } from "../../ui/primitives/EmptyState";
import { Icon } from "../../ui/icons/Icon";
import { longDate } from "./data/longDate";
import { useInsights } from "./useInsights";
import { Dashboard } from "./components/Dashboard";
import { DashboardSkeleton } from "./components/DashboardSkeleton";

export function InsightsView({ refreshGeneration, onAuthenticationFailure }: ViewComponentProps) {
  const { data, error, loading, reload } = useInsights(refreshGeneration, onAuthenticationFailure);
  const today = data?.today ?? localToday();

  return (
    <div class="page insights-view">
      <div class="page-header">
        <div class="page-header-title">
          <Icon name="chart" size={16} />
          <h1>Insights</h1>
          <span class="insights-asof">as of {longDate(today)}</span>
        </div>
        <div class="page-header-actions">
          <Button variant="ghost" size="sm" icon="activity" loading={loading && data !== null} onClick={reload}>
            Refresh
          </Button>
        </div>
      </div>
      <div class="page-body">
        <p class="sr-only" role="status" aria-live="polite">{loading ? "Loading insights…" : ""}</p>
        {data !== null ? (
          <>
            {error !== null ? (
              <div class="insights-banner" role="alert">
                <Icon name="alert" size={14} />
                <span>Could not refresh: {error}</span>
                <Button variant="outline" size="sm" onClick={reload}>Retry</Button>
              </div>
            ) : null}
            <Dashboard data={data} />
          </>
        ) : error !== null ? (
          <Card class="insights-error">
            <EmptyState
              icon="alert"
              title="Could not load insights"
              description={error}
              action={<Button variant="outline" icon="activity" onClick={reload}>Try again</Button>}
            />
          </Card>
        ) : (
          <DashboardSkeleton />
        )}
      </div>
    </div>
  );
}
