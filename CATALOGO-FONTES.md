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
