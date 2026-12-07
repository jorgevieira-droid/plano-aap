# Ajustar os campos do Relatório Descritivo (AI)

## Objetivo
Fazer com que cada relatório use somente os campos descritivos indicados, na ordem enviada, tanto na tela quanto no PDF.

Hoje, cinco desses instrumentos não possuem a configuração de campos usada pelo relatório; por isso, suas respostas descritivas não chegam à análise. Nos demais, o relatório pode deixar de considerar campos antigos ou incluir campos que não foram solicitados.

## Campos por instrumento

- **Aula compartilhada com Prof.:** Desafios Vivenciados; Anotações.
- **Formação Coletiva:** Anotações Formação; Desafios; Destaques Desafios.
- **Apoio Presencial com a Coordenação:** Boas Práticas; Pontos de Preocupação; Encaminhamentos.
- **Apoio Presencial:** Devolutiva Temas; Evidências Observação; Devolutiva Participação; Devolutiva Encaminhamentos; Evidências Trabalhadas; Foco Escolhido Professor; Encaminhamentos Professor; Obrig. Sugestões; Plan. Evidências; Obrig. Combinados; Obrig. Aspectos Prática; Obrig. Perguntas Reflexão; Gestão Evidências; Estr. Evidências.
- **Planejamento conjunto com o Prof.:** Anotações; Contribuições; Relato Desafios; Monitoramento Aula; Eficácia Justificativa; Participação Professor; Contribuições Planejamento.
- **Registros de Encaminhamentos Internos:** Informação Interna.
- **Reunião com a Coordenação:** Encaminhamentos Quais.

Os demais instrumentos continuarão seguindo a configuração atual.

## Implementação técnica

- Criar em `src/hooks/useNarrativeReport.ts` uma configuração explícita, por tipo de instrumento, com a chave e o rótulo de cada campo listado.
- Usar essa configuração para montar os textos enviados à análise, sem depender da existência desses campos em `instrument_fields`.
- Manter separadas as médias dos critérios avaliativos, que continuarão usando a configuração atual.
- Ler tanto os campos atuais quanto os campos antigos citados na lista. Seleções múltiplas, como `contribuicoes`, serão convertidas em texto para participar da análise.
- Buscar as colunas necessárias também nas tabelas próprias, como a do Apoio Presencial com a Coordenação.
- Não alterar os formulários, as respostas salvas, os filtros, o modelo de IA nem o layout geral do relatório.

## Verificação

- Adicionar testes para confirmar que cada instrumento envia exatamente os campos listados, ignora os demais e aceita respostas em texto ou seleção múltipla.
- Executar os testes e conferir a compilação.
- Gerar na tela pelo menos um relatório de um instrumento que hoje fica sem análise e outro do Apoio Presencial, conferindo os títulos dos campos e a exportação do PDF.
