import { useRef, type KeyboardEvent } from 'react';
import type { Board } from '../sat/presets';

interface SudokuGridProps {
  board: Board;
  isClue: boolean[][];
  conflicts: boolean[][];
  activeCell: { r: number; c: number };
  onSelectCell: (r: number, c: number) => void;
  onCellChange: (r: number, c: number, value: number) => void;
}

export function SudokuGrid({
  board,
  isClue,
  conflicts,
  activeCell,
  onSelectCell,
  onCellChange,
}: SudokuGridProps) {
  const inputRefs = useRef<Array<Array<HTMLInputElement | null>>>(
    Array.from({ length: 9 }, () => Array<HTMLInputElement | null>(9).fill(null)),
  );

  const activeValue = board[activeCell.r][activeCell.c];
  const activeBoxR = Math.floor(activeCell.r / 3);
  const activeBoxC = Math.floor(activeCell.c / 3);

  const moveFocus = (nextR: number, nextC: number) => {
    onSelectCell(nextR, nextC);
    const el = inputRefs.current[nextR][nextC];
    if (el) {
      el.focus();
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };

  const handleKeyDown = (r: number, c: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    // Navegação espacial nas 4 direções; nas bordas, deixa o evento propagar para rolagem nativa.
    if (e.key === 'ArrowUp') {
      if (r > 0) {
        e.preventDefault();
        moveFocus(r - 1, c);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      if (r < 8) {
        e.preventDefault();
        moveFocus(r + 1, c);
      }
      return;
    }
    if (e.key === 'ArrowLeft') {
      if (c > 0) {
        e.preventDefault();
        moveFocus(r, c - 1);
      }
      return;
    }
    if (e.key === 'ArrowRight') {
      if (c < 8) {
        e.preventDefault();
        moveFocus(r, c + 1);
      }
      return;
    }

    if (/^[1-9]$/.test(e.key)) {
      e.preventDefault();
      onCellChange(r, c, Number(e.key));
      return;
    }

    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
      e.preventDefault();
      onCellChange(r, c, 0);
      return;
    }

    if (e.key !== 'Tab' && e.key !== 'Enter') {
      e.preventDefault();
    }
  };

  return (
    <div className="sudoku-grid-wrap">
      <div
        className="sudoku-grid"
        role="grid"
        aria-label="Tabuleiro de Sudoku 9 por 9"
      >
        {board.map((row, r) => (
          <div key={r} role="row" className="sudoku-row">
            {row.map((val, c) => {
              const clue = isClue[r][c];
              const conflict = conflicts[r][c];
              const isActive = activeCell.r === r && activeCell.c === c;
              const isPeer =
                !isActive &&
                (activeCell.r === r ||
                  activeCell.c === c ||
                  (Math.floor(r / 3) === activeBoxR && Math.floor(c / 3) === activeBoxC));
              const isSameVal = !isActive && activeValue !== 0 && val === activeValue;

              const classes = ['sudoku-cell'];
              if (c === 2 || c === 5) classes.push('b-right');
              if (r === 2 || r === 5) classes.push('b-bottom');
              if (c === 8) classes.push('no-right');
              if (r === 8) classes.push('no-bottom');
              if (val !== 0) {
                classes.push(clue ? 'is-clue' : 'is-solved');
              }
              if (isPeer) classes.push('is-peer');
              if (isSameVal) classes.push('is-same-value');
              if (isActive) classes.push('is-active');
              if (conflict) classes.push('is-conflict');

              const cellStateDesc =
                val === 0
                  ? 'vazia'
                  : clue
                    ? `pista inicial ${val}`
                    : `deduzido ${val}`;

              return (
                <div key={c} role="gridcell" className="sudoku-cell-wrap">
                  <input
                    ref={(el) => {
                      inputRefs.current[r][c] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={val !== 0 ? String(val) : ''}
                    tabIndex={isActive ? 0 : -1}
                    aria-label={`Linha ${r + 1}, Coluna ${c + 1}, ${cellStateDesc}`}
                    aria-invalid={conflict || undefined}
                    className={classes.join(' ')}
                    onFocus={() => onSelectCell(r, c)}
                    onKeyDown={(e) => handleKeyDown(r, c, e)}
                    onChange={(e) => {
                      const digit = e.target.value.replace(/[^1-9]/g, '').slice(-1);
                      onCellChange(r, c, digit ? Number(digit) : 0);
                    }}
                  />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
