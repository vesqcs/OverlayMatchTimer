# OMT POC (não fazer merge na extensão principal)

POC isolado: sync de kickoff via Cloudflare Worker + D1, e alertas de cartão amarelo via proxy API-Football.

## O que está aqui

- `extension/` cópia da extensão com sync Worker e cartões (só POC).
- `worker/` Worker Cloudflare + migração D1 + testes.
- `lib/` lógica partilhada de extractors e matching de equipas (testes Node).
- `docs/LIMITS.md` limites oficiais Free (Workers + D1 + API-Football).

## Chaves de jogo (match_key)

| Site | Automático | Manual |
|------|------------|--------|
| **Examino** | `examino:<uuid>` a partir de `/play/dvr|vod/<id>/`. Metadata: equipas em `document.title` (`Home v Away`), kickoff em `?st=` (epoch ms). Não usar `showFixtureUuid` nem outras opções de UI do Examino. | Campo **Room id** no popup: `room:<texto>` em qualquer site, sobrepõe a chave automática (mesma sala nos 3 PCs). |
| **Xeatre** | `xeatre:<src-XXXX>:<wowzadvrplayliststart>` (main `src-0301`; backup `src-6903` no mesmo jogo com o mesmo wowza `20261202201500` → chaves diferentes). Usar **alias D1** no popup para ligar o backup ao main. | **Room id** ou alias. |
| **InPlay** | Nenhum (`/schedule` sem id). Só **Room id**. | Obrigatório para sync automático na mesma linha D1. |

### Xeatre: detalhes

1. O parâmetro `url=` é decodificado (pode estar duplamente encoded).
2. **Nunca** são lidos, guardados, enviados ou mostrados: `wUzz3Tsnehash`, `wUzz3Tsnestarttime`, `wUzz3Tsneendtime`, nem `wUzz3TsneCustomParameter` (CustomParameter=4815 repetiu-se em dois jogos distintos, logo **não** é id de jogo).
3. **Fallback** (se faltar `wowzadvrplayliststart`): `xeatre:<src>:<UTC-date>:w<N>` com janelas de **3 horas UTC** no dia (`w0`–`w7`). Usar Room id se o mesmo `src` voltar a ser reutilizado na mesma janela.
4. **Alias (Worker + D1 `key_alias`)**: no popup Customize, campo “Link this channel to another match key”. Ex.: `xeatre:src-6903:20261202201500` → `xeatre:src-0301:20261202201500`. Kickoff GET/PUT resolvem um salto. Prioridade: room manual > alias > auto.

Migração: `worker/migrations/0002_key_alias.sql` (após deploy remoto).

### Cartões amarelos (API-Football)

1. **Fixture id manual** no popup tem prioridade.
2. Sem id, o Worker resolve por equipas + data (`GET /fixtures?date=`, uma chamada por data UTC em cache 6 h no Worker) com matching de nomes (acentos, ex. Atlético).
3. Depois: eventos em cache 60–180 s por `fixtureId`.

## Deploy do Worker (Vasco)

1. Instalar dependências: `cd omt-poc/worker && npm install`
2. Criar base D1: `npx wrangler d1 create omt_poc_kickoff` e colar o `database_id` em `wrangler.toml`
3. Aplicar SQL: `npx wrangler d1 execute omt_poc_kickoff --remote --file=./migrations/0001_kickoff_sync.sql`
4. Secret API-Football: `npx wrangler secret put API_FOOTBALL_KEY`
5. Deploy: `npx wrangler deploy`
6. URL `*.workers.dev` → `poc-worker-host.js` e `manifest.json` `host_permissions`

## Testes (local)

```bash
cd omt-poc/worker && npm run d1:migrate:local && npm test
node omt-poc/extension/test/extractors.test.mjs
node omt-poc/extension/test/team-match.test.mjs
```

## Carregar extensão POC

Chrome/Edge → Carregar sem compactação → `omt-poc/extension`. Sync e cartões off por defeito.

## Probe API-Football

```bash
cd omt-poc/worker
API_FOOTBALL_KEY=xxx node scripts/probe-events.mjs <fixtureId>
```