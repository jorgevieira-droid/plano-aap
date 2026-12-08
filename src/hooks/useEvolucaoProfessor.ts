import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { RUBRICAS, PRATICAS_ESSENCIAIS } from '@/components/formularios/apoioPresencialShared';
import { GPA_CRITERIA } from '@/components/formularios/observacaoAulaGpaShared';
import { chaveProfessor, extrairNotas, extrairNotasApoio, type Notas } from '@/lib/evolucaoProfessor';

export type FonteKey =
  | 'registro_apoio_presencial'
  | 'visita_microciclos'
  | 'acomp_professor_tutor'
  | 'observacao_aula_gpa'
  | 'observacao_aula';

export interface Criterio {
  key: string;
  label: string;
  grupo: string;
}

export interface Fonte {
  key: FonteKey;
  label: string;
  itemLabel: string;
  scaleMin: number;
  scaleMax: number;
  criterios: Criterio[];
}

export interface EvolucaoEvento {
  id: string;
  fonte: FonteKey;
  data: string; // yyyy-mm-dd
  escolaId: string | null;
  escolaNome: string;
  programas: string[];
  professorNome: string;
  professorChave: string;
  autorNome: string;
  notas: Notas;
  textos: { label: string; valor: string }[];
}

const IR_TYPES = ['registro_apoio_presencial', 'acomp_professor_tutor', 'observacao_aula'] as const;

const MICRO_CRITERIOS: Criterio[] = [
  { key: 'q17', label: 'As intervenções estavam alinhadas ao caderno e à faixa de desempenho de cada grupo?', grupo: 'Observação de aula' },
  { key: 'q18', label: 'Questão 18', grupo: 'Observação de aula' },
  { key: 'q19', label: 'O objetivo de aprendizagem estava claro e foi comunicado aos estudantes?', grupo: 'Observação de aula' },
  { key: 'q20', label: 'O professor verificou a compreensão dos estudantes?', grupo: 'Observação de aula' },
  { key: 'q21', label: 'O professor gerenciou bem o tempo para atividades e dúvidas?', grupo: 'Observação de aula' },
  { key: 'q22', label: 'Questão 22', grupo: 'Observação de aula' },
];

const APOIO_CRITERIOS: Criterio[] = [
  ...RUBRICAS.map((r) => ({ key: r.key, label: `${r.numero}. ${r.titulo}`, grupo: r.foco.replace(/^FOCO:\s*/i, '') })),
  ...PRATICAS_ESSENCIAIS.map((p) => ({ key: p.key, label: p.titulo, grupo: 'Práticas essenciais' })),
];

const APOIO_TEXTOS: [string, string][] = [
  ['evidencias_observacao', 'Evidências da observação'],
  ['devolutiva_temas', 'Temas da devolutiva'],
  ['devolutiva_participacao', 'Participação na devolutiva'],
  ['devolutiva_encaminhamentos', 'Encaminhamentos'],
  ['pratica_1_evidencia', 'Evidência — Prática 1'],
  ['pratica_2_evidencia', 'Evidência — Prática 2'],
  ['pratica_3_evidencia', 'Evidência — Prática 3'],
];

const DEDICADA_TEXTOS: [string, string][] = [
  ['pontos_fortes', 'Pontos fortes'],
  ['aspectos_fortalecer', 'Aspectos a fortalecer'],
  ['estrategias_sugeridas', 'Estratégias sugeridas'],
  ['combinacao_acompanhamento', 'Combinação de acompanhamento'],
  ['enca_pontos_fortes', 'Pontos fortes'],
  ['enca_aspectos_fortalecer', 'Aspectos a fortalecer'],
  ['enca_encaminhamentos', 'Encaminhamentos'],
  ['observacoes_gerais', 'Observações gerais'],
];

const chunk = <T,>(items: T[], size = 150): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};

// O backend devolve no máximo 1.000 linhas por consulta.
const fetchAll = async (build: () => any, pageSize = 1000): Promise<any[]> => {
  const out: any[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await build().range(from, from + pageSize - 1);
    if (error) throw error;
    out.push(...(data || []));
    if ((data || []).length < pageSize) break;
  }
  return out;
};

// `.in()` em lotes para não estourar o limite de tamanho da URL.
const fetchByIds = async (table: string, select: string, ids: (string | null | undefined)[]): Promise<any[]> => {
  const unique = Array.from(new Set(ids.filter(Boolean))) as string[];
  const out: any[] = [];
  for (const part of chunk(unique)) {
    out.push(...(await fetchAll(() => (supabase as any).from(table).select(select).in('id', part).order('id'))));
  }
  return out;
};

const textosDe = (origem: Record<string, any>, campos: [string, string][]) =>
  campos
    .map(([k, label]) => ({ label, valor: typeof origem?.[k] === 'string' ? origem[k].trim() : '' }))
    .filter((t) => t.valor);

async function carregar(): Promise<{ fontes: Fonte[]; eventos: EvolucaoEvento[] }> {
  const sb = supabase as any;
  const [fields, irs, gpas, micros] = await Promise.all([
    fetchAll(() => sb.from('instrument_fields').select('form_type, field_key, label, field_type, scale_min, scale_max, dimension, sort_order').in('form_type', ['acomp_professor_tutor', 'observacao_aula']).order('sort_order').order('id')),
    fetchAll(() => sb.from('instrument_responses').select('id, form_type, responses, registro_acao_id, professor_id').in('form_type', IR_TYPES as unknown as string[]).order('id')),
    fetchAll(() => sb.from('observacoes_aula_gpa').select('*').eq('status', 'enviado').order('id')),
    fetchAll(() => sb.from('relatorios_visita_tecnica_microciclos').select('*').eq('status', 'enviado').order('id')),
  ]);

  const registros = await fetchByIds('registros_acao', 'id, data, escola_id, programa, programacao_id, aap_id', [
    ...irs.map((r) => r.registro_acao_id),
    ...gpas.map((r) => r.registro_acao_id),
    ...micros.map((r) => r.registro_acao_id),
  ]);
  const regMap = new Map(registros.map((r) => [r.id, r]));

  const programacoes = await fetchByIds('programacoes', 'id, apoio_professor_id, apoio_professor_nome', registros.map((r) => r.programacao_id));
  const progMap = new Map(programacoes.map((p) => [p.id, p]));

  const [professores, escolas, perfis] = await Promise.all([
    fetchByIds('professores', 'id, nome', [...irs.map((r) => r.professor_id), ...programacoes.map((p) => p.apoio_professor_id)]),
    fetchByIds('escolas', 'id, nome', registros.map((r) => r.escola_id)),
    fetchByIds('profiles', 'id, nome', registros.map((r) => r.aap_id)),
  ]);
  const profMap = new Map(professores.map((p) => [p.id, p.nome as string]));
  const escolaMap = new Map(escolas.map((e) => [e.id, e.nome as string]));
  const perfilMap = new Map(perfis.map((p) => [p.id, p.nome as string]));

  const ratingFields = (formType: string) =>
    fields.filter((f) => f.form_type === formType && ['rating', 'scale'].includes(f.field_type));
  const textFields = (formType: string): [string, string][] =>
    fields
      .filter((f) => f.form_type === formType && !['rating', 'scale', 'number', 'select_one'].includes(f.field_type))
      .map((f) => [f.field_key, f.label]);
  const fonteDinamica = (key: FonteKey, label: string, itemLabel: string): Fonte => {
    const rf = ratingFields(key);
    return {
      key,
      label,
      itemLabel,
      scaleMin: rf.length ? Math.min(...rf.map((f) => f.scale_min ?? 1)) : 1,
      scaleMax: rf.length ? Math.max(...rf.map((f) => f.scale_max ?? 4)) : 4,
      criterios: rf.map((f) => ({ key: f.field_key, label: f.label, grupo: f.dimension || 'Questões' })),
    };
  };

  const fontes: Fonte[] = [
    { key: 'registro_apoio_presencial', label: 'Apoio Presencial', itemLabel: 'Apoio', scaleMin: 0, scaleMax: 3, criterios: APOIO_CRITERIOS },
    { key: 'visita_microciclos', label: 'Visita Técnica — Microciclos', itemLabel: 'Visita', scaleMin: 1, scaleMax: 4, criterios: MICRO_CRITERIOS },
    fonteDinamica('acomp_professor_tutor', 'Acompanhamento Professor Tutor', 'Acomp.'),
    {
      key: 'observacao_aula_gpa',
      label: 'Observação de Aula (GPA)',
      itemLabel: 'Observação',
      scaleMin: 1,
      scaleMax: 4,
      criterios: GPA_CRITERIA.map((c: any) => ({ key: `criterio_${c.id}`, label: c.title, grupo: c.dimension })),
    },
    fonteDinamica('observacao_aula', 'Observação de Aula', 'Visita'),
  ];
  const fonteMap = new Map(fontes.map((f) => [f.key, f]));

  const eventos: EvolucaoEvento[] = [];
  const push = (
    id: string,
    fonte: FonteKey,
    registroId: string | null,
    nome: string | null | undefined,
    notas: Notas,
    textos: { label: string; valor: string }[],
    dataFallback?: string | null,
  ) => {
    const reg = registroId ? regMap.get(registroId) : null;
    const data = reg?.data || dataFallback;
    const professorNome = (nome || '').replace(/\s+/g, ' ').trim();
    if (!data || !professorNome || /^sem professor$/i.test(professorNome) || Object.keys(notas).length === 0) return;
    const escolaId = reg?.escola_id || null;
    eventos.push({
      id: `${fonte}:${id}`,
      fonte,
      data,
      escolaId,
      escolaNome: (escolaId && escolaMap.get(escolaId)) || '—',
      programas: reg?.programa || [],
      professorNome,
      professorChave: chaveProfessor(professorNome, escolaId),
      autorNome: (reg?.aap_id && perfilMap.get(reg.aap_id)) || '—',
      notas,
      textos,
    });
  };

  for (const ir of irs) {
    const fonte = fonteMap.get(ir.form_type as FonteKey);
    if (!fonte) continue;
    const reg = regMap.get(ir.registro_acao_id);
    const prog = reg?.programacao_id ? progMap.get(reg.programacao_id) : null;
    // Vínculo com o cadastro vale mais que o nome digitado.
    const nome = profMap.get(ir.professor_id) || profMap.get(prog?.apoio_professor_id) || prog?.apoio_professor_nome;
    const resp = (ir.responses || {}) as Record<string, any>;
    const apoio = ir.form_type === 'registro_apoio_presencial';
    push(
      ir.id,
      fonte.key,
      ir.registro_acao_id,
      nome,
      apoio ? extrairNotasApoio(resp) : extrairNotas(resp, fonte.criterios.map((c) => c.key)),
      textosDe(resp, apoio ? APOIO_TEXTOS : textFields(ir.form_type)),
    );
  }
  for (const g of gpas) {
    push(g.id, 'observacao_aula_gpa', g.registro_acao_id, g.nome_professor, extrairNotas(g, GPA_CRITERIA.map((c: any) => `criterio_${c.id}`), 'nota_'), textosDe(g, DEDICADA_TEXTOS), g.data);
  }
  for (const m of micros) {
    push(m.id, 'visita_microciclos', m.registro_acao_id, m.professor_observado, extrairNotas(m, MICRO_CRITERIOS.map((c) => c.key), 'nota_'), textosDe(m, DEDICADA_TEXTOS), m.data);
  }

  eventos.sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
  return { fontes, eventos };
}

/** Todas as ações com notas, por professor, que o usuário tem permissão de ver. */
export function useEvolucaoProfessor() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['evolucao-professor', user?.id],
    queryFn: carregar,
    enabled: !!user?.id,
    staleTime: 60_000,
  });
}
