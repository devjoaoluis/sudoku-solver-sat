import type { Board } from "./presets";

export const TOTAL_VARIAVEIS = 729;

export interface SolveStats {
  propagacoes: number;
  decisoes: number;
  conflitos: number;
}

export interface SolveResult {
  sat: boolean;
  solucao: Board | null;
  total_clausulas: number;
  total_pistas: number;
  tempo_ms: number;
  motor: "local-cnf" | "python-glucose4";
  stats?: SolveStats;
  erro?: string;
}

export interface FormulaBreakdown {
  umPorPosicao: number;
  umPorLinha: number;
  umPorColuna: number;
  umPorQuadrante: number;
  totalBase: number;
}

/**
 * Codifica linha (0..8), coluna (0..8) e valor (1..9) em variável única (1..729).
 * Espelha exatamente `codifica(r, c, v)` do notebook Python.
 */
export function codifica(r: number, c: number, v: number): number {
  return 81 * r + 9 * c + v;
}

/**
 * Decodifica uma variável (1..729) em { r, c, v }.
 */
export function decodifica(x: number): { r: number; c: number; v: number } {
  const n = x - 1;
  const r = Math.floor(n / 81);
  const c = Math.floor(n / 9) % 9;
  const v = (n % 9) + 1;
  return { r, c, v };
}

/**
 * Dado um grupo de variáveis, gera cláusulas que garantem no máximo uma verdadeira.
 */
export function noMaxUm(grupo: number[]): number[][] {
  const clausulas: number[][] = [];
  for (let i = 0; i < grupo.length; i++) {
    for (let j = i + 1; j < grupo.length; j++) {
      const a = grupo[i];
      const b = grupo[j];
      clausulas.push(a < b ? [-a, -b] : [-b, -a]);
    }
  }
  return clausulas;
}

/**
 * Garante exatamente um valor (1..9) por célula (pelo menos 1 + no máximo 1).
 */
export function umPorPosicao(): number[][] {
  const clausulas: number[][] = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const grupo: number[] = [];
      for (let v = 1; v <= 9; v++) {
        grupo.push(codifica(r, c, v));
      }
      clausulas.push(grupo);
      clausulas.push(...noMaxUm(grupo));
    }
  }
  return clausulas;
}

/**
 * Garante no máximo uma ocorrência de cada valor por linha.
 */
export function umPorL(): number[][] {
  const clausulas: number[][] = [];
  for (let r = 0; r < 9; r++) {
    for (let v = 1; v <= 9; v++) {
      const grupo: number[] = [];
      for (let c = 0; c < 9; c++) {
        grupo.push(codifica(r, c, v));
      }
      clausulas.push(...noMaxUm(grupo));
    }
  }
  return clausulas;
}

/**
 * Garante no máximo uma ocorrência de cada valor por coluna.
 */
export function umPorC(): number[][] {
  const clausulas: number[][] = [];
  for (let c = 0; c < 9; c++) {
    for (let v = 1; v <= 9; v++) {
      const grupo: number[] = [];
      for (let r = 0; r < 9; r++) {
        grupo.push(codifica(r, c, v));
      }
      clausulas.push(...noMaxUm(grupo));
    }
  }
  return clausulas;
}

/**
 * Garante no máximo uma ocorrência de cada valor em cada quadrante 3x3.
 */
export function umPor3x3(): number[][] {
  const clausulas: number[][] = [];
  for (const inicioR of [0, 3, 6]) {
    for (const inicioC of [0, 3, 6]) {
      for (let v = 1; v <= 9; v++) {
        const grupo: number[] = [];
        for (let r = inicioR; r < inicioR + 3; r++) {
          for (let c = inicioC; c < inicioC + 3; c++) {
            grupo.push(codifica(r, c, v));
          }
        }
        clausulas.push(...noMaxUm(grupo));
      }
    }
  }
  return clausulas;
}

/**
 * Gera cláusulas unitárias para as pistas iniciais do tabuleiro.
 */
export function gerarPistas(tabuleiro: Board): number[][] {
  const clausulas: number[][] = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const v = tabuleiro[r][c];
      if (v !== 0) {
        clausulas.push([codifica(r, c, v)]);
      }
    }
  }
  return clausulas;
}

let cachedBaseClauses: number[][] | null = null;
let cachedBreakdown: FormulaBreakdown | null = null;

export function getBaseFormula(): {
  clauses: number[][];
  breakdown: FormulaBreakdown;
} {
  if (cachedBaseClauses && cachedBreakdown) {
    return { clauses: cachedBaseClauses, breakdown: cachedBreakdown };
  }

  const pos = umPorPosicao();
  const lin = umPorL();
  const col = umPorC();
  const box = umPor3x3();

  cachedBaseClauses = [...pos, ...lin, ...col, ...box];
  cachedBreakdown = {
    umPorPosicao: pos.length,
    umPorLinha: lin.length,
    umPorColuna: col.length,
    umPorQuadrante: box.length,
    totalBase: cachedBaseClauses.length,
  };

  return { clauses: cachedBaseClauses, breakdown: cachedBreakdown };
}

function validateBoard(tabuleiro: Board): void {
  if (tabuleiro.length !== 9 || tabuleiro.some((linha) => linha.length !== 9)) {
    throw new Error("O tabuleiro precisa ser uma matriz 9x9.");
  }
  for (const linha of tabuleiro) {
    for (const v of linha) {
      if (!Number.isInteger(v) || v < 0 || v > 9) {
        throw new Error(
          `Valor inválido no tabuleiro: ${v}. Use inteiros de 0 a 9.`,
        );
      }
    }
  }
}

/**
 * Identifica células com conflitos diretos nas pistas (mesma linha, coluna ou quadrante 3x3).
 */
export function findClueConflicts(
  tabuleiro: Board,
  isClue: boolean[][],
): boolean[][] {
  const conflicts = Array.from({ length: 9 }, () =>
    Array<boolean>(9).fill(false),
  );

  const markDuplicates = (coords: Array<[number, number]>) => {
    const seen = new Map<number, Array<[number, number]>>();
    for (const [r, c] of coords) {
      const val = tabuleiro[r][c];
      if (!isClue[r][c] || val === 0) continue;
      const list = seen.get(val) ?? [];
      list.push([r, c]);
      seen.set(val, list);
    }
    for (const list of seen.values()) {
      if (list.length > 1) {
        for (const [r, c] of list) {
          conflicts[r][c] = true;
        }
      }
    }
  };

  for (let i = 0; i < 9; i++) {
    markDuplicates(
      Array.from({ length: 9 }, (_, c) => [i, c] as [number, number]),
    );
    markDuplicates(
      Array.from({ length: 9 }, (_, r) => [r, i] as [number, number]),
    );
  }

  for (const br of [0, 3, 6]) {
    for (const bc of [0, 3, 6]) {
      const coords: Array<[number, number]> = [];
      for (let r = br; r < br + 3; r++) {
        for (let c = bc; c < bc + 3; c++) {
          coords.push([r, c]);
        }
      }
      markDuplicates(coords);
    }
  }

  return conflicts;
}

/**
 * Solver DPLL com Two-Watched Literals sobre a fórmula CNF completa (729 variáveis).
 */
function solveCnfDpll(
  numVars: number,
  clauses: number[][],
): { sat: boolean; model: Int8Array | null; stats: SolveStats } {
  const litToIdx = (lit: number) => (lit > 0 ? lit * 2 : -lit * 2 + 1);

  const assign = new Int8Array(numVars + 1); // 0 = unassigned, 1 = true, -1 = false
  const trail: number[] = [];
  let propHead = 0;

  const stats: SolveStats = {
    propagacoes: 0,
    decisoes: 0,
    conflitos: 0,
  };

  const watches: number[][][] = Array.from(
    { length: (numVars + 1) * 2 },
    () => [],
  );
  const workingClauses: number[][] = [];

  const litValue = (lit: number): number => {
    const v = assign[Math.abs(lit)];
    if (v === 0) return 0;
    return lit > 0 ? v : -v;
  };

  const enqueue = (lit: number): boolean => {
    const v = Math.abs(lit);
    const expected = lit > 0 ? 1 : -1;
    if (assign[v] !== 0) {
      return assign[v] === expected;
    }
    assign[v] = expected;
    trail.push(lit);
    return true;
  };

  // Inicializa cláusulas unitárias e watched literals
  for (const raw of clauses) {
    if (raw.length === 0) {
      return { sat: false, model: null, stats };
    }
    if (raw.length === 1) {
      if (!enqueue(raw[0])) {
        stats.conflitos++;
        return { sat: false, model: null, stats };
      }
      continue;
    }
    const c = [...raw];
    workingClauses.push(c);
    watches[litToIdx(c[0])].push(c);
    watches[litToIdx(c[1])].push(c);
  }

  const propagate = (): boolean => {
    while (propHead < trail.length) {
      const trueLit = trail[propHead++];
      stats.propagacoes++;
      const falseLit = -trueLit;
      const watchList = watches[litToIdx(falseLit)];

      let i = 0;
      while (i < watchList.length) {
        const clause = watchList[i];

        // Garante que clause[1] seja o literal falso
        if (clause[0] === falseLit) {
          clause[0] = clause[1];
          clause[1] = falseLit;
        }

        // Se clause[0] já é verdadeiro, cláusula satisfeita
        if (litValue(clause[0]) === 1) {
          i++;
          continue;
        }

        // Procura um novo literal não-falso para observar
        let moved = false;
        for (let k = 2; k < clause.length; k++) {
          if (litValue(clause[k]) !== -1) {
            clause[1] = clause[k];
            clause[k] = falseLit;
            watches[litToIdx(clause[1])].push(clause);
            watchList[i] = watchList[watchList.length - 1];
            watchList.pop();
            moved = true;
            break;
          }
        }

        if (moved) {
          continue;
        }

        // Nenhum outro literal não-falso: clause[0] precisa ser verdadeiro
        const firstVal = litValue(clause[0]);
        if (firstVal === -1) {
          stats.conflitos++;
          return false;
        }
        if (firstVal === 0) {
          enqueue(clause[0]);
        }
        i++;
      }
    }
    return true;
  };

  // Escolhe a próxima variável usando MRV nas 81 células (variáveis 1..729)
  const pickDecisionLit = (): number | null => {
    let bestCellCount = 10;
    let bestLit: number | null = null;

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        let cellHasTrue = false;
        let candidates = 0;
        let firstCandidate = 0;

        for (let v = 1; v <= 9; v++) {
          const lit = codifica(r, c, v);
          const val = assign[lit];
          if (val === 1) {
            cellHasTrue = true;
            break;
          }
          if (val === 0) {
            candidates++;
            if (firstCandidate === 0) firstCandidate = lit;
          }
        }

        if (!cellHasTrue) {
          if (candidates === 0) return null;
          if (candidates < bestCellCount) {
            bestCellCount = candidates;
            bestLit = firstCandidate;
            if (candidates === 1) return bestLit;
          }
        }
      }
    }

    if (bestLit !== null) return bestLit;

    for (let v = 1; v <= numVars; v++) {
      if (assign[v] === 0) return v;
    }
    return null;
  };

  const MAX_CONFLICTS = 250_000;

  interface Frame {
    lit: number;
    trailCheckpoint: number;
    triedFalse: boolean;
  }

  if (!propagate()) {
    return { sat: false, model: null, stats };
  }

  const stack: Frame[] = [];

  while (true) {
    const nextLit = pickDecisionLit();
    if (nextLit === null) {
      // Verifica se alguma célula ficou sem valor verdadeiro (segurança)
      let allAssigned = true;
      for (let v = 1; v <= numVars; v++) {
        if (assign[v] === 0) {
          allAssigned = false;
          break;
        }
      }
      if (allAssigned) {
        return { sat: true, model: assign, stats };
      }
    }

    if (nextLit !== null) {
      stats.decisoes++;
      const checkpoint = trail.length;
      enqueue(nextLit);
      if (propagate()) {
        stack.push({
          lit: nextLit,
          trailCheckpoint: checkpoint,
          triedFalse: false,
        });
        continue;
      }
    }

    // Backtrack
    if (stats.conflitos > MAX_CONFLICTS) {
      throw new Error("Limite de conflitos excedido durante a busca SAT.");
    }

    let backtracked = false;
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      while (trail.length > top.trailCheckpoint) {
        const l = trail.pop()!;
        assign[Math.abs(l)] = 0;
      }
      propHead = top.trailCheckpoint;

      if (!top.triedFalse) {
        top.triedFalse = true;
        enqueue(-top.lit);
        if (propagate()) {
          backtracked = true;
          break;
        }
      } else {
        stack.pop();
      }
    }

    if (!backtracked) {
      return { sat: false, model: null, stats };
    }
  }
}

/**
 * Resolve um tabuleiro Sudoku 9x9 usando a modelagem SAT CNF do notebook.
 */
export function resolverSudokuLocal(tabuleiro: Board): SolveResult {
  validateBoard(tabuleiro);

  const inicio = performance.now();
  const { clauses: baseClauses } = getBaseFormula();
  const pistas = gerarPistas(tabuleiro);
  const clausulas = [...baseClauses, ...pistas];

  const { sat, model, stats } = solveCnfDpll(TOTAL_VARIAVEIS, clausulas);
  const tempo_ms = Number((performance.now() - inicio).toFixed(2));

  if (!sat || !model) {
    return {
      sat: false,
      solucao: null,
      total_clausulas: clausulas.length,
      total_pistas: pistas.length,
      tempo_ms,
      motor: "local-cnf",
      stats,
    };
  }

  const solucao: Board = Array.from({ length: 9 }, () =>
    Array<number>(9).fill(0),
  );
  for (let x = 1; x <= TOTAL_VARIAVEIS; x++) {
    if (model[x] === 1) {
      const { r, c, v } = decodifica(x);
      solucao[r][c] = v;
    }
  }

  return {
    sat: true,
    solucao,
    total_clausulas: clausulas.length,
    total_pistas: pistas.length,
    tempo_ms,
    motor: "local-cnf",
    stats,
  };
}
