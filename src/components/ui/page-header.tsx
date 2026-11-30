"use client";
import { usePathname } from "next/navigation";
import { useIntro } from "@/lib/use-intro";

/**
 * Manchete da tela: rótulo (subtítulo) em caixa-alta, título grande em serifa e régua de tinta.
 * `lede` = frase-veredito opcional logo abaixo (o número que importa em destaque com <span className="hl">).
 */
export function PageHeader({ title, subtitle, action, lede, note, suffix }: {
  title: React.ReactNode; subtitle?: string; action?: React.ReactNode;
  lede?: React.ReactNode; note?: React.ReactNode; suffix?: React.ReactNode;
}) {
  const path = usePathname();
  const intro = useIntro(path);
  return (
    <div className={intro ? "intro mb-2" : "mb-2"}>
      <header className="grid grid-cols-[1fr_auto] items-end gap-6 pb-5 border-b rule-ink">
        <div className="min-w-0">
          {subtitle && <p className="eyebrow mb-3.5">{subtitle}</p>}
          <h1 className="masthead-title text-[52px] sm:text-[72px] lg:text-[92px]">{title}{suffix && <em>{suffix}</em>}</h1>
        </div>
        {action}
      </header>
      {lede && (
        <div className="grid lg:grid-cols-[7fr_5fr] gap-4 lg:gap-12 py-7 border-b">
          <h2 className="lede-title text-[28px] sm:text-[36px] lg:text-[40px] max-w-[24ch]">{lede}</h2>
          {note && <p className="text-muted text-sm max-w-[46ch] self-end">{note}</p>}
        </div>
      )}
    </div>
  );
}
