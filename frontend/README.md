# 2026 EXPO — 로봇 협력배송 프론트엔드 (프로토타입)

기능명세서 v01의 **배송원 앱 핵심 플로우(DW-001~017)** 를 목업 시뮬레이션으로 구현한 React 프로토타입입니다.
실제 로봇/WebSocket/S3/MQTT 대신 클라이언트 내부 시뮬레이터로 동작합니다.

## 실행
```bash
cd frontend
npm install
npm run dev        # http://localhost:5188
```

## 구현 범위 (배송원 앱)
| 화면 | 기능 |
|------|------|
| 건물 선택 (DW-001) | 건물 목록, SLAM 맵 로드/로딩/실패·재시도, 빈 상태 |
| 배송 목록 (DW-002) | 호수·수량 입력, 유효성/중복 검사, 최대 20개, 개별 삭제 |
| 경로 최적화 (DW-003) | TSP(최근접) 경로 시각화, 방문 순서, 예상 시간/거리, 수동 순서 변경 |
| 출발 승인 (DW-004) | 확인 모달, 명령 전송·ACK 시뮬레이션 |
| 실시간 모니터링 (DW-005~007) | 로봇 위치·방향, 상태 패널(배터리/속도/ETA), 배송원 위치 공유 토글 |
| 협력 인터랙션 (DW-008~011) | 도착 예고 알림, 소환/대기/재개, 이슈 신고, 모드 전환 |
| 원격 제어 (DW-012~015) | 정지/적재함/경로변경/귀환, 가상 조이스틱, 이상 알람, 장애물 대응 |
| 배송 완료 (DW-016~017) | 배송 확인/문제신고, 귀환, 미션 완료 요약 |

## 기술 스택
React 18 · TypeScript · Vite · Leaflet + react-leaflet(SLAM 맵) · Context/useReducer

지도는 Leaflet `CRS.Simple` + 건물 도면 이미지 오버레이(`public/floorplan.svg`)로 구현했습니다.
로봇·목적지·배송원·이슈는 `divIcon` 마커, 경로는 `Polyline`로 표시하며 팬/줌·탭 좌표 지정을 지원합니다.

## 구조
```
src/
├── types.ts            공통 타입
├── data/mockData.ts    건물·배정 배송·좌표 목업
├── store/store.tsx     상태 관리 + 로봇 이동 시뮬레이터
├── components/
│   ├── SlamMap.tsx     Leaflet 지도(도면 오버레이·마커·경로·탭 지정)
│   └── common.tsx      공통 UI(모달/토스트)
└── screens/            건물선택 / 배송목록 / 경로결과 / 모니터링
public/floorplan.svg    SLAM 도면(블루프린트 스타일)
```
