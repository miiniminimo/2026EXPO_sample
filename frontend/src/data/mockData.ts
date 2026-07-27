import type { Building } from '../types'

// 맵 좌표계: 0~100 정규화 (SlamMap 캔버스에서 스케일 적용)
// 등록된 건물 목록 (DW-001)
// 우측 상단 입구 좌표 (floorplan.svg의 H_main 우측 끝 = 우측 입구)
const ENTRANCE = { x: 86, y: 41 }

export const BUILDINGS: Building[] = [
  {
    id: 'b1',
    name: '랩실',
    dong: '5층',
    entrance: ENTRANCE,
    units: ['101', '102', '201', '202', '301', '302', 'B101', 'B102'],
  },
  {
    id: 'b2',
    name: '랩실 별관',
    dong: '3층',
    entrance: ENTRANCE,
    units: ['1001', '1002', '1103', '1204', '1305'],
  },
  {
    id: 'b3',
    name: '랩실 신관',
    dong: 'A동',
    entrance: ENTRANCE,
    units: ['A301', 'A302', 'A401', 'A402', 'A503'],
  },
]

// 데모용: 특정 건물은 맵 로드 실패를 재현 (재시도 버튼 확인용)
export const FLAKY_BUILDING_ID = 'b3'

// 건물별로 이미 배정된 배송 목록 (관리자/시스템이 사전 배정 — 배송원은 확인 후 출발만 한다)
export const ASSIGNMENTS: Record<
  string,
  { unit: string; quantity: number; point?: { x: number; y: number } }[]
> = {
  b1: [
    // 이름은 301, 위치는 중앙-좌측 방을 지나 왼쪽 복도로 내려간 지점
    { unit: '301', quantity: 3, point: { x: 24, y: 52 } },
  ],
  b2: [
    { unit: '1001', quantity: 1 },
    { unit: '1204', quantity: 2 },
    { unit: '1305', quantity: 1 },
  ],
  b3: [
    { unit: 'A301', quantity: 1 },
    { unit: 'A402', quantity: 2 },
    { unit: 'A503', quantity: 1 },
  ],
}

// 호수 → 맵상 위치 매핑 (목업). 도면의 방이 배치된 영역 안에 해시로 배치.
export function unitToPoint(unit: string): { x: number; y: number } {
  let h = 0
  for (let i = 0; i < unit.length; i++) h = (h * 31 + unit.charCodeAt(i)) >>> 0
  const x = 28 + (h % 56) // 28~84
  const y = 34 + ((h >> 8) % 24) // 34~58 (방 영역)
  return { x, y }
}
