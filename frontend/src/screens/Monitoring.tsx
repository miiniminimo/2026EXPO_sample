import { useEffect, useState } from 'react'
import { useApp, uid } from '../store/store'
import { SlamMap } from '../components/SlamMap'
import { Modal } from '../components/common'
import { StatusPanel, Joystick } from './panels'
import type { IssueType, Point, RobotMode } from '../types'

type Tab = 'map' | 'control' | 'alerts'

const ISSUE_LABEL: Record<IssueType, string> = {
  blocked: '경로 막힘',
  elevator: '엘리베이터 고장',
  construction: '공사 구간',
  etc: '기타',
}

export function Monitoring() {
  const { state, dispatch, toast } = useApp()
  const r = state.robot
  const [tab, setTab] = useState<Tab>('map')

  // DW-005 연결 끊김 시뮬레이션 상태
  const [reconnecting, setReconnecting] = useState(false)

  // 모달 상태들
  const [modal, setModal] = useState<null | string>(null)
  const [issueOpen, setIssueOpen] = useState(false)
  const [obstacleOpen, setObstacleOpen] = useState(false)
  const [deliveryFor, setDeliveryFor] = useState<string | null>(null)
  const [driving, setDriving] = useState(false)

  // DW-016 목적지 도착 감지 → 배송 확인 요청
  useEffect(() => {
    if (r.run === 'arrived' && deliveryFor === null) {
      const d = state.destinations[r.currentTargetIndex]
      if (d) {
        toast('적재함이 열렸습니다')
        setDeliveryFor(d.id)
      }
    }
  }, [r.run]) // eslint-disable-line

  const activeAlarm = state.alarms.find((a) => !a.ack)
  const allDone = state.destinations.length > 0 && state.destinations.every((d) => d.status !== 'pending' && d.status !== 'delivering')

  // DW-005 연결 끊김/재연결 데모
  function dropConnection() {
    dispatch({ t: 'addAlarm', type: 'comm', message: '로봇과의 연결이 끊겼습니다' })
    setReconnecting(true)
    toast('연결이 끊겼습니다. 재연결 시도 중…', 'error')
    setTimeout(() => {
      setReconnecting(false)
      toast('다시 연결되었습니다', 'success')
    }, 3200)
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      {/* 알람/연결 배너 */}
      {reconnecting && <div className="banner error">⚠ 연결이 끊겼습니다 — 자동 재연결 중…</div>}
      {activeAlarm && (
        <div className="banner error" onClick={() => setTab('alerts')} style={{ cursor: 'pointer' }}>
          🚨 {activeAlarm.message} — 탭하여 확인
        </div>
      )}
      {r.mode === 'manual' && <div className="banner warn">🕹 수동 제어 모드</div>}
      {r.run === 'waiting' && <div className="banner info">⏸ 로봇 대기 중</div>}

      <div className="content">
        {tab === 'map' && (
          <>
            <div className="map-wrap" style={{ position: 'relative' }}>
              <SlamMap
                height={280}
                robot={r}
                worker={state.worker}
                destinations={state.destinations}
                route
                routePath={state.routePath}
                issues={state.issues}
                entrance={state.building?.entrance}
                onRobotClick={() => setDriving(true)}
              />
              <button
                className="btn sm"
                style={{ position: 'absolute', right: 10, top: 10, zIndex: 500, width: 'auto' }}
                onClick={() => setDriving(true)}
              >
                📹 주행 화면
              </button>
            </div>

            {/* DW-009 협력 명령 */}
            <div className="row">
              <button className="btn secondary" onClick={() => summon()}>📍 내 위치로 와</button>
              {r.run === 'waiting' ? (
                <button className="btn" onClick={() => dispatch({ t: 'resume' })}>▶ 이동 재개</button>
              ) : (
                <button className="btn secondary" onClick={() => { dispatch({ t: 'waitHere' }); toast('로봇이 대기 상태입니다') }}>
                  ✋ 여기서 기다려
                </button>
              )}
            </div>

            <StatusPanel />

            {/* DW-007 위치 공유 */}
            <div className="card" style={{ cursor: 'default' }}>
              <div className="card-row">
                <div>
                  <strong style={{ fontSize: 14 }}>내 위치 공유</strong>
                  <div className="meta">5초 간격 GPS 전송</div>
                </div>
                <div className={`seg`} style={{ width: 120 }}>
                  <button className={state.worker.sharing ? 'on' : ''} onClick={() => !state.worker.sharing && dispatch({ t: 'toggleSharing' })}>ON</button>
                  <button className={!state.worker.sharing ? 'on' : ''} onClick={() => state.worker.sharing && dispatch({ t: 'toggleSharing' })}>OFF</button>
                </div>
              </div>
            </div>

            {allDone && r.run !== 'returning' && r.run !== 'done' && (
              <button className="btn" onClick={() => setModal('return')}>🏁 귀환하기</button>
            )}
            {r.run === 'done' && state.missionSummary && <MissionSummary />}
          </>
        )}

        {tab === 'control' && (
          <>
            {/* DW-011 모드 전환 */}
            <div className="card" style={{ cursor: 'default' }}>
              <div className="section-title">주행 모드</div>
              <div className="seg">
                {(['semi', 'manual'] as RobotMode[]).map((m) => (
                  <button
                    key={m}
                    className={r.mode === m ? 'on' : ''}
                    onClick={() => switchMode(m)}
                  >
                    {m === 'semi' ? '반자율' : '수동'}
                  </button>
                ))}
              </div>
            </div>

            {/* DW-013 조이스틱 (수동 시) */}
            {r.mode === 'manual' && <Joystick />}

            {/* DW-012 원격 명령 */}
            <div className="card" style={{ cursor: 'default' }}>
              <div className="section-title">원격 명령</div>
              <div className="status-grid">
                <button className="btn danger" onClick={() => { dispatch({ t: 'remote', cmd: 'stop' }); toast('정지 명령 전송') }}>⏹ 정지</button>
                <button className="btn secondary" onClick={() => setModal('open')}>📦 적재함 열기</button>
                <button className="btn secondary" onClick={() => toast('지도에서 새 경유지를 선택하세요')}>🔀 경로변경</button>
                <button className="btn secondary" onClick={() => setModal('return')}>🏠 귀환</button>
              </div>
            </div>

            {/* 데모 트리거 */}
            <div className="card" style={{ cursor: 'default' }}>
              <div className="section-title">시뮬레이션 (데모용)</div>
              <div className="row" style={{ flexWrap: 'wrap' }}>
                <button className="btn sm ghost" onClick={() => setObstacleOpen(true)}>장애물 감지</button>
                <button className="btn sm ghost" onClick={dropConnection}>통신 두절</button>
                <button className="btn sm ghost" onClick={() => dispatch({ t: 'addAlarm', type: 'route', message: '로봇이 경로를 이탈했습니다' })}>경로 이탈</button>
              </div>
            </div>
          </>
        )}

        {tab === 'alerts' && <AlertsTab onReportIssue={() => setIssueOpen(true)} />}
      </div>

      {/* 하단 탭바 */}
      <div className="tabbar">
        <button className={tab === 'map' ? 'on' : ''} onClick={() => setTab('map')}>
          <span className="ti">🗺</span>모니터링
        </button>
        <button className={tab === 'control' ? 'on' : ''} onClick={() => setTab('control')}>
          <span className="ti">🎮</span>제어
        </button>
        <button className={tab === 'alerts' ? 'on' : ''} onClick={() => setTab('alerts')}>
          <span className="ti">🔔</span>알림
          {(state.alarms.some((a) => !a.ack) || state.notifications.length > 0) && (
            <span style={{ position: 'absolute', top: 6, right: '18%', width: 8, height: 8, background: 'var(--red)', borderRadius: '50%' }} />
          )}
        </button>
      </div>

      {/* ===== 모달들 ===== */}
      {modal === 'open' && (
        <Modal title="적재함을 열겠습니까?" confirmText="열기"
          onConfirm={() => { setModal(null); dispatch({ t: 'remote', cmd: 'open' }); toast('적재함을 엽니다') }}
          onCancel={() => setModal(null)} />
      )}
      {modal === 'return' && (
        <Modal title="귀환시키겠습니까?" desc="현재 미션을 종료하고 출발 지점으로 귀환합니다." confirmText="귀환" danger
          onConfirm={() => { setModal(null); dispatch({ t: 'remote', cmd: 'return' }); toast('귀환 명령을 전송했습니다') }}
          onCancel={() => setModal(null)} />
      )}

      {/* DW-015 장애물 대응 */}
      {obstacleOpen && (
        <Modal title="장애물이 감지되어 로봇이 정지했습니다" cancelText={null} onCancel={() => setObstacleOpen(false)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button className="btn" onClick={() => { setObstacleOpen(false); dispatch({ t: 'obstacleResolve', how: 'reroute' }); toast('우회 경로로 재개합니다') }}>우회 경로 재계산</button>
            <button className="btn secondary" onClick={() => { setObstacleOpen(false); dispatch({ t: 'obstacleResolve', how: 'manual' }); setTab('control') }}>수동으로 이동</button>
            <button className="btn secondary" onClick={() => { setObstacleOpen(false); dispatch({ t: 'obstacleResolve', how: 'wait' }); toast('5초 후 재감지합니다') }}>잠시 대기</button>
          </div>
        </Modal>
      )}

      {/* DW-010 이슈 신고 */}
      {issueOpen && <IssueModal onClose={() => setIssueOpen(false)} />}

      {/* DW-016 배송 확인 */}
      {deliveryFor && (
        <DeliveryConfirm id={deliveryFor} onClose={() => setDeliveryFor(null)} />
      )}

      {/* 주행 화면 (기기 탭 시) */}
      {driving && <DrivingView onClose={() => setDriving(false)} />}
    </div>
  )

  function summon() {
    if (!state.worker.sharing) {
      setModal(null)
      if (confirm('위치 공유가 꺼져 있습니다. 활성화하시겠습니까?')) {
        dispatch({ t: 'toggleSharing' })
        dispatch({ t: 'summon' })
        toast('로봇을 소환합니다')
      }
      return
    }
    dispatch({ t: 'summon' })
    toast('로봇을 내 위치로 소환합니다')
  }

  function switchMode(m: RobotMode) {
    if (m === r.mode) return
    if (m === 'manual') {
      dispatch({ t: 'setMode', mode: 'manual' })
      toast('수동 제어 모드로 전환했습니다')
    } else {
      // 수동 → 반자율: 확인 모달
      if (confirm('자율 모드로 전환하겠습니까?')) {
        dispatch({ t: 'setMode', mode: 'semi' })
        toast('반자율 모드로 전환했습니다')
      }
    }
  }
}

// 주행 화면 — 로봇 전방 카메라(주행 영상) 뷰
// 영상 파일: public/driving.mp4 (없으면 플레이스홀더 표시)
function DrivingView({ onClose }: { onClose: () => void }) {
  const { state } = useApp()
  const r = state.robot
  const [failed, setFailed] = useState(false)
  const dest = state.destinations[r.currentTargetIndex]

  return (
    <div className="drive-overlay" onClick={onClose}>
      <div className="drive-frame" onClick={(e) => e.stopPropagation()}>
        {!failed ? (
          <video
            className="drive-video"
            src="/driving.mp4"
            autoPlay
            muted
            loop
            playsInline
            onError={() => setFailed(true)}
          />
        ) : (
          <div className="drive-placeholder">
            <div style={{ fontSize: 34 }}>📹</div>
            <div>주행 영상을 준비 중입니다</div>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              <code>frontend/public/driving.mp4</code> 에 영상을 넣으면 표시됩니다
            </div>
          </div>
        )}

        {/* HUD 오버레이 */}
        <div className="drive-hud">
          <div className="drive-top">
            <span className="live">● LIVE</span>
            <span>로봇 전방 카메라</span>
            <button className="drive-close" onClick={onClose}>✕</button>
          </div>
          <div className="drive-cross" />
          <div className="drive-bottom">
            <span>🔋 {Math.round(r.battery)}%</span>
            <span>{r.speed.toFixed(1)} km/h</span>
            <span>→ {dest && r.run !== 'done' ? dest.unit : '—'}</span>
            <span className={`badge ${r.mode === 'manual' ? 'orange' : 'green'}`}>
              {r.mode === 'manual' ? '수동' : '반자율'}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

// DW-017 미션 완료 요약
function MissionSummary() {
  const { state, dispatch } = useApp()
  const s = state.missionSummary!
  const mm = Math.floor(s.time / 60)
  return (
    <div className="card" style={{ cursor: 'default', textAlign: 'center' }}>
      <div style={{ fontSize: 40 }}>🎉</div>
      <h3 style={{ margin: '8px 0' }}>미션 완료</h3>
      <div className="status-grid" style={{ marginTop: 12 }}>
        <div className="stat"><div className="k">총 배송</div><div className="v">{s.count}건</div></div>
        <div className="stat"><div className="k">소요 시간</div><div className="v">{mm}분</div></div>
        <div className="stat" style={{ gridColumn: '1 / -1' }}><div className="k">이동 거리</div><div className="v">{s.dist} m</div></div>
      </div>
      <button className="btn" style={{ marginTop: 14 }} onClick={() => dispatch({ t: 'reset' })}>새 미션 시작</button>
    </div>
  )
}

// DW-008 + 알람 목록 탭
function AlertsTab({ onReportIssue }: { onReportIssue: () => void }) {
  const { state, dispatch } = useApp()
  return (
    <>
      <button className="btn secondary" onClick={onReportIssue}>⚠ 이슈 신고</button>

      {state.alarms.length > 0 && (
        <>
          <div className="section-title" style={{ marginTop: 8 }}>이상 알람</div>
          {state.alarms.map((a) => (
            <div key={a.id} className={`list-item`} style={{ borderColor: a.ack ? 'var(--border)' : 'var(--red)' }}>
              <div className="grow">
                <strong style={{ color: a.ack ? 'var(--muted)' : 'var(--red)' }}>{a.message}</strong>
                <div className="meta">권장: {a.type === 'battery' ? '충전소로 귀환' : a.type === 'comm' ? '네트워크 확인' : '경로 재계산'}</div>
              </div>
              {!a.ack && <button className="btn sm secondary" onClick={() => dispatch({ t: 'ackAlarm', id: a.id })}>확인</button>}
            </div>
          ))}
        </>
      )}

      {state.issues.length > 0 && (
        <>
          <div className="section-title" style={{ marginTop: 8 }}>신고한 이슈</div>
          {state.issues.map((i) => (
            <div key={i.id} className="list-item">
              <div className="grow">
                <strong>{ISSUE_LABEL[i.type]}</strong>
                {i.note && <div className="meta">{i.note}</div>}
              </div>
              <button className="btn sm secondary" onClick={() => dispatch({ t: 'clearIssue', id: i.id })}>해제</button>
            </div>
          ))}
        </>
      )}

      <div className="section-title" style={{ marginTop: 8 }}>알림</div>
      {state.notifications.length === 0 && <div className="empty"><div className="icon">🔕</div><div>알림이 없습니다</div></div>}
      <div className="card" style={{ cursor: 'default' }}>
        {state.notifications.map((n, i) => (
          <div key={i} className="notif-item">🔔 {n}</div>
        ))}
      </div>
    </>
  )
}

// DW-010 이슈 신고 모달
function IssueModal({ onClose }: { onClose: () => void }) {
  const { state, dispatch, toast } = useApp()
  const [type, setType] = useState<IssueType>('blocked')
  const [note, setNote] = useState('')
  const [point, setPoint] = useState<Point>(state.robot.pos)

  function submit() {
    dispatch({
      t: 'reportIssue',
      issue: { id: uid('i'), type, note: type === 'etc' ? note : undefined, point, ts: 0, expireTs: 0 },
    })
    onClose()
    toast('경로가 변경되었습니다', 'warn')
  }

  return (
    <Modal title="이슈 신고" cancelText="취소" confirmText="신고" onConfirm={submit} onCancel={onClose}>
      <div className="chip-row" style={{ marginBottom: 12 }}>
        {(Object.keys(ISSUE_LABEL) as IssueType[]).map((k) => (
          <div key={k} className={`chip ${type === k ? 'on' : ''}`} onClick={() => setType(k)}>
            {ISSUE_LABEL[k]}
          </div>
        ))}
      </div>
      {type === 'etc' && (
        <input placeholder="내용 입력 (최대 100자)" maxLength={100} value={note} onChange={(e) => setNote(e.target.value)} style={{ marginBottom: 12 }} />
      )}
      <label>발생 위치 (지도 탭)</label>
      <div className="map-wrap" style={{ marginBottom: 4 }}>
        <SlamMap height={160} robot={state.robot} entrance={state.building?.entrance} tapMarker={point} onTapMap={setPoint} destinations={state.destinations} />
      </div>
    </Modal>
  )
}

// DW-016 배송 확인 요청
function DeliveryConfirm({ id, onClose }: { id: string; onClose: () => void }) {
  const { state, dispatch, toast } = useApp()
  const dest = state.destinations.find((d) => d.id === id)
  const [problem, setProblem] = useState(false)
  if (!dest) return null

  return (
    <Modal title="배송 확인 요청" desc={`${dest.unit} · ${dest.quantity}개`} cancelText={null} onCancel={onClose}>
      {!problem ? (
        <div className="row">
          <button className="btn secondary" onClick={() => setProblem(true)}>문제 있음</button>
          <button className="btn" onClick={() => { dispatch({ t: 'confirmDelivery', id }); onClose(); toast('배송 완료 처리되었습니다', 'success') }}>확인</button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {['수령인 부재', '물품 손상', '기타'].map((l) => (
            <button key={l} className="btn secondary" onClick={() => { dispatch({ t: 'confirmDelivery', id, issue: 'etc' }); onClose(); toast(`신고 접수: ${l}`, 'warn') }}>{l}</button>
          ))}
        </div>
      )}
    </Modal>
  )
}
