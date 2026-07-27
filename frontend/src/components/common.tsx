import { useEffect, type ReactNode } from 'react'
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
  useEffect(() => {
    const t = setTimeout(onDone, 2600)
    return () => clearTimeout(t)
  }, [onDone])
  return <div className={`toast ${kind}`}>{children}</div>
}
