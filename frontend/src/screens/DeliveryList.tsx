import { useApp } from '../store/store'

// DW-002 배정된 배송 목록 확인 → 경로 최적화로 진행
// (목적지는 관리자/시스템이 사전 배정. 배송원은 확인만 하고 출발한다.)
export function DeliveryList() {
  const { state, dispatch } = useApp()
  const items = state.destinations
  const totalQty = items.reduce((n, d) => n + d.quantity, 0)

  function optimize() {
    dispatch({ t: 'optimize' })
  }

  return (
    <div className="content">
      <div className="card" style={{ cursor: 'default' }}>
        <div className="card-row">
          <div>
            <strong style={{ fontSize: 15 }}>배정된 배송</strong>
            <div className="meta">{state.building?.name} · {state.building?.dong}</div>
          </div>
          <span className="badge blue">{items.length}건 · {totalQty}개</span>
        </div>
      </div>

      <div className="section-title">배송 목록</div>
      {items.length === 0 ? (
        <div className="empty">
          <div className="icon">📦</div>
          <div>배정된 배송이 없습니다.</div>
        </div>
      ) : (
        items.map((d, i) => (
          <div key={d.id} className="list-item">
            <div className="num" style={{ background: 'var(--panel)' }}>{i + 1}</div>
            <div className="grow">
              <strong>{d.unit}</strong>
              <span style={{ color: 'var(--muted)', marginLeft: 8, fontSize: 13 }}>{d.quantity}개</span>
            </div>
            <span className="badge">대기</span>
          </div>
        ))
      )}

      <div style={{ flex: 1 }} />
      <button className="btn" disabled={items.length === 0} onClick={optimize}>
        경로 최적화 · 배송 출발 ({items.length})
      </button>
    </div>
  )
}
