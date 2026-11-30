import { useState } from "react";
import { useProjectDeliveryPolicy } from "../../hooks/useProjectDeliveryPolicy";
import { validateDeliveryPolicyDraft, type DeliveryPolicyDraft } from "../../lib/deliveryPolicy";
import type { DeliveryPolicy } from "../../types/deliveryPolicy";
import PlanBadge from "../plan/PlanBadge";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import { useToast } from "../ui/toastContext";

type ProjectDeliveryPolicySettingsProps = {
  projectId: string;
};

type DeliveryPolicyErrors = {
  timeoutSeconds?: string;
  retryDelaySeconds?: string;
};

function policyDraft(policy: DeliveryPolicy): DeliveryPolicyDraft {
  return {
    timeoutSeconds: String(policy.timeout_seconds),
    retryDelaySeconds: policy.retry_delays_seconds.map(String),
  };
}

function formatDelay(seconds: number): string {
  if (seconds % 3600 === 0) return `${seconds / 3600} ${seconds === 3600 ? "hour" : "hours"}`;
  if (seconds % 60 === 0) return `${seconds / 60} ${seconds === 60 ? "minute" : "minutes"}`;
  return `${seconds} ${seconds === 1 ? "second" : "seconds"}`;
}

function modeLabel(policy: DeliveryPolicy): string {
  return policy.mode === "custom" ? "Custom policy" : "Default policy";
}

function ProjectDeliveryPolicySettings({ projectId }: ProjectDeliveryPolicySettingsProps) {
  const { showToast } = useToast();
  const { policy, loading, saving, error, save, reload } = useProjectDeliveryPolicy(projectId);
  const [draftState, setDraftState] = useState<{ policySignature: string; value: DeliveryPolicyDraft } | null>(null);
  const [overrideState, setOverrideState] = useState<{ policySignature: string; timeout: boolean; retryDelays: boolean } | null>(null);
  const [validationErrors, setValidationErrors] = useState<DeliveryPolicyErrors>({});
  const [saveError, setSaveError] = useState("");
  const [showReset, setShowReset] = useState(false);

  if (loading && !policy) {
    return <section className="mt-6"><p className="text-sm font-medium text-[#607267]">Loading delivery policy...</p></section>;
  }

  if (!policy) {
    return (
      <section className="mt-6 rounded-[18px] border border-[#F1D5D5] bg-[#FBEEEE] px-5 py-4">
        <p className="text-sm font-semibold text-[#B42318]">Unable to load delivery policy</p>
        <p className="mt-1 text-xs font-medium text-[#B42318]">{error || "Delivery policy is unavailable."}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void reload()}>Try again</Button>
      </section>
    );
  }

  const policySignature = `${policy.mode}-${policy.timeout_seconds}-${policy.retry_delays_seconds.join(",")}`;
  const draft = draftState?.policySignature === policySignature ? draftState.value : policyDraft(policy);
  const initialOverride = policy.mode === "custom";
  const overrides = overrideState?.policySignature === policySignature
    ? overrideState
    : { policySignature, timeout: initialOverride, retryDelays: initialOverride };
  const editable = policy.can_customize;

  function updateDraft(value: DeliveryPolicyDraft) {
    setDraftState({ policySignature, value });
  }

  function updateOverrides(next: { timeout: boolean; retryDelays: boolean }) {
    setOverrideState({ policySignature, ...next });
  }

  function updateDelay(index: number, value: string) {
    const retryDelaySeconds = [...draft.retryDelaySeconds];
      retryDelaySeconds[index] = value;
    updateDraft({ ...draft, retryDelaySeconds });
  }

  function moveDelay(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= draft.retryDelaySeconds.length) return;
    const retryDelaySeconds = [...draft.retryDelaySeconds];
    [retryDelaySeconds[index], retryDelaySeconds[nextIndex]] = [retryDelaySeconds[nextIndex], retryDelaySeconds[index]];
    updateDraft({ ...draft, retryDelaySeconds });
  }

  function removeDelay(index: number) {
    updateDraft({ ...draft, retryDelaySeconds: draft.retryDelaySeconds.filter((_, itemIndex) => itemIndex !== index) });
  }

  async function handleSave() {
    const validation = validateDeliveryPolicyDraft(draft, overrides);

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
    showToast({ type: "success", message: "Delivery policy reset to default" });
  }

  return (
    <section className="mt-6 rounded-[18px] border border-[#D8E3DB] bg-white p-5 shadow-[0_8px_30px_rgba(32,78,53,0.05)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-[#1F2A24]">Delivery policy</h2>
          <p className="mt-1 text-xs font-medium text-[#718078]">Configure retry timing and HTTP timeout for every Endpoint in this Project.</p>
        </div>
        <div className="flex items-center gap-2">
          <PlanBadge plan={policy.plan} />
          <span className="rounded-full bg-[#EFF5F1] px-2 py-0.5 text-[10px] font-semibold text-[#405348]">{modeLabel(policy)}</span>
        </div>
      </div>

      {!editable && (
        <p className="mt-4 rounded-xl border border-[#E8D5B5] bg-[#FBF7EC] px-4 py-3 text-sm font-medium text-[#8A5D14]">
          Custom retry schedules and HTTP timeouts require Pro.
        </p>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div>
          {editable && (
            <label className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#53665A]">
              <input
                type="checkbox"
                checked={overrides.timeout}
                disabled={saving}
                onChange={(event) => updateOverrides({ ...overrides, timeout: event.target.checked })}
              />
              Override HTTP timeout
            </label>
          )}
          <label htmlFor="deliveryPolicyTimeout" className="mb-2 block text-sm font-semibold">HTTP timeout in seconds</label>
          <input
            id="deliveryPolicyTimeout"
            type="text"
            inputMode="numeric"
            value={draft.timeoutSeconds}
            disabled={!editable || !overrides.timeout || saving}
            onChange={(event) => updateDraft({ ...draft, timeoutSeconds: event.target.value })}
            className="h-11 w-full rounded-xl border border-[#C9DACE] bg-white px-3 text-sm font-medium text-[#405348] outline-none transition focus:border-[#23613F] focus:ring-2 focus:ring-[#23613F]/10 disabled:cursor-not-allowed disabled:bg-[#F2F4F3] disabled:text-[#607267]"
          />
          {validationErrors.timeoutSeconds && <p className="mt-2 text-xs font-medium text-[#B42318]">{validationErrors.timeoutSeconds}</p>}
        </div>

        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-[#E4EBE6] bg-[#F7FAF8] px-3 py-2">
            <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Max attempts</dt>
            <dd className="mt-1 text-sm font-semibold text-[#1F2A24]">{policy.max_attempts}</dd>
          </div>
          <div className="rounded-xl border border-[#E4EBE6] bg-[#F7FAF8] px-3 py-2">
            <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Jitter</dt>
            <dd className="mt-1 text-sm font-semibold text-[#1F2A24]">{policy.jitter_percent}%</dd>
          </div>
          <div className="rounded-xl border border-[#E4EBE6] bg-[#F7FAF8] px-3 py-2">
            <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Lease duration</dt>
            <dd className="mt-1 text-sm font-semibold text-[#1F2A24]">{formatDelay(policy.lease_seconds)}</dd>
          </div>
          <div className="rounded-xl border border-[#E4EBE6] bg-[#F7FAF8] px-3 py-2">
            <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Active deliveries / Endpoint</dt>
            <dd className="mt-1 text-sm font-semibold text-[#1F2A24]">{policy.max_active_deliveries_per_endpoint}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {editable && (
              <label className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#53665A]">
                <input
                  type="checkbox"
                  checked={overrides.retryDelays}
                  disabled={saving}
                  onChange={(event) => updateOverrides({ ...overrides, retryDelays: event.target.checked })}
                />
                Override retry schedule
              </label>
            )}
            <h3 className="text-sm font-semibold text-[#1F2A24]">Retry delays</h3>
          </div>
          {editable && overrides.retryDelays && (
            <Button
              variant="secondary"
              size="sm"
              disabled={saving || draft.retryDelaySeconds.length >= 7}
              onClick={() => updateDraft({ ...draft, retryDelaySeconds: [...draft.retryDelaySeconds, ""] })}
            >
              Add delay
            </Button>
          )}
        </div>

        <div className="mt-3 space-y-2">
          {draft.retryDelaySeconds.map((delay, index) => (
            <div key={index} className="flex items-center gap-2">
              <span className="w-6 text-xs font-semibold text-[#8A9990]">{index + 1}</span>
              <input
                aria-label="Retry delay in seconds"
                type="text"
                inputMode="numeric"
                value={delay}
                disabled={!editable || !overrides.retryDelays || saving}
                onChange={(event) => updateDelay(index, event.target.value)}
                className="h-10 w-28 rounded-xl border border-[#C9DACE] bg-white px-3 text-sm font-medium text-[#405348] outline-none transition focus:border-[#23613F] focus:ring-2 focus:ring-[#23613F]/10 disabled:cursor-not-allowed disabled:bg-[#F2F4F3] disabled:text-[#607267]"
              />
              <span className="text-xs font-medium text-[#718078]">seconds</span>
              {editable && overrides.retryDelays && (
                <div className="ml-auto flex gap-2">
                  <Button variant="secondary" size="sm" disabled={saving || index === 0} onClick={() => moveDelay(index, -1)}>Move earlier</Button>
                  <Button variant="secondary" size="sm" disabled={saving || index === draft.retryDelaySeconds.length - 1} onClick={() => moveDelay(index, 1)}>Move later</Button>
                  <Button variant="dangerOutline" size="sm" disabled={saving || draft.retryDelaySeconds.length === 1} onClick={() => removeDelay(index)}>Remove</Button>
                </div>
              )}
            </div>
          ))}
        </div>
        {validationErrors.retryDelaySeconds && <p className="mt-2 text-xs font-medium text-[#B42318]">{validationErrors.retryDelaySeconds}</p>}
      </div>

      <section className="mt-5 rounded-xl border border-[#E4EBE6] bg-[#F7FAF8] px-4 py-3">
        <h3 className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Retry timeline preview</h3>
        <ol className="mt-2 space-y-1 text-sm font-medium text-[#53665A]">
          <li>Attempt 1: immediately</li>
          {draft.retryDelaySeconds.map((delay, index) => {
            const seconds = Number(delay);
            return <li key={`${index}-${delay}`}>Attempt {index + 2}: after {Number.isInteger(seconds) && seconds > 0 ? formatDelay(seconds) : "a valid delay"}</li>;
          })}
        </ol>
      </section>

      {(saveError || error) && <p role="alert" className="mt-4 rounded-xl bg-[#FBEEEE] px-4 py-3 text-sm text-[#B42318]">{saveError || error}</p>}

      {editable && (
        <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-[#E4EBE6] pt-4">
          {policy.mode === "custom" && <Button variant="secondary" size="md" disabled={saving} onClick={() => setShowReset(true)}>Reset to default</Button>}
          <Button variant="primary" size="md" disabled={saving || (!overrides.timeout && !overrides.retryDelays)} onClick={() => void handleSave()}>{saving ? "Saving..." : "Save custom policy"}</Button>
        </div>
      )}

      {showReset && (
        <ConfirmDialog
          title="Reset delivery policy"
          description="Reset both the HTTP timeout and retry schedule to the Project default policy?"
          confirmLabel="Reset policy"
          pendingLabel="Resetting..."
          loading={saving}
          onConfirm={() => void handleReset()}
          onCancel={() => setShowReset(false)}
        />
      )}
    </section>
  );
}

export default ProjectDeliveryPolicySettings;
