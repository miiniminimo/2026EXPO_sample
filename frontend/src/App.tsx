import { AppProvider, useApp } from './store/store'
import { Toasts } from './components/common'
import { BuildingSelect } from './screens/BuildingSelect'
import { DeliveryList } from './screens/DeliveryList'
import { RouteResult } from './screens/RouteResult'
import { Monitoring } from './screens/Monitoring'
import type { Screen } from './types'

const TITLES: Record<Screen, { title: string; sub: string }> = {
  building: { title: '건물 선택', sub: 'DW-001 · SLAM 맵 로드' },
  delivery: { title: '배송 목록', sub: 'DW-002 · 목적지 입력' },
  route: { title: '경로 최적화', sub: 'DW-003 · A* + TSP' },
  monitoring: { title: '실시간 모니터링', sub: 'DW-005~017' },
}

function Shell() {
  const { state, dispatch } = useApp()
  const t = TITLES[state.screen]

  function back() {
    if (state.screen === 'delivery') dispatch({ t: 'goScreen', screen: 'building' })
    else if (state.screen === 'route') dispatch({ t: 'goScreen', screen: 'delivery' })
    else if (state.screen === 'monitoring') {
      if (confirm('미션을 중단하고 나가시겠습니까?')) dispatch({ t: 'reset' })
    }
  }

  return (
    <div className="app-frame">
      <div className="topbar">
        {state.screen !== 'building' && (
          <button className="back-btn" onClick={back}>‹</button>
        )}
        <div style={{ flex: 1 }}>
          <h1>{t.title}</h1>
          <div className="sub">
            {state.building ? `${state.building.name} · ${t.sub}` : t.sub}
          </div>
        </div>
      </div>

      {state.screen === 'building' && <BuildingSelect />}
      {state.screen === 'delivery' && <DeliveryList />}
      {state.screen === 'route' && <RouteResult />}
      {state.screen === 'monitoring' && <Monitoring />}

      <Toasts />
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}
