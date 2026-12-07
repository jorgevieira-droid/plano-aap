# Corrigir a extração de bases do "Apoio Presencial"

## O que está acontecendo

A extração do Apoio Presencial falha ao clicar em "Gerar", e o motivo é o volume de registros, não os dados.

- Os dados estão salvos: 667 ações de Apoio Presencial no Programa Escolas e 666 formulários preenchidos.
- A extração busca primeiro as ações e depois pede as respostas de todas elas em um único pedido, listando os 667 identificadores no endereço da consulta.
- Esse pedido fica grande demais (cerca de 26 mil caracteres) e o servidor o recusa. Os registros do servidor mostram essa recusa (erro 400) nas tentativas de hoje às 11h43 e 11h44, exatamente na consulta das respostas do Apoio Presencial.
- Os demais instrumentos funcionam porque têm menos ações (o segundo maior tem 218).

## O que será feito

Tudo em `src/pages/admin/ExtracaoBasesInstrumentosPage.tsx`, sem mudar filtros, colunas ou o Excel.

1. Buscar as respostas em lotes pequenos (150 ações por vez) e juntar os resultados, tanto para os instrumentos da tabela geral de respostas quanto para os que têm tabela própria.
2. Buscar as ações em páginas de 1.000, para que instrumentos com mais de 1.000 ações não venham cortados (hoje o Apoio Presencial tem 667, mas está perto do limite).
3. Aplicar o mesmo cuidado na montagem da lista de instrumentos do programa: reduzir os lotes de 500 para 150 e paginar a leitura das ações (o Programa Escolas já tem 1.682 ações, acima do limite de 1.000 por consulta), e na lista de atores do filtro.

## Verificação

- Abrir a Extração de Bases, escolher Programa Escolas > Apoio Presencial, gerar e confirmar 667 linhas com as respostas preenchidas.
- Conferir que os outros instrumentos (por exemplo Consultoria Pedagógica e os dois de Encontro Formativo - REDES) continuam trazendo os mesmos totais.
- Baixar o Excel do Apoio Presencial e conferir o número de linhas.

## Detalhes técnicos

- Novo helper `fetchInChunks(table, select, ids, extraFilter?)` usando `chunkArray(ids, 150)` e concatenando os resultados; substitui os `.in('registro_acao_id', registroIds).limit(10000)` da query `extr-rows` (linhas ~406-414).
- Novo helper de paginação com `.range(from, from + 999)` até vir página incompleta, usado em `registros_acao` nas queries `extr-formtypes`, `extr-atores` e `extr-rows` (com `.order('data').order('id')` para paginação estável).
- `chunkArray` passa a ter tamanho padrão 150 (hoje 500, cerca de 19 KB de URL, no limite).
- `.in('id', aapIds)` / `.in('id', escIds)` em `profiles` e `escolas` também passam pelo helper de lotes.
