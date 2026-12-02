# Limites oficiais (plano grátis) e custo previsto para este POC

Data de consulta: 2025-12-02. Fonte: documentação Cloudflare em developers.cloudflare.com.

## Cloudflare Workers (plano Free)

| Recurso | Limite diário / por invocação | Documentação |
|--------|-------------------------------|--------------|
| Pedidos (requests) | 100 000 / dia (reset 00:00 UTC) | [Workers limits — Daily requests](https://developers.cloudflare.com/workers/platform/limits/#daily-requests) |
| CPU por pedido HTTP | 10 ms | [Workers limits — CPU time](https://developers.cloudflare.com/workers/platform/limits/#cpu-time) |
| Memória por isolate | 128 MB | [Workers limits — Memory](https://developers.cloudflare.com/workers/platform/limits/#memory) |
| Subrequests por invocação | 50 | [Workers limits — Subrequests](https://developers.cloudflare.com/workers/platform/limits/#subrequests) |
| Workers na conta | 100 | [Workers limits — Number of Workers](https://developers.cloudflare.com/workers/platform/limits/#number-of-workers) |

Preços e cotas incluídas (Workers Free): [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/#workers) — 100 000 requests/dia sem cobrança de duração; 10 ms CPU por invocação no free.

## Cloudflare D1 (plano Free, bundled com Workers Free)

| Recurso | Limite | Documentação |
|--------|--------|--------------|
| Linhas lidas | 5 milhões / dia | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/#billing-metrics) |
| Linhas escritas | 100 000 / dia | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/#billing-metrics) |
| Armazenamento total (conta) | 5 GB | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/#billing-metrics) |
| Bases de dados | 10 | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/#billing-metrics) |

FAQ do free plan: [Will D1 always have a Free plan?](https://developers.cloudflare.com/d1/platform/pricing/#will-d1-always-have-a-free-plan) — sim, para prototipar.

## Custo previsto para este POC

**0 € / $0** enquanto o tráfego ficar dentro dos limites Free acima. Não é necessário Workers Paid ($5/mês) para testes de equipa modestos: sync de kickoff (poucas escritas por jogo, leituras a cada 4 s por cliente) e proxy de eventos com cache de 60–180 s no Worker reduzem chamadas à API-Football.

Estimativa grosseira por jogo com 5 utilizadores com sync ligado: dezenas de requests Worker/dia e centenas de linhas D1 lidas — muito abaixo dos tetos.

## API-Football (api-sports.io) — plano Free

| Recurso | Valor indicado | Fonte |
|--------|----------------|-------|
| Pedidos | 100 / dia | [API-Football pricing](https://www.api-football.com/pricing) |
| Endpoint eventos | `GET /fixtures/events?fixture={id}` (documentação v3) | [API-Football documentation](https://www.api-football.com/documentation-v3) |
| Cabeçalho de chave | `x-apisports-key` | [Authentication](https://www.api-football.com/documentation-v3#section/Authentication) |

**Época atual no plano free:** a página de pricing indica *"Free plans are limited in terms of available seasons"*. **NÃO VERIFICADO** no nosso lado se a época 2025/2026 está incluída sem conta e chave; confirmar no dashboard após registo.

**Campo `player.name` em cartões:** **NÃO VERIFICADO** sem chamada real; o código assume ausência possível e o script `omt-poc/worker/scripts/probe-events.mjs` serve para inspecionar um fixture com chave.

### Uso estimado da quota (100 req/dia) neste POC

| Chamada | Quando | Cache Worker |
|---------|--------|--------------|
| `fixtures?date=YYYY-MM-DD` | Resolver jogo por equipas (sem fixture id manual) | ~6 h por data |
| Resolução equipas→id | Repete a mesma data/equipas | ~12 h |
| `fixtures/events?fixture=` | Cartões por jogo | 60–180 s por fixture |

Vários analistas no mesmo jogo partilham o mesmo cache de eventos. Resolver por data custa **no máximo 1** pedido API por data UTC por período de cache, mesmo com muitos utilizadores no Worker.

### D1 extra (aliases de chave Xeatre)

| Operação | Linhas D1 (ordem de grandeza) |
|----------|-------------------------------|
| `GET /kickoff/{key}` com alias | +1 leitura `key_alias`, leitura `kickoff_sync` na chave destino |
| `PUT /alias/{key}` | 1 escrita `key_alias` |
| `DELETE /alias/{key}` | 1 escrita apagar alias |

Uso típico: uma linha de alias por feed backup por jogo. Continua dentro do free tier (100k escritas/dia) para equipas pequenas.