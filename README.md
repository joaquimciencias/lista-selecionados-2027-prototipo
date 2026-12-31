# Listas de Selecionados 2027

Sistema simples para membros enviarem fotos das listas das escolas, o administrador conferir e somente as listas aprovadas ficarem disponíveis para consulta.

> Sistema voluntário e não oficial. Testar e limpar os testes antes de divulgar para o grupo.

## Como funciona

1. A pessoa começa a escrever a escola e toca numa sugestão do catálogo oficial (713 escolas das 14 Coordenações Regionais de Ensino do DF; ver `CATALOGO-FONTES.md`), que preenche nome e regional automaticamente — a regional continua editável e quem não achar a escola escreve o nome livremente, sem travar o envio. Depois marca o turno, marca o turno, escolhe a versão (**Preliminar** = primeira lista, ainda pode mudar; **Definitiva** = lista final; escolha obrigatória, sem pré-seleção) e envia uma ou várias fotos. Não se coleta nome nem WhatsApp de quem envia.
2. A página diminui as fotos mantendo a leitura e remove dados escondidos, como localização.
3. O backend público do Apps Script salva as fotos numa pasta **privada** do Google Drive do administrador.
4. O envio fica registrado numa planilha privada de controle.
5. O administrador abre a administração separada, que só a conta dele pode acessar.
6. Ao aprovar, as fotos são movidas para a pasta de aprovadas e liberadas somente para visualização por link.
7. Duplicadas e recusadas continuam privadas e podem ser movidas para a lixeira.

Não é necessário transcrever nomes, números de inscrição, iniciais ou datas de nascimento. A conferência é feita visualmente na foto.

## Segurança

- A página pública **não tem área de administração**.
- O projeto público do Apps Script só sabe receber fotos e listar aprovadas.
- Aprovar, recusar e apagar só existe no projeto separado de administração. Nome/WhatsApp de quem envia não são coletados.
- O projeto de administração deve ser publicado como **Somente eu**.
- Quem envia foto não recebe acesso ao Google Drive do administrador.
- Foto aguardando, duplicada ou recusada fica restrita.
- Somente foto aprovada fica como “qualquer pessoa com o link pode ver”.
- Ninguém recebe permissão de editor.
- Há limites de quantidade e tamanho, conferência do formato da imagem, campo invisível contra robôs e limite de envios repetidos.
- A conta Google do administrador deve ter senha forte e verificação em duas etapas.

Os IDs de pasta e planilha que aparecem no código não são senhas. Eles apenas apontam para os arquivos; o acesso continua controlado pelas permissões do Google.

## Estrutura já criada no Drive

Na conta do administrador foi criada a pasta:

- `Listas de Selecionados 2027 — Sistema`
  - `01 — Recebidas (privado)`
  - `02 — Aprovadas`
  - `03 — Recusadas e duplicadas (privado)`
  - `Controle — Listas de Selecionados 2027` (planilha)

Não compartilhe essas pastas nem a planilha com o grupo.

## Arquivos

- `index.html`, `styles.css`, `app.js` — página pública de envio e consulta.
- `config.js` — endereço do backend público depois da publicação.
- `apps-script/publico/Code.gs` — recebe fotos e lista aprovadas.
- `apps-script/publico/appsscript.json` — configuração do projeto público.
- `apps-script/administrador/Code.gs` — administração privada.
- `apps-script/administrador/Admin.html` — tela privada de conferência.
- `apps-script/administrador/appsscript.json` — configuração do projeto de administração.

## Publicação no Apps Script

São **dois projetos separados**. Não junte os dois num projeto só.

### 1. Projeto de administração

1. Abra [script.google.com](https://script.google.com) com a conta Google do administrador.
2. Crie um projeto chamado `Listas 2027 — Administração`.
3. Apague o conteúdo padrão de `Code.gs` e cole o conteúdo de `apps-script/administrador/Code.gs`.
4. Crie um arquivo HTML chamado exatamente `Admin` e cole o conteúdo de `apps-script/administrador/Admin.html`.
5. Em **Configurações do projeto**, marque **Mostrar o arquivo de manifesto `appsscript.json` no editor**.
6. Cole o conteúdo de `apps-script/administrador/appsscript.json` no manifesto.
7. No editor, escolha a função `setup` e clique em **Executar**.
8. Autorize o acesso ao Drive e às Planilhas quando o Google pedir.
9. Clique em **Implantar → Nova implantação → Aplicativo da Web**.
10. Configure:
    - **Executar como:** Eu
    - **Quem pode acessar:** Somente eu
11. Implante e guarde o endereço da administração. Não divulgue esse endereço no grupo.

### 2. Projeto público

1. Crie outro projeto chamado `Listas 2027 — Público`.
2. Cole `apps-script/publico/Code.gs` no `Code.gs` dele.
3. Mostre o manifesto e cole `apps-script/publico/appsscript.json`.
4. Clique em **Implantar → Nova implantação → Aplicativo da Web**.
5. Configure:
    - **Executar como:** Eu
    - **Quem pode acessar:** Qualquer pessoa, mesmo sem login
6. Autorize e copie o endereço que termina em `/exec`.
7. Cole esse endereço em `config.js`, no campo `API_URL`.
8. Envie a alteração para o GitHub.

Nunca cole o endereço da administração em `config.js`.

## Publicação da página

Depois de preencher `config.js`, a página pode ser publicada com GitHub Pages:

1. Abra o repositório no GitHub.
2. Entre em **Settings → Pages**.
3. Em **Build and deployment**, escolha **Deploy from a branch**.
4. Selecione a branch `main` e a pasta `/ (root)`.
5. Salve e aguarde o link aparecer.

Se o repositório estiver privado e o plano não permitir Pages privado, será preciso deixá-lo público para publicar a página. O código pode ficar público porque ele não contém senha nem acesso de administração.

## Teste obrigatório antes de divulgar

1. Abra a página pública numa janela anônima, sem estar logado na conta do administrador.
2. Envie uma foto fictícia de teste.
3. Confira se ela **não** aparece na consulta.
4. Abra a administração logado como administrador e confira se o envio apareceu.
5. Tente abrir a administração numa janela anônima. Ela não pode abrir.
6. Aprove o teste e confira se ele aparece na consulta pública.
7. Marque outro teste como duplicado ou recusado e confira se ele some da consulta.
8. Apague os testes pela administração.
9. Confira no Drive se as pastas principais e a planilha continuam sem compartilhamento com o grupo.

## Limitações

- O Apps Script e o Drive têm limites de uso do Google. Para o tamanho esperado do grupo, a compressão das fotos e a limpeza das duplicadas são importantes.
- A foto aprovada pode ser baixada e repassada por quem tiver o link. Isso é esperado, porque a lista aprovada é para consulta do grupo.
- O sistema não impede uma pessoa de enviar uma lista errada ou repetida; por isso existe a conferência do administrador.
- Depois do processo de seleção, apague fotos recusadas, duplicadas e dados de contato que não forem mais necessários.


## Melhorias de produção (26/12/2026)

- Regionais completas do DF + Outra (Joaquim deve confirmar a lista).
- Filtro de turno: Matutino mostra Matutino + Os dois; Vespertino idem. **"Não sei" só aparece sem filtro de turno.**
- Consulta atualiza sozinha a cada 3–5 minutos (com variação), só com a aba visível.
- **Pausar envios** na administração: bloqueia novos envios e mantém a consulta. O estado fica na aba `Controle`, célula `B1` (`pausado`/`ativo`); `A1` é o carimbo de atualização da consulta.
- **Protocolo e idempotência:** cada tentativa tem id único (`tentativa_id` na planilha); reenvio da mesma tentativa devolve o mesmo protocolo `LST-XXXXXXXX`, sem duplicar.
- Aviso de duplicada também para envio aguardando conferência e turno combinado (o servidor só responde sim/não).
- Cartão mostra data/hora de publicação; galeria mostra página, turno e versão de cada foto.
- Links diretos: `?consultar` abre na consulta, `?enviar` abre no envio.
- Administração: aguardando mais antigo primeiro com tempo de espera, métricas de aprovadas unificadas por escola, busca sem acento, checklist obrigatório antes de aprovar.

## Checklist de deploy (toda atualização)

Apps Script **não** atualiza sozinho pelo GitHub. Para cada projeto alterado:

1. Cole o arquivo novo no projeto certo (público x administração — nunca misturar).
2. **Implantar → Gerenciar implantações → editar (lápis) a implantação existente → Versão: Nova versão → Implantar.** Assim o endereço `/exec` continua o mesmo. Não crie implantação nova.
3. Confira: público = Executar como **Eu mesmo**, acesso **Qualquer pessoa**; administração = Executar como **Eu mesmo**, acesso **Somente eu**.
4. Janela anônima: página pública abre sem login; administração **não** abre.
5. Envio fictício fica aguardando e fora da consulta; aprovar aparece na consulta; recusar/duplicada some; apagar remove.
6. Testar pausar/reabrir envios e conferir o aviso na página pública.
7. Limpar os testes e conferir pastas/planilha privadas no Drive.

## Decisões de Joaquim (26/12/2026)

1. **Segundo responsável:** será só Joaquim. Risco aceito e registrado: se ele ficar indisponível no pico, ninguém aprova/corrige até ele voltar. Nenhum acesso extra foi criado.
2. **Retenção:** o site informa que as fotos serão apagadas depois de 30 dias. **Nenhuma exclusão automática está configurada** — apagar continua manual, quando ele decidir.
3. **Preliminar x Definitiva:** na consulta pública, a Preliminar de uma escola some somente quando a Definitiva da mesma escola+regional já está aprovada. Escola só com preliminar continua aparecendo. Totais dos botões e contagem refletem o que a pessoa vê. Na administração nada some.
4. **Avisos/correção:** seção pública "Viu algo errado? Avise aqui" (texto curto, até 500 caracteres, **sem nome nem WhatsApp**). O aviso vai para a aba privada `Avisos` da planilha e aparece na seção **Avisos do público** da administração, com data, marcar como resolvido/reabrir/apagar. Anti-spam: campo invisível, tempo mínimo, limite por aparelho (5/h) e global. Aviso nunca aparece publicamente.
5. **Apelidos no catálogo:** Centrinho, Paroquial, Centrão, Ginásio e Chicão, só com correspondência confirmada em fonte pública (ver `CATALOGO-FONTES.md`). A busca do envio e da consulta reconhece o apelido.
6. **Limpeza de testes/piloto:** Joaquim vai avisar. Nada foi apagado.

Deploy desta rodada: colar `apps-script/publico/Code.gs` no projeto público e `apps-script/administrador/Code.gs` + `Admin.html` no projeto de administração, cada um como **nova versão da implantação existente** (público: executar como ele, acesso Qualquer pessoa; administração: executar como ele, acesso Somente eu). Até o deploy do público, a seção de avisos mostra erro ao enviar; o restante da página já funciona.

## Estilo app (26/12/2026)
A página pública ganhou barra fixa embaixo (Consultar | Enviar foto, ícone + palavra), letra maior estilo app, cabeçalho enxuto, explicação Preliminar/Definitiva dobrável e correções de celular pequeno (filtros sem cortar em 320px, Preliminares/Definitivas dentro da cápsula, pílulas sem vazar, nome curto do catálogo no cartão com nome inteiro na galeria). É só página pública (GitHub Pages): nenhum deploy manual no Apps Script é necessário por esta mudança. Detalhes em `PLANO-DESIGN.md`.

- 26/12/2026: layout mobile readaptado às proporções de app de consumo dos prints de Joaquim (cabeçalho compacto, atalhos em grade, busca em pílula, chips, cartões 2 colunas tocáveis, barra inferior com Enviar central elevado, botões compactos). Só página pública; nenhum deploy manual no Apps Script por esta mudança.

## Ajustes da noite de 26/12/2026 (pedidos de Joaquim)
- **Página de apresentação** moderna antes das escolhas, em toda abertura normal: objetivo do projeto, não oficial, aprovação do administrador; toque em qualquer lugar (ou botão **Entrar**, Enter/Esc) sai com transição suave. Links diretos `?consultar`/`?enviar` pulam a apresentação.
- **Barra inferior colorida**: cada item com sua cor (Consultar azul, Preliminares âmbar, Enviar verde central elevado em destaque, Definitivas rosa, Avisos roxo) e **numerinho verde no cantinho** de Preliminares/Definitivas com o total de escolas unificadas, atualizado a cada consulta.
- **Limpeza de duplicados**: removidos grade de atalhos, botões circulares do cabeçalho e a cápsula verde Preliminares/Definitivas da consulta; a navegação de versão fica só na barra inferior. Atualizar continua na consulta.
- **Envio**: dica abaixo do campo do nome da escola e sugestões coladas logo abaixo do campo; com regional escolhida, sugestões só daquela regional (sem regional, todas; "Outra" sem catálogo, texto livre).
- **Cabeçalho repaginado**: contexto + selo "Não oficial" numa linha, título e subtítulo alinhados à esquerda, sem elementos soltos.
- Só página pública; nenhum deploy manual no Apps Script por esta mudança. Cache `20261226-2550`.

## Proteção contra sobrecarga — sala de espera virtual (31/12/2026)

Pedido de Joaquim com as telas de sala de espera da Caixa como referência. Não existe fila de servidor nesta arquitetura (página estática + Apps Script): a proteção é honesta e fica na página + respostas leves do backend.

- **Detecção:** consulta/envio demorando (aviso aos 7s na consulta, 25s no envio), erro 429/5xx, timeout (25s consulta, 90s envio), falha de rede/sem internet e códigos estruturados do backend (`OVERLOADED`, `RATE_LIMITED`, `PAUSED`, com `retryAfterSeconds`).
- **Sala de espera:** tela verde no estilo do site, texto simples para leigo, contagem regressiva honesta para a **nova tentativa** (não promete hora de atendimento), barra de progresso, botão **Tentar agora** e **Voltar para a página**. Nova tentativa automática com espera crescente (10→20→40→80→120s, com variação para não sincronizar todo mundo; respeita o tempo pedido pelo servidor, teto de 180s).
- **Consulta com cache:** a última consulta boa fica guardada no aparelho (até 7 dias). Com o servidor lento/fora, a pessoa vê as listas da última atualização, com aviso do horário e contagem para a nova tentativa — sem tela bloqueando. Sem cache, aparece a sala de espera.
- **Envio sem perda:** formulário e fotos ficam na página durante a espera; a mesma tentativa é reenviada sozinha e o servidor reconhece pelo `attemptId`, devolvendo o mesmo protocolo sem duplicar. A tela deixa claro se o envio ainda não foi confirmado. **Pausa do administrador tem prioridade** e não entra em espera/reenvio.
- **Menos carga:** uma consulta por vez (requisições iguais simultâneas esperam a mesma resposta), auto-refresh pausa durante a sobrecarga, conferência de duplicada não bate no servidor sobrecarregado e usa cache de 60s das assinaturas pendentes no backend.
- **Backend público:** trava com limite (15s envio, 5s aviso) — fila longa vira `OVERLOADED` em vez de travar; limites de envio/aviso viram `RATE_LIMITED` com tempo de espera; última lista aprovada boa guardada no cache do servidor (6h) e devolvida marcada `stale` se a planilha falhar sob carga.
- **Deploy desta rodada:** colar `apps-script/publico/Code.gs` no projeto **público** e implantar como **nova versão da implantação existente** (executar como Joaquim, acesso Qualquer pessoa). Administração não muda. Até esse deploy, a sala de espera já funciona na página (detecta demora/erro/timeout); os códigos estruturados e o `stale` só entram depois do deploy. Cache da página `20261231-2600`.
- **Limite honesto:** se a conta do Google atingir a cota do dia ou o Apps Script cair de vez, a página mostra a última consulta guardada e continua tentando, mas lista nova e envio novo só voltam quando o Google voltar. A pausa de envios continua sendo a válvula manual do administrador.
