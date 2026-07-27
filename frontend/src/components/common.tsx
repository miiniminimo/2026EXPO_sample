import { useEffect, useRef, type ReactNode } from 'react'
import { useApp } from '../store/store'

// 확인 모달
export function Modal({
  title,
  desc,
  confirmText = '확인',
  cancelText = '취소',
  danger,
  onConfirm,
  onCancel,
  children,
}: {
  title: string
  desc?: string
  confirmText?: string
  cancelText?: string | null
  danger?: boolean
  onConfirm?: () => void
  onCancel: () => void
  children?: ReactNode
}) {
  return (
    <div className="overlay" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {desc && <p>{desc}</p>}
        {children}
        {(onConfirm || cancelText) && (
          <div className="row">
            {cancelText && (
              <button className="btn secondary" onClick={onCancel}>
                {cancelText}
              </button>
            )}
            {onConfirm && (
              <button className={`btn ${danger ? 'danger' : ''}`} onClick={onConfirm}>
                {confirmText}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// 토스트 컨테이너 (자동 소멸)
export function Toasts() {
  const { state, dispatch } = useApp()
  return (
    <div className="toasts">
      {state.toasts.map((t) => (
        <ToastItem key={t.id} id={t.id} kind={t.kind} onDone={() => dispatch({ t: 'dismissToast', id: t.id })}>
          {t.message}
        </ToastItem>
      ))}
    </div>
  )
}

function ToastItem({
  id: _id,
  kind,
  children,
  onDone,
}: {
  id: string
  kind: string
  children: ReactNode
  onDone: () => void
}) {
  // onDone은 매 렌더마다 새로 생성되므로 ref로 고정해 타이머가 재설정되지 않게 한다.
  // (모니터링 화면은 200ms마다 리렌더되어 effect 의존성에 onDone을 두면 토스트가 사라지지 않음)
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  useEffect(() => {
    const t = setTimeout(() => doneRef.current(), 2600)
    return () => clearTimeout(t)
  }, [])
  return <div className={`toast ${kind}`}>{children}</div>
}
