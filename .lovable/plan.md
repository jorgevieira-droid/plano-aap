# Retirar o texto "Obrig." dos itens do Relatório Descritivo (AI)

## O que muda

No relatório de Apoio Presencial, quatro itens aparecem com o prefixo "Obrig.", que só indicava que a questão é obrigatória no formulário. O prefixo sai e fica apenas o nome do item:

| Hoje | Depois |
| --- | --- |
| Obrig. Sugestões | Sugestões |
| Obrig. Combinados | Combinados |
| Obrig. Aspectos Prática | Aspectos Prática |
| Obrig. Perguntas Reflexão | Perguntas Reflexão |

## O que não muda

- Os campos analisados, a ordem deles e as respostas enviadas para a análise continuam os mesmos.
- Os demais itens e os outros instrumentos ficam como estão.
- A tela de configuração de campos dos formulários, onde "Obrig." marca de fato se o campo é obrigatório, não é alterada.

## Detalhes técnicos

- Arquivo: `src/hooks/useNarrativeReport.ts`, bloco `registro_apoio_presencial` (linhas 163-167). Alterar apenas a propriedade `label` das chaves `obrig_sugestoes`, `obrig_combinados`, `obrig_aspectos_pratica` e `obrig_perguntas_reflexao`; as chaves permanecem iguais, pois são os nomes salvos nas respostas.
- `src/hooks/useNarrativeReport.test.ts` confere só as chaves, então segue válido; rodar os testes após a alteração.
- Relatórios já gerados anteriormente mantêm o texto antigo; a mudança vale para as próximas gerações.
