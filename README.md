# FishingAquarium

2D 도트 낚시와 아쿠아리움 경영을 결합한 PC 브라우저 게임 프로토타입입니다.

키보드와 마우스를 사용하는 PC 전용으로 개발합니다. 모바일 플레이, 터치 조작,
가상 조이스틱과 모바일 전용 UI는 지원 범위에 포함하지 않습니다.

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

## 날씨 색감 미리보기

`/prototype/v3/?map=river&developer=1`을 열고 **개발자 도구 → 월드**에서
맑음, 흐림, 비를 선택합니다. 슬라이더를 움직이면 마을에서 색감을 미리 볼 수
있습니다. 미리보기를 끄거나 도구를 접으면 현재 게임 날씨로 돌아갑니다.

**프리셋 저장**과 **기본값 복원**은 선택한 날씨에만 적용합니다. 프리셋은
개발자 모드에서만 읽는 브라우저 저장소에 보관됩니다. 성능 비교에는
같은 주소의 `worldLighting=0` 옵션을 사용합니다.

## 테스트

```bash
npm test
```

테스트는 실제 데스크톱 Chromium에서 게임을 부팅하고 이동, NPC 대화, 주요 UI,
낚시 성공·실패, 인벤토리, 저장 복구와 PC 화면 비율 변화를 확인합니다.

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
| `prototype/v3/modules/save-system.js` | 저장 검증·복구·마이그레이션 |
| `prototype/v3/modules/fishing-session.js` | Catch Bar와 생물 이동 세션 |
| `prototype/v3/modules/scene-renderers.js` | 장면 디스패치·이미지·스프라이트·타일맵 기반 |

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

상세 규칙은 `AGENTS.md`, 자동화 정책은 `docs/ACTIONS_SAFETY.md`, 개발 순서는
`docs/DEVELOPMENT_ROADMAP.md`, 3단계 경계는 `docs/MODULARIZATION_STAGE3.md`를 참고하세요.

4단계 임시 PNG의 적용 범위와 Aseprite 교체 규격은 [픽셀아트 문서](docs/STAGE4_PIXEL_ART.md)에 있습니다.
