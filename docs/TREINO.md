# Treino (`/hevy`)

App de registro de treino, só para celular, dentro do Calori: mesmo login, mesmo banco, tabelas próprias.

## Instalar no iPhone
1. Abrir `https://calorii.vercel.app/hevy` no Safari.
2. Compartilhar → **Adicionar à Tela de Início**.
3. Abrir pelo ícone e entrar (o app instalado tem login separado do Safari).

## Como funciona
- Código: `app/hevy`, `components/treino`, `lib/treino`, `app/api/treino`, `actions/treino.ts`.
- Tabelas: `TrainingRoutine`, `TrainingWorkout`, `TrainingExercise` (exercícios e séries em JSON, ver `lib/treino/types.ts`).
- Sem sinal: o treino em andamento e a fila de envio ficam no `localStorage`; `public/hevy-sw.js` permite abrir o app offline.
- Kg e reps usam teclado próprio (nada de `<input>`); campos de texto têm 16px para o iOS não dar zoom.
- Carga de histórico: `node --env-file=.env scripts/importar-treinos.mjs <dados.json> <email>` (só insere).

## Coach API (somente leitura, mesma chave de `docs/COACH_API.md`)
| Rota | Retorno |
|---|---|
| `GET /api/coach/v1/workouts?limit=&offset=&since=AAAA-MM-DD` | treinos mais recentes |
| `GET /api/coach/v1/workouts/{id}` | um treino |
| `GET /api/coach/v1/routines` | `routines`, `absGroups` e `absGroupsProvisional` |
| `GET /api/coach/v1/exercises?q=supino&limit=` | histórico e e1RM por exercício |

## Abdômen do dia
No fim do treino escolhe-se um grupo (ou nenhum). Grupo = linha de `TrainingRoutine` com id `abs-...`, editado na aba Treinar. Os exercícios entram marcados com `abs` e nunca vão para a rotina. Sem grupo salvo, o app mostra sugestões provisórias copiadas do abdômen das rotinas.

## Limites conhecidos
- O aviso de fim de descanso só toca com o app aberto na tela (a tela fica acesa durante o treino). Com o iPhone no modo silencioso pode não sair som.
