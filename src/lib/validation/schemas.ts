import { z } from "zod";
import { isCalendarDate, toDateString, today } from "@/lib/dates";

const e164 = z
  .string()
  .regex(/^\+[1-9]\d{7,14}$/, "Número de telefone inválido. Use formato E.164, ex: +5511999990000");

export const RequestOtpSchema = z.object({
  phone: e164,
  consent: z.literal(true, "Você deve aceitar os termos para continuar"),
});

export const VerifyOtpSchema = z.object({
  phone: e164,
  code: z.string().length(6, "Código deve ter 6 dígitos").regex(/^\d{6}$/),
});

const iataCode = z
  .string()
  .length(3, "Código IATA deve ter 3 letras")
  .regex(/^[A-Z]{3}$/, "Código IATA deve ser em letras maiúsculas");

const calendarDate = z.string().refine(isCalendarDate, "Data inválida (use AAAA-MM-DD)");
const price = z
  .number()
  .positive("Preço deve ser positivo")
  .max(1_000_000, "Preço máximo acima do permitido");

export interface TravelPeriod {
  tripType: "ONE_WAY" | "ROUND_TRIP";
  outboundFrom: string;
  outboundTo: string;
  returnFrom?: string | null;
  returnTo?: string | null;
}

/** Devolve a mensagem de erro do período, ou null se ele estiver certo. */
export function travelPeriodError(p: TravelPeriod, now: Date = new Date()): string | null {
  if (p.outboundFrom > p.outboundTo) return "Na ida, a data final deve ser depois da inicial";
  if (p.outboundTo < toDateString(today(now))) return "O período de ida já passou";
  if (p.tripType === "ONE_WAY") return null;
  if (!p.returnFrom || !p.returnTo) return "Informe o período de volta";
  if (p.returnFrom > p.returnTo) return "Na volta, a data final deve ser depois da inicial";
  if (p.returnTo < p.outboundFrom) return "A volta não pode ser antes da ida";
  return null;
}

export const CreateRouteSchema = z
  .object({
    tripType: z.enum(["ONE_WAY", "ROUND_TRIP"]),
    originCode: iataCode,
    destinationCode: iataCode,
    priceThreshold: price,
    outboundFrom: calendarDate,
    outboundTo: calendarDate,
    returnFrom: calendarDate.optional(),
    returnTo: calendarDate.optional(),
  })
  .refine((d) => d.originCode !== d.destinationCode, {
    message: "Origem e destino devem ser diferentes",
    path: ["destinationCode"],
  })
  .superRefine((d, ctx) => {
    const message = travelPeriodError(d);
    if (message) ctx.addIssue({ code: "custom", message, path: ["outboundFrom"] });
  });

export const UpdateRouteSchema = z.object({
  priceThreshold: price.optional(),
  outboundFrom: calendarDate.optional(),
  outboundTo: calendarDate.optional(),
  returnFrom: calendarDate.optional(),
  returnTo: calendarDate.optional(),
});

export const UpdateRouteStatusSchema = z.object({
  status: z.enum(["ACTIVE", "PAUSED"]),
});

export const UpdateUserSchema = z.object({
  name: z.string().min(1).max(100).optional(),
});

export const DeleteUserSchema = z.object({
  confirm: z.literal(true),
});

export const AlertsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  routeId: z.string().optional(),
});
