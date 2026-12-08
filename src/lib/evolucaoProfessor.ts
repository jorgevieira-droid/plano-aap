// Regras da linha do tempo de evolução do professor (sem dependência de React).

export type Notas = Record<string, number>;

/** Ignora maiúsculas, acentos e espaços extras. */
export const normalizarNome = (nome?: string | null): string =>
  (nome || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/** Mesmo critério dos relatórios: Professor + Escola. */
export const chaveProfessor = (nome?: string | null, escolaId?: string | null): string =>
  `${normalizarNome(nome)}|${escolaId || ''}`;

/** Zero só é nota válida quando a escala começa em zero; nas demais significa "não se aplica". */
export const notasValidas = (notas: Record<string, unknown>, scaleMin: number): number[] =>
  Object.values(notas).filter(
    (v): v is number => typeof v === 'number' && !Number.isNaN(v) && (scaleMin === 0 || v !== 0),
  );

export const mediaNotas = (notas: Record<string, unknown>, scaleMin: number): number | null => {
  const vals = notasValidas(notas, scaleMin);
  return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null;
};

export type Tendencia = 'subiu' | 'manteve' | 'caiu';

export const tendencia = (primeira: number | null, ultima: number | null): Tendencia | null => {
  if (primeira === null || ultima === null) return null;
  const diff = ultima - primeira;
  if (Math.abs(diff) < 0.005) return 'manteve';
  return diff > 0 ? 'subiu' : 'caiu';
};

const toNota = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Apoio Presencial guarda a rubrica escolhida e a nota em campos separados. */
export const extrairNotasApoio = (responses: Record<string, unknown> | null | undefined): Notas => {
  const out: Notas = {};
  const r = responses || {};
  for (const i of [1, 2]) {
    const key = r[`rubrica_${i}_key`];
    const nota = toNota(r[`rubrica_${i}_nota`]);
    if (typeof key === 'string' && key && nota !== null) out[key] = nota;
  }
  for (const i of [1, 2, 3]) {
    const nota = toNota(r[`pratica_${i}_nota`]);
    if (nota !== null) out[`pratica_${i}`] = nota;
  }
  return out;
};

/** Lê notas numéricas das chaves informadas (aceita prefixo, ex.: "nota_"). */
export const extrairNotas = (
  origem: Record<string, unknown> | null | undefined,
  keys: string[],
  prefixo = '',
): Notas => {
  const out: Notas = {};
  for (const k of keys) {
    const nota = toNota((origem || {})[`${prefixo}${k}`]);
    if (nota !== null) out[k] = nota;
  }
  return out;
};

/** Nomes diferentes na mesma escola que começam pela mesma palavra (possível mesma pessoa). */
export const nomesParecidos = (
  alvo: { nome: string; escolaId: string | null },
  todos: { nome: string; escolaId: string | null }[],
): string[] => {
  const base = normalizarNome(alvo.nome);
  const primeiro = base.split(' ')[0];
  if (!primeiro) return [];
  const vistos = new Set<string>();
  const out: string[] = [];
  for (const p of todos) {
    if ((p.escolaId || '') !== (alvo.escolaId || '')) continue;
    const n = normalizarNome(p.nome);
    if (n === base || n.split(' ')[0] !== primeiro || vistos.has(n)) continue;
    vistos.add(n);
    out.push(p.nome.trim());
  }
  return out.sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
};
