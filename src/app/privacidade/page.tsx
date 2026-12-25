import Link from "next/link";

export const metadata = { title: "Privacidade | Flight Alert" };

export default function PrivacyPage() {
  return (
    <main className="max-w-lg mx-auto px-4 py-10 space-y-6 text-gray-700">
      <h1 className="text-2xl font-bold text-gray-900">Privacidade</h1>
      <section className="space-y-2">
        <h2 className="font-semibold text-gray-900">O que guardamos</h2>
        <p>Seu número de WhatsApp, o nome que você informar, suas rotas, os preços encontrados e os alertas enviados. O código de acesso é guardado de forma embaralhada, não em texto.</p>
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold text-gray-900">Para que serve</h2>
        <p>Só para entrar na sua conta, consultar preços e avisar você.</p>
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold text-gray-900">Quem recebe</h2>
        <p>A consulta de preços passa pela SerpApi, que recebe apenas aeroportos e datas. As mensagens passam pela Evolution API e pelo WhatsApp, que recebem seu número e o texto do alerta.</p>
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold text-gray-900">Como apagar</h2>
        <p>Em Conta, escolha “Excluir minha conta”. Isso remove seu cadastro, suas rotas e todo o histórico deste app.</p>
      </section>
      <Link href="/login" className="inline-block text-blue-600 underline">Voltar</Link>
    </main>
  );
}
