import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store/store'
import type { Connection, RobotState } from '../types'

// DW-006 로봇 상태 패널
export function StatusPanel() {
  const { state } = useApp()
  const r = state.robot
  const dest = state.destinations[r.currentTargetIndex]
  const battColor = r.battery <= 15 ? 'var(--red)' : r.battery <= 30 ? 'var(--orange)' : 'var(--green)'
  const connBadge: Record<Connection, { cls: string; label: string }> = {
    connected: { cls: 'green', label: '연결됨' },
    delayed: { cls: 'orange', label: '지연' },
    lost: { cls: 'red', label: '끊김' },
  }
  const c = connBadge[r.connection]
  const etaMin = Math.floor(r.eta / 60)
  const etaSec = r.eta % 60

  return (
    <div className="card" style={{ cursor: 'default' }}>
      <div className="card-row" style={{ marginBottom: 12 }}>
        <span className={`badge ${r.mode === 'manual' ? 'orange' : 'green'}`}>
          {r.mode === 'manual' ? '수동' : '반자율'}
        </span>
        <span className={`badge ${c.cls}`}>● {c.label}</span>
      </div>
      <div className="stat" style={{ marginBottom: 10 }}>
        <div className="card-row">
          <div className="k">배터리</div>
          <div style={{ fontWeight: 700, color: battColor }}>{Math.round(r.battery)}%</div>
        </div>
        <div className="bar">
          <span style={{ width: `${r.battery}%`, background: battColor }} />
        </div>
      </div>
      <div className="status-grid">
        <div className="stat">
          <div className="k">현재 속도</div>
          <div className="v">{r.speed.toFixed(1)} <small style={{ fontSize: 12 }}>km/h</small></div>
        </div>
        <div className="stat">
          <div className="k">현재 목적지</div>
          <div className="v">{dest && r.run !== 'done' ? dest.unit : '—'}</div>
        </div>
        <div className="stat">
          <div className="k">예상 도착</div>
          <div className="v">{r.run === 'moving' ? `${etaMin}:${String(etaSec).padStart(2, '0')}` : '—'}</div>
        </div>
        <div className="stat">
          <div className="k">상태</div>
          <div className="v" style={{ fontSize: 14 }}>{RUN_LABEL[r.run]}</div>
        </div>
      </div>
    </div>
  )
}

const RUN_LABEL: Record<RobotState['run'], string> = {
  idle: '대기',
  moving: '이동 중',
  waiting: '대기 중',
  summon: '소환 이동',
  obstacle: '장애물 정지',
  arrived: '도착',
  returning: '귀환 중',
  done: '완료',
}

// DW-013 수동 조종 가상 조이스틱 (Dead Man's Switch)
export function Joystick() {
  const { state, dispatch } = useApp()
  const [speed, setSpeed] = useState<0.3 | 0.7 | 1.2>(0.7)
  const holdRef = useRef<number | null>(null)
  const speedRef = useRef(speed)
  speedRef.current = speed

  // 입력 없을 시 500ms 후 자동 정지
  const deadman = useRef<number | null>(null)

  function press(dx: number, dy: number) {
    if (state.robot.mode !== 'manual') return
    const kmh = speedRef.current * 3.6
    const step = () => {
      dispatch({ t: 'manualMove', dx: dx * speedRef.current * 1.2, dy: dy * speedRef.current * 1.2, speed: kmh })
      resetDeadman()
    }
    step()
    holdRef.current = window.setInterval(step, 120)
  }
  function release() {
    if (holdRef.current) { clearInterval(holdRef.current); holdRef.current = null }
  }
  function resetDeadman() {
    if (deadman.current) clearTimeout(deadman.current)
    deadman.current = window.setTimeout(() => {
      dispatch({ t: 'manualMove', dx: 0, dy: 0, speed: 0 })
    }, 500)
  }
  useEffect(() => () => { release(); if (deadman.current) clearTimeout(deadman.current) }, [])

  const dirs: [string, number, number][] = [
    ['', 0, 0], ['↑', 0, -1], ['', 0, 0],
    ['←', -1, 0], ['', 0, 0], ['→', 1, 0],
    ['', 0, 0], ['↓', 0, 1], ['', 0, 0],
  ]
  return (
    <div className="card" style={{ cursor: 'default' }}>
      <div className="section-title">수동 직접 조종</div>
      <div className="joystick">
        {dirs.map(([label, dx, dy], i) =>
          label ? (
            <button
              key={i}
              className="jbtn"
              onMouseDown={() => press(dx, dy)}
              onMouseUp={release}
              onMouseLeave={release}
              onTouchStart={(e) => { e.preventDefault(); press(dx, dy) }}
              onTouchEnd={release}
            >
              {label}
            </button>
          ) : (
            <div key={i} className="jbtn empty" />
          ),
        )}
      </div>
      <div className="seg" style={{ marginTop: 8 }}>
        {([['저속', 0.3], ['중속', 0.7], ['고속', 1.2]] as const).map(([l, v]) => (
          <button key={v} className={speed === v ? 'on' : ''} onClick={() => setSpeed(v)}>
            {l} {v}m/s
          </button>
        ))}
      </div>
      <p style={{ color: 'var(--muted)', fontSize: 12, marginTop: 8, textAlign: 'center' }}>
        버튼을 떼면 500ms 후 자동 정지됩니다 (안전)
      </p>
    </div>
  )
}
