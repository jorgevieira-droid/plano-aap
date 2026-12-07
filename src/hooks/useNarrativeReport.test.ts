import { describe, expect, it } from "vitest";
import type { InstrumentField } from "@/hooks/useInstrumentFields";
import {
  buildNarrativeTextSamples,
  chunkArray,
  NARRATIVE_TEXT_FIELDS,
  resolveNarrativeTextFields,
} from "@/hooks/useNarrativeReport";

const expectedKeys: Record<string, string[]> = {
  registro_aula_compartilhada: ["desafios_vivenciados", "anotacoes"],
  registro_formacao_coletiva: ["anotacoes_formacao", "desafios", "destaques_desafios"],
  registro_consultoria_pedagogica: ["boas_praticas", "pontos_preocupacao", "encaminhamentos"],
  registro_apoio_presencial: [
    "devolutiva_temas",
    "evidencias_observacao",
    "devolutiva_participacao",
    "devolutiva_encaminhamentos",
    "evidencias_trabalhadas",
    "foco_escolhido_professor",
    "encaminhamentos_professor",
    "obrig_sugestoes",
    "plan_evidencias",
    "obrig_combinados",
    "obrig_aspectos_pratica",
    "obrig_perguntas_reflexao",
    "gestao_evidencias",
    "estr_evidencias",
  ],
  registro_planejamento_conjunto: [
    "anotacoes",
    "contribuicoes",
    "relato_desafios",
    "monitoramento_aula",
    "eficacia_justificativa",
    "participacao_professor",
    "contribuicoes_planejamento",
  ],
  registro_encaminhamentos_internos: ["informacao_interna"],
  registro_apoio_coordenador: ["encaminhamentos_quais"],
};

describe("campos descritivos do relatório narrativo", () => {
  it.each(Object.entries(expectedKeys))(
    "usa exatamente os campos aprovados para %s",
    (formType, keys) => {
      expect(resolveNarrativeTextFields(formType, []).map((field) => field.key)).toEqual(keys);
    },
  );

  it("mantém a configuração atual dos instrumentos sem lista própria", () => {
    const fields = [
      { field_key: "comentario", label: "Comentário", field_type: "textarea" },
      { field_key: "nota", label: "Nota", field_type: "rating" },
    ] as InstrumentField[];

    expect(resolveNarrativeTextFields("outro_instrumento", fields)).toEqual([
      { key: "comentario", label: "Comentário" },
    ]);
  });

  it("converte seleções múltiplas em texto e não envia campos fora da lista", () => {
    const responses = new Map<string, Record<string, any>>([
      ["registro-1", {
        anotacoes: "  Anotação preenchida  ",
        contribuicoes: ["Estudo do MD", "", "Recursos pedagógicos"],
        relato_desafios: "   ",
        campo_nao_solicitado: "Não deve ser analisado",
      }],
    ]);
    const fields = resolveNarrativeTextFields("registro_planejamento_conjunto", []);

    const samples = buildNarrativeTextSamples(fields, ["registro-1"], responses);

    expect(samples).toHaveLength(expectedKeys.registro_planejamento_conjunto.length);
    expect(samples.find((sample) => sample.field_key === "anotacoes")?.values).toEqual([
      "Anotação preenchida",
    ]);
    expect(samples.find((sample) => sample.field_key === "contribuicoes")?.values).toEqual([
      "Estudo do MD",
      "Recursos pedagógicos",
    ]);
    expect(samples.find((sample) => sample.field_key === "relato_desafios")?.values).toEqual([]);
    expect(samples.some((sample) => sample.field_key === "campo_nao_solicitado")).toBe(false);
  });

  it("mantém as listas na mesma ordem aprovada", () => {
    for (const [formType, keys] of Object.entries(expectedKeys)) {
      expect(NARRATIVE_TEXT_FIELDS[formType].map((field) => field.key)).toEqual(keys);
    }
  });
});

describe("consultas do relatório narrativo em lotes", () => {
  it("divide 667 IDs em lotes de até 150 sem perder nenhum", () => {
    const ids = Array.from({ length: 667 }, (_, index) => `registro-${index + 1}`);

    const chunks = chunkArray(ids);

    expect(chunks.map((chunk) => chunk.length)).toEqual([150, 150, 150, 150, 67]);
    expect(chunks.every((chunk) => chunk.length <= 150)).toBe(true);
    expect(chunks.flat()).toEqual(ids);
  });
});
