import type { Metadata } from "next";
import { UsersAdmin } from "@/components/users/UsersAdmin";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata: Metadata = { title: "Users & Permissions" };

export default function UsersPage() {
  return (
    <>
      <PageHeader title="Users & Permissions" subtitle="Demo roles and what each one can do." />
      <UsersAdmin />
    </>
  );
}
