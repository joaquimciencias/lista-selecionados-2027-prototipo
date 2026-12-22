# Plano de redesign — Listas de Selecionados 2027

Referências de Joaquim (22/12/2026):
- https://inspora.design — arquivo curado de design; grade visual de cartões, microinterações (drag-to-filter, swipe buttons, parallax).
- https://inspora.design/posts/admin-dashboard — dashboard escuro, cartões de métrica em tons pastel, filtros e etiquetas de status organizando interface densa, alternância tabela/cartões. Referência escolhida para a administração.
- https://21st.dev — biblioteca de componentes React/Tailwind (shadcn): botões com brilho (shimmer), number ticker, microtransições suaves. Usar como inspiração de componentes, sem migrar a stack (site continua HTML/CSS/JS puro no GitHub Pages + Apps Script).

## Princípios (não negociáveis)
1. Público com pouca instrução digital: foto grande, nome da escola grande, um caminho óbvio por tela.
2. Nada de cara genérica de IA: sem gradiente roxo, sem vidro fosco decorativo, sem texto de enfeite. Identidade própria: verde-escuro + amarelo de destaque (já usados), papel/lista escolar como metáfora.
3. Animação só onde ajuda a entender: entrada suave dos cartões, troca de aba, progresso do envio, confirmação. Respeitar prefers-reduced-motion.
4. Celular primeiro; computador é a mesma página mais larga.

## Site público
- Topo: faixa amarela fina (não fixa) + título curto + duas abas grandes com ícone branco (já feito), com transição de sublinhado deslizante estilo 21st.
- Enviar: passos numerados com linha de progresso; botões de turno/versão com estado selecionado verde-escuro e leve escala ao tocar; área de foto com borda tracejada que reage ao arrastar; prévia com entrada suave; barra de progresso com porcentagem (já existe) e confirmação final com marca de certo animada.
- Consultar: botões Todas/Preliminares/Definitivas (já feito) com indicador deslizante; barrinha de busca minimalista fixa (já feito); cartões entrando em cascata leve ao filtrar (stagger curto, sem travar); selo +N amarelo (já feito); foto com leve zoom ao passar o mouse no computador; galeria com transição de abertura e deslize entre fotos.
- Aviso de conferência centralizado em 3 linhas (já feito), com ponto pulsante discreto no horário de atualização.
- Tipografia: fonte do sistema, títulos com peso forte e espaçamento apertado; números de contagem com efeito ticker discreto (inspiração 21st) só na contagem de escolas.

## Administração (referência admin-dashboard)
- Tema escuro opcional? Proposta: manter claro para leitura de foto, mas adotar a organização do dashboard: faixa de métricas no topo (aguardando, aprovadas, preliminares, definitivas) em cartões pastel suaves; filtros por status e versão como etiquetas; cartões de envio com foto, etiquetas de status/versão e ações claras.
- Barra de status fixa embaixo (já existe) com cores por estado.
- Edição sempre visível (já existe), com campos agrupados.

## Ordem de implementação proposta
1. Base visual: variáveis de cor/espaçamento, transições padrão, reduced-motion.
2. Consulta: indicador deslizante nos botões de versão, cascata dos cartões, ticker na contagem.
3. Enviar: linha de progresso dos passos, microinterações de toque, confirmação animada.
4. Administração: faixa de métricas + etiquetas, mantendo todas as funções.
5. Teste no celular de Joaquim a cada etapa; só publicar o que ele aprovar visualmente.

## Fora do plano
- Trocar a stack para React/Tailwind (21st é referência visual, não dependência).
- Qualquer mudança de regra: aprovação, versão obrigatória, privacidade e Apps Script continuam iguais.
