import type { LegalSection } from '@/legal/legalTexts';
import { cn } from '@/utils/cn';

interface LegalDocumentProps {
  title: string;
  version: string;
  sections: LegalSection[];
  className?: string;
}

export default function LegalDocument({ title, version, sections, className }: LegalDocumentProps) {
  return (
    <article className={cn('space-y-4', className)}>
      <header className="rounded-xl border border-spatial-cyan/25 bg-gradient-to-r from-spatial-cyan/10 via-transparent to-spatial-purple/10 p-3">
        <h3 className="text-sm font-black uppercase tracking-wider text-white">{title}</h3>
        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-spatial-cyan/80">
          Versione {version}
        </p>
      </header>
      {sections.map((section) => (
        <section key={section.title} className="rounded-xl border border-white/10 bg-black/30 p-3">
          <h4 className="text-[11px] font-black uppercase tracking-wider text-white/85">
            {section.title}
          </h4>
          <div className="mt-1.5 space-y-1.5">
            {section.paragraphs.map((paragraph, index) => (
              <p key={index} className="text-[11px] leading-relaxed text-white/55">
                {paragraph}
              </p>
            ))}
          </div>
        </section>
      ))}
    </article>
  );
}
