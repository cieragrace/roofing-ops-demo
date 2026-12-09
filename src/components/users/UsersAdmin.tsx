"use client";

import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { DEMO_TODAY, type PermissionId, type RoleId } from "@/data/types";
import { cn } from "@/lib/cn";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getPermissions, getRolePermissions, getRoles, getUsers, type UserRow } from "@/lib/db/queries";
import { daysBetween, formatDateShort } from "@/lib/format";
import { useDemoStore } from "@/store/demo-store";

const ROLE_SHORT: Record<RoleId, string> = { admin: "Admin", office: "Office", pm: "PM", sales: "Sales", crew: "Crew" };

function lastActive(iso: string): string {
  const days = daysBetween(iso, DEMO_TODAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return formatDateShort(iso);
}

function Toggle({ on, label, disabled, onToggle }: { on: boolean; label: string; disabled?: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      title={disabled ? "Admins always keep this permission" : undefined}
      onClick={onToggle}
      className="inline-flex h-11 w-11 items-center justify-center disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className={cn("relative h-5 w-9 rounded-full transition-colors", on ? "bg-wine" : "bg-blush-deep ring-1 ring-inset ring-ink-soft/70")}>
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-cream shadow-sm transition-all", on ? "left-[1.125rem]" : "left-0.5")} />
      </span>
    </button>
  );
}

/** Users, role permission matrix and effective permissions. All in-session; no real authentication. */
export function UsersAdmin() {
  const users = useQuery(getUsers, []);
  const roles = useQuery(getRoles, []);
  const permissions = useQuery(getPermissions, []);
  const matrix = useQuery(getRolePermissions, []);
  const { togglePermission } = useDemoStore();
  const [selectedId, setSelectedId] = useState<string>("u-03");

  const selected = users.find((u) => u.id === selectedId) ?? users[0];
  const granted = new Set<PermissionId>(selected && selected.active ? matrix[selected.roleId] : []);
  const groups = [...new Set(permissions.map((p) => p.group))];

  const columns: Column<UserRow>[] = [
    {
      key: "name",
      header: "Name",
      primary: true,
      cell: (u) => (
        <button
          type="button"
          onClick={() => setSelectedId(u.id)}
          aria-pressed={u.id === selected?.id}
          className={cn("text-left after:absolute after:inset-0 hover:underline", u.id === selected?.id ? "font-semibold text-wine" : "text-wine")}
        >
          {u.name}
        </button>
      ),
    },
    { key: "email", header: "Email", mobile: "hidden", cell: (u) => <span className="text-ink-soft">{u.email}</span> },
    { key: "role", header: "Role", cell: (u) => u.roleName },
    {
      key: "status",
      header: "Status",
      mobile: "trailing",
      cell: (u) => (
        <span className={cn("inline-flex items-center gap-2 text-sm font-medium", u.active ? "text-sage" : "text-ink-soft")}>
          <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", u.active ? "bg-sage" : "bg-ink-soft/50")} />
          {u.active ? "Active" : "Inactive"}
        </span>
      ),
    },
    { key: "last", header: "Last active", cell: (u) => lastActive(u.lastActive) },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <p className="border-l-2 border-gold py-1 pl-4 text-sm text-ink-soft">
        This page is a demo. There is no real authentication, and every person shown is fictional. Changes to permissions last until the page is refreshed.
      </p>

      <Card padding="none" title="Users" action={<span className="text-sm text-ink-soft">Select a user to see their effective permissions</span>}>
        <DataTable caption="Users" columns={columns} rows={users} rowKey={(u) => u.id} />
      </Card>

      <div className="grid gap-4 lg:grid-cols-5 lg:gap-6">
        <Card padding="none" title="Roles and permissions" className="lg:col-span-3" action={<span className="text-sm text-ink-soft">Toggles apply instantly</span>}>
          <div className="px-2 pb-4 sm:px-4">
            {/* Fixed layout: every role column has the same width, so each header centers over its toggles. */}
            <table className="w-full table-fixed border-collapse text-sm">
              <caption className="sr-only">Permissions granted to each role</caption>
              <colgroup>
                <col />
                {roles.map((r) => (
                  <col key={r.id} className="w-11 sm:w-20" />
                ))}
              </colgroup>
              <thead>
                <tr className="text-[0.62rem] uppercase text-ink-soft sm:text-[0.68rem] sm:tracking-[0.12em]">
                  <th scope="col" className="py-2 pl-2 text-left font-medium">
                    Permission
                  </th>
                  {roles.map((r) => (
                    <th
                      key={r.id}
                      scope="col"
                      title={r.description}
                      className={cn("px-0 py-2 text-center font-medium", selected?.roleId === r.id && "font-semibold text-wine")}
                    >
                      {ROLE_SHORT[r.id]}
                    </th>
                  ))}
                </tr>
              </thead>
              {groups.map((g) => (
                <tbody key={g}>
                  <tr>
                    <th scope="colgroup" colSpan={roles.length + 1} className="pb-1 pl-2 pt-3 text-left font-serif text-lg font-semibold text-gold-deep">
                      {g}
                    </th>
                  </tr>
                  {permissions
                    .filter((p) => p.group === g)
                    .map((p) => (
                      <tr key={p.id} className="border-t border-blush-deep/70">
                        <th scope="row" className="py-1 pl-2 pr-2 text-left font-normal leading-snug text-ink">
                          {p.label}
                        </th>
                        {roles.map((r) => (
                          <td key={r.id} className="p-0 text-center">
                            <Toggle
                              on={matrix[r.id].includes(p.id)}
                              label={`${r.name}: ${p.label}`}
                              disabled={r.id === "admin" && p.id === "users.manage"}
                              onToggle={() => togglePermission(r.id, p.id)}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                </tbody>
              ))}
            </table>
          </div>
        </Card>

        {selected && (
          <Card
            title="Effective permissions"
            className="self-start lg:col-span-2"
            action={<span className="text-sm text-ink-soft">{granted.size} of {permissions.length} granted</span>}
          >
            <p className="font-medium text-ink">{selected.name}</p>
            <p className="mb-4 text-sm text-ink-soft">
              {selected.roleName} · {selected.active ? "Active" : "Inactive"}
            </p>
            {!selected.active && <p className="mb-4 text-sm text-wine">This user is inactive, so no permissions apply until the account is reactivated.</p>}
            <ul className="divide-y divide-blush-deep/70" aria-live="polite">
              {permissions.map((p) => {
                const has = granted.has(p.id);
                return (
                  <li key={p.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                    <span className={has ? "text-ink" : "text-ink-soft"}>{p.label}</span>
                    <span className={cn("shrink-0 font-medium", has ? "text-sage" : "text-ink-soft")}>{has ? "Allowed" : "Not allowed"}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
