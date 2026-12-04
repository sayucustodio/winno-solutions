import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

/** Utilidades de movimiento compartidas por las secciones (Nosotros, Producto…). */

export const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** true cuando el elemento entra en pantalla (una sola vez). */
export function useInView<T extends HTMLElement>(threshold = 0.2) {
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
export const Reveal = ({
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
export const Words = ({ text }: { text: string }) => {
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

/**
 * Da a cada hijo directo de `ref` una variable CSS --p (0 a 1) según su posición
 * al hacer scroll: 0 cuando su borde superior está en `start` de la pantalla y 1
 * cuando ha subido `range` más. Es reversible (al volver hacia arriba, baja).
 * Con "reducir movimiento" no hace nada y las filas usan su valor por defecto
 * (var(--p, 1)): todo encendido.
 */
export function useScrub(
  ref: RefObject<HTMLElement | null>,
  { start = 0.88, range = 0.42 }: { start?: number; range?: number } = {},
) {
  useLayoutEffect(() => {
    const list = ref.current;
    if (!list || reducedMotion()) return;
    let raf = 0;

    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      Array.from(list.children).forEach((row) => {
        const top = row.getBoundingClientRect().top;
        const p = Math.min(1, Math.max(0, (vh * start - top) / (vh * range)));
        (row as HTMLElement).style.setProperty("--p", p.toFixed(3));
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
  }, [ref, start, range]);
}