import { useEffect, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import AdminBreadcrumbs from "../../../components/admin/AdminBreadcrumbs";
import EndpointCircuitBadge from "../../../components/endpoints/EndpointCircuitBadge";
import EndpointStatusBadge from "../../../components/endpoints/EndpointStatusBadge";
import AppLayout from "../../../components/layout/AppLayout";
import Button from "../../../components/ui/Button";
import { getAdminAccountProjectEndpoint, getAdminEndpoint } from "../../../lib/adminApi";
import { formatDateTime } from "../../../lib/dateFormat";
import type { AdminEndpointDetail } from "../../../types/admin";
import type { CurrentUser } from "../../../types/user";

function displayEndpointUrl(value: string) {
  try {
    const url = new URL(value);
    url.username = "";
    url.password = "";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return "Invalid endpoint URL";
  }
}

function AdminEndpointDetailPage() {
  const user = useOutletContext<CurrentUser>();
  const { accountId, projectId, endpointId } = useParams();
  const navigate = useNavigate();

  const [endpoint, setEndpoint] = useState<AdminEndpointDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setNotFound(false);
      setAccessDenied(false);
      setError("");

      if (!endpointId || (accountId && !projectId)) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      const result = accountId && projectId
        ? await getAdminAccountProjectEndpoint(accountId, projectId, endpointId)
        : await getAdminEndpoint(endpointId);

      if (cancelled) return;

      if (!result.ok) {
        setEndpoint(null);
        setNotFound(result.status === 404);
        setAccessDenied(result.status === 403);
        setError(result.status === 403 || result.status === 404 ? "" : result.error);
        setLoading(false);
        return;
      }

      setEndpoint(result.data);
      setLoading(false);
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [accountId, endpointId, projectId, reloadToken]);

  if (loading) {
    return (
      <AppLayout user={user} title="Endpoint">
        <div className="space-y-4">
          <span className="block h-4 w-48 animate-pulse rounded bg-[#E4EBE6]" />
          <span className="block h-9 w-72 animate-pulse rounded bg-[#E4EBE6]" />
          <div className="grid gap-4 lg:grid-cols-2">
            <span className="block h-40 animate-pulse rounded-[18px] bg-[#E4EBE6]" />
            <span className="block h-40 animate-pulse rounded-[18px] bg-[#E4EBE6]" />
          </div>
          <span className="block h-48 animate-pulse rounded-[18px] bg-[#E4EBE6]" />
        </div>
      </AppLayout>
    );
  }

  if (notFound) {
    return (
      <AppLayout user={user} title="Endpoint">
        <div className="rounded-[18px] border border-[#E4EBE6] bg-white px-6 py-10 text-center">
          <p className="text-sm font-semibold text-[#1F2A24]">Endpoint not found</p>
          <p className="mt-2 text-sm font-medium text-[#718078]">
            This endpoint does not exist or you do not have access to it.
          </p>
          <Button variant="secondary" size="md" className="mt-5" onClick={() => navigate(accountId && projectId ? `/admin/accounts/${accountId}/projects/${projectId}` : "/admin/endpoints")}>
            Back to project
          </Button>
        </div>
      </AppLayout>
    );
  }

  if (accessDenied) {
    return (
      <AppLayout user={user} title="Endpoint">
        <div className="rounded-[18px] border border-[#F1D5D5] bg-[#FBEEEE] px-6 py-10 text-center">
          <p className="text-sm font-semibold text-[#B42318]">Access denied</p>
          <p className="mt-2 text-sm font-medium text-[#718078]">You do not have access to this endpoint.</p>
          <Button variant="secondary" size="md" className="mt-5" onClick={() => navigate(accountId && projectId ? `/admin/accounts/${accountId}/projects/${projectId}` : "/admin/accounts")}>
            Back to project
          </Button>
        </div>
      </AppLayout>
    );
  }

  if (error || !endpoint) {
    return (
      <AppLayout user={user} title="Endpoint">
        <div className="rounded-[18px] border border-[#F1D5D5] bg-[#FBEEEE] px-6 py-8">
          <p className="text-sm font-medium text-[#B42318]">{error || "Endpoint could not be loaded."}</p>
          <Button variant="secondary" size="md" className="mt-4" onClick={() => setReloadToken((token) => token + 1)}>
            Retry
          </Button>
        </div>
      </AppLayout>
    );
  }

  const archived = Boolean(endpoint.archived_at);
  const deliverySummary = {
    total: endpoint.delivery_summary?.total ?? 0,
    recent: endpoint.delivery_summary?.recent ?? 0,
    held: endpoint.delivery_summary?.held ?? 0,
    succeeded: endpoint.delivery_summary?.succeeded ?? 0,
    failed: endpoint.delivery_summary?.failed ?? 0,
    pending: endpoint.delivery_summary?.pending ?? 0,
  };
  const eventTypes = endpoint.event_types ?? [];
  const endpointUrl = displayEndpointUrl(endpoint.url);

  return (
    <AppLayout user={user} title="Endpoint">
      <AdminBreadcrumbs
        items={[
          { label: "Admin", to: "/admin" },
          { label: "Accounts", to: "/admin/accounts" },
          ...(accountId && projectId ? [{ label: "Account", to: `/admin/accounts/${accountId}` }, { label: endpoint.project.name, to: `/admin/accounts/${accountId}/projects/${projectId}` }] : endpoint.account ? [{ label: endpoint.account.email, to: `/admin/accounts/${endpoint.account.id}` }] : []),
          { label: endpoint.name },
        ]}
      />

      <header className="mt-6">
        <h1 className="text-3xl font-semibold tracking-tight">{endpoint.name}</h1>
        <p className="mt-2 break-all text-sm font-medium text-[#53665A]">{endpointUrl}</p>
      </header>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-[#D8E3DB] bg-white p-5 shadow-[0_8px_30px_rgba(32,78,53,0.05)]">
          <h2 className="text-sm font-semibold tracking-tight text-[#1F2A24]">Endpoint details</h2>

          <dl className="mt-4 space-y-3">
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Status</dt>
              <dd className="mt-1">
                <EndpointStatusBadge active={endpoint.active} archived={archived} />
              </dd>
            </div>

            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Circuit state</dt>
              <dd className="mt-1">
                <EndpointCircuitBadge circuit={{ state: endpoint.circuit_state }} archived={archived} showEnabled />
              </dd>
            </div>

            {endpoint.circuit_opened_at && (
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Circuit opened</dt>
                <dd className="mt-1 text-sm font-semibold text-[#1F2A24]">{formatDateTime(endpoint.circuit_opened_at)}</dd>
              </div>
            )}

            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Queued messages</dt>
              <dd className="mt-1 text-sm font-semibold text-[#1F2A24]">{endpoint.queued_message_count}</dd>
            </div>

            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Event types</dt>
              <dd className="mt-1 text-sm font-medium text-[#405348]">
                {eventTypes.length > 0 ? eventTypes.join(", ") : "No event types configured"}
              </dd>
            </div>

            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Created</dt>
              <dd className="mt-1 text-sm font-semibold text-[#1F2A24]">{formatDateTime(endpoint.created_at)}</dd>
            </div>

            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Updated</dt>
              <dd className="mt-1 text-sm font-semibold text-[#1F2A24]">{formatDateTime(endpoint.updated_at)}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-[18px] border border-[#D8E3DB] bg-white p-5 shadow-[0_8px_30px_rgba(32,78,53,0.05)]">
          <h2 className="text-sm font-semibold tracking-tight text-[#1F2A24]">Delivery overview</h2>

          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E4EBE6] px-4 py-3">
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Total</dt>
              <dd className="mt-1 text-lg font-semibold text-[#1F2A24]">{deliverySummary.total}</dd>
            </div>
            <div className="rounded-xl border border-[#E4EBE6] px-4 py-3">
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Queue depth</dt>
              <dd className="mt-1 text-lg font-semibold text-[#1F2A24]">{endpoint.queued_message_count ?? 0}</dd>
            </div>
            <div className="rounded-xl border border-[#E4EBE6] px-4 py-3">
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Last 7 days</dt>
              <dd className="mt-1 text-lg font-semibold text-[#1F2A24]">{deliverySummary.recent}</dd>
            </div>
            <div className="rounded-xl border border-[#E4EBE6] px-4 py-3">
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Held</dt>
              <dd className="mt-1 text-lg font-semibold text-[#9A6B1F]">{deliverySummary.held}</dd>
            </div>
            <div className="rounded-xl border border-[#E4EBE6] px-4 py-3">
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Succeeded</dt>
              <dd className="mt-1 text-lg font-semibold text-[#23613F]">{deliverySummary.succeeded}</dd>
            </div>
            <div className="rounded-xl border border-[#E4EBE6] px-4 py-3">
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Failed</dt>
              <dd className="mt-1 text-lg font-semibold text-[#B42318]">{deliverySummary.failed}</dd>
            </div>
            <div className="rounded-xl border border-[#E4EBE6] px-4 py-3">
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Pending</dt>
              <dd className="mt-1 text-lg font-semibold text-[#1F2A24]">{deliverySummary.pending}</dd>
            </div>
          </dl>

          <div className="mt-4 space-y-2 text-sm font-medium text-[#405348]">
            <p>
              Project:{" "}
              <Link to={accountId && projectId ? `/admin/accounts/${accountId}/projects/${projectId}` : `/admin/projects/${endpoint.project.id}`} className="font-semibold text-[#23613F] hover:underline">
                {endpoint.project.name}
              </Link>
            </p>

            {endpoint.account && (
              <p>
                Account:{" "}
                <Link to={`/admin/accounts/${endpoint.account.id}`} className="font-semibold text-[#23613F] hover:underline">
                  {endpoint.account.email}
                </Link>
              </p>
            )}
          </div>
        </section>
      </div>

      <div className="mt-6">
        <Link
          to={accountId && projectId ? `/admin/accounts/${accountId}/projects/${projectId}/endpoints/${endpoint.id}/deliveries` : `/admin/deliveries?endpoint_id=${endpoint.id}`}
          className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-[#214E35] px-5 text-sm font-semibold text-white transition hover:bg-[#173D28]"
        >
          View deliveries
        </Link>
      </div>

      <section className="mt-6 rounded-[18px] border border-[#D8E3DB] bg-white p-5 shadow-[0_8px_30px_rgba(32,78,53,0.05)]">
        <h2 className="text-sm font-semibold tracking-tight text-[#1F2A24]">Delivery activity</h2>
        {deliverySummary.total === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#C2D4C7] bg-[#F7FAF8] px-5 py-7 text-center">
            <p className="text-sm font-semibold text-[#1F2A24]">No deliveries yet</p>
            <p className="mt-2 text-sm font-medium text-[#718078]">This endpoint is ready and will show delivery activity after it receives a message.</p>
          </div>
        ) : (
          <p className="mt-3 text-sm font-medium text-[#53665A]">{deliverySummary.total} deliveries are available for this endpoint.</p>
        )}
      </section>
    </AppLayout>
  );
}

export default AdminEndpointDetailPage;
