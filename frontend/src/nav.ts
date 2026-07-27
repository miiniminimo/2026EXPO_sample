import type { Point } from './types'

// 복도(통로) 중심선 세그먼트 — floorplan.svg의 복도와 일치시킨다.
// 좌표: 0~100 정규화, y는 위→아래. 모두 축 정렬(수평/수직).
export interface Seg {
  x1: number
  y1: number
  x2: number
  y2: number
}

// 랩실 도면 복도(floorplan.svg와 일치)
//  - H_main: 방 앞 메인 복도, 우측 끝이 우측 입구
//  - V_entry: 하단 입구로 내려가는 복도
//  - V_rest: 화장실 통로
//  - Cstep: 좌측 실습실 연결
export const CORRIDORS: Seg[] = [
  { x1: 24, y1: 41, x2: 86, y2: 41 }, // H_main (우측 끝 86,41 = 우측 입구)
  { x1: 24, y1: 41, x2: 24, y2: 73 }, // V_entry (중앙-좌측 방 왼쪽으로 하강, 하단 입구 24,73)
  { x1: 51.7, y1: 28.5, x2: 51.7, y2: 41 }, // V_rest
  { x1: 20, y1: 34, x2: 25, y2: 34 }, // Cstep_h
  { x1: 25, y1: 34, x2: 25, y2: 41 }, // Cstep_v
]

const isH = (s: Seg) => s.y1 === s.y2
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// 세그먼트 위 q에 가장 가까운 점
function nearestOnSeg(s: Seg, q: Point): { p: Point; d: number } {
  let p: Point
  if (isH(s)) {
    const lo = Math.min(s.x1, s.x2)
    const hi = Math.max(s.x1, s.x2)
    p = { x: Math.max(lo, Math.min(hi, q.x)), y: s.y1 }
  } else {
    const lo = Math.min(s.y1, s.y2)
    const hi = Math.max(s.y1, s.y2)
    p = { x: s.x1, y: Math.max(lo, Math.min(hi, q.y)) }
  }
  return { p, d: dist(p, q) }
}

function nearestSeg(q: Point): { seg: Seg; p: Point } {
  let best = { seg: CORRIDORS[0], p: nearestOnSeg(CORRIDORS[0], q).p, d: Infinity }
  for (const s of CORRIDORS) {
    const r = nearestOnSeg(s, q)
    if (r.d < best.d) best = { seg: s, p: r.p, d: r.d }
  }
  return { seg: best.seg, p: best.p }
}

// 수평-수직 세그먼트 교차점
function intersect(a: Seg, b: Seg): Point | null {
  const h = isH(a) ? a : isH(b) ? b : null
  const v = !isH(a) ? a : !isH(b) ? b : null
  if (!h || !v || h === v) return null
  const x = v.x1
  const y = h.y1
  const inH = x >= Math.min(h.x1, h.x2) && x <= Math.max(h.x1, h.x2)
  const inV = y >= Math.min(v.y1, v.y2) && y <= Math.max(v.y1, v.y2)
  return inH && inV ? { x, y } : null
}

const key = (p: Point) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`

// a→b 복도 경로. 반환: a 제외, b 포함한 경유점 배열.
export function planPath(a: Point, b: Point): Point[] {
  const paSel = nearestSeg(a)
  const pbSel = nearestSeg(b)

  const nodes = new Map<string, Point>()
  const adj = new Map<string, { to: string; w: number }[]>()
  const ensure = (p: Point) => {
    const k = key(p)
    if (!nodes.has(k)) {
      nodes.set(k, p)
      adj.set(k, [])
    }
    return k
  }
  const link = (p: Point, q: Point) => {
    const kp = ensure(p)
    const kq = ensure(q)
    if (kp === kq) return
    const w = dist(p, q)
    adj.get(kp)!.push({ to: kq, w })
    adj.get(kq)!.push({ to: kp, w })
  }

  for (const seg of CORRIDORS) {
    const bp: Point[] = [
      { x: seg.x1, y: seg.y1 },
      { x: seg.x2, y: seg.y2 },
    ]
    for (const other of CORRIDORS) {
      if (other === seg) continue
      const ix = intersect(seg, other)
      if (ix) bp.push(ix)
    }
    if (seg === paSel.seg) bp.push(paSel.p)
    if (seg === pbSel.seg) bp.push(pbSel.p)
    bp.sort((m, n) => (isH(seg) ? m.x - n.x : m.y - n.y))
    for (let i = 0; i < bp.length - 1; i++) link(bp[i], bp[i + 1])
  }
  // 출발/도착점을 복도 진입점에 연결
  link(a, paSel.p)
  link(b, pbSel.p)

  const path = dijkstra(key(a), key(b), nodes, adj)
  if (!path) return [b]
  const pts = path.map((k) => nodes.get(k)!)
  pts.shift() // a 제거
  return pts.length ? pts : [b]
}

function dijkstra(
  start: string,
  goal: string,
  nodes: Map<string, Point>,
  adj: Map<string, { to: string; w: number }[]>,
): string[] | null {
  const distTo = new Map<string, number>()
  const prev = new Map<string, string>()
  const visited = new Set<string>()
  for (const k of nodes.keys()) distTo.set(k, Infinity)
  distTo.set(start, 0)

  while (visited.size < nodes.size) {
    // 미방문 최소 거리 노드 선택 (노드 수가 적어 선형 탐색으로 충분)
    let u: string | null = null
    let best = Infinity
    for (const [k, d] of distTo) {
      if (!visited.has(k) && d < best) {
        best = d
        u = k
      }
    }
    if (u === null) break
    if (u === goal) break
    visited.add(u)
    for (const e of adj.get(u) ?? []) {
      if (visited.has(e.to)) continue
      const nd = best + e.w
      if (nd < (distTo.get(e.to) ?? Infinity)) {
        distTo.set(e.to, nd)
        prev.set(e.to, u)
      }
    }
  }

  if (!prev.has(goal) && start !== goal) return null
  const path: string[] = [goal]
  let cur = goal
  while (cur !== start) {
    const p = prev.get(cur)
    if (!p) break
    path.unshift(p)
    cur = p
  }
  return path
}

// 경로 길이(맵 단위)
export function pathLength(pts: Point[], start?: Point): number {
  let total = 0
  let cur = start ?? pts[0]
  for (const p of pts) {
    total += dist(cur, p)
    cur = p
  }
  return total
}

// 편도 주행 경로: 출발점 → 각 목적지 순서대로 (복귀 없음)
// 실제 로봇 주행과 동일한 경로 → 지도 표시·거리·예상 시간 계산 기준
export function planRoute(start: Point, dests: Point[]): Point[] {
  const pts: Point[] = [start]
  let cur = start
  for (const d of dests) {
    pts.push(...planPath(cur, d))
    cur = d
  }
  return pts
}

// 전체 투어: 출발점 → 각 목적지 → 출발점, 복도 경유점 배열
export function planTour(start: Point, dests: Point[]): Point[] {
  const pts: Point[] = [start]
  let cur = start
  for (const d of dests) {
    const seg = planPath(cur, d)
    pts.push(...seg)
    cur = d
  }
  pts.push(...planPath(cur, start))
  return pts
}
