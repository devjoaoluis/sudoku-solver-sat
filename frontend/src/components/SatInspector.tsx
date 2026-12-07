import { useState } from 'react';
import type { Board } from '../sat/presets';
import {
  TOTAL_VARIAVEIS,
  codifica,
  gerarPistas,
  getBaseFormula,
} from '../sat/sudokuSat';

interface SatInspectorProps {
  board: Board;
  isClue: boolean[][];
  activeCell: { r: number; c: number };
}

export function SatInspector({ board, isClue, activeCell }: SatInspectorProps) {
  const [copied, setCopied] = useState(false);
  const { breakdown } = getBaseFormula();

  const { r, c } = activeCell;
  const currentVal = board[r][c];
  const cellIsClue = isClue[r][c];
  const pistas = gerarPistas(board);

  const handleCopyPythonMatrix = async () => {
    const formatted =
      'TABULEIRO = [\n' +
      board.map((row) => `    [${row.join(', ')}],`).join('\n') +
      '\n]';
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="side-stack">
      <section className="card" aria-labelledby="heading-modelagem">
        <div className="card-header">
          <h2 id="heading-modelagem" className="card-title">
            Modelagem CNF do Notebook
          </h2>
          <span className="status-badge">{TOTAL_VARIAVEIS} variáveis</span>
        </div>

        <ul className="rule-list">
          <li className="rule-item">
            <div>
              <span className="rule-name">umPorPosicao()</span>
              <span className="rule-desc">
                Cada célula possui exatamente 1 dígito (pelo menos 1 + no máximo 1).
              </span>
            </div>
            <span className="rule-count">
              {breakdown.umPorPosicao.toLocaleString('pt-BR')}
            </span>
          </li>

          <li className="rule-item">
            <div>
              <span className="rule-name">umPorL()</span>
              <span className="rule-desc">
                Nenhum número de 1 a 9 se repete na mesma linha.
              </span>
            </div>
            <span className="rule-count">
              {breakdown.umPorLinha.toLocaleString('pt-BR')}
            </span>
          </li>

          <li className="rule-item">
            <div>
              <span className="rule-name">umPorC()</span>
              <span className="rule-desc">
                Nenhum número de 1 a 9 se repete na mesma coluna.
              </span>
            </div>
            <span className="rule-count">
              {breakdown.umPorColuna.toLocaleString('pt-BR')}
            </span>
          </li>

          <li className="rule-item">
            <div>
              <span className="rule-name">umPor3x3()</span>
              <span className="rule-desc">
                Nenhum número de 1 a 9 se repete em cada quadrante 3×3.
              </span>
            </div>
            <span className="rule-count">
              {breakdown.umPorQuadrante.toLocaleString('pt-BR')}
            </span>
          </li>

          <li className="rule-item">
            <div>
              <span className="rule-name">gerar_pistas()</span>
              <span className="rule-desc">
                Cláusulas unitárias fixando os valores iniciais do tabuleiro.
              </span>
            </div>
            <span className="rule-count">+{pistas.length}</span>
          </li>
        </ul>

        <div className="formula-total">
          <span>Total na fórmula atual</span>
          <span>
            {(breakdown.totalBase + pistas.length).toLocaleString('pt-BR')} cláusulas
          </span>
        </div>
      </section>

      <section className="card" aria-labelledby="heading-inspetor">
        <div className="card-header">
          <h2 id="heading-inspetor" className="card-title">
            Inspetor da Célula ({r + 1}, {c + 1})
          </h2>
          <button type="button" className="btn" onClick={handleCopyPythonMatrix}>
            {copied ? 'Copiado!' : 'Copiar matriz Python'}
          </button>
        </div>

        <p style={{ margin: '0 0 8px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          Codificação <code>codifica({r}, {c}, v) = 81·{r} + 9·{c} + v</code>:
        </p>

        <div className="inspector-vars">
          {Array.from({ length: 9 }, (_, idx) => {
            const v = idx + 1;
            const x = codifica(r, c, v);
            const isTrue = currentVal === v;
            const isFalse = currentVal !== 0 && currentVal !== v;
            const chipClass = isTrue
              ? 'var-chip is-true'
              : isFalse
                ? 'var-chip is-false'
                : 'var-chip';

            return (
              <div key={v} className={chipClass}>
                <span>
                  v={v} → x<sub>{x}</sub>
                </span>
                <span>{isTrue ? 'V' : isFalse ? 'F' : '?'}</span>
              </div>
            );
          })}
        </div>

        <div className="code-snippet">
          {currentVal !== 0
            ? cellIsClue
              ? `Pista unitária: [${codifica(r, c, currentVal)}]  # decodifica(${codifica(r, c, currentVal)}) == (${r}, ${c}, ${currentVal})`
              : `Valoração SAT: x_${codifica(r, c, currentVal)} = True  # decodifica(${codifica(r, c, currentVal)}) == (${r}, ${c}, ${currentVal})`
            : `Célula vazia: cláusula de posição [${Array.from({ length: 9 }, (_, i) => codifica(r, c, i + 1)).join(', ')}]`}
        </div>
      </section>
    </div>
  );
}
