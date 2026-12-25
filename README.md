# Flight Alert

Você escolhe a rota, o período e quanto aceita pagar. Quando a passagem cai para esse preço, chega um WhatsApp com o link.

## Demonstração

**No ar:** https://flight-alert-three.vercel.app

A página `/demo` funciona sem login, sem banco e sem chave nenhuma. Os preços são inventados; a escolha das datas e a decisão de avisar são as mesmas funções que o robô usa.

```bash
npm install
npm run dev    # http://localhost:3000/demo
```

Para publicar só a demonstração, faça o build com `NEXT_PUBLIC_DEMO_ONLY=1`: todos os endereços passam a levar a `/demo`, e o login some. O `vercel.json` já faz isso.

## Como funciona

```text
pessoa → site (Next.js) → PostgreSQL ⇄ robô (a cada 3 h) ⇄ Google Flights (SerpApi)
   ↑                                        │
   └────────── WhatsApp (Evolution API) ────┘
```

1. A pessoa entra com o número do WhatsApp e um código de 6 dígitos. Não há senha.
2. Cadastra origem, destino, período e preço máximo.
3. O robô consulta os preços e avisa quando algum cabe no limite.

## Decisões

- **Até 7 datas por rodada.** Cada data é uma consulta paga. As datas mudam a cada rodada, então o período inteiro acaba coberto (30 dias em 5 rodadas).
- **Sem mensagem repetida.** Durante 3 dias, só um preço menor que o já avisado gera novo alerta.
- **`node-cron` em vez de fila com Redis.** Para poucas rotas, seria mais uma peça para cuidar.
- **Acesso por convite.** Só entram os números em `ALLOWED_PHONES`. Vazio bloqueia todos.

A especificação e o plano originais, feitos com [spec-kit](https://github.com/github/spec-kit), estão em `specs/`.

## Rodar

Você precisa de uma chave da [SerpApi](https://serpapi.com) e de uma instância da [Evolution API](https://github.com/EvolutionAPI/evolution-api).

```bash
cp .env.example .env    # preencha as chaves e o AUTH_SECRET
```

Com Docker:

```bash
docker compose up --build    # http://localhost:3000
```

Dentro do Docker, `localhost` é o próprio container. Se a Evolution API roda na sua máquina, use `http://host.docker.internal:8080` em `EVOLUTION_API_URL`.

Sem Docker (Node 20.9 ou mais novo e um PostgreSQL):

```bash
npm install
npx prisma migrate deploy
npm run dev           # site
npm run worker:dev    # robô, em outro terminal
```

O robô faz uma rodada assim que inicia, e isso consome consultas da SerpApi.

## Variáveis de ambiente

| Variável | Para que serve |
|---|---|
| `DATABASE_URL` | Conexão com o PostgreSQL |
| `AUTH_SECRET` | Assina as sessões. Mínimo de 32 caracteres: `openssl rand -base64 32` |
| `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCE` | Envio pelo WhatsApp |
| `SERPAPI_KEY` | Consulta de preços |
| `ALLOWED_PHONES` | Números convidados, separados por vírgula, como `+5511999990000` |
| `WORKER_CRON_SCHEDULE` | Agenda do robô. Padrão: `0 */3 * * *` |
| `FREE_TIER_ROUTE_LIMIT` | Rotas por pessoa no plano gratuito. Padrão: `2` |

## Testes

```bash
npm test
npm run typecheck
```

O teste de integração sobe um PostgreSQL embutido, aplica as migrações e percorre login, rota, alerta e isolamento entre contas. Nenhum teste chama a SerpApi ou o WhatsApp.

## Estado atual

_Atualizado em 2026-12-25_

- **Pronto:** demonstração, login, rotas, alertas, gráfico de preços, exclusão de conta e robô.
- **Limites conhecidos:** a busca exige o código do aeroporto (GRU, LIS); o upgrade de plano é manual.
- **Próximos passos:** busca por cidade.
