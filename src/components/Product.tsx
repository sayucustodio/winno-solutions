import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  ArrowRight,
  BadgeCheck,
  CalendarX,
  KeyRound,
  LayoutDashboard,
  MonitorSmartphone,
  Palette,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";

// Coloca tu video vertical (9:16) en: src/assets/templates/winno-templates.mp4
import videoSrc from "@/assets/templates/wt.mp4";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00E1F7]";

// Un icono por característica, en el mismo orden que t.product.features
const featureIcons = [
  KeyRound,
  CalendarX,
  Palette,
  MonitorSmartphone,
  BadgeCheck,
  LayoutDashboard,
];

// Textos del reproductor (en el propio componente para no tocar tu diccionario)
const VIDEO_TEXT = {
  es: {
    label: "Video de Winno Templates",
    play: "Reproducir video",
    pause: "Pausar video",
    mute: "Silenciar",
    unmute: "Activar sonido",
  },
  en: {
    label: "Winno Templates video",
    play: "Play video",
    pause: "Pause video",
    mute: "Mute",
    unmute: "Unmute",
  },
};

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Utilidades de movimiento ---------- */

/** true cuando el elemento entra en pantalla (una sola vez). */
function useInView<T extends HTMLElement>(threshold = 0.2) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  return { ref, inView };
}

/** Sube y aparece cuando llega a pantalla. */
const Reveal = ({
  delay = 0,
  className = "",
  children,
}: {
  delay?: number;
  className?: string;
  children: ReactNode;
}) => {
  const { ref, inView } = useInView<HTMLDivElement>();
  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-[opacity,transform] duration-700 ease-out motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none ${
        inView ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
};

/** Titular grande: cada palabra sube desde una máscara, una tras otra. */
const Words = ({ text }: { text: string }) => {
  const { ref, inView } = useInView<HTMLSpanElement>(0.4);
  const words = text.split(" ");
  return (
    <span ref={ref}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((w, i) => (
          <span
            key={i}
            className="-my-[0.1em] inline-block overflow-hidden py-[0.1em] align-bottom"
          >
            <span
              style={{ transitionDelay: `${i * 90}ms` }}
              className={`inline-block transition-transform duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)] motion-reduce:translate-y-0 motion-reduce:transition-none ${
                inView ? "translate-y-0" : "translate-y-[115%]"
              }`}
            >
              {w}
              {i < words.length - 1 ? "\u00A0" : ""}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
};

/** El botón se "atrae" hacia el cursor cuando está cerca. */
const Magnetic = ({ children }: { children: ReactNode }) => {
  const innerRef = useRef<HTMLSpanElement>(null);

  const onMove = (e: PointerEvent<HTMLSpanElement>) => {
    if (e.pointerType !== "mouse" || reducedMotion() || !innerRef.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2);
    const y = e.clientY - (r.top + r.height / 2);
    innerRef.current.style.transform = `translate(${(x * 0.22).toFixed(1)}px, ${(y * 0.3).toFixed(1)}px)`;
  };
  const onLeave = () => {
    if (innerRef.current) innerRef.current.style.transform = "";
  };

  return (
    // El relleno agranda la zona sensible; el margen negativo evita mover el diseño
    <span
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className="-m-8 inline-block p-8"
    >
      <span
        ref={innerRef}
        className="inline-block transition-transform duration-200 ease-out motion-reduce:transition-none"
      >
        {children}
      </span>
    </span>
  );
};

/* ---------- Video vertical (9:16, estilo TikTok) ---------- */

const controlButton =
  "flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#0B1020] backdrop-blur transition-colors duration-200 hover:bg-[#00E1F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E1F7]";

/**
 * Se reproduce solo (sin sonido, en bucle) mientras está en pantalla y se pausa
 * al salir. Si la persona lo pausa, no se reanuda solo. Con "reducir movimiento"
 * no se reproduce hasta que se pulse play.
 */
const PhoneVideo = () => {
  const { lang } = useLang();
  const tx = VIDEO_TEXT[lang];
  const videoRef = useRef<HTMLVideoElement>(null);
  const userPaused = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          video.pause();
        } else if (!userPaused.current && !reducedMotion()) {
          video.play().catch(() => {
            /* el navegador bloqueó la reproducción: queda el botón de play */
          });
        }
      },
      { threshold: 0.4 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      userPaused.current = false;
      video.play().catch(() => {});
    } else {
      userPaused.current = true;
      video.pause();
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (video) video.muted = !video.muted;
  };

  return (
    <div className="relative mx-auto aspect-[9/16] w-full max-w-[280px] overflow-hidden rounded-[2rem] border border-white/20 bg-[#0B1020] shadow-[10px_10px_0_0_#00E1F7] lg:max-w-[300px]">
      <video
        ref={videoRef}
        src={`${videoSrc}#t=0.1`}
        aria-label={tx.label}
        muted
        loop
        playsInline
        preload="metadata"
        onClick={togglePlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        className="h-full w-full cursor-pointer object-cover"
      />

      {/* Indicador grande cuando está en pausa */}
      {!playing && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0B1020]/30"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#00E1F7] text-[#0B1020]">
            <Play size={26} className="ml-1" fill="currentColor" />
          </span>
        </span>
      )}

      {/* Controles */}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-[#0B1020]/70 to-transparent p-3 pt-10">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? tx.pause : tx.play}
          className={controlButton}
        >
          {playing ? (
            <Pause size={18} fill="currentColor" aria-hidden />
          ) : (
            <Play size={18} fill="currentColor" aria-hidden />
          )}
        </button>
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? tx.unmute : tx.mute}
          className={controlButton}
        >
          {muted ? <VolumeX size={18} aria-hidden /> : <Volume2 size={18} aria-hidden />}
        </button>
      </div>
    </div>
  );
};

/* ---------- Lista de características (mismo lenguaje que "Nosotros") ---------- */

const numberClass =
  "block font-display text-[6.5rem] font-extrabold leading-[0.8] tracking-tighter tabular-nums sm:text-[8rem] lg:text-[9.5rem]";

/**
 * Cada fila tiene un progreso --p (0 a 1) que depende de su posición al hacer
 * scroll: el número gigante se rellena de cian de abajo hacia arriba, la línea
 * superior se dibuja y el texto entra deslizándose. Al volver hacia arriba, se
 * deshace. Sin JS o con "reducir movimiento", todo queda encendido (--p = 1).
 */
const FeatureList = ({ items }: { items: { label: string; text: string }[] }) => {
  const listRef = useRef<HTMLOListElement>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || reducedMotion()) return;
    const rows = Array.from(list.children) as HTMLElement[];
    let raf = 0;

    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      rows.forEach((row) => {
        const top = row.getBoundingClientRect().top;
        // La fila se enciende mientras su borde superior sube de 88 % a 46 % de la pantalla
        const p = Math.min(1, Math.max(0, (vh * 0.88 - top) / (vh * 0.42)));
        row.style.setProperty("--p", p.toFixed(3));
      });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [items.length]);

  return (
    <ol ref={listRef} className="border-b border-white/20">
      {items.map(({ label, text }, i) => {
        const Icon = featureIcons[i] ?? BadgeCheck;
        const num = String(i + 1).padStart(2, "0");
        return (
          <li
            key={label}
            className="group relative grid items-center gap-x-6 gap-y-4 py-8 sm:py-10 lg:grid-cols-[auto_1fr_auto] lg:gap-x-8"
          >
            {/* Línea superior: base tenue + trazo cian que se dibuja con el scroll */}
            <span aria-hidden className="absolute left-0 top-0 h-px w-full bg-white/20" />
            <span
              aria-hidden
              className="absolute left-0 top-0 h-px w-full origin-left bg-[#00E1F7]"
              style={{ transform: "scaleX(var(--p, 1))" }}
            />

            {/* Número gigante: contorno + relleno cian que sube */}
            <div aria-hidden className="relative select-none">
              <span className={`winno-tpl-num ${numberClass}`}>{num}</span>
              <span
                className={`absolute inset-0 text-[#00E1F7] ${numberClass}`}
                style={{ clipPath: "inset(calc((1 - var(--p, 1)) * 100%) 0 0 0)" }}
              >
                {num}
              </span>
            </div>

            {/* Texto */}
            <div
              style={{
                opacity: "calc(0.3 + var(--p, 1) * 0.7)",
                transform: "translateX(calc((1 - var(--p, 1)) * 28px))",
              }}
            >
              <h3 className="font-display text-2xl font-extrabold leading-[1.05] tracking-tight sm:text-3xl">
                {label}
              </h3>
              <p className="mt-2 max-w-sm font-sans text-base leading-relaxed text-white/75">
                {text}
              </p>
            </div>

            {/* Icono */}
            <span
              aria-hidden
              className="absolute right-0 top-8 flex h-12 w-12 items-center justify-center rounded-xl border border-white/30 text-[#00E1F7] transition-colors duration-300 group-hover:border-[#00E1F7] group-hover:bg-[#00E1F7] group-hover:text-[#003CAA] motion-reduce:transition-none sm:top-10 lg:static lg:h-14 lg:w-14"
            >
              <Icon size={24} strokeWidth={2} />
            </span>
          </li>
        );
      })}
    </ol>
  );
};

/* ---------- Sección ---------- */

const Product = () => {
  const { t } = useLang();
  const sectionRef = useRef<HTMLElement>(null);
  const markRef = useRef<HTMLParagraphElement>(null);
  const features = t.product.features as { label: string; text: string }[];

  // La marca gigante de fondo se desplaza lateralmente mientras haces scroll
  useEffect(() => {
    const section = sectionRef.current;
    const mark = markRef.current;
    if (!section || !mark || reducedMotion()) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = section.getBoundingClientRect();
      const vh = window.innerHeight;
      const progress = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      mark.style.transform = `translate3d(${((0.5 - progress) * 16).toFixed(2)}vw, 22%, 0)`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    // overflow-clip (y no overflow-hidden) para que el video pueda quedarse fijo con "sticky"
    <section
      ref={sectionRef}
      id="templates"
      className="relative isolate scroll-mt-20 overflow-clip bg-[#003CAA] py-24 text-white lg:py-36"
    >
      <style>{`
        .winno-tpl-num { color: transparent; -webkit-text-stroke: 2px rgba(255,255,255,.32); }
      `}</style>

      {/* Marca gigante de fondo, cortada por abajo (se mueve con el scroll) */}
      <p
        ref={markRef}
        aria-hidden
        style={{ transform: "translate3d(0, 22%, 0)" }}
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 -ml-[3vw] select-none whitespace-nowrap font-display text-[34vw] font-extrabold leading-[0.8] tracking-tighter text-white/[0.055] will-change-transform"
      >
        WINNO
      </p>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Encabezado */}
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7">
            <Reveal>
              <p className="flex items-center gap-3 font-sans text-xs font-semibold tracking-[0.18em] text-[#00E1F7]">
                <span aria-hidden className="block h-px w-8 bg-[#00E1F7]" />
                {t.product.eyebrow}
              </p>
            </Reveal>
            <h2 className="mt-6 font-display text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-7xl lg:text-[5.5rem]">
              <Words text={t.product.name} />
            </h2>
          </div>

          <div className="lg:col-span-5 lg:pt-[3.25rem]">
            <Reveal delay={200}>
              <p className="max-w-md font-display text-3xl font-extrabold leading-snug text-[#00E1F7] [text-wrap:balance]">
                {t.product.title}
              </p>
            </Reveal>
            <Reveal delay={300}>
              <p className="mt-5 max-w-md font-sans text-lg leading-relaxed text-white/85">
                {t.product.text}
              </p>
            </Reveal>
          </div>
        </div>

        {/* Características + video (el video queda fijo mientras se lee la lista) */}
        <div className="mt-16 grid gap-12 lg:mt-24 lg:grid-cols-12 lg:gap-14">
          <div className="order-first lg:order-none lg:col-span-4 lg:col-start-9 lg:row-start-1">
            <div className="lg:sticky lg:top-28">
              <Reveal delay={150}>
                <PhoneVideo />
              </Reveal>
            </div>
          </div>

          <div className="lg:col-span-8 lg:col-start-1 lg:row-start-1">
            <FeatureList items={features} />
          </div>
        </div>

        {/* Cierre + CTA */}
        <Reveal className="mt-20 flex flex-col items-start justify-between gap-10 md:flex-row md:items-center lg:mt-28">
          <p className="max-w-2xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            {t.product.closing}
          </p>
          <Magnetic>
            <a
              href="#contacto"
              className={`group inline-flex shrink-0 items-center gap-2.5 rounded-full bg-[#00E1F7] px-8 py-4 font-display text-sm font-bold text-[#0B1020] transition-colors duration-200 hover:bg-white ${focusRing}`}
            >
              {t.product.cta}
              <ArrowRight
                size={16}
                strokeWidth={2.5}
                aria-hidden
                className="transition-transform duration-200 group-hover:translate-x-1"
              />
            </a>
          </Magnetic>
        </Reveal>
      </div>
    </section>
  );
};

export default Product;