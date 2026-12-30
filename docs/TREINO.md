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
| `GET /api/coach/v1/weight?days=60` | pesagens, média por dia e tendência (ver `docs/PESO.md`) |

## Peso
Perfil mostra o histórico de peso (balança bluetooth + manual); ver `docs/PESO.md`.

## Abdômen do dia
No fim do treino escolhe-se um grupo (ou nenhum). Grupo = linha de `TrainingRoutine` com id `abs-...`, editado na aba Treinar. Os exercícios entram marcados com `abs` e nunca vão para a rotina. Sem grupo salvo, o app mostra sugestões provisórias copiadas do abdômen das rotinas.

## Limites conhecidos
- O apito dentro do app só toca com ele na tela. No modo silencioso pode não sair som.

## Aviso de fim de descanso (Web Push)
- Ativar em **Perfil**, no app instalado na tela de início (iOS 16.4+). Aba do Safari/Chrome não recebe.
- `app/api/treino/aviso` guarda a inscrição (`TrainingPush`) e espera o descanso na própria função (`after`, `maxDuration = 300`, que exige `"fluid": true` no `vercel.json`); por isso vale até 4:50.
- O app cancela/remarca ao pular, ajustar, concluir ou zerar com ele na tela. Chaves VAPID derivadas do `AUTH_SECRET` (trocar o segredo = ativar de novo).
- O iOS não permite notificação invisível nem só vibração: no modo silencioso ela vibra e mostra o banner. Foco/Não Perturbe pode segurar.
- Uso no plano grátis da Vercel: cada descanso de 150 s gasta cerca de 0,08 das 360 GB-h/mês.
