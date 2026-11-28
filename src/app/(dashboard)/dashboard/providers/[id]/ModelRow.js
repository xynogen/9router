import PropTypes from "prop-types";
import { CapacityBadges } from "@/shared/components";

export default function ModelRow({ model, fullModel, alias, copied, onCopy, testStatus, isCustom, isFree, onDeleteAlias, onTest, isTesting, onDisable, caps, thinkingSuffix, rank, score }) {
  const displayModel = thinkingSuffix ? `${fullModel}(${thinkingSuffix})` : fullModel;
  // "GPT 6.2 Sol" just restates "gpt-6.2-sol"; show the name only when it adds information.
  const squash = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const showName = model.name && squash(model.name) !== squash(model.id);
  const borderColor = testStatus === "ok"
    ? "border-green-500/40"
    : testStatus === "error"
    ? "border-red-500/40"
    : "border-border";

  const iconColor = testStatus === "ok"
    ? "#22c55e"
    : testStatus === "error"
    ? "#ef4444"
    : undefined;

  // Fixed height keeps every card in the grid the same size, whatever the id length.
  return (
    <div className={`group flex h-[68px] min-w-0 overflow-hidden rounded-lg border ${borderColor} hover:bg-sidebar/50`}>
      {/* Full-height rank column; fixed width keeps names aligned across cards, ranked or not. */}
      <span className="flex w-12 shrink-0 items-center justify-center self-stretch border-r border-border bg-sidebar/60 font-mono text-lg font-bold text-text-main" title={rank != null ? "Local rank by benchmark score" : undefined}>
        {rank != null && `#${rank}`}
      </span>
      {/* Two rows split the full card height: id + copy on top, test + score + caps below. */}
      <div className="flex min-w-0 flex-1 px-3 py-1.5">
        <div className="grid min-w-0 flex-1 grid-rows-2 items-center">
          <span className="flex min-w-0 items-center gap-1">
            <span className="material-symbols-outlined shrink-0 text-text-muted/70" style={{ fontSize: "16px", color: iconColor }}>
              {testStatus === "ok" ? "check_circle" : testStatus === "error" ? "cancel" : "smart_toy"}
            </span>
            {/* One line, ellipsis when too long (full id in the tooltip) so the card stays 2 clean rows. */}
            <code className="min-w-0 truncate rounded bg-sidebar px-1.5 py-0.5 font-mono text-sm text-text-muted" title={displayModel}>{displayModel}</code>
            {/* Copy sits next to the id it copies. */}
            <button
              onClick={() => onCopy(displayModel, `model-${model.id}`)}
              className="flex shrink-0 rounded p-px text-text-muted hover:bg-sidebar hover:text-primary"
              title={copied === `model-${model.id}` ? "Copied!" : "Copy"}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>
                {copied === `model-${model.id}` ? "check" : "content_copy"}
              </span>
            </button>
          </span>
          <span className="flex min-h-5 min-w-0 items-center gap-1">
            {/* Test sits under the robot icon, in the same 16px slot so the rows stay aligned. */}
            <span className="flex w-4 shrink-0 justify-center">
              {onTest && (
                <button
                  onClick={onTest}
                  disabled={isTesting}
                  className="flex rounded text-text-muted hover:text-primary"
                  title={isTesting ? "Testing..." : "Test"}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: "14px", ...(isTesting ? { animation: "spin 1s linear infinite" } : {}) }}>
                    {isTesting ? "progress_activity" : "science"}
                  </span>
                </button>
              )}
            </span>
            {score != null && (
              <span className="inline-flex h-5 shrink-0 items-center justify-center gap-px rounded bg-primary/10 px-1.5 font-mono text-xs font-semibold leading-none text-primary" title="Estimated benchmark score (modelgrep / Artificial Analysis)">
                <span className="text-[10px]">⚡</span>{score}
              </span>
            )}
            {showName && <span className="min-w-0 truncate text-xs italic text-text-muted/70" title={model.name}>{model.name}</span>}
            <CapacityBadges caps={caps} colorOverride="text-text-muted/70" size={15} />
          </span>
        </div>
      </div>
      {/* Full-height action column: Disable (and Delete for custom models, stacked). Always visible. */}
      <div className="flex w-12 shrink-0 flex-col divide-y divide-border self-stretch border-l border-border bg-sidebar/60 leading-none">
          {onDisable && (
            <button
              onClick={onDisable}
              className="flex flex-1 items-center justify-center text-text-muted hover:bg-red-500/10 hover:text-red-500"
              title="Disable this model"
            >
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>close</span>
            </button>
          )}
          {isCustom && (
            <button
              onClick={onDeleteAlias}
              className="flex flex-1 items-center justify-center text-text-muted hover:bg-red-500/10 hover:text-red-500"
              title="Remove custom model"
            >
              {/* Always trash: an X here would look like the undoable Disable but delete for good. */}
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>delete</span>
            </button>
          )}
      </div>
    </div>
  );
}

ModelRow.propTypes = {
  model: PropTypes.shape({
    id: PropTypes.string.isRequired,
    name: PropTypes.string,
  }).isRequired,
  fullModel: PropTypes.string.isRequired,
  alias: PropTypes.string,
  copied: PropTypes.string,
  onCopy: PropTypes.func.isRequired,
  testStatus: PropTypes.oneOf(["ok", "error"]),
  isCustom: PropTypes.bool,
  isFree: PropTypes.bool,
  onDeleteAlias: PropTypes.func,
  onTest: PropTypes.func,
  isTesting: PropTypes.bool,
  onDisable: PropTypes.func,
  caps: PropTypes.object,
  thinkingSuffix: PropTypes.string,
  rank: PropTypes.number,
  score: PropTypes.number,
};
