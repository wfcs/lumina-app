# Redesign "Livro-caixa editorial" — verificação (R6)

Data: 30/11/2026

| Item | Como verifiquei | Resultado |
|---|---|---|
| Testes unitários | `npx vitest run` | 115/115 verdes |
| Tipos | `npx tsc --noEmit` | sem erros |
| Build de produção | `next build` | concluído sem erros |
| Números inalterados | Visão Geral de nov/2026 × SQL no Supabase (mesmas regras: sem pagamento de fatura e sem transferência entre contas) | Entradas R$ 12.040,74 · Saídas R$ 18.382,28 · 158 lançamentos — **iguais ao centavo** |
| Fluxo de Caixa | tela × SQL (sessão anterior, mesma regra) | só apresentação mudou; cálculos em `src/lib/cashflow-stats.ts` intocados |
| Temas | navegador embutido, claro e escuro | conferido |
| Celular (375 px) | navegador embutido | conferido |
| Reduzir movimento | regras `prefers-reduced-motion` em `globals.css` | deslocamento e blur removidos; só opacidade |

## O que mudou de apresentação (sem mudar valor)
- Rankings do Fluxo de Caixa mostram o valor gasto sem sinal de menos (o título já diz "gasto"), igual à Visão Geral.
- Visão Geral: o cartão "Insight" saiu — repetia a 1ª linha de "Para onde foi".
- Efeitos removidos: aurora WebGL do login (`SoftAurora.tsx` apagado), brilho infinito, borda girando, luz seguindo o mouse, contagem dos números, cascata nas listas, entrada de todo cartão.

## Fora do escopo (não feito)
- Telas de demonstração sem conexão (`*-mock.tsx`) e telas de conexão/onboarding/upgrade só herdaram tokens e tipografia; não foram redesenhadas peça a peça.
