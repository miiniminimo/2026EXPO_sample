import { useEffect, useState } from 'react'
import { useApp } from '../store/store'
import { SlamMap } from '../components/SlamMap'
import { Modal } from '../components/common'

// DW-003 경로 최적화 결과 + DW-004 출발 승인
export function RouteResult() {
  const { state, dispatch, toast } = useApp()
  const [calculating, setCalculating] = useState(true)
  const [confirm, setConfirm] = useState(false)
  const [departing, setDeparting] = useState(false)

  // 경로 계산 로딩 (목표 3초 이내)
  useEffect(() => {
    const t = setTimeout(() => setCalculating(false), 1400)
    return () => clearTimeout(t)
  }, [])

  const ordered = [...state.destinations].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

  function move(id: string, dir: -1 | 1) {
    const ids = ordered.map((d) => d.id)
    const i = ids.indexOf(id)
    const j = i + dir
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    dispatch({ t: 'reorder', ids })
    toast('예상 시간·거리를 다시 계산했습니다')
  }

  function depart() {
    setConfirm(false)
    setDeparting(true)
    // BE 출발 명령 전송 → ACK 대기 시뮬레이션
    setTimeout(() => {
      setDeparting(false)
      dispatch({ t: 'depart' })
    }, 1200)
  }

  const mm = Math.floor(state.totalTime / 60)
  const ss = state.totalTime % 60

  if (calculating) {
    return (
      <div className="content">
        <div className="map-wrap">
          <SlamMap height={280} entrance={state.building?.entrance} />
          <div className="map-loading">
            <div className="spinner" />
            경로 계산 중… (A* + TSP)
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="content">
      <div className="map-wrap">
        <SlamMap
          height={280}
          destinations={ordered}
          route
          routePath={state.routePath}
          entrance={state.building?.entrance}
          robot={state.robot}
        />
      </div>

      <div className="status-grid">
        <div className="stat">
          <div className="k">예상 소요 시간</div>
          <div className="v">{mm}분 {ss}초</div>
        </div>
        <div className="stat">
          <div className="k">이동 거리</div>
          <div className="v">{state.totalDist} m</div>
        </div>
      </div>

      <div className="section-title">방문 순서 (수동 변경 가능)</div>
      {ordered.map((d, i) => (
        <div key={d.id} className="list-item">
          <div className="num">{d.order}</div>
          <div className="grow">
            <strong>{d.unit}</strong>
            <span style={{ color: 'var(--muted)', marginLeft: 8, fontSize: 13 }}>{d.quantity}개</span>
          </div>
          <button className="icon-btn" disabled={i === 0} onClick={() => move(d.id, -1)}>▲</button>
          <button className="icon-btn" disabled={i === ordered.length - 1} onClick={() => move(d.id, 1)}>▼</button>
        </div>
      ))}

      <div style={{ flex: 1 }} />
      <button className={`btn ${departing ? 'loading' : ''}`} disabled={departing} onClick={() => setConfirm(true)}>
        🤖 로봇 출발
      </button>

      {confirm && (
        <Modal
          title="로봇을 출발시키겠습니까?"
          desc={`${ordered.length}개 목적지 · 예상 ${mm}분 ${ss}초`}
          confirmText="출발"
          onConfirm={depart}
          onCancel={() => setConfirm(false)}
        />
      )}
    </div>
  )
}
