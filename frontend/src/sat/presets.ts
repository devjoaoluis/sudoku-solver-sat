export type Board = number[][];

export interface PresetInfo {
  id: 'pdf' | 'outro' | 'unsat';
  label: string;
  description: string;
  board: Board;
}

export const TABULEIRO_PDF: Board = [
  [5, 3, 0, 0, 7, 0, 0, 0, 0],
  [6, 0, 0, 1, 9, 5, 0, 0, 0],
  [0, 9, 8, 0, 0, 0, 0, 6, 0],
  [8, 0, 0, 0, 6, 0, 0, 0, 3],
  [4, 0, 0, 8, 0, 3, 0, 0, 1],
  [7, 0, 0, 0, 2, 0, 0, 0, 6],
  [0, 6, 0, 0, 0, 0, 2, 8, 0],
  [0, 0, 0, 4, 1, 9, 0, 0, 5],
  [0, 0, 0, 0, 8, 0, 0, 7, 9],
];

export const OUTRO_SUDOKU: Board = [
  [8, 0, 0, 2, 0, 0, 0, 5, 0],
  [0, 1, 0, 0, 5, 4, 0, 0, 7],
  [0, 5, 2, 0, 0, 6, 4, 0, 0],
  [9, 0, 6, 1, 0, 0, 8, 0, 0],
  [0, 3, 0, 0, 8, 0, 0, 4, 0],
  [0, 0, 5, 0, 0, 7, 1, 0, 9],
  [0, 0, 8, 7, 0, 0, 5, 9, 0],
  [4, 0, 0, 5, 3, 0, 0, 6, 0],
  [0, 2, 0, 0, 0, 9, 0, 0, 3],
];

export const SUDOKU_INVALIDO: Board = [
  [5, 5, 0, 0, 7, 0, 0, 0, 0],
  [6, 0, 0, 1, 9, 5, 0, 0, 0],
  [0, 9, 8, 0, 0, 0, 0, 6, 0],
  [8, 0, 0, 0, 6, 0, 0, 0, 3],
  [4, 0, 0, 8, 0, 3, 0, 0, 1],
  [7, 0, 0, 0, 2, 0, 0, 0, 6],
  [0, 6, 0, 0, 0, 0, 2, 8, 0],
  [0, 0, 0, 4, 1, 9, 0, 0, 5],
  [0, 0, 0, 0, 8, 0, 0, 7, 9],
];

export const PRESETS: PresetInfo[] = [
  {
    id: 'pdf',
    label: 'Sudoku da Atividade',
    description: 'Instância oficial da atividade do Prof. Alexandre Arruda (30 pistas).',
    board: TABULEIRO_PDF,
  },
  {
    id: 'outro',
    label: 'Outro Exemplo',
    description: 'Segundo tabuleiro de validação presente no notebook (33 pistas).',
    board: OUTRO_SUDOKU,
  },
  {
    id: 'unsat',
    label: 'Caso UNSAT',
    description: 'Tabuleiro com pistas conflitantes (5 e 5 na linha 1) para testar insatisfatibilidade.',
    board: SUDOKU_INVALIDO,
  },
];

export function createEmptyBoard(): Board {
  return Array.from({ length: 9 }, () => Array<number>(9).fill(0));
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}
