"""
Servidor HTTP leve que expõe o solver SAT (Glucose4 via python-sat)
extraído de `Solver_Sudoku_SAT (1).ipynb` para o frontend React.

Uso:
    pip install -r backend/requirements.txt
    python backend/server.py
"""

from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import time
from pysat.solvers import Glucose4


def codifica(r: int, c: int, v: int) -> int:
    return 81 * r + 9 * c + v


def decodifica(x: int) -> tuple[int, int, int]:
    n = x - 1
    r = n // 81
    c = (n // 9) % 9
    v = (n % 9) + 1
    return r, c, v


def no_max_um(grupo: list[int]) -> list[list[int]]:
    clausulas: list[list[int]] = []
    for var in grupo:
        for invalido in grupo:
            if var < invalido:
                clausulas.append([-var, -invalido])
    return clausulas


def um_por_posicao() -> list[list[int]]:
    clausulas: list[list[int]] = []
    for r in range(9):
        for c in range(9):
            grupo = [codifica(r, c, v + 1) for v in range(9)]
            clausulas.append(grupo)
            clausulas.extend(no_max_um(grupo))
    return clausulas


def um_por_linha() -> list[list[int]]:
    clausulas: list[list[int]] = []
    for r in range(9):
        for v in range(9):
            grupo = [codifica(r, c, v + 1) for c in range(9)]
            clausulas.extend(no_max_um(grupo))
    return clausulas


def um_por_coluna() -> list[list[int]]:
    clausulas: list[list[int]] = []
    for c in range(9):
        for v in range(9):
            grupo = [codifica(r, c, v + 1) for r in range(9)]
            clausulas.extend(no_max_um(grupo))
    return clausulas


def um_por_3x3() -> list[list[int]]:
    clausulas: list[list[int]] = []
    for inicio_r in (0, 3, 6):
        for inicio_c in (0, 3, 6):
            for v in range(9):
                grupo = [
                    codifica(r, c, v + 1)
                    for r in range(inicio_r, inicio_r + 3)
                    for c in range(inicio_c, inicio_c + 3)
                ]
                clausulas.extend(no_max_um(grupo))
    return clausulas


BASE_FORMULA: list[list[int]] = (
    um_por_posicao() + um_por_linha() + um_por_coluna() + um_por_3x3()
)


def gerar_pistas(tabuleiro: list[list[int]]) -> list[list[int]]:
    clausulas: list[list[int]] = []
    for r in range(9):
        for c in range(9):
            v = tabuleiro[r][c]
            if v != 0:
                clausulas.append([codifica(r, c, v)])
    return clausulas


def resolver_sudoku(tabuleiro: list[list[int]]) -> dict:
    if len(tabuleiro) != 9 or any(len(linha) != 9 for linha in tabuleiro):
        raise ValueError("O tabuleiro precisa ser uma matriz 9x9.")
    for linha in tabuleiro:
        for v in linha:
            if not isinstance(v, int) or isinstance(v, bool) or not (0 <= v <= 9):
                raise ValueError(f"Valor inválido no tabuleiro: {v}. Use inteiros de 0 a 9.")

    inicio = time.perf_counter()
    pistas = gerar_pistas(tabuleiro)
    clausulas = BASE_FORMULA + pistas

    with Glucose4(bootstrap_with=clausulas) as solver:
        sat = solver.solve()
        tempo_ms = round((time.perf_counter() - inicio) * 1000, 2)

        if not sat:
            return {
                "sat": False,
                "solucao": None,
                "total_clausulas": len(clausulas),
                "total_pistas": len(pistas),
                "tempo_ms": tempo_ms,
            }

        solucao = [[0] * 9 for _ in range(9)]
        for codificado in solver.get_model():
            if codificado > 0:
                r, c, v = decodifica(codificado)
                solucao[r][c] = v

        return {
            "sat": True,
            "solucao": solucao,
            "total_clausulas": len(clausulas),
            "total_pistas": len(pistas),
            "tempo_ms": tempo_ms,
        }


class SudokuHandler(BaseHTTPRequestHandler):
    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self._send_json(204, {})

    def do_GET(self) -> None:
        if self.path == "/api/health":
            self._send_json(200, {"ok": True, "solver": "Glucose4"})
            return
        self._send_json(404, {"erro": "Rota não encontrada."})

    def do_POST(self) -> None:
        if self.path != "/api/solve":
            self._send_json(404, {"erro": "Rota não encontrada."})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length)
            data = json.loads(raw.decode("utf-8"))
            tabuleiro = data.get("tabuleiro")
            resultado = resolver_sudoku(tabuleiro)
            self._send_json(200, resultado)
        except Exception as exc:
            self._send_json(400, {"erro": str(exc)})


if __name__ == "__main__":
    server = HTTPServer(("127.0.0.1", 8000), SudokuHandler)
    print("Sudoku SAT API (Glucose4) rodando em http://127.0.0.1:8000")
    server.serve_forever()
