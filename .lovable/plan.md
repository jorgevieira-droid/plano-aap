# Evolução dos Professores — linha do tempo individual

## Objetivo
Dar a N1–N5 uma página onde se escolhe um professor e se vê, em ordem cronológica, todas as ações com notas em que ele foi acompanhado, com a evolução das notas ao longo do tempo.

## O que encontrei hoje
- Já existe a página "Evolução Professor", mas está desativada no menu e liberada só para N1.
- Ela busca o professor pelo vínculo direto com o cadastro, e esse vínculo está preenchido em apenas 1 formulário de todo o sistema. Por isso a página fica praticamente vazia.
- Na prática, o professor é identificado pelo nome digitado na ação. Formulários com notas que identificam o professor:

| Formulário | Preenchidos | Com professor identificado | Escala |
|---|---|---|---|
| Apoio Presencial | 666 | 419 | 0 a 3 |
| Visita Técnica — Microciclos | 308 | 261 | própria do instrumento |
| Acompanhamento Professor Tutor | 120 | 24 | 1 a 4 |
| Observação de Aula (GPA) | 20 | 19 | 1 a 4 |
| Observação de Aula | 1 | 1 | 1 a 4 |

- Formulários com notas que hoje não registram qual professor foi observado e, por isso, ficam de fora: PEC Qualidade de Aula, Visita VOAR, Observação de Aula REDES, Visita Técnica Alfabetização, e os instrumentos de escola/rede (Liderança PEI, Qualidade de Implementação, Encontros REDES etc.).

## O que será entregue

### 1. Seleção do professor
- Filtros: Programa, Escola, Professor, Período (de/até).
- A lista de professores junta o cadastro de atores com os nomes digitados nas ações, usando o mesmo critério já adotado nos relatórios: Professor + Escola (ignorando maiúsculas, acentos e espaços extras).
- Listas em ordem alfabética.
- Quando a ação tem o professor vinculado ao cadastro, vale esse vínculo; quando só há o nome digitado, vale o nome. Nomes escritos de formas diferentes para a mesma pessoa aparecerão como professores separados, e a tela avisará quando houver nomes parecidos na mesma escola.
- Notas de encontros, formações, coordenação, escola ou rede não são atribuídas aos professores presentes.

### 2. Resumo do professor
- Total de acompanhamentos no período, data do primeiro e do último, quantidade por tipo de formulário.
- Para cada formulário: média da primeira ação, média da última e a variação (subiu, manteve, caiu).

### 3. Linha do tempo
- Uma lista cronológica única com todas as ações do professor: data, tipo de ação, quem acompanhou, média da ação e destaques.
- Ao abrir um item: notas questão a questão e os textos descritivos (devolutiva, encaminhamentos, evidências).
- Filtro por tipo de formulário.

### 4. Evolução por formulário
- Um bloco por formulário, cada um com sua própria escala (nunca misturar 0–3 com 1–4).
- Gráfico de linha da média por ação e mapa de calor questão × data, reaproveitando os componentes que já existem.
- Questão sem resposta aparece como "—", sem cor e fora das médias (hoje ela é pintada como zero).
- Regra de média mantida: zero é "não se aplica" e fica fora, exceto nas escalas 0–2/0–3, em que zero é nota válida.

### 5. Exportação
- PDF com cabeçalho Parceiros + Bússola, mantendo o modelo atual da página.
- Excel com uma linha por ação e uma coluna por questão.

### 6. Acesso
- Menu "Evolução Professor" ativado para N1, N2, N3, N4.1, N4.2 e N5.
- Cada nível enxerga somente professores e ações dos programas/entidades a que já tem acesso.

## Etapas
1. Conferir, com um usuário de cada nível (N2 a N5), se as regras de leitura atuais já devolvem os formulários e ações dos seus programas; ajustar apenas se algo estiver bloqueado.
2. Criar a camada que reúne as ações com notas de um professor a partir das quatro origens (respostas de instrumentos + nome na programação, Observação GPA, Visita Microciclos) em um formato único.
3. Reescrever a página com filtros, resumo, linha do tempo e blocos por formulário.
4. Liberar menu e rota para N1–N5.
5. Exportações PDF e Excel.
6. Testes da regra de agrupamento por nome e do cálculo de médias; conferência na tela com um professor real.

## Detalhes técnicos
- `src/pages/admin/EvolucaoProfessorPage.tsx`: remover a trava `isAdmin`, substituir `EVOLUCAO_FORM_TYPES` fixo por um registro de origens.
- Novo `src/lib/evolucaoProfessor.ts` (normalização de nome, chave professor+escola, médias por escala) + teste.
- Novo hook `src/hooks/useEvolucaoProfessor.ts`:
  - `instrument_responses` → `registros_acao` → `programacoes` (`apoio_professor_id`, `apoio_professor_nome`) para `registro_apoio_presencial`, `acomp_professor_tutor`, `observacao_aula`; `professor_id` quando existir.
  - `observacoes_aula_gpa` (`nome_professor`, `nota_criterio_1..9`).
  - `relatorios_visita_tecnica_microciclos` (`professor_observado`, `nota_q17..q22`).
  - Consultas `.in()` em lotes de 150, com paginação.
  - Rótulos e escalas vindos de `instrument_fields`; para as tabelas dedicadas, dos arquivos de configuração dos formulários.
- `EvolucaoLineChart`, `EvolucaoMatrix`, `EvolucaoPdfContent`: receber `scaleMin` e rótulos da escala; não converter ausência em 0; um painel por formulário + escala, em vez do maior `scale_max` do tipo.
- Identidade: 1) `instrument_responses.professor_id`; 2) `programacoes.apoio_professor_id`; 3) nome normalizado + `escola_id`.
- Microciclos: conferir se há a mesma ação gravada em mais de uma origem antes de somar, para não duplicar.
- `Sidebar.tsx` e `AppLayout.tsx`: retirar `disabled` e incluir a rota nas listas estáticas dos papéis `admin`, `gestor`, `n3_coordenador_programa`, `n4_1_cped`, `n4_2_gpi`, `n5_formador`.
- Sem mudança de estrutura no banco. Migração só se a etapa 1 mostrar leitura bloqueada.

## Ideias opcionais (fora do escopo)
- Tornar o professor um campo obrigatório de seleção (a partir do cadastro) nos formulários que hoje não o registram, para que PEC Qualidade de Aula, Visita VOAR e Observação REDES entrem na evolução.
- Tela para unificar nomes digitados de formas diferentes para o mesmo professor.
