import { useState } from "react";
import { useProjectDeliveryPolicy } from "../../hooks/useProjectDeliveryPolicy";
import { validateDeliveryPolicyDraft, type DeliveryPolicyDraft } from "../../lib/deliveryPolicy";
import type { DeliveryPolicy } from "../../types/deliveryPolicy";
import PlanBadge from "../plan/PlanBadge";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import { useToast } from "../ui/toastContext";

type ProjectDeliveryPolicySettingsProps = { projectId: string };
type RetryUnit = "seconds" | "minutes" | "hours";
type RetryDelayRow = { value: string; unit: RetryUnit };
type PolicyEditor = { timeoutSelected: boolean; retrySelected: boolean; timeoutSeconds: string; retryDelays: RetryDelayRow[] };
type ValidationErrors = { timeoutSeconds?: string; retryDelaySeconds?: string };

const UNIT_SECONDS: Record<RetryUnit, number> = { seconds: 1, minutes: 60, hours: 3600 };

function formatDelay(seconds: number): string {
  if (seconds % 3600 === 0) return `${seconds / 3600} ${seconds === 3600 ? "hour" : "hours"}`;
  if (seconds % 60 === 0) return `${seconds / 60} ${seconds === 60 ? "minute" : "minutes"}`;
  return `${seconds} ${seconds === 1 ? "second" : "seconds"}`;
}

function formatShortDelay(seconds: number): string {
  if (seconds % 3600 === 0) return `${seconds / 3600}h`;
  if (seconds % 60 === 0) return `${seconds / 60}m`;
  return `${seconds}s`;
}

function toRetryRow(seconds: number): RetryDelayRow {
  if (seconds % 3600 === 0) return { value: String(seconds / 3600), unit: "hours" };
  if (seconds % 60 === 0) return { value: String(seconds / 60), unit: "minutes" };
  return { value: String(seconds), unit: "seconds" };
}

function createEditor(policy: DeliveryPolicy): PolicyEditor {
  const selected = policy.mode === "custom";
  return {
    timeoutSelected: selected,
    retrySelected: selected,
    timeoutSeconds: String(policy.timeout_seconds),
    retryDelays: policy.retry_delays_seconds.map(toRetryRow),
  };
}

function retrySeconds(rows: RetryDelayRow[]): string[] {
  return rows.map(({ value, unit }) => {
    if (!/^\d+$/.test(value)) return value;
    return String(Number(value) * UNIT_SECONDS[unit]);
  });
}

function editorDraft(editor: PolicyEditor): DeliveryPolicyDraft {
  return { timeoutSeconds: editor.timeoutSeconds, retryDelaySeconds: retrySeconds(editor.retryDelays) };
}

function editorChanged(editor: PolicyEditor, policy: DeliveryPolicy): boolean {
  const initial = createEditor(policy);

  if (editor.timeoutSelected !== initial.timeoutSelected || editor.retrySelected !== initial.retrySelected) return true;
  if (editor.timeoutSelected && editor.timeoutSeconds !== initial.timeoutSeconds) return true;
  if (!editor.retrySelected) return false;

  return retrySeconds(editor.retryDelays).join(",") !== retrySeconds(initial.retryDelays).join(",");
}

function modeLabel(policy: DeliveryPolicy): string {
  return policy.mode === "custom" ? "Custom policy" : "Default policy";
}

function ProjectDeliveryPolicySettings({ projectId }: ProjectDeliveryPolicySettingsProps) {
  const { showToast } = useToast();
  const { policy, loading, saving, error, save, reload } = useProjectDeliveryPolicy(projectId);
  const [editor, setEditor] = useState<PolicyEditor | null>(null);
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
  const [saveError, setSaveError] = useState("");
  const [showReset, setShowReset] = useState(false);

  if (loading && !policy) return <section className="mt-6"><p className="text-sm font-medium text-[#607267]">Loading delivery policy...</p></section>;

  if (!policy) {
    return (
      <section className="mt-6 rounded-[18px] border border-[#F1D5D5] bg-[#FBEEEE] px-5 py-4">
        <p className="text-sm font-semibold text-[#B42318]">Unable to load delivery policy</p>
        <p className="mt-1 text-xs font-medium text-[#B42318]">{error || "Delivery policy is unavailable."}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void reload()}>Try again</Button>
      </section>
    );
  }

  const editable = policy.can_customize;

  function openEditor() {
    if (!policy) return;
    setEditor(createEditor(policy));
    setValidationErrors({});
    setSaveError("");
  }

  function closeEditor() {
    setEditor(null);
    setValidationErrors({});
    setSaveError("");
  }

  function updateEditor(update: Partial<PolicyEditor>) {
    setEditor((current) => current ? { ...current, ...update } : current);
  }

  function updateRetryRow(index: number, update: Partial<RetryDelayRow>) {
    if (!editor) return;
    const retryDelays = [...editor.retryDelays];
    retryDelays[index] = { ...retryDelays[index], ...update };
    updateEditor({ retryDelays });
  }

  function removeRetryRow(index: number) {
    if (!editor) return;
    updateEditor({ retryDelays: editor.retryDelays.filter((_, rowIndex) => rowIndex !== index) });
  }

  async function handleSave() {
    if (!editor) return;
    const validation = validateDeliveryPolicyDraft(editorDraft(editor), {
      timeout: editor.timeoutSelected,
      retryDelays: editor.retrySelected,
    });

    if (!validation.valid) {
      setValidationErrors(validation.errors);
      return;
    }

    setValidationErrors({});
    setSaveError("");
    const result = await save(validation.value);

    if (!result.ok) {
      setSaveError(result.error);
      return;
    }

    setEditor(null);
    showToast({ type: "success", message: "Delivery policy saved successfully" });
  }

  async function handleReset() {
    setSaveError("");
    const result = await save({ timeout_seconds: null, retry_delays_seconds: null });

    if (!result.ok) {
      setSaveError(result.error);
      return;
    }

    setShowReset(false);
    setEditor(null);
    showToast({ type: "success", message: "Delivery policy reset to default" });
  }

  return (
    <section className="mt-6 rounded-[18px] border border-[#D8E3DB] bg-white p-5 shadow-[0_8px_30px_rgba(32,78,53,0.05)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-[#1F2A24]">Delivery policy</h2>
            <span className="rounded-full bg-[#EFF5F1] px-2 py-0.5 text-[10px] font-semibold text-[#405348]">{modeLabel(policy)}</span>
          </div>
          <p className="mt-1 text-xs font-medium text-[#718078]">Applies to every Endpoint in this Project</p>
        </div>
        <PlanBadge plan={policy.plan} />
      </div>

      {!editor ? (
        <>
          <p className="mt-4 text-sm font-semibold text-[#1F2A24]">Timeout: {formatDelay(policy.timeout_seconds)} · {policy.max_attempts} attempts</p>
          <p className="mt-1 text-xs font-medium text-[#53665A]">Retry: {policy.retry_delays_seconds.map(formatShortDelay).join(" → ")}</p>

          {!editable && <p className="mt-4 text-sm font-medium text-[#8A5D14]">Custom delivery policy is available on Pro.</p>}

          {editable && (
            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="secondary" size="sm" onClick={openEditor}>{policy.mode === "custom" ? "Edit" : "Customize"}</Button>
              {policy.mode === "custom" && <Button variant="secondary" size="sm" onClick={() => setShowReset(true)}>Reset to default</Button>}
            </div>
          )}
        </>
      ) : (
        <div className="mt-5 border-t border-[#E4EBE6] pt-5">
          <p className="text-xs font-medium text-[#718078]">This policy applies to every Endpoint in this Project.</p>

          <div className="mt-5">
            <label className="flex items-center gap-2 text-sm font-semibold text-[#1F2A24]">
              <input type="checkbox" checked={editor.timeoutSelected} disabled={saving} onChange={(event) => updateEditor({ timeoutSelected: event.target.checked })} />
              Override HTTP timeout
            </label>
            {editor.timeoutSelected && (
              <div className="mt-3 max-w-sm">
                <label htmlFor="deliveryPolicyTimeout" className="mb-2 block text-sm font-semibold">HTTP timeout</label>
                <div className="flex items-center gap-2">
                  <input id="deliveryPolicyTimeout" type="text" inputMode="numeric" value={editor.timeoutSeconds} disabled={saving} onChange={(event) => updateEditor({ timeoutSeconds: event.target.value })} className="h-10 w-24 rounded-xl border border-[#C9DACE] bg-white px-3 text-sm font-medium text-[#405348] outline-none transition focus:border-[#23613F] focus:ring-2 focus:ring-[#23613F]/10" />
                  <span className="text-sm font-medium text-[#718078]">seconds</span>
                </div>
                <p className="mt-2 text-xs font-medium text-[#718078]">How long HookYard waits for the receiver before treating the attempt as timed out.</p>
                {validationErrors.timeoutSeconds && <p className="mt-2 text-xs font-medium text-[#B42318]">{validationErrors.timeoutSeconds}</p>}
              </div>
            )}
          </div>

          <div className="mt-6">
            <label className="flex items-center gap-2 text-sm font-semibold text-[#1F2A24]">
              <input type="checkbox" checked={editor.retrySelected} disabled={saving} onChange={(event) => updateEditor({ retrySelected: event.target.checked })} />
              Override retry schedule
            </label>

            {editor.retrySelected && (
              <>
                <p className="mt-2 text-xs font-medium text-[#718078]">Attempt 1 is sent immediately.</p>
                <div className="mt-3 space-y-2">
                  {editor.retryDelays.map((row, index) => (
                    <div key={index} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E4EBE6] bg-[#F7FAF8] px-3 py-2">
                      <span className="w-14 text-xs font-semibold text-[#53665A]">Retry {index + 1}</span>
                      <input aria-label="Retry delay" type="text" inputMode="numeric" value={row.value} disabled={saving} onChange={(event) => updateRetryRow(index, { value: event.target.value })} className="h-9 w-20 rounded-lg border border-[#C9DACE] bg-white px-2 text-sm font-medium text-[#405348]" />
                      <select aria-label="Retry delay unit" value={row.unit} disabled={saving} onChange={(event) => updateRetryRow(index, { unit: event.target.value as RetryUnit })} className="h-9 rounded-lg border border-[#C9DACE] bg-white px-2 text-sm font-medium text-[#405348]">
                        <option value="seconds">seconds</option>
                        <option value="minutes">minutes</option>
                        <option value="hours">hours</option>
                      </select>
                      <Button variant="dangerOutline" size="sm" disabled={saving || editor.retryDelays.length === 1} onClick={() => removeRetryRow(index)}>Remove retry</Button>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <Button variant="secondary" size="sm" disabled={saving || editor.retryDelays.length >= 7} onClick={() => updateEditor({ retryDelays: [...editor.retryDelays, { value: "5", unit: "minutes" }] })}>+ Add retry delay</Button>
                  <p className="text-xs font-medium text-[#718078]">Adds another retry time after the previous failed attempt.</p>
                </div>
                {validationErrors.retryDelaySeconds && <p className="mt-2 text-xs font-medium text-[#B42318]">{validationErrors.retryDelaySeconds}</p>}
              </>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#53665A]">
            <span>Attempt 1: immediately</span>
            {editor.retryDelays.map((row, index) => <span key={index}>Attempt {index + 2}: after {row.value || "—"} {row.unit}</span>)}
          </div>

          {(saveError || error) && <p role="alert" className="mt-4 rounded-xl bg-[#FBEEEE] px-4 py-3 text-sm text-[#B42318]">{saveError || error}</p>}

          <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-[#E4EBE6] pt-4">
            <Button variant="secondary" size="md" disabled={saving} onClick={closeEditor}>Cancel</Button>
            <Button variant="primary" size="md" disabled={saving || !editorChanged(editor, policy)} onClick={() => void handleSave()}>{saving ? "Saving..." : "Save changes"}</Button>
          </div>
        </div>
      )}

      {showReset && <ConfirmDialog title="Reset delivery policy" description="This removes the Project custom delivery policy and restores HookYard defaults for every Endpoint in this Project." confirmLabel="Reset policy" pendingLabel="Resetting..." loading={saving} onConfirm={() => void handleReset()} onCancel={() => setShowReset(false)} />}
    </section>
  );
}

export default ProjectDeliveryPolicySettings;
