# Peso (balança bluetooth → Calori)

Um script no PC de casa escuta a balança bluetooth e manda cada pesagem para o Calori. O histórico aparece em `/hevy` (Perfil → Peso), o coach lê pela Coach API e o peso do perfil (`BodyInfo.weight`, usado na dieta) acompanha a média da última semana.

## Contrato para o script da balança

```
POST https://calorii.vercel.app/api/scale/v1/weight
Authorization: Bearer <SCALE_API_KEY>
Content-Type: application/json

{ "kg": 79.4, "measuredAt": "2026-12-29T07:12:03-03:00" }
```

- `kg` (obrigatório): número em quilos. Se a balança mandar libras ou jin, converta antes.
- `measuredAt` (opcional, padrão = agora): ISO 8601 **com fuso** (`Z` ou `-03:00`), no máximo 30 dias atrás e 5 min no futuro. É a chave de idempotência: reenviar o mesmo instante não duplica.
- Mande **só a leitura estável final**, uma vez por pesagem. Leituras parciais (enquanto o número ainda sobe) não devem sair do script.

| Status | Significado | O que o script faz |
|---|---|---|
| 201 | gravou | tira da fila |
| 200 | `duplicate: true`, esse instante já estava lá | tira da fila |
| 422 | `accepted: false`: parece outra pessoa (`far_from_recent`) ou fora de 20–400 kg (`out_of_range`). Vem `referenceKg`, `diffKg`, `toleranceKg` | **não** tenta de novo; só registra no log |
| 400 | corpo inválido (`detail` diz o quê) | corrige o script; não repete |
| 401 | chave errada | avisa o dono |
| 415 | faltou `Content-Type: application/json` | corrige |
| rede / 5xx | falha temporária | guarda na fila local e tenta de novo depois, **com o mesmo `measuredAt`** |

`GET` na mesma URL (mesma chave) devolve `{ latest, rules }`: serve para testar a chave e a conexão sem gravar nada.

### Chave e configuração
- Chave: variável de ambiente de usuário `SCALE_API_KEY`; URL em `SCALE_API_URL`. Nunca vai para o código nem para o git.
- No servidor só existe o hash: `SCALE_API_KEY_SHA256` (Vercel). A chave só serve para gravar pesagens; a chave do coach (somente leitura) não funciona aqui e esta não funciona na Coach API.
- Trocar a chave: gerar outra, pôr o novo hash em `SCALE_API_KEY_SHA256` (aceita lista `novo,antigo` separada por vírgula) e fazer redeploy.

## Quando uma leitura é "outra pessoa"
Referência = mediana das 5 pesagens aceitas mais próximas no tempo (`lib/peso/rules.ts`). Tolerância = 2 kg no mesmo dia, +0,25 kg por dia sem pesagem, teto de 4 kg. Sem histórico usa o peso do perfil; sem nada, aceita.

Leitura recusada **não é guardada**. Se o peso mudou de verdade além da tolerância, registre uma pesagem manual em `/hevy` → Perfil → Peso → Registrar: manual sempre vale e passa a ser a nova referência.

## Onde aparece
- **App** (`/hevy`, Perfil): último peso, média de 7 dias e variação, gráfico de 60 dias, lista com deslizar para apagar, botão Registrar.
- **Coach API**: `GET /api/coach/v1/weight?days=60` (`current`, `avg7Kg`, `deltaVsPrevWeekKg`, `daily`, `entries`).
- **Calori**: o peso digitado na tela da dieta também entra no histórico.
- Tabela `WeightLog` (`source`: `scale`, `app`, `calori`; único por `userId + measuredAt`).
