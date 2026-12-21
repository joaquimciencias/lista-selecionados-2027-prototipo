# Protótipo — Listas de Selecionados 2027

Protótipo não oficial para testar uma forma simples de organizar, por escola, as fotos das listas de selecionados dos Educadores Sociais Voluntários.

> **Atenção:** este projeto usa dados fictícios e serve somente para teste. Não é um sistema oficial e não deve receber listas reais nesta versão.

## Como funciona

1. Quem fotografou a lista escolhe a regional, escreve o nome da escola, marca o turno e envia as fotos.
2. A lista pode ter várias páginas: é possível enviar várias fotos de uma vez.
3. O administrador confere as fotos e aprova, marca como duplicada ou recusa/pede uma foto melhor.
4. Somente as listas aprovadas aparecem na consulta.
5. Quem quer conferir procura a escola e abre as fotos aprovadas.

Não é necessário transcrever nomes, números de inscrição, iniciais ou datas de nascimento. Cada escola pode usar o formato de lista que já usa, porque a conferência é feita visualmente na foto.

Se chegarem duas versões da mesma lista, uma com qualidade baixa e outra com qualidade alta, o administrador aprova a melhor e marca a outra como duplicada.

Quem tem muita dificuldade digital pode mandar a foto no privado para o administrador ou para um ajudante, que faz o envio pelo sistema.

## Como testar no computador

Abra o arquivo `index.html` no navegador.

Também é possível publicar esta pasta com GitHub Pages para testar pelo celular:

1. Abra o repositório no GitHub.
2. Entre em **Settings → Pages**.
3. Em **Build and deployment**, escolha **Deploy from a branch**.
4. Selecione a branch `main` e a pasta `/ (root)`.
5. Salve e aguarde o link do GitHub Pages aparecer.

## Limitações importantes deste protótipo

- Os dados ficam salvos somente no navegador de quem está testando (`localStorage`).
- Envios feitos num celular não aparecem automaticamente no computador de outra pessoa.
- A área do administrador não tem senha nesta versão de teste.
- Não há banco de dados, armazenamento compartilhado de fotos nem controle real de acesso.
- Para uso real com centenas de pessoas, será necessário um serviço com login do administrador, armazenamento das fotos, banco de dados, cópias de segurança e cuidados de privacidade com os dados presentes nas listas.

## Arquivos

- `index.html` — estrutura das telas.
- `styles.css` — aparência, botões grandes e adaptação para celular.
- `app.js` — envio, consulta, galeria de fotos, aprovação do administrador e dados fictícios.
