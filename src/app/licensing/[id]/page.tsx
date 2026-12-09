import type { Metadata } from "next";
import { MunicipalityDetail } from "@/components/licensing/MunicipalityDetail";
import { municipalityById, municipalities } from "@/data/municipalities";

// Static export: pages come from the TS seed data; content is queried by id in the browser.
export const dynamicParams = false;

export function generateStaticParams() {
  return municipalities.map((m) => ({ id: m.id }));
}

export async function generateMetadata({ params }: PageProps<"/licensing/[id]">): Promise<Metadata> {
  const { id } = await params;
  const muni = municipalityById[id];
  return { title: muni ? `${muni.name} licensing` : "Municipality" };
}

export default async function MunicipalityPage({ params }: PageProps<"/licensing/[id]">) {
  const { id } = await params;
  return <MunicipalityDetail id={id} />;
}
