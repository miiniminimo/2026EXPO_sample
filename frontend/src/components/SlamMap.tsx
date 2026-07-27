import { useEffect, useRef } from 'react'
import type { Destination, Issue, Point, RobotState } from '../types'

interface Props {
  height?: number
  robot?: RobotState
  worker?: { pos: Point; sharing: boolean; signal: boolean } | null
  destinations?: Destination[]
  route?: boolean // 경로 선 표시
  issues?: Issue[]
  entrance?: Point
  onTapMap?: (p: Point) => void // 지도 탭 좌표 선택
  tapMarker?: Point | null
}

// SLAM 맵 목업 — 캔버스에 층 도면/통로/마커/로봇을 렌더
export function SlamMap({
  height = 300,
  robot,
  worker,
  destinations = [],
  route,
  issues = [],
  entrance,
  onTapMap,
  tapMarker,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')!
    const W = cv.width
    const H = cv.height
    const sx = (x: number) => (x / 100) * W
    const sy = (y: number) => (y / 100) * H

    ctx.clearRect(0, 0, W, H)
    // 배경 그리드 (SLAM 점군 느낌)
    ctx.fillStyle = '#0a0e14'
    ctx.fillRect(0, 0, W, H)
    ctx.strokeStyle = 'rgba(255,255,255,0.04)'
    ctx.lineWidth = 1
    for (let i = 0; i <= 100; i += 5) {
      ctx.beginPath(); ctx.moveTo(sx(i), 0); ctx.lineTo(sx(i), H); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(0, sy(i)); ctx.lineTo(W, sy(i)); ctx.stroke()
    }

    // 벽/방 (도면 목업)
    ctx.strokeStyle = '#3a4658'
    ctx.lineWidth = 2
    ctx.strokeRect(sx(8), sy(8), sx(84) - sx(8), sy(80) - sx(8) * 0 - sy(8))
    // 내부 통로 벽 몇 개
    const walls: [number, number, number, number][] = [
      [8, 40, 55, 40], [70, 40, 92, 40], [40, 8, 40, 30], [40, 55, 40, 80], [60, 45, 60, 80],
    ]
    ctx.strokeStyle = '#2a3441'
    walls.forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath(); ctx.moveTo(sx(x1), sy(y1)); ctx.lineTo(sx(x2), sy(y2)); ctx.stroke()
    })

    // 입구
    if (entrance) {
      ctx.fillStyle = '#8b98a9'
      ctx.font = '10px sans-serif'
      ctx.fillText('입구', sx(entrance.x) - 10, sy(entrance.y) + 4)
    }

    // 경로 선
    if (route && destinations.length && robot) {
      const ordered = [...destinations].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      ctx.strokeStyle = '#3b82f6'
      ctx.lineWidth = 2.5
      ctx.setLineDash([6, 5])
      ctx.beginPath()
      const start = entrance ?? robot.pos
      ctx.moveTo(sx(start.x), sy(start.y))
      ordered.forEach((d) => ctx.lineTo(sx(d.point.x), sy(d.point.y)))
      ctx.stroke()
      ctx.setLineDash([])
    }

    // 이슈 마커
    issues.forEach((i) => {
      ctx.fillStyle = 'rgba(239,68,68,.9)'
      ctx.beginPath(); ctx.arc(sx(i.point.x), sy(i.point.y), 7, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif'
      ctx.fillText('!', sx(i.point.x) - 2, sy(i.point.y) + 3)
    })

    // 목적지 마커
    destinations.forEach((d) => {
      const color = d.status === 'done' ? '#22c55e' : d.status === 'issue' ? '#ef4444' : '#f59e0b'
      ctx.fillStyle = color
      ctx.beginPath(); ctx.arc(sx(d.point.x), sy(d.point.y), 11, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#0a0e14'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'
      ctx.fillText(String(d.order ?? '•'), sx(d.point.x), sy(d.point.y) + 4)
      ctx.textAlign = 'left'
      ctx.fillStyle = '#e6edf3'; ctx.font = '10px sans-serif'
      ctx.fillText(d.unit, sx(d.point.x) + 14, sy(d.point.y) + 3)
    })

    // 탭 마커 (핸드오버/이슈 위치 지정)
    if (tapMarker) {
      ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.arc(sx(tapMarker.x), sy(tapMarker.y), 10, 0, Math.PI * 2); ctx.stroke()
    }

    // 배송원 아이콘
    if (worker && worker.sharing) {
      ctx.fillStyle = worker.signal ? '#a855f7' : '#6b7280'
      ctx.beginPath(); ctx.arc(sx(worker.pos.x), sy(worker.pos.y), 8, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'
      ctx.fillText('나', sx(worker.pos.x), sy(worker.pos.y) + 3); ctx.textAlign = 'left'
      if (!worker.signal) {
        ctx.fillStyle = '#9ca3af'; ctx.font = '9px sans-serif'
        ctx.fillText('신호없음', sx(worker.pos.x) + 11, sy(worker.pos.y) + 3)
      }
    }

    // 로봇 아이콘 (방향 삼각형)
    if (robot) {
      const rx = sx(robot.pos.x)
      const ry = sy(robot.pos.y)
      ctx.save()
      ctx.translate(rx, ry)
      ctx.rotate((robot.heading * Math.PI) / 180)
      const color =
        robot.run === 'obstacle' || robot.connection === 'lost' ? '#ef4444'
          : robot.run === 'waiting' ? '#3b82f6'
          : robot.mode === 'manual' ? '#f59e0b' : '#22c55e'
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(12, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8); ctx.closePath()
      ctx.fill()
      ctx.restore()
      // 로봇 라벨
      ctx.fillStyle = '#e6edf3'; ctx.font = 'bold 10px sans-serif'
      ctx.fillText('로봇', rx + 12, ry - 8)
    }
  })

  function handleClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!onTapMap) return
    const rect = ref.current!.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100
    onTapMap({ x: Math.round(x), y: Math.round(y) })
  }

  return (
    <canvas
      ref={ref}
      width={398}
      height={height}
      onClick={handleClick}
      style={{ width: '100%', height, display: 'block', cursor: onTapMap ? 'crosshair' : 'default' }}
    />
  )
}
