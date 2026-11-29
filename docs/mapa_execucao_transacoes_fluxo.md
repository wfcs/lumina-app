# Mapa de execução — Transações (triagem + regras), Fluxo de Caixa e exibição de valores

Data: 28/11/2026 · Status: **aprovado e implementado (fases A–D); migração 20261129120000 pendente de aplicação no Supabase** · Preview: `docs/preview/preview_transacoes_fluxo.html`

## 0. O que entendi da necessidade

| # | Pedido | Problema real por trás | Como resolvo |
|---|---|---|---|
| 1 | Filtrar transações "sem categoria" | Não dá para saber para onde o dinheiro vai enquanto houver lançamento sem categoria. Hoje isso fica **escondido**: quando a transação não tem categoria sua, a tela mostra a categoria bruta da Pluggy (ex.: "Transferências"), então parece categorizada. | Filtro "Sem categoria" = `category_id` nulo. Modo triagem com contador, valor sem destino e % categorizado. A categoria da Pluggy aparece como **sugestão** (1 clique para aceitar). |
| 2 | Criar regra ao alterar uma transação | Recategorizar o mesmo Pix para a mesma pessoa todo mês é retrabalho. | Ao trocar a categoria, aparece "Criar regra?" em forma de frase: *Sempre que [Pix] for [para] [Maria S.] → [Moradia]*. Mostra quantas transações passadas casam e deixa aplicar nelas. Tela "Regras" para listar, pausar, editar e apagar. |
| 3 | Fluxo de Caixa mais rico | Tela mostra só entrada × saída e um mosaico; não aponta padrões. | Bloco de KPIs, top 10 categorias, top 10 pessoas/estabelecimentos, top 10 transações, cartões de padrão e mapa de calor dia × semana. |
| 3b | Corrigir as caixinhas | No mosaico "Para onde foi o dinheiro" o valor corta (ex.: "R$ 19.696,1"). | Largura mínima, nome em até 2 linhas, valor no formato do usuário e valor completo no `title` (passar o mouse). |
| 4 | Valor completo ou abreviado | R$ 41.921,97 pesa a leitura em listas e cartões. | Preferência no Perfil → "Exibição de valores": **Completo** (R$ 41.921,97) ou **Abreviado** (R$ 41,9 mil). Vale para o app inteiro via componente `Money`. |

## 1. Decisões para o Felipe (preciso da resposta antes de codar)

1. **Formato abreviado:** `R$ 41,9 mil` (padrão pt-BR, recomendado) ou `R$ 41,9K`?
2. **Como a regra reconhece a pessoa do Pix:** hoje o sync **descarta** o recebedor/pagador do Pix (`paymentData` da Pluggy); só a descrição fica. Recomendo:
   (a) passar a gravar o nome do recebedor/pagador (documento mascarado, R-SEG-02) a partir do próximo sync; e
   (b) a regra casar por "recebedor = X" quando houver, senão por "descrição contém X".
   Limitação: as transações antigas só casam pela descrição.
3. **Regra aplicada ao passado:** por padrão, só às transações **sem categoria** e às futuras. Sobrescrever as que você já categorizou à mão fica desligado (opção explícita).
4. **Transferências entre contas próprias** (Nubank ↔ Itaú) inflam entradas e saídas e lideram o top de gastos. Quer que o Fluxo de Caixa as exclua por padrão? Isso muda os totais — pergunto porque sai do escopo do pedido.

## 2. Fases de execução (ordem e dependências)

| Fase | Entrega | Arquivos principais | Banco | Teste (vitest) |
|---|---|---|---|---|
| A | Formatação de valores | `src/lib/format.ts` (`money(v, mode)`), `src/lib/store.ts` (preferência persistida), `src/components/ui/money.tsx`, `src/app/profile/page.tsx` (card Preferências) | `user_settings.amount_format text default 'full' check in ('full','compact')` | arredondamento: 41.921,97 → "41,9 mil"; 999,99 fica completo; 1.250.000 → "1,25 mi"; negativo e sinal |
| B | Filtro "Sem categoria" + triagem | `transactions-real.tsx` (filtro, banner, sugestão), `cat-resolve.ts` (`isUncategorized`) | — | contagem e soma dos sem categoria; sugestão = categoria Pluggy traduzida |
| C | Regras | `src/lib/rules.ts` (motor puro: casar condição → ação), `src/server/apply-rules.ts` (roda no sync e no `autocategorize`), `transactions/actions.ts` (`createRule`, `previewRule`), UI: painel "Criar regra?" + `/transactions/rules` | usa `rules` (já existe); migração: `transactions.counterparty_name text`, `counterparty_doc_masked text`; sync grava `paymentData` | prioridade; regra pausada não roda; não sobrescreve manual; "contém" sem acento/maiúscula; contagem do preview |
| D | Fluxo de Caixa enriquecido | `cashflow-real.tsx` dividido em `cashflow/sections/*.tsx` (arquivos < 500 linhas), `src/lib/cashflow-stats.ts` (cálculos puros) | — | cada métrica abaixo com caso de teste |
| E | Verificação | Playwright (temas, filtro, regra ponta a ponta com conta de teste se houver), navegador embutido, tsc + vitest | aplicar migrações no Supabase (você confirma) | — |

Ordem: A → B → C → D → E. A primeiro porque todas as telas novas já nascem usando o formato escolhido.

## 3. Memória de cálculo — métricas do Fluxo de Caixa

Base: tabela `transactions` do usuário, período = 6 meses até o mês atual (mesmo filtro já usado na tela; mês atual é parcial). Filtros: sem `ignored = true`; transferências internas conforme decisão 4.

| Métrica | Significado | Fórmula | Limitação |
|---|---|---|---|
| Entradas | Dinheiro que entrou | Σ `amount` onde `amount > 0` | inclui transferências recebidas de contas próprias (decisão 4) |
| Saídas | Dinheiro que saiu | Σ \|`amount`\| onde `amount < 0` | idem; pagamento de fatura conta como saída da conta corrente |
| Resultado | Sobra (ou falta) do período | Entradas − Saídas | mês atual parcial puxa para baixo |
| Taxa de poupança | Quanto da renda sobrou | Resultado ÷ Entradas | negativa quando gasto > renda |
| Gasto médio por dia | Ritmo diário de gasto | Saídas ÷ nº de dias corridos do período | dias do mês atual contam só até hoje |
| Top 10 categorias | Onde concentra o gasto | Σ saídas agrupadas pela categoria-mãe; % = categoria ÷ Saídas | "sem categoria" aparece como linha própria — é o incentivo para categorizar |
| Top 10 pessoas/estabelecimentos | Para quem vai o dinheiro | Σ saídas agrupadas por recebedor (se gravado) senão descrição normalizada (sem datas, números e prefixos "PIX TRANSF", "COMPRA CARTAO") | normalização por texto pode juntar/separar errado; melhora com o recebedor gravado |
| Top 10 transações | Maiores saídas isoladas | ordenar saídas por \|`amount`\| desc | parcelas de cartão contam separadas |
| Padrão: fim de semana | Peso do sábado+domingo | Σ saídas sáb+dom ÷ Saídas | data é a do lançamento, não a da compra |
| Padrão: categoria que mais subiu | Desvio do mês atual | gasto da categoria no mês ÷ média dos 3 meses anteriores − 1 (só se média ≥ R$ 100) | mês parcial: comparo proporcional aos dias (gasto ÷ dias decorridos × dias do mês) e aviso "projeção" |
| Padrão: recorrentes | Assinaturas/contas fixas | mesmo recebedor com valor ±5% em ≥ 3 meses seguidos | heurística; confirma na tela Recorrentes |
| Mapa de calor | Quando o dinheiro sai | Σ saídas por (dia da semana × semana do mês) | concentração em dia 5/10 reflete boletos, não comportamento |

## 4. Fora do escopo (não farei sem perguntar)
- Regras com ação "ignorar" e "tags" (a tabela já suporta; a UI fica para depois).
- Orçamento por categoria e alertas.
- Alterar o relatório do Power BI do projeto Financeiro.
