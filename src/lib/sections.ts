// The ten sections shown on the home grid and in the sidebar menu.

export type SectionIcon =
  | "estimating"
  | "orders"
  | "ap"
  | "contractors"
  | "materials"
  | "production"
  | "gm"
  | "licensing"
  | "reports"
  | "users";

export interface Section {
  id: SectionIcon;
  href: string;
  title: string;
  description: string;
  /** Indented links under the section in the ☰ menu. */
  subLinks?: { href: string; title: string }[];
}

export const SECTIONS: Section[] = [
  { id: "estimating", href: "/estimating/", title: "Estimating", description: "Build repair and replacement bids." },
  { id: "orders", href: "/orders/", title: "Smart Order", description: "Build supplier material orders from roof measurements." },
  { id: "ap", href: "/ap/", title: "AP / Payroll", description: "Open invoices and what is due this week." },
  { id: "contractors", href: "/contractors/", title: "Contractors", description: "Crews, trades and invoice history." },
  {
    id: "materials",
    href: "/inventory/",
    title: "Inventory & Material Costs",
    description: "Warehouse stock, moves and supplier material costs.",
    subLinks: [
      { href: "/inventory/", title: "Inventory" },
      { href: "/materials/", title: "Material costs" },
    ],
  },
  { id: "production", href: "/production/", title: "Production", description: "Sold vs built by project manager and period." },
  { id: "gm", href: "/gm-tracker/", title: "GM Tracker", description: "Every job by stage, per project manager." },
  { id: "licensing", href: "/licensing/", title: "Licensing, Permits & Codes", description: "Licenses and rules by municipality." },
  { id: "reports", href: "/reports/", title: "Reports", description: "Production, performance and payouts." },
  { id: "users", href: "/users/", title: "Users & Permissions", description: "Roles and what each one can do." },
];

/** Extra menu entries that are not home tiles. */
export const MENU_EXTRAS = [
  { href: "/", title: "Dashboard" },
  { href: "/jobs/", title: "Jobs" },
] as const;
