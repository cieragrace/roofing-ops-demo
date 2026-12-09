import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { ComingSoon } from "@/components/ui/ComingSoon";

// Placeholder: the section agent replaces this file.
export const metadata: Metadata = { title: "Users & Permissions" };

export default function UsersPage() {
  return (
    <>
      <PageHeader title="Users & Permissions" subtitle="Demo roles and what each one can do." />
      <ComingSoon />
    </>
  );
}
