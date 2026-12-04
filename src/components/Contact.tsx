import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  CornerDownRight,
  Loader2,
  MapPin,
} from "lucide-react";
import { SITE } from "@/lib/site";
import { submitLead } from "@/lib/leads";
import { useLang } from "@/i18n/LanguageContext";

/* ---------- Tipos y validación ---------- */

type FieldName = "firstName" | "lastName" | "phone" | "email" | "company" | "service" | "message";
type Values = Record<FieldName, string>;
type Errors = Partial<Record<FieldName, "required" | "email" | "phone">>;

const EMPTY: Values = {
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  company: "",
  service: "",
  message: "",
};
const REQUIRED: FieldName[] = ["firstName", "lastName", "phone", "email", "service", "message"];
const ORDER: FieldName[] = ["firstName", "lastName", "phone", "email", "company", "service", "message"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validate = (v: Values): Errors => {
  const errors: Errors = {};
  REQUIRED.forEach((name) => {
    if (!v[name].trim()) errors[name] = "required";
  });
  if (!errors.email && !EMAIL_RE.test(v.email.trim())) errors.email = "email";
  if (!errors.phone) {
    const digits = v.phone.replace(/\D/g, "");
    if (!/^[\d\s()+\-.]+$/.test(v.phone) || digits.length < 7 || digits.length > 15) {
      errors.phone = "phone";
    }
  }
  return errors;
};

/* ---------- Animación de entrada (una sola vez al llegar a la sección) ---------- */

function useInView<T extends HTMLElement>(threshold = 0.1) {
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
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return { ref, inView };
}

const Reveal = ({
  inView,
  delay = 0,
  className = "",
  children,
}: {
  inView: boolean;
  delay?: number;
  className?: string;
  children: ReactNode;
}) => (
  <div
    style={{ transitionDelay: `${delay}ms` }}
    className={`transition-all duration-700 ease-out motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none ${
      inView ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
    } ${className}`}
  >
    {children}
  </div>
);

/* ---------- Estilos compartidos ---------- */

const focusDark =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B1020]";

// pt-5 deja sitio al label cuando flota
const controlClass = (invalid: boolean) =>
  `peer block w-full rounded-lg bg-[#EEF2FB] px-3.5 pb-1.5 pt-5 font-sans text-sm text-[#0B1020] outline-none ring-2 transition-shadow duration-200 placeholder:text-transparent focus:placeholder:text-[#8A94AD] ${
    invalid ? "ring-[#D14343]" : "ring-transparent focus:ring-[#3267FD]"
  }`;

/**
 * Campo con label flotante: el label descansa dentro del control y sube
 * al enfocar o al tener contenido. El control debe ir ANTES del label
 * (clase `peer`) para que `peer-focus` funcione.
 */
const Field = ({
  name,
  label,
  error,
  floated,
  ok,
  className = "",
  trailing,
  children,
}: {
  name: FieldName;
  label: string;
  error?: string;
  floated: boolean;
  ok?: boolean;
  className?: string;
  trailing?: ReactNode;
  children: ReactNode;
}) => (
  <div className={className}>
    <div className="relative">
      {children}
      <label
        htmlFor={`field-${name}`}
        className={`pointer-events-none absolute left-3.5 top-3.5 origin-left font-sans text-sm transition-all duration-200 peer-focus:-translate-y-2.5 peer-focus:scale-[0.78] peer-focus:font-semibold peer-focus:text-[#3267FD] ${
          floated ? "-translate-y-2.5 scale-[0.78] font-semibold" : ""
        } ${error ? "text-[#C62A2F]" : "text-[#5B6682]"}`}
      >
        {label}
      </label>
      {/* Visto bueno cuando el dato es válido */}
      <span
        aria-hidden
        className={`pointer-events-none absolute right-3 top-3.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#00E1F7] transition-all duration-300 motion-reduce:transition-none ${
          ok ? "scale-100 opacity-100" : "scale-0 opacity-0"
        }`}
      >
        <Check size={12} strokeWidth={3.5} />
      </span>
      {trailing}
    </div>
    {error && (
      <p id={`err-${name}`} role="alert" className="mt-1 font-sans text-xs text-[#C62A2F]">
        {error}
      </p>
    )}
  </div>
);

/* ---------- Sección ---------- */

const Contact = () => {
  const { t, lang } = useLang();
  const f = t.contact.form;
  const { ref, inView } = useInView<HTMLElement>();

  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [mapActive, setMapActive] = useState(false);
  const honeypotRef = useRef<HTMLInputElement>(null);
  const successRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status === "success") successRef.current?.focus();
  }, [status]);

  const onChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const name = e.target.name as FieldName;
    setValues((v) => ({ ...v, [name]: e.target.value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  // Al salir de un campo con contenido, avisa ya si el formato es incorrecto
  const onBlur = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const name = e.target.name as FieldName;
    if (!values[name].trim()) return;
    const found = validate(values)[name];
    setErrors((prev) => ({ ...prev, [name]: found }));
  };

  // Estado en vivo: progreso del formulario y campos válidos
  const live = validate(values);
  const isOk = (name: FieldName) => !!values[name].trim() && !live[name];
  const done = REQUIRED.filter(isOk).length;
  const progress = Math.round((done / REQUIRED.length) * 100);
  const complete = done === REQUIRED.length;

  // Props comunes de cada control (se usan con {...control("campo")})
  const control = (name: FieldName, extraClass = "") => ({
    id: `field-${name}`,
    name,
    value: values[name],
    onChange,
    onBlur,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `err-${name}` : undefined,
    className: `${controlClass(!!errors[name])} ${extraClass}`,
  });
  const errorText = (name: FieldName) => (errors[name] ? f.errors[errors[name]!] : undefined);
  const floated = (name: FieldName) => values[name] !== "";

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;

    // Trampa para bots: si el campo oculto tiene texto, fingimos éxito sin enviar nada
    if (honeypotRef.current?.value) {
      setStatus("success");
      return;
    }

    const found = validate(values);
    setErrors(found);
    const firstInvalid = ORDER.find((n) => found[n]);
    if (firstInvalid) {
      document.getElementById(`field-${firstInvalid}`)?.focus();
      return;
    }

    setStatus("sending");
    try {
      await submitLead({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
        company: values.company.trim(),
        service: values.service,
        message: values.message.trim(),
        lang,
        source: "landing-contacto",
        page: window.location.href,
        submittedAt: new Date().toISOString(),
      });
      setValues(EMPTY);
      setStatus("success");
    } catch (err) {
      console.error("Error al enviar el lead:", err);
      setStatus("error");
    }
  };

  const sending = status === "sending";
  const phoneHref = `https://wa.me/51963874211`;
  const mapQuery = encodeURIComponent(SITE.address ?? "");
  const linkClass = `underline decoration-[#0B1020]/40 underline-offset-4 transition-colors hover:decoration-[#0B1020] ${focusDark}`;
  const infoLabel = "font-sans text-[11px] font-bold tracking-[0.12em] text-[#0B1020]/70";
  const infoValue = "mt-1 font-display text-base font-bold sm:text-lg";

  return (
    <section
      ref={ref}
      id="contacto"
      className="relative scroll-mt-20 bg-[#00E1F7] pt-16 text-[#0B1020] lg:pt-20"
    >
      <style>{`
        @keyframes winno-pop { 0% { transform: scale(0); } 60% { transform: scale(1.25); } 100% { transform: scale(1); } }
        .winno-pop { animation: winno-pop .5s cubic-bezier(.3,.7,.3,1) both; }
        @media (prefers-reduced-motion: reduce) { .winno-pop { animation: none; } }
      `}</style>

      <div className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8 lg:pb-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-14 lg:gap-y-8">
          {/* Mensaje principal */}
          <div className="lg:col-span-5 lg:row-start-1">
            <Reveal inView={inView}>
              <p className="flex items-center gap-3 font-sans text-[11px] font-bold tracking-[0.2em]">
                <span aria-hidden className="block h-px w-10 bg-[#0B1020]" />
                {t.contact.eyebrow}
              </p>
            </Reveal>
            <Reveal inView={inView} delay={90}>
              <h2 className="mt-4 font-display text-3xl font-extrabold leading-[1.05] tracking-tight [text-wrap:balance] sm:text-4xl lg:text-5xl">
                {t.contact.title}
              </h2>
            </Reveal>
            <Reveal inView={inView} delay={180}>
              <p className="mt-4 max-w-sm font-sans text-base leading-relaxed">{t.contact.text}</p>
              <a
                href={phoneHref}
                className={`group mt-6 inline-flex items-center gap-2.5 rounded-full bg-[#0B1020] px-6 py-3 font-display text-sm font-bold text-white transition-colors duration-200 hover:bg-[#3267FD] ${focusDark}`}
              >
                {t.contact.cta}
                <ArrowRight
                  size={16}
                  strokeWidth={2.5}
                  aria-hidden
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </a>
            </Reveal>
          </div>

          {/* Formulario */}
          <Reveal
            inView={inView}
            delay={200}
            className="lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1"
          >
            <div className="rounded-3xl bg-white p-5 shadow-[6px_6px_0_0_#0B1020] sm:p-6 sm:shadow-[8px_8px_0_0_#0B1020]">
              {status === "success" ? (
                <div
                  ref={successRef}
                  tabIndex={-1}
                  role="status"
                  className="flex min-h-[340px] flex-col items-start justify-center outline-none"
                >
                  <span className="winno-pop flex h-12 w-12 items-center justify-center rounded-full bg-[#00E1F7]">
                    <Check size={26} strokeWidth={3} aria-hidden />
                  </span>
                  <h3 className="mt-5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                    {f.success.title}
                  </h3>
                  <p className="mt-2 max-w-sm font-sans text-base leading-relaxed text-[#0B1020]/70">
                    {f.success.text}
                  </p>
                  <button
                    type="button"
                    onClick={() => setStatus("idle")}
                    className={`mt-6 font-sans text-sm font-semibold text-[#3267FD] underline underline-offset-4 ${focusDark}`}
                  >
                    {f.success.again}
                  </button>
                </div>
              ) : (
                <form onSubmit={onSubmit} noValidate>
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="font-display text-lg font-extrabold tracking-tight sm:text-xl">
                      {f.heading}
                    </h3>
                    <span
                      aria-hidden
                      className="font-sans text-xs font-bold tabular-nums text-[#0B1020]/60"
                    >
                      {done}/{REQUIRED.length}
                    </span>
                  </div>
                  {/* Progreso del formulario */}
                  <div
                    role="progressbar"
                    aria-label={f.heading}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress}
                    className="mt-3 h-1 overflow-hidden rounded-full bg-[#EEF2FB]"
                  >
                    <div
                      style={{ width: `${progress}%` }}
                      className={`h-full rounded-full transition-all duration-500 ease-out motion-reduce:transition-none ${
                        complete ? "bg-[#00E1F7]" : "bg-[#3267FD]"
                      }`}
                    />
                  </div>

                  <div className="mt-5 grid gap-x-3 gap-y-3 sm:grid-cols-2">
                    <Field
                      name="firstName"
                      label={f.firstName}
                      error={errorText("firstName")}
                      floated={floated("firstName")}
                      ok={isOk("firstName")}
                    >
                      <input
                        {...control("firstName", "pr-9")}
                        type="text"
                        placeholder={f.placeholders.firstName}
                        autoComplete="given-name"
                        maxLength={120}
                      />
                    </Field>
                    <Field
                      name="lastName"
                      label={f.lastName}
                      error={errorText("lastName")}
                      floated={floated("lastName")}
                      ok={isOk("lastName")}
                    >
                      <input
                        {...control("lastName", "pr-9")}
                        type="text"
                        placeholder={f.placeholders.lastName}
                        autoComplete="family-name"
                        maxLength={120}
                      />
                    </Field>
                    <Field
                      name="phone"
                      label={f.phone}
                      error={errorText("phone")}
                      floated={floated("phone")}
                      ok={isOk("phone")}
                    >
                      <input
                        {...control("phone", "pr-9")}
                        type="tel"
                        inputMode="tel"
                        placeholder={f.placeholders.phone}
                        autoComplete="tel"
                        maxLength={20}
                      />
                    </Field>
                    <Field
                      name="email"
                      label={f.email}
                      error={errorText("email")}
                      floated={floated("email")}
                      ok={isOk("email")}
                    >
                      <input
                        {...control("email", "pr-9")}
                        type="email"
                        inputMode="email"
                        placeholder={f.placeholders.email}
                        autoComplete="email"
                        maxLength={120}
                      />
                    </Field>
                    <Field
                      className="sm:col-span-2"
                      name="company"
                      label={`${f.company} (${f.optional})`}
                      error={errorText("company")}
                      floated={floated("company")}
                      ok={isOk("company")}
                    >
                      <input
                        {...control("company", "pr-9")}
                        type="text"
                        placeholder={f.placeholders.company}
                        autoComplete="organization"
                        maxLength={120}
                      />
                    </Field>
                    <Field
                      className="sm:col-span-2"
                      name="service"
                      label={f.service}
                      error={errorText("service")}
                      floated={floated("service")}
                      trailing={
                        <ChevronDown
                          size={18}
                          aria-hidden
                          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#0B1020]"
                        />
                      }
                    >
                      <select
                        {...control(
                          "service",
                          `cursor-pointer appearance-none pr-10 ${values.service ? "" : "text-transparent"}`
                        )}
                      >
                        <option value="" disabled>
                          {f.placeholders.service}
                        </option>
                        {f.serviceOptions.map((o) => (
                          <option key={o.value} value={o.value} className="text-[#0B1020]">
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field
                      className="sm:col-span-2"
                      name="message"
                      label={f.message}
                      error={errorText("message")}
                      floated={floated("message")}
                      trailing={
                        <span
                          aria-hidden
                          className="pointer-events-none absolute bottom-2 right-3 font-sans text-[10px] tabular-nums text-[#0B1020]/40"
                        >
                          {values.message.length}/1000
                        </span>
                      }
                    >
                      <textarea
                        {...control("message", "resize-none pt-6")}
                        rows={3}
                        maxLength={1000}
                        placeholder={f.placeholders.message}
                      />
                    </Field>
                  </div>

                  {/* Campo trampa para bots (invisible para personas) */}
                  <input
                    ref={honeypotRef}
                    type="text"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden
                    className="absolute -left-[9999px] h-0 w-0 opacity-0"
                  />

                  {status === "error" && (
                    <p role="alert" className="mt-4 font-sans text-sm text-[#C62A2F]">
                      {f.errors.send}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={sending}
                    aria-busy={sending}
                    className={`group mt-5 flex w-full items-center justify-center gap-2.5 rounded-full py-3 font-display text-sm font-bold text-white transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-60 ${
                      complete ? "bg-[#0B1020] hover:bg-[#3267FD]" : "bg-[#3267FD] hover:bg-[#0B1020]"
                    } ${focusDark}`}
                  >
                    {sending ? f.sending : f.submit}
                    {sending ? (
                      <Loader2 size={16} aria-hidden className="animate-spin motion-reduce:animate-none" />
                    ) : (
                      <ArrowRight
                        size={16}
                        strokeWidth={2.5}
                        aria-hidden
                        className="transition-transform duration-200 group-hover:translate-x-1"
                      />
                    )}
                  </button>
                  <p className="mt-2.5 text-center font-sans text-[11px] leading-relaxed text-[#0B1020]/60">
                    {f.privacy}
                  </p>
                </form>
              )}
            </div>
          </Reveal>

          {/* Datos de contacto */}
          <Reveal inView={inView} delay={300} className="lg:col-span-5 lg:row-start-2">
            <dl className="border-t border-[#0B1020]/20 font-sans">
              <div className="border-b border-[#0B1020]/20 py-3">
                <dt className={infoLabel}>{f.infoEmail}</dt>
                <dd className={`${infoValue} break-all`}>
                  <a href={`mailto:${SITE.email}`} className={linkClass}>
                    {SITE.email}
                  </a>
                </dd>
              </div>

              {SITE.phone && (
                <div className="border-b border-[#0B1020]/20 py-3">
                  <dt className={infoLabel}>{f.infoPhone}</dt>
                  <dd className={infoValue}>
                    <a href={phoneHref} className={linkClass}>
                      {SITE.phone}
                    </a>
                  </dd>
                </div>
              )}

              {SITE.whatsapp && (
                <div className="border-b border-[#0B1020]/20 py-3">
                  <dt className={infoLabel}>WhatsApp</dt>
                  <dd className="mt-1 text-sm font-semibold">
                    <a
                      href={`https://wa.me/${SITE.whatsapp}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-2 ${linkClass}`}
                    >
                      <CornerDownRight size={16} aria-hidden />
                      {t.contact.whatsapp}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </Reveal>
        </div>
      </div>

      {/* Mapa a todo el ancho de la pantalla */}
      {SITE.address && (
        <div
          onClick={() => setMapActive(true)}
          onMouseLeave={() => setMapActive(false)}
          className="group relative h-64 w-full cursor-pointer overflow-hidden border-t-2 border-[#0B1020] bg-[#EEF2FB] sm:h-72 lg:h-80"
        >
          {/* Se activa al hacer clic, para no atrapar el scroll de la página */}
          <iframe
            title={`${f.infoAddress}: ${SITE.address}`}
            src={`https://www.google.com/maps?q=${mapQuery}&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
            className={`absolute inset-0 h-full w-full border-0 grayscale transition-[filter] duration-500 group-hover:grayscale-0 motion-reduce:transition-none ${
              mapActive ? "" : "pointer-events-none"
            }`}
          />

          {/* Tarjeta de dirección alineada con el contenido de la página */}
          <div className="pointer-events-none absolute inset-0">
            <div className="mx-auto flex h-full max-w-7xl items-end px-4 pb-5 sm:px-6 lg:px-8">
              <div className="pointer-events-auto flex max-w-sm items-start gap-3 rounded-2xl bg-white p-4 shadow-[6px_6px_0_0_#0B1020]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#00E1F7]">
                  <MapPin size={18} aria-hidden />
                </span>
                <div>
                  <p className="font-sans text-[11px] font-bold tracking-[0.12em] text-[#0B1020]/60">
                    {f.infoAddress}
                  </p>
                  <p className="mt-0.5 font-display text-sm font-bold leading-snug">{SITE.address}</p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2 inline-flex items-center gap-1.5 font-sans text-xs font-bold text-[#3267FD] underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1020]"
                  >
                    {t.contact.openMap}
                    <ArrowUpRight size={14} aria-hidden />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default Contact;