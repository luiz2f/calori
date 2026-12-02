# Coach API v1 (somente leitura)

API mínima para um coach de IA externo ler as dietas de **um único usuário**.

- **Somente leitura** (só `GET`). Nada escreve no banco.
- **Um usuário**: uma secret key -> um `userId` fixo (env var). O `userId` nunca vem da requisição.
- **Sem migration**: nenhuma tabela nova; a chave vive só na Vercel (como hash).
- Código: `app/api/coach/v1/**/route.ts` + `lib/coach-api/{auth,queries,serialize}.ts`.
- Testes: `npm test` (Jest, Prisma mockado, sem banco).

## Endpoints

Base: `https://<seu-dominio>/api/coach/v1`

| Método | Rota | Retorno |
|---|---|---|
| GET | `/diets` | Lista resumida: `id`, `name`, `archived`, `createdAt`, `updatedAt`, `mealCount` (ordem `updatedAt desc`) |
| GET | `/diets/current` | Dieta "atual" completa (ver regra abaixo) + `selection: "most_recently_updated"` |
| GET | `/diets/{id}` | Mesma forma para uma dieta específica. 404 se não existir **ou não for do usuário** |
| GET | `/foods?q=&limit=&offset=` | Alimentos da base (`userFood=false`) + alimentos do usuário, com unidades. `q` = busca no nome (case-insensitive), `limit` 1–500 (padrão 100) |
| GET | `/body` | `BodyInfo` atual: `weight`, `height`, `bodyfat`, `updatedAt` |

Respostas de erro (corpo genérico, sempre `Cache-Control: no-store`):
`401 {"error":"unauthorized"}`, `404 {"error":"not_found"}`, `500 {"error":"internal_error"}`.

### Regra da "dieta atual"

Mesma regra do app (`getUserDiets` + `app/(authenticated)/layout.tsx`): **primeira dieta não arquivada por `updatedAt desc`**, ou seja, a editada mais recentemente.
Editar uma dieta antiga muda qual é a "atual". Uma marcação explícita (`Diet.active`) fica para a v2, pois exige migration.

### Cálculo de macros

Reaproveita `utils/calculateMacros.ts` do app:

```
gramas = food.<macro> × quantity × unitMultiplier
kcal   = round((carb + prot) × 4 + fat × 9)
```

- `carb`/`prot`/`fat`/`kcal` saem **inteiros**, como na tela do app. `satFat` e `fiber` (que o app não calcula) usam a mesma fórmula com 1 casa decimal.
- `food.carb/protein/fat/satFat/fiber` são valores **por porção de referência** (`unitMultiplier = 1`; normalmente 100 g, com `g` = 0.01).
- **Variações** (`mealList` no banco) são **alternativas** de uma refeição (opção 1, opção 2...), não se somam.
  - `meal.totals` = 1ª variação (é a que o app usa no total do dia); `meal.kcalRange` = min/max entre variações.
  - `diet.totals.default` = soma da 1ª variação de cada refeição, **igual ao total do app** (soma dos macros arredondados e kcal recalculada a partir deles, por isso pode diferir alguns kcal da soma das kcal das refeições).
  - `diet.totals.min` / `max` = escolhendo a variação mais leve / mais pesada de cada refeição.
- A kcal ignora fibra e álcool: trate como estimativa (±5–10%).

### Exemplo: `GET /diets/current` (dados fictícios dos testes)

```json
{
  "diet": {
    "id": "diet_1",
    "name": "Dieta Exemplo",
    "archived": false,
    "createdAt": "2026-11-01T10:00:00.000Z",
    "updatedAt": "2026-11-20T12:00:00.000Z",
    "meals": [
      {
        "id": "meal_almoco",
        "name": "Almoço",
        "time": "12:30",
        "variations": [
          {
            "id": "var_alm_1",
            "name": "Arroz + Frango",
            "index": 0,
            "items": [
              {
                "id": "it_3",
                "food": { "id": "food_arroz", "name": "Arroz Branco Cozido", "carb": 28.1, "protein": 2.5, "fat": 0.2, "satFat": 0.1, "fiber": 1.6 },
                "quantity": 150,
                "unit": "g",
                "unitId": "un_g_food_arroz",
                "unitMultiplier": 0.01,
                "totals": { "carb": 42, "prot": 4, "fat": 0, "kcal": 186, "satFat": 0.2, "fiber": 2.4 }
              },
              {
                "id": "it_4",
                "food": { "id": "food_frango", "name": "Peito de Frango Grelhado", "carb": 0, "protein": 32, "fat": 2.5, "satFat": 0.7, "fiber": 0 },
                "quantity": 120,
                "unit": "g",
                "unitId": "un_g_food_frango",
                "unitMultiplier": 0.01,
                "totals": { "carb": 0, "prot": 38, "fat": 3, "kcal": 181, "satFat": 0.8, "fiber": 0 }
              }
            ],
            "totals": { "carb": 42, "prot": 42, "fat": 3, "kcal": 367, "satFat": 1, "fiber": 2.4 }
          },
          {
            "id": "var_alm_2",
            "name": "Só frango",
            "index": 1,
            "items": [ "…" ],
            "totals": { "carb": 0, "prot": 64, "fat": 5, "kcal": 301, "satFat": 1.4, "fiber": 0 }
          }
        ],
        "totals": { "carb": 42, "prot": 42, "fat": 3, "kcal": 367, "satFat": 1, "fiber": 2.4 },
        "kcalRange": { "min": 301, "max": 367 }
      }
    ],
    "totals": {
      "default": { "carb": 42, "prot": 42, "fat": 3, "kcal": 363 },
      "min": { "carb": 0, "prot": 64, "fat": 5, "kcal": 301 },
      "max": { "carb": 42, "prot": 42, "fat": 3, "kcal": 363 }
    },
    "formula": "grams = food.<macro> * quantity * unitMultiplier; kcal = round((carb + prot) * 4 + fat * 9)"
  },
  "selection": "most_recently_updated"
}
```

### Exemplo: `GET /foods?q=frango`

```json
{
  "items": [
    {
      "id": "food_frango",
      "name": "Peito de Frango Grelhado",
      "source": "base",
      "carb": 0, "protein": 32, "fat": 2.5, "satFat": 0.7, "fiber": 0,
      "kcalRef": 151,
      "units": [
        { "id": "un_g_food_frango", "un": "g", "unitMultiplier": 0.01 },
        { "id": "un_file", "un": "filé", "unitMultiplier": 1.2 }
      ]
    }
  ],
  "total": 1, "limit": 100, "offset": 0, "nextOffset": null
}
```

`source` = `"base"` (`userFood=false`) ou `"user"` (alimento criado pelo próprio usuário).
Em alimentos do usuário, `satFat` e `fiber` costumam ser 0 (o app não pede esses campos).

### Exemplo: `GET /body`

```json
{ "weight": 80, "height": 0, "bodyfat": 0, "updatedAt": "2026-11-15T08:00:00.000Z",
  "note": "Registro único, sem histórico. 0 significa \"não informado\"." }
```

Não há histórico de peso: o app sobrescreve o registro. 404 se o usuário nunca informou peso.

## Autenticação

Header: `Authorization: Bearer <chave>`.

O servidor calcula `sha256(<chave>)` e compara (com `crypto.timingSafeEqual`) contra os hashes de `COACH_API_KEY_SHA256`.
Se bater, a requisição age como `COACH_API_USER_ID`. Faltando qualquer env var, **tudo** responde 401 (falha fechada).

### Gerar uma chave e o hash

```bash
# 1. gerar a chave (guarde no coach / gerenciador de senhas; não commitar)
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"

# 2. gerar o SHA-256 em hex (é isto que vai para a Vercel)
node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" "<CHAVE>"
# ou: printf '%s' '<CHAVE>' | sha256sum
```

Atenção: use `printf '%s'` (sem quebra de linha) se for usar `sha256sum`; `echo` adiciona `\n` e muda o hash.

### Env vars (Vercel -> Project -> Settings -> Environment Variables, ambiente Production)

| Nome | Valor |
|---|---|
| `COACH_API_KEY_SHA256` | hash hex da chave. Para rotação, lista separada por vírgula: `hashNovo,hashAntigo` |
| `COACH_API_USER_ID` | `id` do seu `User` (cuid). Dá para ver no Supabase: `SELECT id FROM "User" WHERE email = '…';` |

Depois de alterar env vars, faça um **redeploy** para elas valerem.

## Exemplos com curl

```bash
export CALORI_KEY='<CHAVE>'
BASE=https://<seu-dominio>/api/coach/v1

curl -s -H "Authorization: Bearer $CALORI_KEY" $BASE/diets
curl -s -H "Authorization: Bearer $CALORI_KEY" $BASE/diets/current
curl -s -H "Authorization: Bearer $CALORI_KEY" $BASE/diets/<dietId>
curl -s -H "Authorization: Bearer $CALORI_KEY" "$BASE/foods?q=frango&limit=20"
curl -s -H "Authorization: Bearer $CALORI_KEY" $BASE/body
```

## Segurança

- **Read-only, single user.** Não há rota de escrita; todas as queries filtram pelo `userId` da env, incluindo `Diet.userId` em `/diets/{id}` (dieta de outro usuário = 404).
- **Select explícito** no Prisma: nunca retorna e-mail, hash de senha, tokens ou dados de outros usuários (só alimentos da base, que são compartilhados).
- **Rotação:** gere chave nova -> adicione o hash na lista (`novo,antigo`) -> redeploy -> troque no coach -> remova o hash antigo -> redeploy.
- **Revogar:** remova o hash de `COACH_API_KEY_SHA256` (ou apague a variável) e faça redeploy. Sem a variável, a API inteira responde 401.
- A chave nunca é logada; erros internos logam só a rota e a mensagem do erro, e respondem 500 genérico.
- `Cache-Control: no-store`, `dynamic = 'force-dynamic'`, `runtime = 'nodejs'`. Sem CORS (uso servidor a servidor).
- `middleware.ts` não foi alterado: o matcher já exclui `/api/*`, então o redirect de sessão do NextAuth não afeta estas rotas (e nenhuma outra rota foi aberta). Cada handler faz a própria autenticação.
- **Rate limit (recomendado):** não há contador em memória (não é confiável em serverless). Crie uma regra no **Vercel Firewall** para `/api/coach/v1/*`, ex.: 60 req/min por IP, ação "rate limit"/"deny".
- Lembre que `.env` local aponta para produção: **não** rode `npm run dev` contra ele para testar esta API. Use um banco de dev ou teste direto no preview/produção com curl.

## Fora da v1 (ideias para v2)

- Marcação explícita de dieta ativa (`Diet.active`) — exige migration.
- Histórico de peso (`WeightLog`) e escrita de peso (`PUT /body/weight`) atrás de escopo separado.
- Múltiplas chaves/usuários via tabela `ApiKey` (depois de resolver o drift de migrations).
