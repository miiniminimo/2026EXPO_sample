// 공통 타입 정의 (프로토타입 목업)

export interface Building {
  id: string
  name: string
  dong: string
  // SLAM 맵 목업: 통로(노드) 좌표와 입구(핸드오버 기본점)
  entrance: Point
  units: string[] // 선택 가능한 호수 예시
}

export interface Point {
  x: number
  y: number
}

export interface Destination {
  id: string
  unit: string // 호수 (예: 101, B101)
  quantity: number // 물품 수량 1~99
  point: Point // 맵상 위치
  order?: number // 방문 순서 (경로 최적화 후)
  handover: Point // 핸드오버 포인트
  status: 'pending' | 'delivering' | 'done' | 'issue'
}

export type Screen = 'building' | 'delivery' | 'route' | 'monitoring'

export type RobotMode = 'semi' | 'manual' // 반자율 / 수동

export type RobotRunState =
  | 'idle'
  | 'moving'
  | 'waiting' // 여기서 기다려 / 대기
  | 'summon' // 소환 이동 중
  | 'obstacle' // 장애물 정지
  | 'arrived' // 목적지 도착(적재함 열림)
  | 'returning'
  | 'done'

export type Connection = 'connected' | 'delayed' | 'lost'

export interface RobotState {
  pos: Point
  heading: number // 도(deg) 이동 방향
  battery: number // %
  speed: number // km/h
  mode: RobotMode
  run: RobotRunState
  connection: Connection
  currentTargetIndex: number // route 배열상 현재 목표 index
  eta: number // 현재 목적지 예상 도착 초
  path: Point[] // 복도 기반 남은 경유점 (마지막이 현재 목표)
}

export type AlarmType = 'comm' | 'route' | 'battery'

export interface Alarm {
  id: string
  type: AlarmType
  message: string
  ack: boolean
  ts: number
}

export type IssueType = 'blocked' | 'elevator' | 'construction' | 'etc'

export interface Issue {
  id: string
  type: IssueType
  note?: string
  point: Point
  ts: number
  expireTs: number
}

export interface Toast {
  id: string
  message: string
  kind: 'info' | 'success' | 'warn' | 'error'
}
