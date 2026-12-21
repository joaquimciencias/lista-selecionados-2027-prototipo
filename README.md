# Listas de Selecionados 2027

Sistema simples para membros enviarem fotos das listas das escolas, o administrador conferir e somente as listas aprovadas ficarem disponíveis para consulta.

> Este projeto ainda deve ser testado antes de divulgar para o grupo. Ele não é um sistema oficial da seleção.

## Como funciona

1. A pessoa escolhe a regional, escreve a escola, marca o turno e envia uma ou várias fotos.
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
- Aprovar, recusar, apagar e ver nome/WhatsApp de quem enviou só existe no projeto separado de administração.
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
