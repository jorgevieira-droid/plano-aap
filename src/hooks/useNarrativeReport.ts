import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { InstrumentField } from "@/hooks/useInstrumentFields";
import { hasRegistroAcaoLink } from "@/lib/dedicatedTables";

// Same map as RelatorioInstrumentosPage
const DEDICATED_TABLES: Record<string, string> = {
  registro_consultoria_pedagogica: "consultoria_pedagogica_respostas",
  monitoramento_gestao: "relatorios_monitoramento_gestao",
  monitoramento_acoes_formativas: "relatorios_monit_acoes_formativas",
  observacao_aula_redes: "relatorios_visita_tecnica_microciclos",
  visita_tecnica_alfabetizacao_redes: "relatorios_visita_tecnica_alfabetizacao_redes",
  encontro_microciclos_recomposicao: "relatorios_microciclos_recomposicao",
  encontro_eteg_redes: "relatorios_eteg_redes",
  encontro_professor_redes: "relatorios_professor_redes",
  observacao_aula: "avaliacoes_aula",
  visita_tecnica_alfabetizacao: "relatorios_visita_tecnica_alfabetizacao",
  visita_tecnica_tarl: "relatorios_visita_tecnica_tarl",
  observacao_aula_gpa: "observacoes_aula_gpa",
  reuniao_acomp_alfabetizacao: "relatorios_reuniao_acomp_alfabetizacao",
};

const actionTypeAliases = (formType: string) => {
  const aliases = new Set<string>([formType]);
  if (formType === "observacao_aula") {
    aliases.add("acompanhamento_aula");
    aliases.add("visita");
  }
  return Array.from(aliases);
};

export const chunkArray = <T,>(items: T[], size = 150): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
};

// O backend devolve no máximo 1.000 linhas por consulta.
const fetchAllPages = async (build: () => any, pageSize = 1000): Promise<any[]> => {
  const out: any[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await build().range(from, from + pageSize - 1);
    if (error) throw error;
    out.push(...(data || []));
    if ((data || []).length < pageSize) break;
  }
  return out;
};

// Consulta `.in(column, ids)` em lotes para não estourar o limite de tamanho da URL.
const fetchInChunks = async (
  table: string,
  select: string,
  column: string,
  ids: string[],
  extra?: (query: any) => any,
): Promise<any[]> => {
  const out: any[] = [];
  for (const chunk of chunkArray(ids)) {
    const rows = await fetchAllPages(() => {
      const query = (supabase as any).from(table).select(select).in(column, chunk).order(column).order("id");
      return extra ? extra(query) : query;
    });
    out.push(...rows);
  }
  return out;
};

/** Campos de texto que não vivem nas respostas do instrumento, e sim no registro/programação */
type GenericTextField = { key: string; label: string; source: "registro" | "programacao" };
const GENERIC_TEXT_FIELDS: Record<string, GenericTextField[]> = {
  pec_qualidade_aula: [
    { key: "encaminhamentos", label: "Encaminhamentos", source: "programacao" },
    { key: "observacoes", label: "Observações", source: "registro" },
    { key: "avancos", label: "Avanços", source: "registro" },
    { key: "dificuldades", label: "Dificuldades", source: "registro" },
  ],
};


export interface NarrativeFilters {
  programa: string;
  programaLabel: string;
  instrumento: string;
  instrumentoLabel: string;
  atorId?: string;
  atorLabel?: string;
  entidadeId?: string;
  entidadeLabel?: string;
  status?: string;
  statusLabel?: string;
  dataInicio?: string;
  dataFim?: string;
}

export interface RatingDimension {
  field_key: string;
  label: string;
  scaleMin: number;
  scaleMax: number;
  avg: number | null;
  count: number;
  distribution: { value: number; count: number; label?: string }[];
}

export interface ThemeItem {
  label: string;
  count: number;
  descricao: string;
}

export interface NarrativeReport {
  filters: NarrativeFilters;
  totalAcoes: number;
  totalRegistros: number;
  entidadesUnicas: number;
  atoresUnicos: number;
  ratingDimensions: RatingDimension[];
  textFields: { field_key: string; label: string; responseCount: number }[];
  themesByField: Record<string, ThemeItem[]>;
  highlights: { tipo: "destaque" | "alerta" | "padrao"; texto: string }[];
  resumoExecutivo: string;
  rankingEntidades: { id: string; nome: string; count: number }[];
  rankingAtores: { id: string; nome: string; count: number }[];
}

const isRatingField = (f: InstrumentField) =>
  f.field_type === "rating" ||
  (f.scale_min !== null && f.scale_max !== null && f.field_type !== "text" && f.field_type !== "textarea");

const isTextField = (f: InstrumentField) =>
  f.field_type === "textarea" || f.field_type === "text" || f.field_type === "string";

export interface NarrativeTextField {
  key: string;
  label: string;
}

/** Campos descritivos que devem alimentar a análise, incluindo chaves de formulários antigos. */
export const NARRATIVE_TEXT_FIELDS: Record<string, NarrativeTextField[]> = {
  registro_aula_compartilhada: [
    { key: "desafios_vivenciados", label: "Desafios Vivenciados" },
    { key: "anotacoes", label: "Anotações" },
  ],
  registro_formacao_coletiva: [
    { key: "anotacoes_formacao", label: "Anotações Formação" },
    { key: "desafios", label: "Desafios" },
    { key: "destaques_desafios", label: "Destaques Desafios" },
  ],
  registro_consultoria_pedagogica: [
    { key: "boas_praticas", label: "Boas Práticas" },
    { key: "pontos_preocupacao", label: "Pontos de Preocupação" },
    { key: "encaminhamentos", label: "Encaminhamentos" },
  ],
  registro_apoio_presencial: [
    { key: "devolutiva_temas", label: "Devolutiva Temas" },
    { key: "evidencias_observacao", label: "Evidências Observação" },
    { key: "devolutiva_participacao", label: "Devolutiva Participação" },
    { key: "devolutiva_encaminhamentos", label: "Devolutiva Encaminhamentos" },
    { key: "evidencias_trabalhadas", label: "Evidências Trabalhadas" },
    { key: "foco_escolhido_professor", label: "Foco Escolhido Professor" },
    { key: "encaminhamentos_professor", label: "Encaminhamentos Professor" },
    { key: "obrig_sugestoes", label: "Obrig. Sugestões" },
    { key: "plan_evidencias", label: "Plan. Evidências" },
    { key: "obrig_combinados", label: "Obrig. Combinados" },
    { key: "obrig_aspectos_pratica", label: "Obrig. Aspectos Prática" },
    { key: "obrig_perguntas_reflexao", label: "Obrig. Perguntas Reflexão" },
    { key: "gestao_evidencias", label: "Gestão Evidências" },
    { key: "estr_evidencias", label: "Estr. Evidências" },
  ],
  registro_planejamento_conjunto: [
    { key: "anotacoes", label: "Anotações" },
    { key: "contribuicoes", label: "Contribuições" },
    { key: "relato_desafios", label: "Relato Desafios" },
    { key: "monitoramento_aula", label: "Monitoramento Aula" },
    { key: "eficacia_justificativa", label: "Eficácia Justificativa" },
    { key: "participacao_professor", label: "Participação Professor" },
    { key: "contribuicoes_planejamento", label: "Contribuições Planejamento" },
  ],
  registro_encaminhamentos_internos: [
    { key: "informacao_interna", label: "Informação Interna" },
  ],
  registro_apoio_coordenador: [
    { key: "encaminhamentos_quais", label: "Encaminhamentos Quais" },
  ],
};

export const resolveNarrativeTextFields = (
  formType: string,
  fields: InstrumentField[],
): NarrativeTextField[] =>
  NARRATIVE_TEXT_FIELDS[formType] ??
  fields.filter(isTextField).map((f) => ({ key: f.field_key, label: f.label }));

export const narrativeTextValues = (value: unknown): string[] => {
  if (typeof value === "string") return value.trim() ? [value.trim()] : [];
  if (Array.isArray(value)) return value.flatMap(narrativeTextValues);
  return [];
};

export const buildNarrativeTextSamples = (
  textFields: NarrativeTextField[],
  registroIds: string[],
  responsesByRegistro: Map<string, Record<string, any>>,
) =>
  textFields.map((field) => {
    const values = registroIds.flatMap((id) =>
      narrativeTextValues(responsesByRegistro.get(id)?.[field.key]),
    );
    return { field_key: field.key, label: field.label, values };
  });

export function useNarrativeReport() {
  return useMutation<NarrativeReport, Error, { filters: NarrativeFilters; fields: InstrumentField[] }>({
    mutationFn: async ({ filters, fields }) => {
      // 1. Fetch registros_acao matching filters
      let regQuery = (supabase as any)
        .from("registros_acao")
        .select("id, data, status, aap_id, escola_id, programa, tipo, programacao_id, observacoes, avancos, dificuldades")
        .in("tipo", actionTypeAliases(filters.instrumento))
        .contains("programa", [filters.programa])
        .order("data", { ascending: false })
        .limit(5000);
      if (filters.atorId && filters.atorId !== "todos") regQuery = regQuery.eq("aap_id", filters.atorId);
      if (filters.entidadeId && filters.entidadeId !== "todos") regQuery = regQuery.eq("escola_id", filters.entidadeId);
      if (filters.status && filters.status !== "todos") regQuery = regQuery.eq("status", filters.status);
      if (filters.dataInicio) regQuery = regQuery.gte("data", filters.dataInicio);
      if (filters.dataFim) regQuery = regQuery.lte("data", filters.dataFim);
      const { data: registros, error: regErr } = await regQuery;
      if (regErr) throw regErr;
      const regs = (registros || []) as any[];
      const registroIds = regs.map((r) => r.id);

      // 2. Fetch responses
      const dedicated = DEDICATED_TABLES[filters.instrumento];
      const ratingFields = fields.filter(isRatingField);
      const textFields = resolveNarrativeTextFields(filters.instrumento, fields);
      type RowResp = Record<string, any>;
      let responsesByRegistro = new Map<string, RowResp>();

      if (registroIds.length > 0) {
        if (dedicated && !hasRegistroAcaoLink(dedicated)) {
          // Tabela agregada sem vínculo com registros_acao — sem respostas por registro
        } else if (dedicated) {
          const fieldKeys = Array.from(new Set([
            ...fields.map((f) => f.field_key),
            ...textFields.map((f) => f.key),
          ]));
          const cols = ["id", "registro_acao_id", ...fieldKeys].join(", ");
          const data = await fetchInChunks(dedicated, cols, "registro_acao_id", registroIds);
          (data || []).forEach((r: any) => {
            if (!responsesByRegistro.has(r.registro_acao_id)) responsesByRegistro.set(r.registro_acao_id, r);
          });
        } else {
          const data = await fetchInChunks(
            "instrument_responses",
            "registro_acao_id, responses",
            "registro_acao_id",
            registroIds,
            (query) => query.eq("form_type", filters.instrumento),
          );
          (data || []).forEach((r: any) => {
            if (!responsesByRegistro.has(r.registro_acao_id))
              responsesByRegistro.set(r.registro_acao_id, r.responses || {});
          });
        }
      }

      // Only consider registros with response data
      const regsWithResp = regs.filter((r) => responsesByRegistro.has(r.id));
      const totalRegistros = regsWithResp.length;

      // 3. Aggregations — rating dimensions
      const isRedesScale = (f: InstrumentField) => (f.scale_min ?? 0) === 0 && (f.scale_max ?? 0) === 2;

      const ratingDimensions: RatingDimension[] = ratingFields.map((f) => {
        const min = f.scale_min ?? 0;
        const max = f.scale_max ?? 4;
        const dist = new Map<number, number>();
        let sum = 0;
        let n = 0;
        const excludeZero = !isRedesScale(f);
        for (const r of regsWithResp) {
          const resp = responsesByRegistro.get(r.id)!;
          const raw = resp[f.field_key];
          const num = typeof raw === "number" ? raw : Number(raw);
          if (!Number.isFinite(num)) continue;
          if (excludeZero && num === 0) continue;
          dist.set(num, (dist.get(num) || 0) + 1);
          sum += num;
          n += 1;
        }
        const distribution: RatingDimension["distribution"] = [];
        for (let v = min; v <= max; v++) {
          const lbl = f.scale_labels?.find((s) => s.value === v)?.label;
          distribution.push({ value: v, count: dist.get(v) || 0, label: lbl });
        }
        return {
          field_key: f.field_key,
          label: f.label,
          scaleMin: min,
          scaleMax: max,
          avg: n > 0 ? sum / n : null,
          count: n,
          distribution,
        };
      });

      // 4. Text samples per field
      const textSamples = buildNarrativeTextSamples(
        textFields,
        regsWithResp.map((r) => r.id),
        responsesByRegistro,
      );

      // 4b. Campos de texto genéricos (registro / programação)
      const genericFields = GENERIC_TEXT_FIELDS[filters.instrumento] || [];
      if (genericFields.length > 0 && regs.length > 0) {
        let progById = new Map<string, any>();
        if (genericFields.some((g) => g.source === "programacao")) {
          const progIds = Array.from(new Set(regs.map((r) => r.programacao_id).filter(Boolean)));
          if (progIds.length > 0) {
            const progCols = ["id", ...genericFields.filter((g) => g.source === "programacao").map((g) => g.key)].join(", ");
            const progs = await fetchInChunks("programacoes", progCols, "id", progIds).catch(() => []);
            (progs || []).forEach((p: any) => progById.set(p.id, p));
          }
        }
        for (const g of genericFields) {
          const values: string[] = [];
          for (const r of regs) {
            const src = g.source === "programacao" ? (r.programacao_id ? progById.get(r.programacao_id) : null) : r;
            const v = src?.[g.key];
            if (typeof v === "string" && v.trim()) values.push(v.trim());
          }
          textSamples.push({ field_key: g.key, label: g.label, values });
        }
      }

      const textFieldsMeta = textSamples.map((s) => ({
        field_key: s.field_key,
        label: s.label,
        responseCount: s.values.length,
      }));

      // 5. Rankings (baseados em todas as ações do período/filtros)
      const escolaCounts = new Map<string, number>();
      regs.forEach((r) => {
        if (r.escola_id) escolaCounts.set(r.escola_id, (escolaCounts.get(r.escola_id) || 0) + 1);
      });
      const atorCounts = new Map<string, number>();
      regs.forEach((r) => {
        if (r.aap_id) atorCounts.set(r.aap_id, (atorCounts.get(r.aap_id) || 0) + 1);
      });
      const entidadesUnicas = escolaCounts.size;
      const atoresUnicos = atorCounts.size;

      const escolaIds = Array.from(escolaCounts.keys());
      let rankingEntidades: NarrativeReport["rankingEntidades"] = [];
      if (escolaIds.length > 0) {
        const escolas = await fetchInChunks("escolas", "id, nome", "id", escolaIds).catch(() => []);
        const nameById = new Map<string, string>();
        (escolas || []).forEach((e: any) => nameById.set(e.id, e.nome || "—"));
        rankingEntidades = Array.from(escolaCounts.entries())
          .map(([id, count]) => ({ id, nome: nameById.get(id) || "—", count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 15);
      }

      const atorIds = Array.from(atorCounts.keys());
      let rankingAtores: NarrativeReport["rankingAtores"] = [];
      if (atorIds.length > 0) {
        const perfis = await fetchInChunks("profiles", "id, nome", "id", atorIds).catch(() => []);
        const nomeById = new Map<string, string>();
        (perfis || []).forEach((p: any) => nomeById.set(p.id, p.nome || "—"));
        rankingAtores = Array.from(atorCounts.entries())
          .map(([id, count]) => ({ id, nome: nomeById.get(id) || "—", count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 15);
      }

      // 6. Call edge function for AI categorization
      let aiOut = {
        themesByField: {} as Record<string, ThemeItem[]>,
        highlights: [] as NarrativeReport["highlights"],
        resumoExecutivo: "",
      };

      const hasText = textSamples.some((s) => s.values.length > 0);
      if (regs.length > 0 && hasText) {
        const { data, error } = await supabase.functions.invoke("generate-narrative-report", {
          body: {
            formType: filters.instrumento,
            instrumentLabel: filters.instrumentoLabel,
            programa: filters.programa,
            programaLabel: filters.programaLabel,
            totalRegistros,
            textSamples,
          },
        });
        if (error) {
          throw new Error((data as any)?.error || error.message || "Falha ao gerar análise por IA");
        }
        aiOut = data as any;
      } else if (regs.length === 0) {
        aiOut.resumoExecutivo = "Nenhum registro encontrado para os filtros selecionados.";
      } else {
        aiOut.resumoExecutivo = `Foram considerados ${regs.length} registro(s), porém não há campos textuais preenchidos para gerar análise temática.`;
      }

      return {
        filters,
        totalAcoes: regs.length,
        totalRegistros,
        entidadesUnicas,
        atoresUnicos,
        ratingDimensions,
        textFields: textFieldsMeta,
        themesByField: aiOut.themesByField || {},
        highlights: aiOut.highlights || [],
        resumoExecutivo: aiOut.resumoExecutivo || "",
        rankingEntidades,
        rankingAtores,
      };
    },
  });
}
