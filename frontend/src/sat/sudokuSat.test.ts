import { describe, expect, it } from 'vitest';
import { OUTRO_SUDOKU, SUDOKU_INVALIDO, TABULEIRO_PDF, createEmptyBoard } from './presets';
import {
  codifica,
  decodifica,
  getBaseFormula,
  resolverSudokuLocal,
} from './sudokuSat';

function isValidSolvedSudoku(board: number[][]): boolean {
  const expected = '1,2,3,4,5,6,7,8,9';
  for (let r = 0; r < 9; r++) {
    if ([...board[r]].sort((a, b) => a - b).join(',') !== expected) return false;
  }
  for (let c = 0; c < 9; c++) {
    const col = Array.from({ length: 9 }, (_, r) => board[r][c]);
    if (col.sort((a, b) => a - b).join(',') !== expected) return false;
  }
  for (let br = 0; br < 9; br += 3) {
    for (let bc = 0; bc < 9; bc += 3) {
      const box: number[] = [];
      for (let r = br; r < br + 3; r++) {
        for (let c = bc; c < bc + 3; c++) {
          box.push(board[r][c]);
        }
      }
      if (box.sort((a, b) => a - b).join(',') !== expected) return false;
    }
  }
  return true;
}

describe('Modelagem SAT Sudoku', () => {
  it('codifica e decodifica todas as 729 variáveis corretamente', () => {
    const seen = new Set<number>();
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        for (let v = 1; v <= 9; v++) {
          const x = codifica(r, c, v);
          expect(x).toBeGreaterThanOrEqual(1);
          expect(x).toBeLessThanOrEqual(729);
          expect(seen.has(x)).toBe(false);
          seen.add(x);
          expect(decodifica(x)).toEqual({ r, c, v });
        }
      }
    }
    expect(seen.size).toBe(729);
  });

  it('gera exatamente 11.745 cláusulas base como no notebook', () => {
    const { breakdown } = getBaseFormula();
    expect(breakdown.umPorPosicao).toBe(2997);
    expect(breakdown.umPorLinha).toBe(2916);
    expect(breakdown.umPorColuna).toBe(2916);
    expect(breakdown.umPorQuadrante).toBe(2916);
    expect(breakdown.totalBase).toBe(11745);
  });

  it('resolve o TABULEIRO_PDF da atividade corretamente', () => {
    const res = resolverSudokuLocal(TABULEIRO_PDF);
    expect(res.sat).toBe(true);
    expect(res.total_pistas).toBe(30);
    expect(res.total_clausulas).toBe(11745 + 30);
    expect(res.solucao).not.toBeNull();
    expect(isValidSolvedSudoku(res.solucao!)).toBe(true);
    // Garante que as pistas iniciais foram preservadas
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (TABULEIRO_PDF[r][c] !== 0) {
          expect(res.solucao![r][c]).toBe(TABULEIRO_PDF[r][c]);
        }
      }
    }
  });

  it('resolve OUTRO_SUDOKU corretamente', () => {
    const res = resolverSudokuLocal(OUTRO_SUDOKU);
    expect(res.sat).toBe(true);
    expect(res.total_pistas).toBe(33);
    expect(res.solucao).not.toBeNull();
    expect(isValidSolvedSudoku(res.solucao!)).toBe(true);
  });

  it('detecta SUDOKU_INVALIDO como UNSAT', () => {
    const res = resolverSudokuLocal(SUDOKU_INVALIDO);
    expect(res.sat).toBe(false);
    expect(res.solucao).toBeNull();
  });

  it('detecta UNSAT indireto sem duplicatas óbvias nas pistas', () => {
    // Célula (0,0) não tem nenhum candidato válido (1..9 bloqueados por linha/coluna/bloco)
    const unsatIndireto = createEmptyBoard();
    unsatIndireto[0][1] = 1;
    unsatIndireto[0][2] = 2;
    unsatIndireto[0][3] = 3;
    unsatIndireto[1][0] = 4;
    unsatIndireto[2][0] = 5;
    unsatIndireto[1][1] = 6;
    unsatIndireto[2][2] = 7;
    unsatIndireto[3][0] = 8;
    unsatIndireto[4][0] = 9;
    const res = resolverSudokuLocal(unsatIndireto);
    expect(res.sat).toBe(false);
    expect(res.solucao).toBeNull();
  });

  it('resolve um tabuleiro vazio', () => {
    const res = resolverSudokuLocal(createEmptyBoard());
    expect(res.sat).toBe(true);
    expect(res.total_pistas).toBe(0);
    expect(res.solucao).not.toBeNull();
    expect(isValidSolvedSudoku(res.solucao!)).toBe(true);
  });
});
