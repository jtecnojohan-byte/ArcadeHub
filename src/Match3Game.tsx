import { useRef, useState } from 'react';
import { ArrowLeft, Trophy, Play, RotateCcw } from 'lucide-react';
import './match3.css';

const N = 8;
const GEMS = ['🍒', '🍋', '🍇', '🍬', '🍀', '💎'];
const MOVES = 25;
type Board = number[][];

const rnd = () => Math.floor(Math.random() * GEMS.length);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function findMatches(b: Board): Set<string> {
  const hit = new Set<string>();
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N - 2; x++) {
      const v = b[y][x];
      if (v >= 0 && v === b[y][x + 1] && v === b[y][x + 2]) { hit.add(`${y},${x}`); hit.add(`${y},${x + 1}`); hit.add(`${y},${x + 2}`); }
    }
  }
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N - 2; y++) {
      const v = b[y][x];
      if (v >= 0 && v === b[y + 1][x] && v === b[y + 2][x]) { hit.add(`${y},${x}`); hit.add(`${y + 1},${x}`); hit.add(`${y + 2},${x}`); }
    }
  }
  return hit;
}

function newBoard(): Board {
  const b: Board = Array.from({ length: N }, () => Array.from({ length: N }, rnd));
  while (findMatches(b).size > 0) {
    for (const key of findMatches(b)) { const [y, x] = key.split(',').map(Number); b[y][x] = rnd(); }
  }
  return b;
}

function hasMove(b: Board): boolean {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    for (const [dy, dx] of [[0, 1], [1, 0]]) {
      const ny = y + dy, nx = x + dx;
      if (ny >= N || nx >= N) continue;
      const c = b.map((r) => r.slice());
      [c[y][x], c[ny][nx]] = [c[ny][nx], c[y][x]];
      if (findMatches(c).size > 0) return true;
    }
  }
  return false;
}

function collapse(b: Board): Board {
  const c = b.map((r) => r.slice());
  for (let x = 0; x < N; x++) {
    const col: number[] = [];
    for (let y = N - 1; y >= 0; y--) if (c[y][x] >= 0) col.push(c[y][x]);
    while (col.length < N) col.push(rnd());
    for (let y = N - 1, i = 0; y >= 0; y--, i++) c[y][x] = col[i];
  }
  return c;
}

export default function Match3Game({ onBack, onScore }: { onBack: () => void; onScore: (score: number) => void }) {
  const [board, setBoard] = useState<Board>(() => newBoard());
  const [sel, setSel] = useState<[number, number] | null>(null);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(MOVES);
  const [clearing, setClearing] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState('Toca una ficha y luego una vecina para cambiarlas.');
  const busy = useRef(false);
  const scoreRef = useRef(0);
  const movesRef = useRef(MOVES);

  const addScore = (n: number) => { scoreRef.current += n; setScore(scoreRef.current); onScore(scoreRef.current); };

  const resolve = async (start: Board): Promise<Board> => {
    let b = start;
    let combo = 0;
    for (;;) {
      const hit = findMatches(b);
      if (hit.size === 0) break;
      combo++;
      setClearing(hit);
      addScore(hit.size * 10 * combo);
      if (combo > 1) setMsg(`¡Combo x${combo}! 🔥`);
      await sleep(260);
      b = b.map((r) => r.slice());
      for (const key of hit) { const [y, x] = key.split(',').map(Number); b[y][x] = -1; }
      b = collapse(b);
      setClearing(new Set());
      setBoard(b);
      await sleep(220);
    }
    return b;
  };

  const trySwap = async (a: [number, number], c: [number, number]) => {
    busy.current = true;
    setSel(null);
    let b = board.map((r) => r.slice());
    [b[a[0]][a[1]], b[c[0]][c[1]]] = [b[c[0]][c[1]], b[a[0]][a[1]]];
    setBoard(b);
    await sleep(180);
    if (findMatches(b).size === 0) {
      [b[a[0]][a[1]], b[c[0]][c[1]]] = [b[c[0]][c[1]], b[a[0]][a[1]]];
      setBoard(b.map((r) => r.slice()));
      setMsg('Ese cambio no hace combinación 🙈');
      busy.current = false;
      return;
    }
    setMsg('¡Buena!');
    movesRef.current -= 1;
    setMoves(movesRef.current);
    b = await resolve(b);
    if (!hasMove(b)) { b = newBoard(); setBoard(b); setMsg('Sin jugadas: mezclé el tablero 🔀'); }
    if (movesRef.current <= 0) setMsg(`¡Se acabaron los movimientos! Puntaje final: ${scoreRef.current}`);
    busy.current = false;
  };

  const tap = (y: number, x: number) => {
    if (busy.current || movesRef.current <= 0) return;
    if (!sel) { setSel([y, x]); return; }
    if (sel[0] === y && sel[1] === x) { setSel(null); return; }
    if (Math.abs(sel[0] - y) + Math.abs(sel[1] - x) === 1) void trySwap(sel, [y, x]);
    else setSel([y, x]);
  };

  const restart = () => {
    if (busy.current) return;
    scoreRef.current = 0; movesRef.current = MOVES;
    setScore(0); setMoves(MOVES); setSel(null); setClearing(new Set());
    setBoard(newBoard()); setMsg('Toca una ficha y luego una vecina para cambiarlas.');
  };

  const over = moves <= 0;

  return <section className="game-screen">
    <div className="game-top"><button className="back-btn" onClick={onBack}><ArrowLeft size={18} /> Volver</button><span className="game-tag">PUZZLE</span></div>
    <div className="game-heading"><div><p className="eyebrow">MINIJUEGO 04</p><h2>Candy <span className="gradient-text">Match</span></h2><p className="muted">Junta 3 o más fichas iguales. Tienes {MOVES} movimientos.</p></div><div className="score-box"><Trophy size={17} /><strong>{score}</strong><small>PUNTOS</small></div></div>
    <div className="m3-moves">Movimientos: <strong>{moves}</strong></div>
    <div className="m3-board" role="grid" aria-label="Tablero de Candy Match">
      {board.map((row, y) => row.map((v, x) => {
        const isSel = sel && sel[0] === y && sel[1] === x;
        const isClear = clearing.has(`${y},${x}`);
        return <button key={`${y}-${x}`} className={`m3-cell ${isSel ? 'sel' : ''} ${isClear ? 'pop' : ''}`} onClick={() => tap(y, x)} aria-label={`Ficha ${y + 1}-${x + 1}`}>{GEMS[v]}</button>;
      }))}
    </div>
    <div className="game-actions">
      <div className="over-note">{msg}</div>
      <button className="primary-btn" onClick={restart}><Play size={17} /> {over ? 'Jugar otra vez' : 'Reiniciar'}</button>
      <button className="icon-btn" aria-label="Reiniciar" onClick={restart}><RotateCcw size={18} /></button>
    </div>
  </section>;
}
