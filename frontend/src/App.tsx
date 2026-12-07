import { useEffect, useMemo, useState } from 'react';
import { SatInspector } from './components/SatInspector';
import { SudokuGrid } from './components/SudokuGrid';
import {
  PRESETS,
  TABULEIRO_PDF,
  cloneBoard,
  createEmptyBoard,
  type Board,
} from './sat/presets';
import {
  TOTAL_VARIAVEIS,
  findClueConflicts,
  resolverSudokuLocal,
  type SolveResult,
} from './sat/sudokuSat';

type EngineMode = 'local-cnf' | 'python-glucose4';
type ThemeMode = 'auto' | 'light' | 'dark';
type StatusKind = 'neutral' | 'sat' | 'unsat';

function computeClueMask(board: Board): boolean[][] {
  return board.map((row) => row.map((v) => v !== 0));
}

export function App() {
  const [board, setBoard] = useState<Board>(() => cloneBoard(TABULEIRO_PDF));
  const [isClue, setIsClue] = useState<boolean[][]>(() => computeClueMask(TABULEIRO_PDF));
  const [activePreset, setActivePreset] = useState<string>('pdf');
  const [activeCell, setActiveCell] = useState<{ r: number; c: number }>({ r: 0, c: 0 });

  const [engine, setEngine] = useState<EngineMode>('local-cnf');
  const [pythonOnline, setPythonOnline] = useState<boolean | null>(null);
  const [solving, setSolving] = useState(false);

  const [statusText, setStatusText] = useState('Pronto');
  const [statusKind, setStatusKind] = useState<StatusKind>('neutral');
  const [lastResult, setLastResult] = useState<SolveResult | null>(null);
  const [message, setMessage] = useState(
    'Tabuleiro da atividade carregado. Edite células, navegue com as setas e clique em Resolver com SAT.',
  );

  const [theme, setTheme] = useState<ThemeMode>('auto');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'auto') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', theme);
    }
  }, [theme]);

  useEffect(() => {
    if (window.location.hostname.endsWith('.github.io')) {
      setPythonOnline(false);
      return;
    }

    let cancelled = false;
    fetch('/api/health')
      .then((res) => {
        if (!cancelled) setPythonOnline(res.ok);
      })
      .catch(() => {
        if (!cancelled) setPythonOnline(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const conflicts = useMemo(() => findClueConflicts(board, isClue), [board, isClue]);
  const hasConflict = useMemo(
    () => conflicts.some((row) => row.some(Boolean)),
    [conflicts],
  );

  const loadBoard = (matrix: Board, presetId: string, label: string) => {
    setBoard(cloneBoard(matrix));
    setIsClue(computeClueMask(matrix));
    setActivePreset(presetId);
    setStatusText('Pronto');
    setStatusKind('neutral');
    setLastResult(null);
    setMessage(`${label} carregado. Clique em Resolver com SAT.`);
  };

  const handleClearSolution = () => {
    setBoard((prev) =>
      prev.map((row, r) => row.map((v, c) => (isClue[r][c] ? v : 0))),
    );
    setStatusText('Aguardando');
    setStatusKind('neutral');
    setLastResult(null);
    setMessage('Valores deduzidos removidos. Pistas iniciais preservadas.');
  };

  const handleClearAll = () => {
    loadBoard(createEmptyBoard(), 'custom', 'Tabuleiro vazio');
  };

  const handleCellChange = (r: number, c: number, value: number) => {
    setBoard((prev) => {
      const next = cloneBoard(prev);
      next[r][c] = value;
      return next;
    });
    setIsClue((prev) => {
      const next = prev.map((row) => [...row]);
      next[r][c] = value !== 0;
      return next;
    });
    setActivePreset('custom');
    if (statusKind !== 'neutral') {
      setStatusText('Editado');
      setStatusKind('neutral');
    }
  };

  const extractClueMatrix = (): Board =>
    board.map((row, r) => row.map((v, c) => (isClue[r][c] ? v : 0)));

  const handleSolve = async () => {
    const pistas = extractClueMatrix();
    setSolving(true);
    setStatusText('Resolvendo...');
    setStatusKind('neutral');

    try {
      let resultado: SolveResult;

      if (engine === 'python-glucose4') {
        const resp = await fetch('/api/solve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tabuleiro: pistas }),
        });

        if (!resp.ok) {
          throw new Error(
            `API Python indisponível (HTTP ${resp.status}). Inicie backend/server.py ou use o Solver Local.`,
          );
        }

        const data = (await resp.json()) as Omit<SolveResult, 'motor'>;
        if (data.erro) {
          throw new Error(data.erro);
        }
        resultado = { ...data, motor: 'python-glucose4' };
      } else {
        resultado = resolverSudokuLocal(pistas);
      }

      setLastResult(resultado);

      if (!resultado.sat || !resultado.solucao) {
        setBoard(cloneBoard(pistas));
        setStatusText('UNSAT (Sem solução)');
        setStatusKind('unsat');
        setMessage(
          'Fórmula insatisfatível — existem pistas conflitantes que violam as restrições do Sudoku.',
        );
        return;
      }

      setBoard(cloneBoard(resultado.solucao));
      setStatusText('SAT (Resolvido)');
      setStatusKind('sat');
      setMessage(
        resultado.motor === 'python-glucose4'
          ? 'Valoração encontrada pelo solver Glucose4 (python-sat).'
          : 'Valoração encontrada pelo solver SAT CNF local (729 variáveis).',
      );
    } catch (err) {
      setStatusText('Erro');
      setStatusKind('unsat');
      setMessage(
        err instanceof Error ? err.message : 'Falha inesperada ao executar o solver SAT.',
      );
    } finally {
      setSolving(false);
    }
  };

  return (
    <div className="app-shell">
      <a href="#main-solver" className="skip-link visually-hidden">
        Ir para o conteúdo principal
      </a>

      <header className="app-header">
        <div className="header-inner">
          <div className="brand-group">
            <span className="brand-eyebrow">Lógica para Computação</span>
            <h1 className="brand-title">Sudoku SAT Solver</h1>
          </div>

          <div className="header-controls">
            <label htmlFor="engine-select" className="visually-hidden">
              Motor SAT
            </label>
            <select
              id="engine-select"
              className="header-select"
              value={engine}
              onChange={(e) => setEngine(e.target.value as EngineMode)}
            >
              <option value="local-cnf">Motor: SAT Local (CNF JS)</option>
              <option value="python-glucose4">
                Motor: Python Glucose4 {pythonOnline ? '(Online)' : '(Offline)'}
              </option>
            </select>

            <label htmlFor="theme-select" className="visually-hidden">
              Tema da interface
            </label>
            <select
              id="theme-select"
              className="header-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeMode)}
            >
              <option value="auto">Tema: Automático</option>
              <option value="light">Tema: Claro</option>
              <option value="dark">Tema: Escuro</option>
            </select>
          </div>
        </div>
      </header>

      <main id="main-solver" className="main-content" tabIndex={-1}>
        <section className="card" aria-labelledby="heading-tabuleiro">
          <div className="card-header">
            <h2 id="heading-tabuleiro" className="card-title">
              Tabuleiro Interativo 9×9
            </h2>
            <span
              className={`status-badge ${statusKind !== 'neutral' ? statusKind : ''}`}
              aria-live="polite"
            >
              {statusText}
            </span>
          </div>

          <div className="btn-row" role="group" aria-label="Exemplos e ações do tabuleiro">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`btn ${activePreset === preset.id ? 'btn-active' : ''}`}
                onClick={() => loadBoard(preset.board, preset.id, preset.label)}
              >
                {preset.label}
              </button>
            ))}
            <button type="button" className="btn" onClick={handleClearSolution}>
              Limpar Solução
            </button>
            <button type="button" className="btn" onClick={handleClearAll}>
              Limpar Tudo
            </button>
          </div>

          <SudokuGrid
            board={board}
            isClue={isClue}
            conflicts={conflicts}
            activeCell={activeCell}
            onSelectCell={(r, c) => setActiveCell({ r, c })}
            onCellChange={handleCellChange}
          />

          <div className="keypad" role="group" aria-label="Teclado numérico rápido">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <button
                key={num}
                type="button"
                className="btn keypad-btn"
                onClick={() => handleCellChange(activeCell.r, activeCell.c, num)}
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              className="btn keypad-btn keypad-btn-clear"
              onClick={() => handleCellChange(activeCell.r, activeCell.c, 0)}
            >
              Apagar
            </button>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSolve}
            disabled={solving}
          >
            {solving ? 'Resolvendo...' : 'Resolver com SAT'}
          </button>

          <div className="metrics-box" aria-live="polite">
            <p style={{ margin: 0 }}>
              {hasConflict && statusKind === 'neutral'
                ? 'Aviso: há dígitos repetidos nas pistas atuais (a fórmula resultará em UNSAT). '
                : null}
              {message}
            </p>

            {lastResult && (
              <div className="metrics-grid">
                <div className="metric-item">
                  <span className="metric-label">Variáveis</span>
                  <span className="metric-value">{TOTAL_VARIAVEIS}</span>
                </div>
                <div className="metric-item">
                  <span className="metric-label">Cláusulas</span>
                  <span className="metric-value">
                    {lastResult.total_clausulas.toLocaleString('pt-BR')} ({lastResult.total_pistas}{' '}
                    pistas)
                  </span>
                </div>
                <div className="metric-item">
                  <span className="metric-label">Tempo</span>
                  <span className="metric-value">{lastResult.tempo_ms} ms</span>
                </div>
                <div className="metric-item">
                  <span className="metric-label">
                    {lastResult.stats ? 'Propagações / Decisões' : 'Solver'}
                  </span>
                  <span className="metric-value">
                    {lastResult.stats
                      ? `${lastResult.stats.propagacoes} / ${lastResult.stats.decisoes}`
                      : 'Glucose4'}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="legend">
            <span className="legend-item">
              <span className="legend-dot" style={{ background: 'var(--text-primary)' }} />
              Pista inicial
            </span>
            <span className="legend-item">
              <span className="legend-dot" style={{ background: 'var(--text-solved)' }} />
              Deduzido pelo solver SAT
            </span>
            <span className="legend-item">
              <span className="legend-dot" style={{ background: 'var(--text-conflict)' }} />
              Conflito direto
            </span>
          </div>
        </section>

        <SatInspector board={board} isClue={isClue} activeCell={activeCell} />
      </main>

      <footer className="app-footer">
        Atividade de Lógica para Computação — Prof. Alexandre Arruda · Modelagem SAT em CNF
      </footer>
    </div>
  );
}

export default App;
