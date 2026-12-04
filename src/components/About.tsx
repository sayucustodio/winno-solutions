import { useRef } from "react";
import { useLang } from "@/i18n/LanguageContext";
import { Reveal, Words, useScrub } from "@/components/Motion";
// import Clients from "./Clients";

// Tamaño fluido: la palabra más larga ("Transformación") siempre cabe, desde 320 px hasta pantallas grandes
const wordClass =
  "block font-display text-[clamp(2.25rem,9vw,6rem)] font-extrabold leading-[1.02] tracking-tight [overflow-wrap:anywhere]";

/**
 * Cada concepto se "escribe" con el scroll: pasa de contorno a tinta de
 * izquierda a derecha, la línea superior se dibuja y el cuadro cian crece.
 * Los tres forman una secuencia: de la idea (innovación) al medio (tecnología)
 * y al resultado (transformación). Al volver hacia arriba, se deshace.
 */
const ConceptRow = ({ index, label }: { index: number; label: string }) => (
  <li className="group relative grid gap-y-3 py-7 sm:grid-cols-[3rem_1fr_auto] sm:items-center sm:gap-x-8 sm:py-9 lg:py-10">
    {/* Línea superior: base tenue + trazo que se dibuja con el scroll */}
    <span aria-hidden className="absolute left-0 top-0 h-px w-full bg-[#0B1020]/15" />
    <span
      aria-hidden
      className="absolute left-0 top-0 h-px w-full origin-left bg-primary"
      style={{ transform: "scaleX(var(--p, 1))" }}
    />

    {/* Número */}
    <span
      aria-hidden
      className="font-sans text-sm font-semibold tabular-nums text-primary"
      style={{ opacity: "calc(0.3 + var(--p, 1) * 0.7)" }}
    >
      {String(index + 1).padStart(2, "0")}
    </span>

    {/* Palabra: contorno + relleno de tinta que avanza */}
    <div className="relative min-w-0 transition-transform duration-500 ease-out group-hover:translate-x-2 motion-reduce:transform-none">
      <span className={`winno-about-outline ${wordClass}`}>{label}</span>
      <span
        aria-hidden
        className={`absolute inset-0 text-[#0B1020] ${wordClass}`}
        style={{ clipPath: "inset(0 calc((1 - var(--p, 1)) * 100%) 0 0)" }}
      >
        {label}
      </span>
    </div>

    {/* Marcador */}
    <span
      aria-hidden
      className="absolute right-0 top-7 block h-3 w-3 bg-[#00E1F7] sm:static sm:h-4 sm:w-4"
      style={{
        opacity: "calc(0.25 + var(--p, 1) * 0.75)",
        transform: "scale(calc(0.4 + var(--p, 1) * 0.6))",
      }}
    />
  </li>
);

const About = () => {
  const { t } = useLang();
  const listRef = useRef<HTMLUListElement>(null);
  useScrub(listRef, { start: 0.9, range: 0.4 });

  return (
    <section
      id="nosotros"
      className="relative scroll-mt-20 overflow-x-clip bg-[#F7F9FC] py-20 text-[#0B1020] sm:py-24 lg:py-36"
    >
      <style>{`
        .winno-about-outline { color: transparent; -webkit-text-stroke: 1.5px rgba(11,16,32,.3); }
      `}</style>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-16">
          {/* Título */}
          <div className="lg:col-span-7">
            <Reveal>
              <p className="flex items-center gap-3 font-sans text-xs font-semibold tracking-[0.18em] text-primary">
                <span aria-hidden className="block h-px w-8 bg-primary" />
                {t.about.eyebrow}
              </p>
            </Reveal>
            <h2 className="mt-6 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              <span className="block">
                <Words text={t.about.title1} />
              </span>
              <span className="block">
                <Words text={t.about.title2} />
              </span>
            </h2>
          </div>

          {/* Descripción */}
          <div className="lg:col-span-5 lg:pt-[3.25rem]">
            <Reveal delay={200}>
              <p className="max-w-md font-sans text-base leading-relaxed text-[#0B1020]/70 sm:text-lg">
                {t.about.text}
              </p>
            </Reveal>
            {/* <Clients /> */}
          </div>
        </div>

        {/* Conceptos */}
        <ul
          ref={listRef}
          className="mt-14 border-b border-[#0B1020]/15 sm:mt-16 lg:mt-28"
          aria-label={t.about.conceptsLabel}
        >
          {t.about.concepts.map((c, i) => (
            <ConceptRow key={c} index={i} label={c} />
          ))}
        </ul>
      </div>
    </section>
  );
};

export default About;