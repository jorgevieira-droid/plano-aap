# Corrigir “Bad Request” no Relatório Descritivo de Apoio Presencial

## Causa confirmada

Ao gerar o relatório sem filtro de datas, o Apoio Presencial reúne centenas de ações. A consulta que busca todas as respostas de uma vez fica com 26.192 caracteres e é recusada pelo servidor com status 400. A geração por IA nem chega a ser chamada.

## Correção

- Em `src/hooks/useNarrativeReport.ts`, dividir as consultas com listas de IDs em lotes de até 150 registros e reunir os resultados antes de montar o relatório.
- Aplicar a divisão às respostas em `instrument_responses` e às tabelas próprias dos instrumentos.
- Proteger também as consultas relacionadas de programações, escolas e atores, que podem apresentar o mesmo problema quando houver muitos IDs.
- Manter os filtros, os campos descritivos recém-configurados, os cálculos, o layout e a chamada à IA sem alterações.

## Verificação

- Adicionar testes para garantir que uma lista grande seja dividida em lotes de no máximo 150 IDs e que nenhum resultado seja perdido ao reunir os lotes.
- Executar os testes e conferir a compilação.
- Reproduzir novamente o cenário sem datas em Programa de Escolas > Apoio Presencial, confirmando que não ocorre mais o status 400 e que a solicitação chega à etapa de análise.
- Conferir a geração e a exportação do relatório sem erros na página.
