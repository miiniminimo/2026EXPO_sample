import { useState } from 'react'
import { useApp } from '../store/store'

const MAX = 20

// DW-002 배송 목록
// 목적지는 관리자/시스템이 사전 배정되어 자동 로드된다.
// 배송원은 확인 후 출발하며, 필요 시 목적지를 추가/삭제할 수도 있다.
export function DeliveryList() {
  const { state, dispatch } = useApp()
  const items = state.destinations
  const totalQty = items.reduce((n, d) => n + d.quantity, 0)

  const [adding, setAdding] = useState(false)
  const [unit, setUnit] = useState('')
  const [qty, setQty] = useState('1')
  const [warn, setWarn] = useState('')

  function add() {
    const u = unit.trim().toUpperCase()
    if (!u) return
    if (!/^[A-Z]?\d{1,4}$/.test(u)) {
      setWarn('호수는 숫자 또는 영문+숫자 조합만 가능합니다 (예: 101, B101)')
      return
    }
    const q = parseInt(qty, 10)
    if (isNaN(q) || q < 1 || q > 99) {
      setWarn('물품 수량은 1~99 사이의 정수만 입력 가능합니다')
      return
    }
    if (items.some((i) => i.unit === u)) {
      setWarn('이미 추가된 목적지입니다')
      return
    }
    if (items.length >= MAX) {
      setWarn(`목적지는 최대 ${MAX}개까지 추가할 수 있습니다`)
      return
    }
    dispatch({ t: 'addDestination', unit: u, quantity: q })
    setUnit('')
    setQty('1')
    setWarn('')
  }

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

      <div className="card-row">
        <div className="section-title">배송 목록 ({items.length}/{MAX})</div>
        <button className="btn sm secondary" onClick={() => { setAdding((v) => !v); setWarn('') }}>
          {adding ? '닫기' : '+ 목적지 추가'}
        </button>
      </div>

      {adding && (
        <div className="card" style={{ cursor: 'default' }}>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div style={{ flex: 2 }}>
              <label>목적지 호수</label>
              <input
                placeholder="예: 101, B101"
                value={unit}
                autoFocus
                onChange={(e) => setUnit(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && add()}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label>수량</label>
              <input type="number" min={1} max={99} value={qty} onChange={(e) => setQty(e.target.value)} />
            </div>
          </div>
          {warn && <div className="inline-warn">{warn}</div>}
          <button className="btn secondary" style={{ marginTop: 12 }} onClick={add}>
            추가
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="empty">
          <div className="icon">📦</div>
          <div>배정된 배송이 없습니다.<br />목적지를 추가하세요.</div>
        </div>
      ) : (
        items.map((d, i) => (
          <div key={d.id} className="list-item">
            <div className="num" style={{ background: 'var(--panel)' }}>{i + 1}</div>
            <div className="grow">
              <strong>{d.unit}</strong>
              <span style={{ color: 'var(--muted)', marginLeft: 8, fontSize: 13 }}>{d.quantity}개</span>
            </div>
            <button className="icon-btn" onClick={() => dispatch({ t: 'removeDestination', id: d.id })}>
              ✕
            </button>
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
