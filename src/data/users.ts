import type { Permission, PermissionMatrix, Role, User } from "./types";

// Demo users, roles and permissions. There is no real authentication in this app.

export const roles: Role[] = [
  { id: "admin", name: "Admin", description: "Full access, including users and permissions." },
  { id: "office", name: "Office", description: "Accounts payable, payroll, licensing and reports." },
  { id: "pm", name: "Project Manager", description: "Runs jobs from sold to closed." },
  { id: "sales", name: "Sales", description: "Builds estimates and follows their own jobs." },
  { id: "crew", name: "Crew Lead", description: "Sees assigned jobs and their own invoices." },
];

export const permissions: Permission[] = [
  { id: "jobs.view", label: "View jobs", group: "Jobs", description: "See the job list and job details." },
  { id: "jobs.edit", label: "Edit jobs", group: "Jobs", description: "Change stages, dates and assignments." },
  { id: "estimates.create", label: "Create estimates", group: "Estimating", description: "Build and print repair and replacement bids." },
  { id: "ap.view", label: "View AP and payroll", group: "Accounts payable", description: "See open invoices and the payroll due report." },
  { id: "ap.markPaid", label: "Mark invoices paid", group: "Accounts payable", description: "Record a contractor invoice as paid." },
  { id: "contractors.view", label: "View contractors", group: "Contractors", description: "See contractor profiles and invoice history." },
  { id: "materials.editPrices", label: "Edit price list", group: "Materials", description: "Update supplier pricing and reorder points." },
  { id: "licensing.manage", label: "Manage licensing", group: "Licensing", description: "Update licenses, permits and code notes." },
  { id: "reports.view", label: "View reports", group: "Reports", description: "Open company reports and drill into the numbers." },
  { id: "users.manage", label: "Manage users", group: "Admin", description: "Invite users and change role permissions." },
];

export const initialPermissionMatrix: PermissionMatrix = {
  admin: permissions.map((p) => p.id),
  office: ["jobs.view", "ap.view", "ap.markPaid", "contractors.view", "materials.editPrices", "licensing.manage", "reports.view"],
  pm: ["jobs.view", "jobs.edit", "estimates.create", "contractors.view", "reports.view"],
  sales: ["jobs.view", "estimates.create"],
  crew: ["jobs.view"],
};

export const users: User[] = [
  { id: "u-01", name: "Vivienne Marchetti", email: "vivienne@example.com", roleId: "admin", active: true, lastActive: "2026-11-20" },
  { id: "u-02", name: "Corinne Baptiste", email: "corinne@example.com", roleId: "office", active: true, lastActive: "2026-11-20" },
  { id: "u-03", name: "Marisol Vance", email: "marisol@example.com", roleId: "pm", active: true, lastActive: "2026-11-19" },
  { id: "u-04", name: "Theo Lindqvist", email: "theo@example.com", roleId: "pm", active: true, lastActive: "2026-11-18" },
  { id: "u-05", name: "Lucien Ferreira", email: "lucien@example.com", roleId: "sales", active: true, lastActive: "2026-11-14" },
  { id: "u-06", name: "Mateo Quintanilla", email: "mateo@example.com", roleId: "crew", active: false, lastActive: "2026-09-30" },
];
