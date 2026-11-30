# FishingAquarium

2D 도트 낚시와 아쿠아리움 경영을 결합한 브라우저 게임 프로토타입입니다.

## 현재 기준판

- 실행 버전: v3.1 계열 통합 프로토타입
- 기준 커밋: `50d075e1015026f0a5e3d830bec5eced2905edcd`
- 루트 진입점: `index.html`
- 실제 게임 페이지: `prototype/v3/index.html`
- 실제 게임 코드: `prototype/v3/game-v31-source.js`

루트 `index.html`은 `prototype/v3/`로 이동합니다. 기준판 파일과 체크섬은
`docs/V3_1_BASELINE.md`에 기록합니다.

## 실행

Node.js 20 이상과 Chromium이 권장됩니다.

```bash
npm install
npm run serve
```

브라우저에서 `http://127.0.0.1:4173/`을 엽니다.

## 테스트

```bash
npm test
```

테스트는 실제 Chromium에서 게임을 부팅하고 이동, NPC 대화, 주요 UI, 낚시 진입,
인벤토리와 저장 동작을 확인합니다. 무작위 포획 성공은 결정론적 테스트 훅을 게임에
추가하지 않은 현재 단계에서는 성공 조건으로 간주하지 않습니다.

## 파일 구분

### 현재 실행 파일

| 경로 | 역할 |
| --- | --- |
| `index.html` | 루트 리다이렉트 |
| `prototype/v3/index.html` | 현재 게임 문서 |
| `prototype/v3/styles.css` | 현재 게임 UI 스타일 |
| `prototype/v3/game-v31-source.js` | 현재 게임 런타임 |
| `prototype/v3/modules/game-data.js` | 생물·아이템·장비·밸런스 데이터 |
| `prototype/v3/modules/game-rules.js` | 출현·크기·경제·낚시 결과 순수 규칙 |
| `prototype/v3/modules/rendering.js` | Canvas 렌더링 기초 계층과 asset 슬롯 |

### 보존 파일 및 레거시

| 경로 | 역할 |
| --- | --- |
| `prototype/v3/game.js` | 이전 v3 구현 보존본, 현재 미사용 |
| `prototype/v3/game-v31-loader.js` | 압축 소스 로더 보존본, 현재 미사용 |
| `prototype/v3/v31/` | v3.1 분할 페이로드 보존본 |
| `prototype/v2/` | v2 회귀 비교용 보존본 |
| `prototype/aquarium_fishing_prototype_reset_button.html` | 초기 단일 파일 프로토타입 |
| `prototype/legacy-*` | 레거시 분석 및 비교 자료 |
| `scripts/`, `tools/` | 과거 일회성 소스 패치 도구 |

레거시 파일은 이번 안정화 단계에서 삭제하지 않습니다. 현재 런타임 변경은 위의
"현재 실행 파일"만을 대상으로 하며, 활성 파일 전환은 별도 검토와 테스트가 필요합니다.

## 개발 원칙

- `main`에 직접 커밋하거나 push하지 않습니다.
- 기능, 그래픽, 조작감과 밸런스 변경은 별도 요구와 회귀 테스트 없이 수행하지 않습니다.
- Catch Bar의 1버튼 관성 조작을 보존합니다.
- 월드/NPC의 Grid 구조와 플레이어 자유 이동을 보존합니다.
- 기존 파일은 삭제하지 않고 먼저 보존 목적을 문서화합니다.
- 모든 변경은 개발 브랜치와 Pull Request를 통해 검토합니다.

상세 규칙은 `AGENTS.md`, 자동화 정책은 `docs/ACTIONS_SAFETY.md`, 2단계 모듈화
경계는 `docs/MODULARIZATION_STAGE2.md`를 참고하세요.
