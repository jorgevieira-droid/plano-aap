import { describe, it, expect } from 'vitest';
import { chaveProfessor, mediaNotas, tendencia, extrairNotasApoio, nomesParecidos } from './evolucaoProfessor';

describe('evolução do professor', () => {
  it('agrupa por Professor + Escola ignorando maiúsculas, acentos e espaços extras', () => {
    expect(chaveProfessor('  José   Maria ', 'e1')).toBe(chaveProfessor('JOSE MARIA', 'e1'));
    expect(chaveProfessor('José Maria', 'e1')).not.toBe(chaveProfessor('José Maria', 'e2'));
  });

  it('em escala 1–4, zero é "não se aplica" e fica fora da média', () => {
    expect(mediaNotas({ a: 4, b: 0, c: 2 }, 1)).toBe(3);
  });

  it('em escala 0–3, zero é nota válida', () => {
    expect(mediaNotas({ a: 3, b: 0 }, 0)).toBe(1.5);
  });

  it('questão sem resposta não entra na média', () => {
    expect(mediaNotas({ a: 2, b: undefined, c: null }, 0)).toBe(2);
    expect(mediaNotas({}, 0)).toBeNull();
  });

  it('variação entre a primeira e a última ação', () => {
    expect(tendencia(1, 2)).toBe('subiu');
    expect(tendencia(2, 2)).toBe('manteve');
    expect(tendencia(3, 1)).toBe('caiu');
    expect(tendencia(null, 1)).toBeNull();
  });

  it('lê rubricas e práticas do Apoio Presencial, mantendo zero', () => {
    expect(
      extrairNotasApoio({ rubrica_1_key: 'rubrica_10', rubrica_1_nota: 2, rubrica_2_key: null, rubrica_2_nota: null, pratica_1_nota: 0, pratica_2_nota: null }),
    ).toEqual({ rubrica_10: 2, pratica_1: 0 });
  });

  it('aponta nomes parecidos somente na mesma escola', () => {
    const todos = [
      { nome: 'Adelvan', escolaId: 'e1' },
      { nome: 'Adelvan Silva', escolaId: 'e1' },
      { nome: 'Adelvan Souza', escolaId: 'e2' },
      { nome: 'Bia', escolaId: 'e1' },
    ];
    expect(nomesParecidos(todos[0], todos)).toEqual(['Adelvan Silva']);
  });
});
