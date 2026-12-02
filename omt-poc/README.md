# OMT POC (não fazer merge na extensão principal)

POC isolado: sync de kickoff via Cloudflare Worker + D1, e alertas de cartão amarelo via proxy API-Football.

## O que está aqui

- `extension/` cópia da extensão com sync Worker e cartões (só POC).
- `worker/` Worker Cloudflare + migração D1 + testes.
- `docs/LIMITS.md` limites oficiais Free (Workers + D1 + API-Football).

## Deploy do Worker (Vasco)

1. Instalar dependências: `cd omt-poc/worker && npm install`
2. Criar base D1: `npx wrangler d1 create omt_poc_kickoff` e colar o `database_id` em `wrangler.toml` (substituir `REPLACE_WITH_D1_DATABASE_ID`).
3. Aplicar SQL: `npx wrangler d1 execute omt_poc_kickoff --remote --file=./migrations/0001_kickoff_sync.sql`
4. Secret API-Football: `npx wrangler secret put API_FOOTBALL_KEY`
5. Deploy: `npx wrangler deploy`
6. Copiar o URL `*.workers.dev` para `omt-poc/extension/poc-worker-host.js` (`OMT_POC_WORKER_BASE`) e para `manifest.json` em `host_permissions`.

## Testes (local)

```bash
cd omt-poc/worker
npm run d1:migrate:local
npm test
```

Testes da extensão POC (match key):

```bash
node omt-poc/extension/test/match-key.test.mjs
```

## Carregar extensão POC

Chrome/Edge → Extensões → Carregar sem compactação → pasta `omt-poc/extension`.

Sync e cartões ficam desligados por defeito no popup (Customize).

## Probe API-Football

Com chave grátis:

```bash
cd omt-poc/worker
API_FOOTBALL_KEY=xxx node scripts/probe-events.mjs <fixtureId>
```