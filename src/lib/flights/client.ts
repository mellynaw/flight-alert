export interface FlightResult {
  price: number;
  airline: string;
  departureDate: string;
  returnDate?: string;
  bookingLink: string;
}

export interface FlightSearch {
  originCode: string;
  destinationCode: string;
  outboundDate: string;
  returnDate?: string;
  currency?: string;
}

interface FlightOption {
  price?: number;
  flights?: Array<{ airline?: string }>;
}

/** Link de reserva: chega ao usuário, então nunca pode carregar a chave da API. */
function bookingLink(candidate: unknown, search: FlightSearch): string {
  if (typeof candidate === "string" && candidate.startsWith("https://www.google.")) {
    return candidate;
  }
  const text =
    `Flights from ${search.originCode} to ${search.destinationCode} on ${search.outboundDate}` +
    (search.returnDate ? ` through ${search.returnDate}` : "");
  return `https://www.google.com/travel/flights?${new URLSearchParams({ q: text })}`;
}

export async function searchFlights(search: FlightSearch): Promise<FlightResult | null> {
  const { originCode, destinationCode, outboundDate, returnDate, currency = "BRL" } = search;

  const query = new URLSearchParams({
    engine: "google_flights",
    api_key: process.env.SERPAPI_KEY ?? "",
    departure_id: originCode,
    arrival_id: destinationCode,
    outbound_date: outboundDate,
    currency,
    hl: "pt",
    gl: "br",
    type: returnDate ? "1" : "2",
  });
  if (returnDate) query.set("return_date", returnDate);

  let data;
  try {
    const res = await fetch(`https://serpapi.com/search?${query}`, {
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      console.error(`[flights] SerpApi respondeu ${res.status}`);
      return null;
    }
    data = await res.json();
  } catch (err) {
    // Só o nome do erro: a URL contém a chave da API.
    console.error("[flights] Falha na SerpApi:", err instanceof Error ? err.name : "desconhecida");
    return null;
  }

  // "Melhores voos" do Google equilibra preço e duração; o mais barato pode
  // estar na outra lista.
  const options: FlightOption[] = [...(data?.best_flights ?? []), ...(data?.other_flights ?? [])];
  let cheapest: (FlightOption & { price: number }) | null = null;
  for (const option of options) {
    if (typeof option.price !== "number") continue;
    if (!cheapest || option.price < cheapest.price) cheapest = { ...option, price: option.price };
  }
  if (!cheapest) return null;

  return {
    price: cheapest.price,
    airline: cheapest.flights?.[0]?.airline ?? "Companhia não informada",
    departureDate: outboundDate,
    returnDate,
    bookingLink: bookingLink(data?.search_metadata?.google_flights_url, search),
  };
}
