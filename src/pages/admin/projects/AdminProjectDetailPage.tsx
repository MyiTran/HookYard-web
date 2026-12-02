import { useEffect, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import AdminBreadcrumbs from "../../../components/admin/AdminBreadcrumbs";
import AppLayout from "../../../components/layout/AppLayout";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import PlanBadge from "../../../components/plan/PlanBadge";
import { getAdminAccount, getAdminAccountProject, getAdminAccountProjectEndpoints, getAdminEndpoints, getAdminProject } from "../../../lib/adminApi";
import { formatDateTime } from "../../../lib/dateFormat";
import type { AdminEndpoint, AdminProjectDetail, AdminViewedAccount } from "../../../types/admin";
import type { CurrentUser } from "../../../types/user";

function projectRoleBadge(role: "owner" | "maintainer" | null | undefined) {
  if (role === "owner") return <Badge tone="green">Owner</Badge>;
  if (role === "maintainer") return <Badge tone="blue">Maintainer</Badge>;

  return <Badge tone="neutral">No project role</Badge>;
}

function systemRoleBadge(role: "admin" | "support" | null | undefined) {
  if (role === "admin") return <Badge tone="purple">Admin</Badge>;
  if (role === "support") return <Badge tone="blue">Support</Badge>;

  return null;
}

function AdminProjectDetailPage() {
  const user = useOutletContext<CurrentUser>();
  const { accountId, projectId } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState<AdminProjectDetail | null>(null);
  const [endpoints, setEndpoints] = useState<AdminEndpoint[]>([]);
  const [fallbackViewedAccount, setFallbackViewedAccount] = useState<AdminViewedAccount | null>(null);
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
      setFallbackViewedAccount(null);

      if (!projectId) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      const [projectResult, endpointsResult] = accountId
        ? await Promise.all([
            getAdminAccountProject(accountId, projectId),
            getAdminAccountProjectEndpoints(accountId, projectId, { perPage: 100, order: "name_asc" }),
          ])
        : await Promise.all([
            getAdminProject(projectId),
            getAdminEndpoints({ projectId, perPage: 100, order: "name_asc" }),
          ]);

      if (cancelled) return;

      if (!projectResult.ok) {
        setProject(null);
        setNotFound(projectResult.status === 404);
        setAccessDenied(projectResult.status === 403);
        setError(projectResult.status === 403 || projectResult.status === 404 ? "" : projectResult.error);
        setLoading(false);
        return;
      }

      setProject(projectResult.data);
      setEndpoints(endpointsResult.ok ? endpointsResult.data.data : []);

      if (!projectResult.data.viewed_account && accountId) {
        const accountResult = await getAdminAccount(accountId);

        if (!cancelled && accountResult.ok) {
          setFallbackViewedAccount({
            id: accountResult.data.id,
            name: accountResult.data.name,
            email: accountResult.data.email,
            system_role: accountResult.data.system_role,
          });
        }
      }

      setLoading(false);
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [accountId, projectId, reloadToken]);

  if (loading) {
    return (
      <AppLayout user={user} title="Project">
        <div className="space-y-4">
          <span className="block h-4 w-48 animate-pulse rounded bg-[#E4EBE6]" />
          <span className="block h-9 w-72 animate-pulse rounded bg-[#E4EBE6]" />
          <div className="grid gap-4 lg:grid-cols-2">
            <span className="block h-40 animate-pulse rounded-[18px] bg-[#E4EBE6]" />
            <span className="block h-40 animate-pulse rounded-[18px] bg-[#E4EBE6]" />
          </div>
        </div>
      </AppLayout>
    );
  }

  if (notFound) {
    return (
      <AppLayout user={user} title="Project">
        <div className="rounded-[18px] border border-[#E4EBE6] bg-white px-6 py-10 text-center">
          <p className="text-sm font-semibold text-[#1F2A24]">Project not found</p>
          <p className="mt-2 text-sm font-medium text-[#718078]">
            This project does not exist or you do not have access to it.
          </p>
          <Button variant="secondary" size="md" className="mt-5" onClick={() => navigate(accountId ? `/admin/accounts/${accountId}` : "/admin/projects")}>
            Back to account
          </Button>
        </div>
      </AppLayout>
    );
  }

  if (accessDenied) {
    return (
      <AppLayout user={user} title="Project">
        <div className="rounded-[18px] border border-[#F1D5D5] bg-[#FBEEEE] px-6 py-10 text-center">
          <p className="text-sm font-semibold text-[#B42318]">Access denied</p>
          <p className="mt-2 text-sm font-medium text-[#718078]">You do not have access to this project.</p>
          <Button variant="secondary" size="md" className="mt-5" onClick={() => navigate(accountId ? `/admin/accounts/${accountId}` : "/admin/accounts")}>
            Back to account
          </Button>
        </div>
      </AppLayout>
    );
  }

  if (error || !project) {
    return (
      <AppLayout user={user} title="Project">
        <div className="rounded-[18px] border border-[#F1D5D5] bg-[#FBEEEE] px-6 py-8">
          <p className="text-sm font-medium text-[#B42318]">{error || "Project could not be loaded."}</p>
          <Button variant="secondary" size="md" className="mt-4" onClick={() => setReloadToken((token) => token + 1)}>
            Retry
          </Button>
        </div>
      </AppLayout>
    );
  }

  const summary = {
    total: project.endpoint_summary?.total ?? 0,
    active: project.endpoint_summary?.active ?? 0,
    paused: project.endpoint_summary?.paused ?? 0,
    archived: project.endpoint_summary?.archived ?? 0,
    enabled: project.endpoint_summary?.enabled ?? 0,
    circuit_open: project.endpoint_summary?.circuit_open ?? 0,
    disabled: project.endpoint_summary?.disabled ?? 0,
    queued_messages: project.endpoint_summary?.queued_messages ?? 0,
  };
  const viewedAccount = project.viewed_account ?? fallbackViewedAccount;
  const viewedAccountName = viewedAccount?.name || viewedAccount?.email || "Account";
  const viewedAccountRole = project.viewed_account?.membership_role ?? project.membership_role ?? null;
  const billingAccount = project.billing_account === undefined ? project.account : project.billing_account;
  const members = project.members ?? [];

  return (
    <AppLayout user={user} title="Project">
      <AdminBreadcrumbs
        items={[
          { label: "Admin", to: "/admin" },
          { label: "Accounts", to: "/admin/accounts" },
          ...(accountId ? [{ label: viewedAccountName, to: `/admin/accounts/${accountId}` }] : viewedAccount ? [{ label: viewedAccountName, to: `/admin/accounts/${viewedAccount.id}` }] : []),
          { label: project.name },
        ]}
      />

      <header className="mt-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
          {project.plan ? (
            <PlanBadge plan={project.plan} />
          ) : (
            <span className="text-sm font-medium text-[#8A9990]">No plan</span>
          )}
        </div>
        <p className="mt-2 text-sm font-medium text-[#53665A]">Project context and membership details.</p>
      </header>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <section className="rounded-[18px] border border-[#D8E3DB] bg-white p-5 shadow-[0_8px_30px_rgba(32,78,53,0.05)]">
          <h2 className="text-sm font-semibold tracking-tight text-[#1F2A24]">Viewing account</h2>

          {viewedAccount ? (
            <div className="mt-3 rounded-xl border border-[#E4EBE6] bg-[#F7FAF8] px-4 py-3">
              <p className="text-sm font-semibold text-[#1F2A24]">{viewedAccountName}</p>
              <p className="mt-1 truncate text-sm font-medium text-[#53665A]">{viewedAccount.email}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {systemRoleBadge(viewedAccount.system_role)}
                {projectRoleBadge(viewedAccountRole)}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm font-medium text-[#718078]">No viewed account context is available.</p>
          )}
        </section>

        <section className="rounded-[18px] border border-[#D8E3DB] bg-white p-5 shadow-[0_8px_30px_rgba(32,78,53,0.05)]">
          <h2 className="text-sm font-semibold tracking-tight text-[#1F2A24]">Billing account</h2>

          {billingAccount ? (
            <Link
              to={`/admin/accounts/${billingAccount.id}`}
              className="mt-3 block rounded-xl border border-[#E4EBE6] bg-[#F7FAF8] px-4 py-3 transition hover:border-[#23613F]"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Account</p>
              <p className="mt-1 truncate text-sm font-semibold text-[#23613F]">{billingAccount.email}</p>
              <div className="mt-2">
                <PlanBadge plan={billingAccount.plan} />
              </div>
            </Link>
          ) : (
            <p className="mt-3 text-sm font-medium text-[#718078]">No billing account</p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#E4EBE6] px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Members</p>
              <p className="mt-1 text-lg font-semibold text-[#1F2A24]">{project.member_count ?? 0}</p>
            </div>
            <div className="rounded-xl border border-[#E4EBE6] px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Updated</p>
              <p className="mt-1 text-sm font-semibold text-[#1F2A24]">{formatDateTime(project.updated_at)}</p>
            </div>
          </div>
        </section>

        <section className="rounded-[18px] border border-[#D8E3DB] bg-white p-5 shadow-[0_8px_30px_rgba(32,78,53,0.05)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-[#1F2A24]">Endpoint summary</h2>
            <p className="text-xs font-semibold text-[#8A9990]">{summary.total} total</p>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Active</dt>
              <dd className="mt-1 text-sm font-semibold text-[#23613F]">{summary.active}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Paused</dt>
              <dd className="mt-1 text-sm font-semibold text-[#1F2A24]">{summary.paused}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Archived</dt>
              <dd className="mt-1 text-sm font-semibold text-[#1F2A24]">{summary.archived}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Circuit open</dt>
              <dd className="mt-1 text-sm font-semibold text-[#9A6B1F]">{summary.circuit_open}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Disabled</dt>
              <dd className="mt-1 text-sm font-semibold text-[#B42318]">{summary.disabled}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[2px] text-[#8A9990]">Queued</dt>
              <dd className="mt-1 text-sm font-semibold text-[#1F2A24]">{summary.queued_messages}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="mt-6 rounded-[18px] border border-[#D8E3DB] bg-white p-5 shadow-[0_8px_30px_rgba(32,78,53,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-[#1F2A24]">Project members</h2>
          <p className="text-xs font-semibold text-[#8A9990]">{project.member_count ?? members.length} total</p>
        </div>

        {members.length === 0 ? (
          <p className="mt-4 text-sm font-medium text-[#718078]">No project members</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E4EBE6]">
            {members.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-[#1F2A24]">{member.name}</span>
                  <span className="mt-0.5 block truncate text-xs font-medium text-[#8A9990]">{member.email}</span>
                </span>
                <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                  {systemRoleBadge(member.system_role)}
                  {projectRoleBadge(member.project_role)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          to={accountId ? `/admin/accounts/${accountId}/projects/${project.id}` : `/admin/endpoints?project_id=${project.id}`}
          className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-[#214E35] px-5 text-sm font-semibold text-white transition hover:bg-[#173D28]"
        >
          View endpoints
        </Link>

        {!accountId && <Link to={`/admin/deliveries?project_id=${project.id}`} className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl border border-[#C9DACE] px-5 text-sm font-semibold text-[#405348] transition hover:bg-[#F1F6F2]">View deliveries</Link>}
      </div>

      <section className="mt-6 rounded-[18px] border border-[#D8E3DB] bg-white p-5 shadow-[0_8px_30px_rgba(32,78,53,0.05)]">
        <h2 className="text-sm font-semibold tracking-tight text-[#1F2A24]">Endpoints</h2>

        {endpoints.length === 0 ? (
          <p className="mt-4 text-sm font-medium text-[#718078]">This project has no endpoints.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E4EBE6]">
            {endpoints.map((endpoint) => (
              <li key={endpoint.id}>
                <Link
                  to={accountId ? `/admin/accounts/${accountId}/projects/${project.id}/endpoints/${endpoint.id}` : `/admin/endpoints/${endpoint.id}`}
                  className="flex items-center justify-between gap-3 py-3 text-sm font-semibold text-[#23613F] transition hover:underline"
                >
                  <span className="truncate">{endpoint.name}</span>
                  <span className="shrink-0 text-[#8A9990]">→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppLayout>
  );
}

export default AdminProjectDetailPage;
