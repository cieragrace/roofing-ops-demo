import type { Metadata } from "next";
import { JobDetail } from "@/components/jobs/JobDetail";
import { jobById, jobs } from "@/data/jobs";

// Static export: the list of pages comes from the TS seed data at build time.
// The page content is queried from the in-browser database by id.
export const dynamicParams = false;

export function generateStaticParams() {
  return jobs.map((j) => ({ id: j.id }));
}

export async function generateMetadata({ params }: PageProps<"/jobs/[id]">): Promise<Metadata> {
  const { id } = await params;
  const job = jobById[id];
  return { title: job ? `${job.number} ${job.customer}` : "Job" };
}

export default async function JobDetailPage({ params }: PageProps<"/jobs/[id]">) {
  const { id } = await params;
  return <JobDetail id={id} />;
}
