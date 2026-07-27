import { useState } from 'react'
import { useApp, uid } from '../store/store'
import { unitToPoint } from '../data/mockData'
import type { Destination } from '../types'

const MAX = 20

// DW-002 배송 목록 입력
export function DeliveryList() {
  const { state, dispatch } = useApp()
  const [items, setItems] = useState<Destination[]>(state.destinations)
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
    const p = state.building
      ? // 건물 세대에 있으면 그 근처, 아니면 해시 위치
        unitToPoint(u)
      : unitToPoint(u)
    const next: Destination = {
      id: uid('d'),
      unit: u,
      quantity: q,
      point: p,
      handover: state.building?.entrance ?? p,
      status: 'pending',
    }
    setItems([...items, next])
    setUnit('')
    setQty('1')
    setWarn('')
  }

  function remove(id: string) {
    setItems(items.filter((i) => i.id !== id))
  }

  function optimize() {
    dispatch({ t: 'setDestinations', destinations: items })
    dispatch({ t: 'optimize' })
  }

  return (
    <div className="content">
      <div className="card" style={{ cursor: 'default' }}>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div style={{ flex: 2 }}>
            <label>목적지 호수</label>
            <input
              placeholder="예: 101, B101"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && add()}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label>수량</label>
            <input
              type="number"
              min={1}
              max={99}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
          </div>
        </div>
        {warn && <div className="inline-warn">{warn}</div>}
        <button className="btn secondary" style={{ marginTop: 12 }} onClick={add}>
          + 목적지 추가
        </button>
      </div>

      <div className="section-title">배송 목록 ({items.length}/{MAX})</div>
      {items.length === 0 && (
        <div className="empty">
          <div className="icon">📦</div>
          <div>목적지를 추가하세요</div>
        </div>
      )}
      {items.map((d) => (
        <div key={d.id} className="list-item">
          <div className="grow">
            <strong>{d.unit}</strong>
            <span style={{ color: 'var(--muted)', marginLeft: 8, fontSize: 13 }}>
              {d.quantity}개
            </span>
          </div>
          <button className="icon-btn" onClick={() => remove(d.id)}>
            ✕
          </button>
        </div>
      ))}

      <div style={{ flex: 1 }} />
      <button className="btn" disabled={items.length === 0} onClick={optimize}>
        경로 최적화 ({items.length})
      </button>
    </div>
  )
}
