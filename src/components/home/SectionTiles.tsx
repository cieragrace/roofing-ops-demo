import Link from "next/link";
import { SectionIcon } from "@/components/shell/SectionIcon";
import { SECTIONS } from "@/lib/sections";

/** The eight section buttons: 4 columns on desktop, 2 on tablet, 1 on phone. */
export function SectionTiles() {
  return (
    <nav aria-labelledby="sections-title" className="mt-8 sm:mt-10">
      <h2 id="sections-title" className="text-2xl font-semibold text-wine sm:text-3xl">
        Sections
      </h2>
      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {SECTIONS.map((s) => (
          <li key={s.href}>
            <Link
              href={s.href}
              className="group flex h-full min-h-24 items-start gap-4 rounded-xl border border-blush-deep bg-cream p-5 shadow-card transition-colors hover:border-rose lg:min-h-40 lg:flex-col lg:gap-3"
            >
              <SectionIcon name={s.id} className="h-7 w-7 shrink-0 text-gold-deep" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-serif text-[1.45rem] font-semibold leading-tight text-wine">{s.title}</span>
                <span className="mt-1 text-sm text-ink-soft">{s.description}</span>
              </span>
              <span aria-hidden="true" className="self-center text-wine/50 transition-colors group-hover:text-wine lg:self-end">
                →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
