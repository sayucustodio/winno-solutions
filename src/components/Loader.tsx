import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLang } from '@/i18n/LanguageContext';
import { MARK_PATH, DOT_PATH, MARK_VIEWBOX } from '@/lib/winnoMark';

// true  = el loader se muestra en CADA carga y recarga de la página
// false = solo en la primera carga de cada sesión (al cerrar la pestaña vuelve a salir)
const SHOW_EVERY_TIME = true;
const SESSION_KEY = 'winno-loaded';
const MIN_MS = 1000; // tiempo mínimo para que la animación se aprecie (antes 1800)
const MAX_MS = 4000; // tope de seguridad: nunca bloquea la página más de esto (antes 6000)
const HOLD_MS = 250; // pausa al llegar a 100 (la bolita "late")
const FADE_MS = 220; // el logo y el contador se desvanecen antes de abrir
const EXIT_MS = 800; // duración de la apertura de las puertas
const EASE_OPEN = 'cubic-bezier(0.76, 0, 0.24, 1)';

const VIEWBOX = MARK_VIEWBOX;
const TOP = 78; // borde superior del isotipo (incluye la bolita)
const BOTTOM = 275; // borde inferior

const shouldSkip = () => {
  if (typeof window === 'undefined') return true;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
  if (SHOW_EVERY_TIME) return false;
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
};

/** Un dígito del contador: columna 0-9 que rueda como un odómetro. */
const Digit = ({ setRef }: { setRef: (el: HTMLSpanElement | null) => void }) => (
  <span className="block h-[1em] overflow-hidden transition-opacity duration-200">
    <span
      ref={setRef}
      className="block transition-transform duration-150 ease-out motion-reduce:transition-none"
      style={{ transform: 'translateY(0%)' }}
    >
      {Array.from({ length: 10 }, (_, n) => (
        <span key={n} className="block h-[1em] leading-none">
          {n}
        </span>
      ))}
    </span>
  </span>
);

/**
 * Pantalla de carga: la "W" de WINNO se llena desde abajo como un depósito
 * (con una línea de escaneo cian) y el contador va centrado a su lado.
 * Al llegar a 100 la bolita late, el logo se desvanece y la pantalla se
 * abre en dos puertas que se deslizan hacia los lados, revelando la página.
 */
const Loader = () => {
  const { t } = useLang();
  const [skip] = useState(shouldSkip);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'leaving' | 'done'>(
    skip ? 'done' : 'loading'
  );

  const clipRectRef = useRef<SVGRectElement>(null);
  const scanRef = useRef<SVGRectElement>(null);
  const digitRefs = useRef<(HTMLSpanElement | null)[]>([]);

  // Mientras carga: pausa la entrada del Hero y bloquea el scroll
  useLayoutEffect(() => {
    if (skip) return;
    document.documentElement.classList.add('winno-loading');
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.classList.remove('winno-loading');
      document.body.style.overflow = '';
    };
  }, [skip]);

  // Progreso real: tipografías + recursos de la página
  useEffect(() => {
    if (skip) return;
    let raf = 0;
    let p = 0;
    let ready = false;
    let lastInt = -1;
    const start = performance.now();

    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    const pageLoaded =
      document.readyState === 'complete'
        ? Promise.resolve()
        : new Promise<void>((resolve) =>
            window.addEventListener('load', () => resolve(), { once: true })
          );
    Promise.all([fontsReady, pageLoaded]).then(() => {
      ready = true;
    });

    const paint = (value: number) => {
      const level = BOTTOM - ((BOTTOM - TOP) * value) / 100;
      clipRectRef.current?.setAttribute('y', String(level));
      clipRectRef.current?.setAttribute('height', String(BOTTOM - level));
      if (scanRef.current) {
        scanRef.current.setAttribute('y', String(level - 0.75));
        scanRef.current.style.opacity = value >= 100 || value <= 0 ? '0' : '1';
      }
      const n = Math.round(value);
      if (n !== lastInt) {
        lastInt = n;
        const digits = [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
        digits.forEach((d, i) => {
          const col = digitRefs.current[i];
          if (!col) return;
          col.style.transform = `translateY(-${d * 10}%)`;
          // Los ceros a la izquierda ("007") se atenúan
          const leadingZero = i < 2 && digits.slice(0, i + 1).every((v) => v === 0);
          if (col.parentElement) col.parentElement.style.opacity = leadingZero ? '0.25' : '1';
        });
      }
    };

    const tick = (now: number) => {
      const elapsed = now - start;
      const canFinish = (ready && elapsed >= MIN_MS) || elapsed >= MAX_MS;
      const target = canFinish ? 100 : Math.min(92, (elapsed / MIN_MS) * 92);
      p += (target - p) * 0.18; // más ágil que antes (0.1)
      if (canFinish && p > 99.3) p = 100;
      paint(p);
      if (p >= 100) {
        setPhase('ready');
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    paint(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [skip]);

  // Al llegar a 100: la bolita late y luego se abren las puertas
  useEffect(() => {
    if (phase !== 'ready') return;
    const id = window.setTimeout(() => setPhase('leaving'), HOLD_MS);
    return () => window.clearTimeout(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    document.documentElement.classList.remove('winno-loading');
    document.body.style.overflow = '';
    try {
      window.sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      /* ignorar */
    }
    const id = window.setTimeout(() => setPhase('done'), FADE_MS + EXIT_MS);
    return () => window.clearTimeout(id);
  }, [phase]);

  if (phase === 'done') return null;

  const leaving = phase === 'leaving';

  const doorStyle = (dir: -1 | 1) => ({
    transform: leaving ? `translateX(${dir * 100}%)` : 'translateX(0)',
    transition: `transform ${EXIT_MS}ms ${EASE_OPEN} ${FADE_MS * 0.6}ms`,
  });

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={t.loader.label}
      className={`fixed inset-0 z-[100] overflow-hidden text-white ${
        leaving ? 'pointer-events-none' : ''
      }`}
    >
      <style>{`
        @keyframes winno-dot-pop {
          0% { transform: scale(1); }
          45% { transform: scale(1.6); }
          100% { transform: scale(1); }
        }
        .winno-dot-pop { animation: winno-dot-pop .4s cubic-bezier(.3,.7,.3,1) both; }
      `}</style>

      {/* Puertas: dos mitades que se separan hacia los lados */}
      <div
        aria-hidden
        style={doorStyle(-1)}
        className={`absolute inset-y-0 left-0 w-1/2 border-r-2 bg-[#0B1020] ${
          leaving ? 'border-[#00E1F7]' : 'border-transparent'
        }`}
      />
      <div
        aria-hidden
        style={doorStyle(1)}
        className={`absolute inset-y-0 right-0 w-1/2 border-l-2 bg-[#0B1020] ${
          leaving ? 'border-[#00E1F7]' : 'border-transparent'
        }`}
      />

      {/* Etiqueta superior (se va con el logo) */}
      <p
        style={{ opacity: leaving ? 0 : 1, transition: `opacity ${FADE_MS}ms ease-out` }}
        className="absolute left-6 top-8 z-10 flex items-center gap-3 font-sans text-xs font-semibold tracking-[0.18em] text-[#00E1F7] sm:left-10 lg:left-12"
      >
        <span aria-hidden className="block h-px w-8 bg-[#00E1F7]" />
        {t.loader.label}
      </p>

      {/* Logo + contador, centrados como un solo grupo */}
      <div
        style={{
          opacity: leaving ? 0 : 1,
          transform: leaving ? 'scale(0.94)' : 'scale(1)',
          transition: `opacity ${FADE_MS}ms ease-out, transform ${FADE_MS}ms ease-out`,
        }}
        className="relative z-10 flex h-full items-center justify-center gap-5 px-6 sm:gap-10"
      >
        <svg
          viewBox={VIEWBOX}
          aria-hidden
          className="h-auto w-[min(32vw,190px)] shrink-0 overflow-visible"
        >
          <defs>
            <clipPath id="winno-loader-clip">
              <rect ref={clipRectRef} x="120" y={BOTTOM} width="240" height="0" />
            </clipPath>
          </defs>

          {/* Versión tenue (el "molde") */}
          <path d={MARK_PATH} fill="#FFFFFF" fillRule="evenodd" opacity="0.12" />
          <path d={DOT_PATH} fill="#00E1F7" fillRule="evenodd" opacity="0.2" />

          {/* Versión que se revela con el progreso */}
          <g clipPath="url(#winno-loader-clip)">
            <path d={MARK_PATH} fill="#FFFFFF" fillRule="evenodd" />
            <path
              d={DOT_PATH}
              fill="#00E1F7"
              fillRule="evenodd"
              className={phase === 'ready' ? 'winno-dot-pop' : ''}
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            />
          </g>

          {/* Línea de escaneo en el borde del nivel */}
          <rect
            ref={scanRef}
            x="124"
            y={BOTTOM}
            width="222"
            height="1.5"
            fill="#00E1F7"
            style={{ opacity: 0 }}
          />
        </svg>

        {/* Contador tipo odómetro, alineado al centro del icono */}
        <div
          aria-hidden
          className="flex items-center font-display text-6xl font-extrabold leading-none tracking-tighter tabular-nums sm:text-8xl lg:text-9xl"
        >
          {[0, 1, 2].map((i) => (
            <Digit
              key={i}
              setRef={(el) => {
                digitRefs.current[i] = el;
              }}
            />
          ))}
          <span className="ml-1 font-sans text-base font-semibold tracking-normal text-[#00E1F7] sm:ml-2 sm:text-2xl">
            %
          </span>
        </div>
      </div>
    </div>
  );
};

export default Loader;