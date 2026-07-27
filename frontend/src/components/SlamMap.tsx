import { useEffect } from 'react'
import { MapContainer, ImageOverlay, Marker, Polyline, useMap, useMapEvents } from 'react-leaflet'
import L, { type LatLngExpression } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Destination, Issue, Point, RobotState } from '../types'

interface Props {
  height?: number
  robot?: RobotState
  worker?: { pos: Point; sharing: boolean; signal: boolean } | null
  destinations?: Destination[]
  route?: boolean
  routePath?: Point[] // 복도 기반 전체 경로
  issues?: Issue[]
  entrance?: Point
  onTapMap?: (p: Point) => void
  tapMarker?: Point | null
  onRobotClick?: () => void // 로봇(기기) 탭 → 주행 화면
}

// 좌표계: 데이터는 {x,y} (y는 위→아래). Leaflet CRS.Simple은 lat이 아래→위로 증가.
const BOUNDS: L.LatLngBoundsExpression = [
  [0, 0],
  [100, 100],
]
const toLL = (p: Point): LatLngExpression => [100 - p.y, p.x]
const fromLL = (lat: number, lng: number): Point => ({ x: Math.round(lng), y: Math.round(100 - lat) })

// ---- 아이콘 팩토리 (divIcon) ----
function robotIcon(r: RobotState) {
  const color =
    r.run === 'obstacle' || r.connection === 'lost' ? '#ef4444'
      : r.run === 'waiting' ? '#3b82f6'
      : r.mode === 'manual' ? '#f59e0b' : '#22c55e'
  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translateY(-2px)">
      <div style="width:22px;height:22px;transform:rotate(${r.heading}deg)">
        <svg viewBox="0 0 24 24" width="22" height="22">
          <circle cx="12" cy="12" r="11" fill="${color}22" stroke="${color}" stroke-width="1.5"/>
          <path d="M20 12 L7 6 L10 12 L7 18 Z" fill="${color}"/>
        </svg>
      </div>
      <div style="font:700 9px sans-serif;color:#e6edf3;background:#0a0e14cc;padding:0 3px;border-radius:3px;margin-top:1px">로봇</div>
    </div>`
  return L.divIcon({ html, className: '', iconSize: [22, 34], iconAnchor: [11, 13] })
}

function destIcon(d: Destination) {
  const color = d.status === 'done' ? '#22c55e' : d.status === 'issue' ? '#ef4444' : '#f59e0b'
  const html = `
    <div style="display:flex;align-items:center;gap:3px">
      <div style="width:22px;height:22px;border-radius:50%;background:${color};display:flex;align-items:center;justify-content:center;font:700 12px sans-serif;color:#0a0e14;box-shadow:0 1px 4px #0008">${d.order ?? '•'}</div>
      <span style="font:600 10px sans-serif;color:#e6edf3;background:#0a0e14cc;padding:1px 4px;border-radius:4px">${d.unit}</span>
    </div>`
  return L.divIcon({ html, className: '', iconSize: [60, 22], iconAnchor: [11, 11] })
}

function workerIcon(signal: boolean) {
  const c = signal ? '#a855f7' : '#6b7280'
  const html = `
    <div style="display:flex;align-items:center;gap:3px">
      <div style="width:18px;height:18px;border-radius:50%;background:${c};display:flex;align-items:center;justify-content:center;font:700 9px sans-serif;color:#fff;box-shadow:0 1px 4px #0008">나</div>
      ${signal ? '' : '<span style="font:600 9px sans-serif;color:#9ca3af;background:#0a0e14cc;padding:1px 3px;border-radius:3px">신호없음</span>'}
    </div>`
  return L.divIcon({ html, className: '', iconSize: [18, 18], iconAnchor: [9, 9] })
}

function issueIcon() {
  const html = `<div style="width:18px;height:18px;border-radius:50%;background:#ef4444;display:flex;align-items:center;justify-content:center;font:700 11px sans-serif;color:#fff;box-shadow:0 1px 4px #0008">!</div>`
  return L.divIcon({ html, className: '', iconSize: [18, 18], iconAnchor: [9, 9] })
}

function tapIcon() {
  const html = `<div style="width:20px;height:20px;border-radius:50%;border:2px solid #3b82f6;background:#3b82f633"></div>`
  return L.divIcon({ html, className: '', iconSize: [20, 20], iconAnchor: [10, 10] })
}

// 지도 클릭 → 좌표 콜백
function ClickHandler({ onTap }: { onTap: (p: Point) => void }) {
  useMapEvents({
    click(e) {
      onTap(fromLL(e.latlng.lat, e.latlng.lng))
    },
  })
  return null
}

// 모달 등에서 지도가 뒤늦게 표시될 때 크기 재계산
function FixSize() {
  const map = useMap()
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 60)
    return () => clearTimeout(t)
  }, [map])
  return null
}

export function SlamMap({
  height = 300,
  robot,
  worker,
  destinations = [],
  route,
  routePath,
  issues = [],
  entrance,
  onTapMap,
  tapMarker,
  onRobotClick,
}: Props) {
  const ordered = [...destinations].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  // 복도 경로가 있으면 그것을, 없으면 목적지 직선 연결을 표시
  const routeLine: LatLngExpression[] = !route
    ? []
    : routePath && routePath.length
      ? routePath.map(toLL)
      : ordered.length
        ? [toLL(entrance ?? robot?.pos ?? { x: 50, y: 92 }), ...ordered.map((d) => toLL(d.point))]
        : []

  return (
      <MapContainer
        crs={L.CRS.Simple}
        bounds={BOUNDS}
        maxBounds={[
          [-10, -10],
          [110, 110],
        ]}
        minZoom={2}
        maxZoom={6}
        zoomControl={!onTapMap}
        attributionControl={false}
        scrollWheelZoom={false}
        doubleClickZoom={!onTapMap}
        style={{ height, width: '100%', background: '#0a1522' }}
      >
        <FixSize />
        <ImageOverlay url="/floorplan.svg" bounds={BOUNDS} />

        {routeLine.length > 1 && (
          <Polyline positions={routeLine} pathOptions={{ color: '#3b82f6', weight: 3, dashArray: '7 6', opacity: 0.9 }} />
        )}

        {issues.map((i) => (
          <Marker key={i.id} position={toLL(i.point)} icon={issueIcon()} />
        ))}

        {destinations.map((d) => (
          <Marker key={d.id} position={toLL(d.point)} icon={destIcon(d)} />
        ))}

        {worker && worker.sharing && (
          <Marker position={toLL(worker.pos)} icon={workerIcon(worker.signal)} />
        )}

        {robot && (
          <Marker
            position={toLL(robot.pos)}
            icon={robotIcon(robot)}
            zIndexOffset={1000}
            eventHandlers={onRobotClick ? { click: onRobotClick } : undefined}
          />
        )}

        {tapMarker && <Marker position={toLL(tapMarker)} icon={tapIcon()} />}

        {onTapMap && <ClickHandler onTap={onTapMap} />}
      </MapContainer>
  )
}
