# Catálogo de escolas — fontes

Atualizado em 26/12/2026.

## Fontes oficiais usadas
1. **Dados Abertos SEEDF — Instituições Educacionais da Rede Pública do DF (2026)**
   https://data.se.df.gov.br/dataset/instituicoes-educacionais-da-rede-publica-do-df
   Base com 712 instituições ativas, nome, tipologia e CRE. Última atualização da base: 16/12/2026.
   Arquivo baixado: CSV do recurso "INSTITUIÇÕES EDUCACACIONAIS DA REDE PUBLICA DE ENSINO DO DF 2026".
2. **Portaria nº 125, de 22/01/2026 (Programa Educador Social Voluntário)**
   https://www.sinj.df.gov.br/sinj/Norma/b1171bbff6ef442a8e96cce7a0cde410/see_prt_125_2026.html
   Art. 11: as 14 CREs. Anexo XI: escolas do campo por CRE (incluídas; a única que não estava na base de Dados Abertos era a Escola Classe Polo Agrícola da Torre, Brazlândia).
3. Página oficial do programa: https://www.educacao.df.gov.br/educador-social-voluntario

## Resultado
`escolas.js` com 713 escolas (nome + regional). Nomes vêm abreviados da base oficial (EC, CEF, CED...); a busca entende também o nome por extenso (ex.: "escola classe", "centro de ensino fundamental").

## Limitações conhecidas
- A Portaria não lista todas as escolas beneficiadas: o Art. 12 diz que cada CRE divulga sua lista. Por isso o catálogo usa a relação completa da rede pública (Dados Abertos), que pode incluir escola que não recebe ESV e pode faltar instituição parceira/conveniada.
- Apelidos populares (ex.: Centrinho, Paroquial) não estão nas fontes oficiais; podem ser acrescentados manualmente depois, com confirmação de Joaquim.
- Atualizar o catálogo quando sair a base do ano seguinte ou a portaria de 2027.

## Apelidos populares incluídos (26/12/2026, a pedido de Joaquim)

Só entraram apelidos com correspondência escola↔apelido explícita em fonte pública. A busca do envio e da consulta reconhece o apelido; o nome gravado continua o oficial.

| Apelido | Escola (catálogo) | Regional | Fonte |
|---|---|---|---|
| Centrinho | CEF 01 de Planaltina | Planaltina | CNJ: "Centro de Ensino Fundamental 1 (CEF 1) de Planaltina... Carinhosamente conhecida como Centrinho" — https://www.cnj.jus.br/projeto-do-cnj-para-implantar-justica-restaurativa-em-escolas-comeca-em-planaltina-df/ |
| Paroquial / Escola Paroquial | CEF 02 de Planaltina | Planaltina | CLDF: "Centro de Ensino Fundamental 2 de Planaltina, conhecido como escola paroquial" — https://www.cl.df.gov.br/-/camara-legislativa-debate-regularizacao-fundiaria-em-planaltina ; histórico na Revista Com Censo (SEEDF): https://periodicos.se.df.gov.br/index.php/comcenso/article/download/787/507 |
| Centrão | CEM 01 de Sao Sebastiao | São Sebastião | CLDF: "Centro de Ensino Médio 01 de São Sebastião, conhecido como Centrão" — https://www.cl.df.gov.br/-/cldf-celebra-30-anos-do-centro-de-ensino-medio-01-de-sao-sebastiao |
| Ginásio | CEM 01 de Sobradinho | Sobradinho | CLDF: "Centro de Ensino Médio de Sobradinho (CEM 01)... ainda hoje mais conhecida como Ginásio" — https://www.cl.df.gov.br/pt/-/papel-dos-servidores-e-exaltado-em-homenagem-aos-60-anos-docentro-de-ensino-de-sobradinho |
| Chicão | CED Sao Francisco | São Sebastião | CLDF: "Centro Educacional São Francisco, de São Sebastião, escola conhecida como 'Chicão'" — https://www.cl.df.gov.br/-/projetos-premiados-com-o-selo-de-pr-c3-a1ticas-inovadoras-em-educa-c3-a7-c3-a3o-p-c3-bablica-s-c3-a3o-apresentados-em-audi-c3-aancia |

Não foram incluídos apelidos sem fonte clara. Novos apelidos: acrescentar aqui com a fonte antes de entrar no `escolas.js`.
