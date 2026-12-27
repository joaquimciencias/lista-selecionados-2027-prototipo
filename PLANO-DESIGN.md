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

## Estilo app (aprovado e implementado em 26/12/2026)
Joaquim gostou do tamanho, da fonte e dos ícones fixos do app que ele usa e aprovou assemelhar o site a isso, sem copiar marca/logo de terceiros:
- Barra fixa embaixo estilo app: **Consultar** e **Enviar foto**, ícone grande + palavra embaixo, estado ativo verde claro com ícone verde; troca de parte por ela, mantendo rolagem ao alvo e memória da aba no F5; respiro inferior com safe-area para não cobrir conteúdo nem o botão de enviar.
- Letra de app: texto principal ~17px, títulos fortes, nada importante abaixo de 13px ("total", "Atualizado às" e aviso de pendentes subiram).
- Cabeçalho enxuto: faixa amarela fina em uma linha, título curto; na consulta, Atualizar (44px) ao lado do título, subtítulo em largura total e explicação Preliminar/Definitiva dobrável ("Preliminar ou Definitiva?").
- Cartões estilo app: cantos arredondados, sombra suave, foto grande, nome na forma curta do catálogo (CEF/CED/EC...) com fonte adaptativa e ajuste automático para no máximo duas linhas (piso de 12px só em nome extremo no celular de 320px; nome inteiro na galeria), pílulas sem vazar (regional longa quebra dentro da pílula), data em uma linha ("Publicada 20/12"; hora completa na galeria), "Ver N fotos" sem quebrar.
- Correções da auditoria mobile em 320px: filtros Escola|Regional|Turno|Limpar em uma linha sem cortar rótulo (13px, Limpar espremido), Preliminares/Definitivas dentro da cápsula e do mesmo tamanho, pílula de regional longa sem vazar.
- Mantidos: cores verde/amarelo + azuis pedidos, 4 passos, versão obrigatória sem pré-seleção, sem coletar nome/WhatsApp, filtros objetivos em uma linha, sucesso azul abaixo do botão, catálogo com sugestões e seção de avisos.
- Verificação: renderização headless local em 320/360/390/430px com dados simulados (nomes longos reais, regional longa, turno combinado), sem rolagem horizontal, sem alvo principal abaixo de 44px e sem fonte importante abaixo de 13px. Ressalva: fonte Inter não carrega no ambiente de teste; medições com fonte substituta parecida, um pouco mais larga.

## Estilo app de consumo (prints de Joaquim, implementado em 26/12/2026)
Joaquim enviou capturas do celular dele de um app de consumo e pediu readaptar tudo àquelas proporções (botões atuais exageradamente grandes), sem copiar marca, logo, cores ou conteúdo de terceiros; identidade verde/amarelo + azuis mantida:
- Cabeçalho compacto: título forte à esquerda, subtítulo curto cinza, botões circulares pequenos à direita (atualizar, avisos).
- Atalhos em grade de 4 ícones arredondados com rótulo embaixo e selinho de total: Preliminares, Definitivas, Enviar foto, Avisos — todos funcionais.
- Consulta: busca em pílula grande com lupa; Regional/Turno/Limpar como chips compactos; Preliminares/Definitivas em cápsula segmentada com total.
- Cartões em grade de 2 colunas: foto quadrada arredondada com selo de versão e +N, nome em até 2 linhas, linha forte regional · turno, data pequena; tocar no cartão abre a galeria (sem botão grande).
- Barra inferior fixa com 5 itens (Consultar, Preliminares, Enviar central redondo elevado, Definitivas, Avisos), ativo em negrito/preenchido.
- Tipografia proporcional: títulos 20–24px, corpo ~15,5px, rótulos 12–13px, botões 42–48px, seções brancas arredondadas sobre fundo claro.
- Envio compacto: passos, turno/versão, sugestões do catálogo e área de foto proporcionais.
- Regras preservadas: 4 passos, versão obrigatória sem pré-seleção, sem coletar nome/WhatsApp, sucesso azul abaixo do botão, catálogo com apelidos, preliminar escondida só com definitiva, avisos, protocolo, pausa, links diretos, F5 lembra aba, galeria com voltar fechando.
- Verificação: renderização headless em 320/360/390/430px com dados simulados, sem rolagem horizontal e sem botão visível abaixo de 40px; navegação da barra inferior testada (Definitivas).

## Ajustes da noite de 26/12/2026
Apresentação (splash) em tela cheia verde com selo não oficial, objetivo em 3 pontos e Entrar; toque em qualquer lugar dispensa, link direto pula. Barra inferior como navegação única: cor por item, numerinho estilo mensagem nova nos totais de Preliminares/Definitivas, Enviar central elevado. Removidos atalhos em grade, círculos do cabeçalho e cápsula de versão da consulta. Cabeçalho: linha contexto+selo, título, subtítulo. Sugestões do catálogo grudadas abaixo do campo, filtradas pela regional escolhida, dica abaixo do campo.
