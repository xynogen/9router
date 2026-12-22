"use client";

import { Fragment, useMemo, useState } from "react";
import { formatDuration, formatResetTime, getQuotaForecast, getRemainingPercentage } from "./utils";

const PAGE_SIZE = 10;

/**
 * Format reset time display (Today, 12:00 PM)
 */
function formatResetTimeDisplay(resetTime) {
  if (!resetTime) return null;

  try {
    const date = new Date(resetTime);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    let dayStr = "";
    if (date >= today && date < tomorrow) {
      dayStr = "Today";
    } else if (date >= tomorrow && date < new Date(tomorrow.getTime() + 24 * 60 * 60 * 1000)) {
      dayStr = "Tomorrow";
    } else {
      dayStr = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }

    const timeStr = date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });

    return `${dayStr}, ${timeStr}`;
  } catch {
    return null;
  }
}

/**
 * Get color classes based on remaining percentage
 */
function getColorClasses(remainingPercentage) {
  if (remainingPercentage > 70) {
    return {
      text: "text-green-600 dark:text-green-400",
      bg: "bg-green-500",
      bgLight: "bg-green-500/10",
      emoji: "🟢",
    };
  }

  if (remainingPercentage >= 30) {
    return {
      text: "text-yellow-600 dark:text-yellow-400",
      bg: "bg-yellow-500",
      bgLight: "bg-yellow-500/10",
      emoji: "🟡",
    };
  }

  return {
    text: "text-red-600 dark:text-red-400",
    bg: "bg-red-500",
    bgLight: "bg-red-500/10",
    emoji: "🔴",
  };
}

function sortQuotas(quotas, sortMode) {
  if (sortMode === "remaining-asc") {
    return [...quotas].sort((a, b) => a.remaining - b.remaining || a.name.localeCompare(b.name));
  }

  if (sortMode === "remaining-desc") {
    return [...quotas].sort((a, b) => b.remaining - a.remaining || a.name.localeCompare(b.name));
  }

  return quotas;
}

const FORECAST_STATUS = {
  "on-track": { label: "ON TRACK", text: "text-green-600 dark:text-green-400", bg: "bg-green-500/10", dot: "bg-green-500" },
  fast: { label: "TOO FAST", text: "text-red-600 dark:text-red-400", bg: "bg-red-500/10", dot: "bg-red-500" },
  slow: { label: "SLOWER THAN EXPECTED", text: "text-blue-600 dark:text-blue-400", bg: "bg-blue-500/10", dot: "bg-blue-500" },
};

// Plain-language summary, used only for the chart tooltip and screen readers.
function forecastVerdict(forecast) {
  if (forecast.used >= 100) return "Used up until reset";
  if (forecast.fullAtMs === null) return "No usage yet";
  if (forecast.fullBeforeReset) {
    const runsOutIn = forecast.fullAtMs - forecast.elapsedMs;
    return `Likely to run out in ${formatDuration(runsOutIn)}, ${formatDuration(forecast.remainingMs - runsOutIn)} before reset`;
  }
  return "Lasts until reset";
}

/**
 * Stacked 0-100% bar: used | left. A white tick marks the expected linear usage now.
 * "Full in" appears only when the current pace exhausts the quota before reset.
 */
function ForecastBars({ forecast }) {
  const status = FORECAST_STATUS[forecast.status];
  const verdict = forecastVerdict(forecast);
  const runsOut = forecast.fullBeforeReset && forecast.used < 100;

  return (
    <div className="space-y-1.5 border-b border-black/5 pb-2 pl-6 pr-2 dark:border-white/5" role="img" aria-label={verdict} title={verdict}>
      <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${status.text} ${status.bg}`}>
        {status.label}
      </span>

      <div className="relative flex h-3 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
        <div className={status.dot} style={{ width: `${forecast.used}%` }} />
        <div
          className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgba(0,0,0,.4)]"
          style={{ left: `${forecast.expected}%` }}
        />
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] tabular-nums text-text-muted">
        <span className="flex items-center gap-1">
          <span className={`h-2 w-2 rounded-sm ${status.dot}`} />Used <b className={status.text}>{Math.round(forecast.used)}%</b>
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-black/10 dark:bg-white/10" />Left <b className="text-text-primary">{Math.round(forecast.remaining)}%</b>
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-0.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,.4)]" />Expected <b className="text-text-primary">{Math.round(forecast.expected)}%</b>
        </span>
        {runsOut && (
          <span className="flex items-center gap-1">
            Full in <b className="text-red-600 dark:text-red-400">{formatDuration(forecast.fullAtMs - forecast.elapsedMs)}</b>
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Quota Table Component - Table-based display for quota data
 */
export default function QuotaTable({
  quotas = [],
  compact = false,
  sortMode = "default",
  showSortLabel = false,
  onHideQuota = null,
}) {
  const [page, setPage] = useState(1);
  // One expanded forecast per card keeps the table rhythm intact.
  const [openForecastKey, setOpenForecastKey] = useState(null);
  const [prevDeps, setPrevDeps] = useState({ sortMode, quotas });

  if (prevDeps.sortMode !== sortMode || prevDeps.quotas !== quotas) {
    setPrevDeps({ sortMode, quotas });
    setPage(1);
  }

  const normalizedQuotas = useMemo(
    () => quotas.map((quota, index) => ({
      ...quota,
      index,
      remaining: getRemainingPercentage(quota),
    })),
    [quotas],
  );

  const sortedQuotas = useMemo(
    () => sortQuotas(normalizedQuotas, sortMode),
    [normalizedQuotas, sortMode],
  );

  const totalPages = Math.max(1, Math.ceil(sortedQuotas.length / PAGE_SIZE));
  const safePage = Math.max(1, Math.min(page, totalPages));

  if (!quotas || quotas.length === 0) {
    return null;
  }

  const currentPageRows = sortedQuotas.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const pageStart = sortedQuotas.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const pageEnd = Math.min(safePage * PAGE_SIZE, sortedQuotas.length);

  const cellPad = compact ? "py-0.5 px-1.5" : "py-2 px-3";
  const nameText = compact ? "text-[11px]" : "text-sm";
  const resetPrimary = compact ? "text-[11px]" : "text-sm";
  const resetSecondary = compact ? "text-[10px] leading-tight" : "text-xs";
  const sortLabel = "Sorted by account remaining";
  const hasHideAction = typeof onHideQuota === "function";

  return (
    <div className="space-y-2">
      {showSortLabel && (
        <div className="flex justify-end">
          <div className="rounded-md border border-black/10 bg-black/[0.02] px-2 py-1 text-[10px] text-text-muted dark:border-white/10 dark:bg-white/[0.03]">
            {sortLabel}
          </div>
        </div>
      )}

      <div className="space-y-px">
        {currentPageRows.map((quota) => {
          const isUnlimited = quota.unlimited === true;
          const isCreditBalance = quota.isCreditBalance === true;
          const colors = isCreditBalance
            ? { text: "text-blue-600 dark:text-blue-400", bg: "bg-blue-500", bgLight: "bg-blue-500/10", emoji: "💰" }
            : getColorClasses(quota.colorPercentage ?? quota.remaining);
          // Qoder flags open-ended plans with `neverExpires` (its API reports a
          // year-9999 sentinel). Return "-"/"Never expires" rather than an empty
          // countdown: the render below branches on `countdown !== "-"`, so an
          // empty string would fall through to the "in " label.
          const countdown = quota.neverExpires ? "-" : formatResetTime(quota.resetAt);
          // Providers that expose a detail page but no per-bucket reset date
          // (Qoder add-on grants) get a pointer to it instead of a bare "N/A".
          const seeDetails = !quota.neverExpires && !quota.resetAt && Boolean(quota.detailUrl);
          const resetDisplay = quota.emptyMessage
            ? quota.emptyMessage
            : quota.neverExpires
            ? "Never expires"
            : seeDetails
              ? "See details"
              : formatResetTimeDisplay(quota.resetAt);
          const resetSecondaryText = seeDetails && quota.detailUrl ? quota.detailUrl : resetDisplay;
          // recurring defaults true: a missing flag means the quota
          // refreshes at resetAt. Bonus/one-shot packs set recurring:false
          // and their resetAt is a hard expiry, so word it as "expires".
          const recurring = quota.recurring !== false;
          const countdownLabel = recurring ? `in ${countdown}` : `expires in ${countdown}`;

          // "See details" rows are a link to the provider's own usage page —
          // used where the API exposes no per-bucket date (Qoder add-on grants).
          const renderResetCell = (className) =>
            seeDetails ? (
              <a
                href={quota.detailUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`${className} inline-flex items-center gap-0.5 hover:text-text-primary hover:underline`}
                title={`Open usage details: ${resetSecondaryText}`}
                aria-label={`Open usage details for ${quota.name}`}
              >
                {resetDisplay}
                <span className="material-symbols-outlined text-[12px]">open_in_new</span>
              </a>
            ) : (
              resetDisplay
            );

          const rowKey = `${quota.name}-${quota.index}`;
          const forecast = getQuotaForecast(quota);
          const forecastOpen = Boolean(forecast) && openForecastKey === rowKey;

          return (
            <Fragment key={rowKey}>
            <div
              className={`flex items-center gap-2 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors ${cellPad}`}
            >
              {/* Name */}
              <div className="flex w-36 min-w-0 items-center gap-1.5">
                <span className="text-[10px] shrink-0">{colors.emoji}</span>
                <span className={`${nameText} font-medium text-text-primary truncate`}>
                  {quota.name}
                </span>
              </div>

              {/* Progress + used/total */}
              <div className={`min-w-0 flex-1 ${compact ? "space-y-0.5" : "space-y-1.5"}`}>
                {!isUnlimited && !isCreditBalance && (
                <div
                  role="progressbar"
                  aria-label={`${quota.name} remaining`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.max(0, Math.min(100, Math.round(quota.remaining)))}
                  className={`${compact ? "h-1" : "h-1.5"} rounded-full overflow-hidden border ${colors.bgLight} ${
                    quota.remaining === 0 ? "border-border" : "border-transparent"
                  }`}
                >
                  <div
                    className={`h-full transition-all duration-300 ${colors.bg}`}
                    style={{ width: `${Math.min(quota.remaining, 100)}%` }}
                  />
                </div>
                )}

                <div className={`flex items-center justify-between gap-1 min-w-0 ${compact ? "text-[10px]" : "text-xs"}`}>
                  <span
                    className="text-text-muted tabular-nums truncate"
                    title={
                      isUnlimited
                        ? `${quota.used.toLocaleString()} used · Unlimited`
                        : isCreditBalance
                        ? `Credit balance: ${quota.total.toFixed(2)} ${quota.currency || ""}`
                        : `${quota.used.toLocaleString()} / ${quota.total > 0 ? quota.total.toLocaleString() : "∞"}`
                    }
                  >
                    {isUnlimited
                      ? `${quota.used.toLocaleString()} used · Unlimited`
                      : isCreditBalance
                      ? `Credit: ${quota.total.toFixed(2)} ${quota.currency || ""}`
                      : `${quota.used.toLocaleString()} / ${quota.total > 0 ? quota.total.toLocaleString() : "∞"}${
                          quota.unit ? ` ${quota.unit}` : ""
                        }`}
                  </span>
                  <span className={`font-medium tabular-nums ${isUnlimited ? "text-green-600 dark:text-green-400" : isCreditBalance ? "text-blue-600 dark:text-blue-400" : colors.text} shrink-0`}>
                    {isUnlimited ? "Unlimited" : isCreditBalance ? "" : `${quota.remaining}%`}
                  </span>
                </div>
              </div>

              {/* Reset time */}
              <div className="min-w-0 shrink">
                {countdown !== "-" || resetDisplay ? (
                  compact ? (
                    <div
                      className={`${resetPrimary} text-text-primary font-medium truncate`}
                      title={resetSecondaryText || ""}
                    >
                      {countdown !== "-" ? countdownLabel : renderResetCell(resetPrimary)}
                    </div>
                  ) : (
                    <div className="min-w-0 space-y-0.5">
                      {countdown !== "-" && (
                        <div className={`${resetPrimary} text-text-primary font-medium truncate`}>
                          {countdownLabel}
                        </div>
                      )}
                      {resetDisplay && (
                        <div className={`${resetSecondary} text-text-muted truncate`}>
                          {renderResetCell(resetSecondary)}
                        </div>
                      )}
                    </div>
                  )
                ) : (
                  <div className={`${resetPrimary} text-text-muted italic`}>N/A</div>
                )}
              </div>

              {/* Forecast disclosure; hidden when no forecast is possible */}
              {forecast && (
                <button
                  type="button"
                  onClick={() => setOpenForecastKey(forecastOpen ? null : rowKey)}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-black/5 hover:text-text-primary dark:hover:bg-white/5"
                  title={forecastOpen ? "Hide forecast" : "Show forecast"}
                  aria-label={`Usage forecast for ${quota.name}`}
                  aria-expanded={forecastOpen}
                >
                  <span className={`material-symbols-outlined text-[16px] transition-transform ${forecastOpen ? "rotate-180" : ""}`}>
                    expand_more
                  </span>
                </button>
              )}

              {/* Hide action */}
              {hasHideAction && (
                <button
                  type="button"
                  onClick={() => onHideQuota(quota)}
                  className={`inline-flex shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-black/5 hover:text-text-primary dark:hover:bg-white/5 ${compact ? "h-5 w-5" : "h-8 w-8"}`}
                  title="Hide this quota row"
                  aria-label={`Hide quota ${quota.name}`}
                >
                  <span className="material-symbols-outlined text-[15px]">
                    visibility_off
                  </span>
                </button>
              )}
            </div>
            {forecastOpen && <ForecastBars forecast={forecast} />}
            </Fragment>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="rounded-md border border-black/10 bg-black/[0.02] px-2 py-1.5 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="flex items-center justify-between gap-2 text-[10px] text-text-muted">
            <span>
              Showing {pageStart}-{pageEnd} of {sortedQuotas.length}
            </span>
            <span>
              Page {page} / {totalPages}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => setPage((currentPage) => Math.max(1, currentPage - 1))}
              disabled={page === 1}
              className="flex h-8 items-center rounded-md border border-border px-2 text-[10px] text-text-primary tabular-nums transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/5"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => setPage((currentPage) => Math.min(totalPages, currentPage + 1))}
              disabled={page === totalPages}
              className="flex h-8 items-center rounded-md border border-border px-2 text-[10px] text-text-primary tabular-nums transition-colors hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/5"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
