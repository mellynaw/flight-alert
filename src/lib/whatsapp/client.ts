export async function sendWhatsAppMessage(phone: string, text: string): Promise<void> {
  const baseUrl = process.env.EVOLUTION_API_URL ?? "";
  const instance = process.env.EVOLUTION_INSTANCE ?? "";

  const res = await fetch(`${baseUrl}/message/sendText/${instance}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: process.env.EVOLUTION_API_KEY ?? "",
    },
    body: JSON.stringify({ number: phone.replace(/^\+/, ""), textMessage: { text } }),
    signal: AbortSignal.timeout(15_000),
  });

  // Sem o corpo da resposta: ele pode repetir o telefone, e isto vai para o log.
  if (!res.ok) throw new Error(`Evolution API respondeu ${res.status}`);
}
