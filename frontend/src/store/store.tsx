import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react'
import type {
  Alarm,
  AlarmType,
  Building,
  Destination,
  Issue,
  IssueType,
  Point,
  RobotMode,
  RobotState,
  Screen,
  Toast,
} from '../types'
import { ASSIGNMENTS, unitToPoint } from '../data/mockData'
import { planPath, planRoute, pathLength } from '../nav'

// ---------- 유틸 ----------
let _id = 0
const uid = (p = 'id') => `${p}_${++_id}`
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const angle = (a: Point, b: Point) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI

const ALARM_LABEL: Record<AlarmType, string> = {
  comm: '로봇과의 연결이 끊겼습니다',
  route: '로봇이 경로를 이탈했습니다',
  battery: '배터리가 부족합니다',
}
const ALARM_PRIORITY: Record<AlarmType, number> = { comm: 3, route: 2, battery: 1 }

// ---------- 상태 ----------
interface State {
  screen: Screen
  building: Building | null
  destinations: Destination[] // 경로 최적화 후 order 부여
  robot: RobotState
  worker: { pos: Point; sharing: boolean; signal: boolean }
  handoverLeadMin: number // 도착 예고 N분 (DW-008)
  alarms: Alarm[]
  issues: Issue[]
  toasts: Toast[]
  notifications: string[] // push 알림 로그 (DW-008)
  savedTargetIndex: number | null // 소환 전 목표 백업
  eta: number
  totalTime: number // 예상 총 소요(초)
  totalDist: number // 이동 거리(m)
  routePath: Point[] // 복도 기반 전체 경로(지도 표시용)
  missionSummary: { count: number; time: number; dist: number } | null
}

const initialRobot: RobotState = {
  pos: { x: 50, y: 92 },
  heading: -90,
  battery: 87,
  speed: 0,
  mode: 'semi',
  run: 'idle',
  connection: 'connected',
  currentTargetIndex: 0,
  eta: 0,
  path: [],
}

const initialState: State = {
  screen: 'building',
  building: null,
  destinations: [],
  robot: initialRobot,
  worker: { pos: { x: 46, y: 90 }, sharing: true, signal: true },
  handoverLeadMin: 2,
  alarms: [],
  issues: [],
  toasts: [],
  notifications: [],
  savedTargetIndex: null,
  eta: 0,
  totalTime: 0,
  totalDist: 0,
  routePath: [],
  missionSummary: null,
}

// ---------- 액션 ----------
type Action =
  | { t: 'goScreen'; screen: Screen }
  | { t: 'selectBuilding'; building: Building }
  | { t: 'setDestinations'; destinations: Destination[] }
  | { t: 'addDestination'; unit: string; quantity: number }
  | { t: 'removeDestination'; id: string }
  | { t: 'optimize' } // 경로 최적화 (order 부여 + 지표 계산)
  | { t: 'reorder'; ids: string[] } // 수동 순서 변경
  | { t: 'depart' } // 출발
  | { t: 'tick' }
  | { t: 'confirmDelivery'; id: string; issue?: IssueType }
  | { t: 'summon' } // 내 위치로 와
  | { t: 'waitHere' } // 여기서 기다려
  | { t: 'resume' } // 이동 재개
  | { t: 'setMode'; mode: RobotMode }
  | { t: 'remote'; cmd: 'stop' | 'open' | 'return' }
  | { t: 'manualMove'; dx: number; dy: number; speed: number }
  | { t: 'obstacleResolve'; how: 'reroute' | 'manual' | 'wait' }
  | { t: 'reportIssue'; issue: Issue }
  | { t: 'clearIssue'; id: string }
  | { t: 'ackAlarm'; id: string }
  | { t: 'addAlarm'; type: AlarmType; message: string }
  | { t: 'toast'; message: string; kind?: Toast['kind'] }
  | { t: 'dismissToast'; id: string }
  | { t: 'notify'; message: string }
  | { t: 'toggleSharing' }
  | { t: 'setWorkerPos'; pos: Point }
  | { t: 'setLead'; min: number }
  | { t: 'reset' }

const TICK_SEC = 0.2 // 시뮬레이션 tick 주기(초) — AppProvider 루프(200ms)와 일치
const METERS_PER_UNIT = 0.26 // 맵 단위 → 미터 (편도 경로 ≈ 19 m)
// 로봇 실제 이동 속도(m/s). 이 값 하나로 애니메이션·예상 시간·표시 속도를 함께 맞춘다.
const ROBOT_MPS = 0.63
const SPEED_KMH = +(ROBOT_MPS * 3.6).toFixed(1) // 표시용 속도(km/h) ≈ 2.3
const STEP = (ROBOT_MPS / METERS_PER_UNIT) * TICK_SEC // tick당 이동 거리(맵 단위) ≈ 0.48
// 예상 소요 시간(초) = 거리(m) / 속도(m/s) ≈ 30초
const etaSecs = (meters: number) => Math.max(1, Math.round(meters / ROBOT_MPS))

function reducer(s: State, a: Action): State {
  switch (a.t) {
    case 'goScreen':
      return { ...s, screen: a.screen }

    case 'selectBuilding': {
      // 배정된 배송을 자동 로드 (배송원은 확인 후 출발만 한다)
      const assigned = (ASSIGNMENTS[a.building.id] ?? []).map((x) => {
        const d: Destination = {
          id: uid('d'),
          unit: x.unit,
          quantity: x.quantity,
          point: x.point ?? unitToPoint(x.unit),
          handover: a.building.entrance,
          status: 'pending',
        }
        return d
      })
      const entrance = a.building.entrance
      return {
        ...s,
        building: a.building,
        destinations: assigned,
        screen: 'delivery',
        // 로봇/배송원을 입구에 배치
        robot: { ...s.robot, pos: { ...entrance }, heading: -90, run: 'idle', path: [] },
        worker: { ...s.worker, pos: { x: entrance.x - 3, y: entrance.y - 2 } },
      }
    }

    case 'setDestinations':
      return { ...s, destinations: a.destinations }

    case 'addDestination': {
      const d: Destination = {
        id: uid('d'),
        unit: a.unit,
        quantity: a.quantity,
        point: unitToPoint(a.unit),
        handover: s.building?.entrance ?? { x: 50, y: 92 },
        status: 'pending',
      }
      return { ...s, destinations: [...s.destinations, d] }
    }

    case 'removeDestination':
      return { ...s, destinations: s.destinations.filter((d) => d.id !== a.id) }

    case 'optimize': {
      // 목업 TSP: 입구에서 최근접 이웃 순회 (복도 경로 길이 기준)
      const start = s.building?.entrance ?? { x: 50, y: 92 }
      const remaining = [...s.destinations]
      const ordered: Destination[] = []
      let cur = start
      while (remaining.length) {
        remaining.sort(
          (p, q) => pathLength(planPath(cur, p.point), cur) - pathLength(planPath(cur, q.point), cur),
        )
        const next = remaining.shift()!
        cur = next.point
        ordered.push({ ...next, order: ordered.length + 1, status: 'pending' })
      }
      const routePath = planRoute(start, ordered.map((d) => d.point))
      const rawMeters = pathLength(routePath) * METERS_PER_UNIT
      const meters = Math.round(rawMeters)
      const secs = etaSecs(rawMeters)
      return { ...s, destinations: ordered, routePath, totalDist: meters, totalTime: secs, screen: 'route' }
    }

    case 'reorder': {
      const map = new Map(s.destinations.map((d) => [d.id, d]))
      const ordered = a.ids.map((id, i) => ({ ...map.get(id)!, order: i + 1 })).filter(Boolean)
      const start = s.building?.entrance ?? { x: 50, y: 92 }
      const routePath = planRoute(start, ordered.map((d) => d.point))
      const rawMeters = pathLength(routePath) * METERS_PER_UNIT
      const meters = Math.round(rawMeters)
      const secs = etaSecs(rawMeters)
      return { ...s, destinations: ordered, routePath, totalDist: meters, totalTime: secs }
    }

    case 'depart':
      return {
        ...s,
        screen: 'monitoring',
        robot: {
          ...s.robot,
          run: 'moving',
          currentTargetIndex: 0,
          speed: SPEED_KMH,
          path: planPath(s.robot.pos, s.destinations[0].point),
        },
        destinations: s.destinations.map((d, i) => (i === 0 ? { ...d, status: 'delivering' } : d)),
      }

    case 'tick':
      return tick(s)

    case 'confirmDelivery': {
      const dests = s.destinations.map((d) =>
        d.id === a.id ? { ...d, status: a.issue ? ('issue' as const) : ('done' as const) } : d,
      )
      const nextIdx = dests.findIndex((d) => d.status === 'pending' || d.status === 'delivering')
      if (nextIdx === -1) {
        // 모든 목적지 완료 → 귀환 대기
        return {
          ...s,
          destinations: dests,
          robot: { ...s.robot, run: 'idle', speed: 0 },
        }
      }
      return {
        ...s,
        destinations: dests.map((d, i) => (i === nextIdx ? { ...d, status: 'delivering' } : d)),
        robot: {
          ...s.robot,
          run: 'moving',
          currentTargetIndex: nextIdx,
          speed: SPEED_KMH,
          path: planPath(s.robot.pos, dests[nextIdx].point),
        },
      }
    }

    case 'summon':
      return {
        ...s,
        savedTargetIndex: s.savedTargetIndex ?? s.robot.currentTargetIndex,
        robot: { ...s.robot, run: 'summon', speed: SPEED_KMH, path: planPath(s.robot.pos, s.worker.pos) },
        worker: { ...s.worker, sharing: true },
      }

    case 'waitHere':
      return { ...s, robot: { ...s.robot, run: 'waiting', speed: 0, path: [] } }

    case 'resume': {
      const idx = s.savedTargetIndex ?? s.robot.currentTargetIndex
      const target = s.destinations[idx]?.point ?? s.building?.entrance ?? { x: 50, y: 92 }
      return {
        ...s,
        savedTargetIndex: null,
        robot: { ...s.robot, run: 'moving', currentTargetIndex: idx, speed: SPEED_KMH, path: planPath(s.robot.pos, target) },
      }
    }

    case 'setMode':
      return { ...s, robot: { ...s.robot, mode: a.mode } }

    case 'remote': {
      if (a.cmd === 'stop') return { ...s, robot: { ...s.robot, run: 'waiting', speed: 0, path: [] } }
      if (a.cmd === 'open') return { ...s, robot: { ...s.robot, run: 'arrived', speed: 0 } }
      // return
      const entrance = s.building?.entrance ?? { x: 50, y: 92 }
      return {
        ...s,
        robot: { ...s.robot, run: 'returning', speed: SPEED_KMH, path: planPath(s.robot.pos, entrance) },
      }
    }

    case 'manualMove': {
      if (s.robot.mode !== 'manual') return s
      const p = s.robot.pos
      const np = {
        x: Math.max(2, Math.min(98, p.x + a.dx)),
        y: Math.max(2, Math.min(98, p.y + a.dy)),
      }
      return {
        ...s,
        robot: {
          ...s.robot,
          pos: np,
          heading: angle(p, np),
          speed: a.speed,
          run: 'moving',
        },
      }
    }

    case 'obstacleResolve': {
      if (a.how === 'manual') {
        return { ...s, robot: { ...s.robot, mode: 'manual', run: 'idle', speed: 0, path: [] } }
      }
      // reroute / wait → 현재 목적지로 복도 경로 재계산 후 재개
      const target = s.destinations[s.robot.currentTargetIndex]?.point ?? s.building?.entrance ?? { x: 50, y: 92 }
      return { ...s, robot: { ...s.robot, run: 'moving', speed: SPEED_KMH, path: planPath(s.robot.pos, target) } }
    }

    case 'reportIssue': {
      // 신고 구간 우회 재계산 (목업: 거리 소폭 증가)
      const meters = Math.round(s.totalDist * 1.12)
      return {
        ...s,
        issues: [a.issue, ...s.issues],
        totalDist: meters,
      }
    }

    case 'clearIssue':
      return { ...s, issues: s.issues.filter((i) => i.id !== a.id) }

    case 'ackAlarm':
      return { ...s, alarms: s.alarms.map((al) => (al.id === a.id ? { ...al, ack: true } : al)) }

    case 'addAlarm': {
      if (s.alarms.some((al) => al.type === a.type && !al.ack)) return s
      const al: Alarm = { id: uid('al'), type: a.type, message: a.message, ack: false, ts: 0 }
      const alarms = [al, ...s.alarms].sort(
        (x, y) => ALARM_PRIORITY[y.type] - ALARM_PRIORITY[x.type],
      )
      return { ...s, alarms }
    }

    case 'toast': {
      const toast: Toast = { id: uid('t'), message: a.message, kind: a.kind ?? 'info' }
      return { ...s, toasts: [...s.toasts, toast] }
    }

    case 'dismissToast':
      return { ...s, toasts: s.toasts.filter((t) => t.id !== a.id) }

    case 'notify':
      return { ...s, notifications: [a.message, ...s.notifications].slice(0, 20) }

    case 'toggleSharing':
      return { ...s, worker: { ...s.worker, sharing: !s.worker.sharing } }

    case 'setWorkerPos':
      return { ...s, worker: { ...s.worker, pos: a.pos } }

    case 'setLead':
      return { ...s, handoverLeadMin: a.min }

    case 'reset':
      return { ...initialState, robot: { ...initialRobot } }

    default:
      return s
  }
}

// 도착 시 상태 전이 (경유점 소진 시)
function onArrive(s: State, battery: number): State {
  const r = s.robot
  if (r.run === 'summon') {
    return {
      ...s,
      robot: { ...r, run: 'idle', speed: 0, battery, path: [] },
      toasts: [...s.toasts, { id: uid('t'), message: '로봇이 도착했습니다. 이동을 재개하세요.', kind: 'success' }],
    }
  }
  if (r.run === 'returning') {
    return {
      ...s,
      robot: { ...r, run: 'done', speed: 0, battery, path: [] },
      missionSummary: {
        count: s.destinations.filter((x) => x.status === 'done').length,
        time: s.totalTime,
        dist: s.totalDist,
      },
      toasts: [...s.toasts, { id: uid('t'), message: '배송 완료 — 미션이 종료되었습니다.', kind: 'success' }],
    }
  }
  // 목적지 도착 → 적재함 열기 + 배송 확인 모달 (Monitoring에서 감지)
  const cur = s.destinations[r.currentTargetIndex]
  return {
    ...s,
    robot: { ...r, run: 'arrived', speed: 0, battery, eta: 0, path: [] },
    notifications: cur ? [`로봇이 ${cur.unit}에 도착했습니다`, ...s.notifications].slice(0, 20) : s.notifications,
  }
}

// 로봇 이동 시뮬레이션 (한 tick = 200ms) — 복도 경유점(path)을 따라 이동
function tick(s: State): State {
  const r = s.robot
  if (r.connection === 'lost') return s
  const running = r.run === 'moving' || r.run === 'summon' || r.run === 'returning'
  if (!running) return { ...s, robot: { ...r, speed: r.run === 'waiting' ? 0 : r.speed } }

  const battery = Math.max(0, +(r.battery - 0.06).toFixed(2))
  if (r.path.length === 0) return onArrive(s, battery)

  const wp = r.path[0]
  const d = dist(r.pos, wp)

  let pos = r.pos
  let path = r.path
  if (d <= STEP) {
    // 경유점 도달 → 다음 경유점으로
    pos = wp
    path = r.path.slice(1)
    if (path.length === 0) return onArrive({ ...s, robot: { ...r, pos, heading: angle(r.pos, wp) } }, battery)
  } else {
    const ux = (wp.x - r.pos.x) / d
    const uy = (wp.y - r.pos.y) / d
    pos = { x: r.pos.x + ux * STEP, y: r.pos.y + uy * STEP }
  }

  // 최종 목적지까지 남은 거리 (경유점 경로 길이)
  const remain = pathLength(path, pos)
  const eta = Math.round((remain / STEP) * TICK_SEC)

  // 핸드오버 도착 예고 (DW-008): 근접 시 1회 알림 (직전 알림과 동일하면 생략)
  let notifications = s.notifications
  const cur = s.destinations[r.currentTargetIndex]
  if (r.run === 'moving' && cur && remain < 12) {
    const msg = `로봇이 ${cur.unit}에 약 ${s.handoverLeadMin}분 후 도착합니다`
    if (s.notifications[0] !== msg) notifications = [msg, ...s.notifications].slice(0, 20)
  }

  // 배터리 알람 (DW-014)
  let alarms = s.alarms
  if (battery <= 15 && !s.alarms.some((al) => al.type === 'battery' && !al.ack)) {
    const battAlarm: Alarm = {
      id: uid('al'),
      type: 'battery',
      message: `배터리가 부족합니다 (${Math.round(battery)}%)`,
      ack: false,
      ts: 0,
    }
    alarms = [battAlarm, ...s.alarms].sort((x, y) => ALARM_PRIORITY[y.type] - ALARM_PRIORITY[x.type])
  }

  return {
    ...s,
    robot: { ...r, pos, heading: angle(r.pos, wp), speed: SPEED_KMH, battery, eta, path },
    eta,
    notifications,
    alarms,
  }
}

// ---------- Context ----------
interface Ctx {
  state: State
  dispatch: React.Dispatch<Action>
  toast: (message: string, kind?: Toast['kind']) => void
}
const AppCtx = createContext<Ctx | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const stateRef = useRef(state)
  stateRef.current = state

  // 시뮬레이션 루프
  useEffect(() => {
    const id = setInterval(() => {
      const s = stateRef.current
      if (s.screen === 'monitoring') dispatch({ t: 'tick' })
    }, 200)
    return () => clearInterval(id)
  }, [])

  const toast = useCallback((message: string, kind?: Toast['kind']) => {
    dispatch({ t: 'toast', message, kind })
  }, [])

  const value = useMemo(() => ({ state, dispatch, toast }), [state, toast])
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}

export function useApp() {
  const c = useContext(AppCtx)
  if (!c) throw new Error('useApp must be inside AppProvider')
  return c
}

export { uid, dist }
export { ALARM_LABEL }
