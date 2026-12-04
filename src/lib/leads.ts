export interface LeadPayload {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  company: string;
  service: string;
  message: string;
  lang: 'es' | 'en';
  source: string;
  page: string;
  submittedAt: string;
}

/**
 * Dónde se guardan los leads: define VITE_LEADS_ENDPOINT en tu archivo .env
 * (por ejemplo, un webhook de Make / n8n / Zapier, Formspree, una función
 * de Supabase o tu propio backend). Recibe un POST con el JSON de LeadPayload.
 */
const ENDPOINT = import.meta.env.VITE_LEADS_ENDPOINT as string | undefined;

export async function submitLead(lead: LeadPayload): Promise<void> {
  if (!ENDPOINT) {
    if (import.meta.env.DEV) {
      console.info('[leads] Modo desarrollo:', lead);
      return;
    }

    throw new Error('VITE_LEADS_ENDPOINT no está configurado');
  }

  let res: Response;

  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(lead),
    });
  } catch {
    throw new Error('No se pudo conectar con el servicio de registro.');
  }

  if (!res.ok) {
    throw new Error(`No se pudo guardar el lead (HTTP ${res.status})`);
  }
}