import { useState } from 'react'
import { useApp } from '../store/store'
import { BUILDINGS, FLAKY_BUILDING_ID } from '../data/mockData'
import type { Building } from '../types'

// DW-001 건물 선택 + SLAM 맵 로드
export function BuildingSelect() {
  const { dispatch } = useApp()
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [errorId, setErrorId] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  // 등록 건물 없음 상태 데모 토글
  const buildings = BUILDINGS

  function loadMap(b: Building) {
    setLoadingId(b.id)
    setErrorId(null)
    // S3 로드 시뮬레이션. FLAKY 건물은 첫 시도 실패.
    setTimeout(() => {
      setLoadingId(null)
      if (b.id === FLAKY_BUILDING_ID && attempt === 0) {
        setErrorId(b.id)
        setAttempt((a) => a + 1)
        return
      }
      dispatch({ t: 'selectBuilding', building: b })
    }, 1100)
  }

  if (buildings.length === 0) {
    return (
      <div className="content">
        <div className="empty">
          <div className="icon">🏢</div>
          <div>등록된 건물이 없습니다.<br />관리자에게 문의하세요.</div>
        </div>
      </div>
    )
  }

  return (
    <div className="content">
      <div className="section-title">배송할 건물을 선택하세요</div>
      {buildings.map((b) => (
        <div key={b.id} className="card" onClick={() => !loadingId && loadMap(b)}>
          <div className="card-row">
            <div>
              <h3>{b.name}</h3>
              <div className="meta">{b.dong} · 세대 {b.units.length}</div>
            </div>
            {loadingId === b.id ? (
              <div className="spinner" style={{ width: 22, height: 22 }} />
            ) : (
              <span style={{ color: 'var(--muted)' }}>›</span>
            )}
          </div>
          {loadingId === b.id && (
            <div className="meta" style={{ marginTop: 10 }}>S3에서 SLAM 맵 로드 중…</div>
          )}
          {errorId === b.id && (
            <div style={{ marginTop: 12 }}>
              <div className="banner error" style={{ borderRadius: 8, marginBottom: 8 }}>
                맵을 불러오지 못했습니다
              </div>
              <button
                className="btn sm secondary"
                onClick={(e) => {
                  e.stopPropagation()
                  loadMap(b)
                }}
              >
                재시도
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
