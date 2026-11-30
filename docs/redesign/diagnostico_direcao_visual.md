# Lumina — diagnóstico visual e direção premium

Data: 30/11/2026 · Status: **aprovado e implementado (R1–R5); verificação R6 em `docs/redesign/verificacao.md`**
Preview (12 telas + login, navegável pelo menu): `docs/preview/preview_redesign.html` · Referência de motion: repositório `emilkowalski/skills`
(emil-design-eng, choreograph, find-animation-opportunities, review-animations/STANDARDS, cheatsheets).

## 1. O que o app é hoje (inventário)

| Camada | Estado atual |
|---|---|
| Telas | 19 rotas: Visão Geral, Transações, Recorrentes, Fluxo de Caixa, Contas, Faturas, Dívidas, Categorias, Metas, Projeção, Patrimônio, Perfil, Upgrade, Login, Onboarding, Conectar (3), Admin |
| Estrutura | `AuthShell` = menu lateral fixo verde (252 px) + cabeçalho + `<main>` até 1440 px |
| Componentes base | `Card` (sempre com `animate-fade-up`), `CardTitle` (rótulo 11 px caixa-alta), `PageHeader` (h1 24 px), `Money`, `Badge`, `Progress` |
| Efeitos ("fx", adaptados do React Bits) | `SoftAurora` (WebGL, 601 linhas, login), `SpotlightLayer` (luz que segue o mouse em todo cartão), `ShinyText` (brilho infinito), `BorderGlow` (borda girando infinita), `CountUp`, `AnimatedList` (cascata em listas), `Stepper` |
| Tipografia | Manrope (texto) + Space Grotesk (números/títulos), carregadas por `<link>` do Google (bloqueia render, troca de fonte visível) |
| Cor | Paleta aprovada: Branco Quente, Verde Folha, Tangerina; tema claro e escuro por variáveis CSS (contraste já validado) |

## 2. Por que parece estático **e** genérico ao mesmo tempo

1. **Tudo é cartão, e todo cartão é igual.** Mesmo raio, mesmo padding (p-5), mesmo rótulo 11 px em caixa-alta, mesma sombra. A Visão Geral é um "bento" de 6–8 caixas do mesmo peso: o olho não sabe onde começar. É o padrão de template de dashboard — a principal causa do "genérico".
2. **Sem hierarquia tipográfica.** O maior texto da tela é o h1 de 24–30 px ("Olá, Felipe 👋"). O número que importa (saldo do mês) tem o mesmo tamanho dos outros dois. Não há uma voz editorial — só rótulos.
3. **O movimento que existe é decorativo e repetitivo, não expressivo.** Pela régua do Emil Kowalski (frequência × propósito):
   - `animate-fade-up` em **todo** `Card` (10 usos) → toda navegação "reapresenta" a tela; viola "uma entrada por container".
   - `AnimatedList` com cascata nas linhas de Transações e da Visão Geral → lista usada dezenas de vezes por dia; viola "nunca escalonar UI de alta frequência".
   - `CountUp` em 11 valores → a cada troca de mês os números "contam" de novo; atrasa a leitura de dado financeiro.
   - `ShinyText` e `BorderGlow` em loop infinito, `float` infinito, aurora WebGL no login, luz seguindo o mouse em todo cartão → "parece legal" não é propósito válido em UI funcional.
   - Curva padrão `easeOut` fraca; `transition-all` em 3 lugares.
   Resultado: muito movimento onde não devia, e **nenhum** onde ajudaria (troca de mês, feedback de clique, painel de regra, toasts).
4. **Menu lateral pesado.** O bloco verde sólido compete com o conteúdo; o item ativo usa gradiente + barra + brilho — três sinais para uma informação.
5. **Acabamento fino ausente.** Botões sem resposta ao toque; números sem `tabular-nums` fora da classe `.num`; títulos grandes sem tracking negativo; fonte trocando no carregamento.

## 3. Direção proposta — "Livro-caixa editorial"

**Tese:** finanças pessoais lidas como um caderno de contas bem diagramado — papel quente, tinta verde-floresta, réguas finas, números grandes em serifa. Premium pela **tipografia, ritmo e silêncio**, não por efeitos.
Tom: *Editorial / Refinado* (no máximo esses dois).
Âncora de diferenciação (o que alguém lembra 24 h depois): **o mês como manchete** — "Novembro" em serifa grande, e uma frase-veredito com o número em destaque: *"Você gastou R$ 2.401 a mais do que entrou."*

### DFII (Design Feasibility & Impact Index)
Impacto 5 · Adequação 5 · Viabilidade 4 · Performance 5 − Risco de consistência 2 = **17 → limitado a 15 (Excelente)**. Risco 2 porque exige aplicar o sistema às 19 telas.

### Sistema
| Item | Decisão | Por quê |
|---|---|---|
| Display | **Instrument Serif** (manchetes, número-veredito) | serifa editorial de alto contraste; nenhuma tela de banco brasileiro usa |
| Texto/UI | **Geist** | neutra, legível em 12–14 px, substitui Manrope |
| Números de tabela | **Geist Mono**, `tabular-nums` | colunas alinham e não "pulam" ao mudar |
| Carregamento | `next/font` (auto-hospedada) | fim da troca de fonte visível |
| Cor | mesma paleta aprovada; **papel dominante, verde como estrutura, tangerina 1× por tela** (o número/ação principal) | dominante + acento, sem equilíbrio "arco-íris" |
| Ícones | mantém os ícones lucide atuais no menu e nos títulos de seção (sem numeração) | pedido do Felipe em 30/11 |
| Superfícies | réguas de 1 px e espaço em branco no lugar de caixas; cartão só para o que é **clicável ou agrupa ação** | quebra o "bento genérico" |
| Escala tipográfica | 72/48/32/20/15/13/11 px; títulos com tracking −0,02em; texto corrido até 65ch | hierarquia clara em ~12 s |
| Grade | 12 colunas, assimétrica na Visão Geral (manchete 7 col · razão 5 col) | ritmo de página de revista |

### Motion — o que entra (passou no portão do Emil: frequência, propósito, velocidade, função)
| # | Momento | Propósito | Receita |
|---|---|---|---|
| 1 | Clique em qualquer botão/chip | feedback | `scale(.97)` no `:active`, 140 ms, `cubic-bezier(.23,1,.32,1)` |
| 2 | Troca de mês (Visão Geral, Categorias) | indicar estado + direção | números saem/entram 6 px na direção do mês, opacidade + `blur(2px)`, 220 ms ease-out; interrompível (transição CSS, não keyframe) |
| 3 | Painel "Criar regra?" e futuros painéis | consistência espacial | sobe da borda inferior, 380 ms `cubic-bezier(.32,.72,0,1)`; sai em 200 ms |
| 4 | Toasts | consistência espacial | entra e sai pela mesma borda, 400 ms ease, empilháveis |
| 5 | Barras de ranking e progresso | explicação (proporção) | crescem uma vez por sessão, 500 ms ease-out; depois estáticas |
| 6 | Primeira abertura do dia | entrada (raro → pode ter "delight") | coreografia única: manchete (líder) → frase-veredito → razão; 60/40 ms, total < 450 ms; nunca bloqueia clique |
| 7 | Hover em itens clicáveis | estado | só cor da borda/fundo, 150 ms ease, apenas em `hover:hover` |

Tudo com `prefers-reduced-motion`: mantém opacidade, remove deslocamento e blur.

### Motion — o que sai
`fade-up` de todo cartão · cascata em listas · CountUp repetido · ShinyText · BorderGlow · `float` · aurora WebGL do login (vira papel com grão estático) · luz seguindo o mouse · `transition-all` · `translateY(-2px)` no hover de cartão.

## 4. Plano de execução (após aprovação)

| Fase | Entrega | Arquivos | Verificação |
|---|---|---|---|
| R1 | Fundamentos: fontes via `next/font`, tokens de tipo/espaço/motion (`--ease-out`, `--ease-drawer`, durações), botão/chip com feedback, `Card`/`PageHeader`/`CardTitle` novos, remoção dos efeitos listados | `layout.tsx`, `globals.css`, `tailwind.config.ts`, `components/ui/*`, `components/fx/*` | tsc + vitest; contraste ≥ 4,5:1 texto / 3:1 gráficos |
| R2 | Casca: menu lateral em papel com régua, cabeçalho enxuto, navegação móvel | `layout/sidebar.tsx`, `layout/header.tsx`, `auth-shell.tsx` | desktop + 375 px |
| R3 | Visão Geral como "página do mês": manchete, veredito, razão, seções numeradas | `dashboard-real.tsx` (dividido em seções < 500 linhas) | números iguais aos de hoje (conferidos no banco) |
| R4 | Fluxo de Caixa, Transações, Categorias no mesmo sistema; painel de regra e toast com motion novo | respectivas pastas | idem + fluxo de regra ponta a ponta |
| R5 | Demais telas (Contas, Faturas, Dívidas, Metas, Projeção, Patrimônio, Recorrentes, Perfil, Login, Onboarding, Conectar) | respectivas pastas | passada visual nos 2 temas |
| R6 | Verificação final | Playwright (2 temas × desktop/celular × reduzir movimento), navegador embutido | relatório com capturas antes/depois |

Regra: nenhum número muda — só apresentação. Qualquer divergência de valor para tudo e é reportada.

## 5. Fora do escopo (pergunto antes)
Novos gráficos ou métricas; troca da paleta aprovada; mudar textos/regras de negócio; animação em gráficos de dados (dados que o usuário lê não se mexem por estilo).
