# 6.5단계 생성 그래픽과 맵 에디터

새 마을은 `prototype/v3/index.html?map=village6`으로 연다. 에디터에서는 상단 **6단계 마을**을 선택한다. 일반 게임, 새 마을, 에디터 초안의 저장 키는 기존과 같다. 이전 JSON은 새 타일이나 자산을 지정하지 않아도 열리며, 내보낸 새 맵은 6.5단계 게임에서 적용한다.

## 그래픽 자산

| 종류 | 파일 ID |
| --- | --- |
| 주택 4종 | `house-small`, `house-standard`, `house-large`, `house-wood` |
| 주민 4명 | `npc-bruno`, `npc-rohan`, `npc-yotri`, `npc-luka` |
| 교통 시설 | `bus-stop`, `bus` |
| 바닥 6종 | `tile-grass`, `tile-dirt`, `tile-stone`, `tile-sand`, `tile-wood`, `tile-ceramic` |
| 실내 장식 | `bed`, `desk`, `shelf`, `kitchen`, `rug`, `rod`, `chair`, `table`, `cabinet` |
| 자연과 시설 장식 | `flower`, `shrub`, `signpost`, `aquatic-plant`, `driftwood`, `grass-tuft`, `planter` |

OpenAI 이미지 생성 도구로 원본 시트를 제작했다. 기존 상점·아쿠아리움의 3/4 시점, 어두운 윤곽, 따뜻한 목재·벽면 명암을 참고했다. 생성 시트에서 개별 자산을 잘라 배경을 투명 처리하고, 하단을 기준으로 배치해 최근접 보간으로 축소했다. 외부 스톡 자산은 사용하지 않았다.

PNG는 `prototype/v3/assets/pixel/`에 있다. 교체 시 파일명을 유지한다. 주민 시트는 32×44 프레임을 가로 4개씩 두며, 행 순서는 정면·왼쪽·오른쪽·후면이다. 각 방향의 생성 포즈에서 발과 몸통 위치를 소폭 조정해 걷기 프레임을 만들었다. 바닥 시트는 128×128이며, 32px 단위로 서로 다른 샘플을 사용하고 블록 경계를 반전 반복으로 연결한다. 새 마을의 흙·돌·모래 경계는 주변 잔디 타일에 따라 잘라낸 잔디 텍스처를 겹친다. 수역 충돌과 낚시 수심 판정은 기존 타일 종류를 사용한다.

정류장과 버스는 서로 독립적인 맵 오브젝트다. 새 마을 북서쪽에서 정류장을 클릭해 노선 안내를 볼 수 있으며 지역 이동은 이 단계 개발 범위에서 제외됐다.

## 에디터 사용법

- 왼쪽의 바닥·건물·가구·자연·수역·시설·주민·수조 탭에서 자산을 고른다. 검색창은 현재 장면에서 사용 가능한 모든 카테고리를 검색한다.
- 자산 카드의 외곽선으로 선택 상태를 확인한다. 바닥과 수심 카드는 브러시에 연결되고, 오브젝트 카드는 클릭할 위치에 배치된다. 수심은 마을 장면에서 칠한다.
- **선택 주택 내부**로 들어가면 실내 자산과 바닥을 편집할 수 있다. 장면 목록에서 상점과 아쿠아리움의 바닥을 편집할 수 있다.
- 새 에셋을 등록할 때 `editor/asset-palette.js`에 이름, 카테고리, 사용 장면, 미리보기와 기본 크기를 지정한다. 게임에서 렌더링할 PNG는 `pixel-art.js`에 등록하고 맵 오브젝트 ID는 `map-layout.js`에서 허용한다.

## 비교 화면

[광장과 바닥 텍스처](stage65-screenshots/plaza-comparison.jpg) · [주택 외관](stage65-screenshots/houses-comparison.jpg) · [로한의 집 내부](stage65-screenshots/interior-comparison.jpg) · [마을 전체](stage65-screenshots/village-overview.jpg) · [버스와 정류장](stage65-screenshots/bus-stop.jpg) · [주민 걷기](stage65-screenshots/residents.gif) · [에디터 카테고리](stage65-screenshots/editor-categories.jpg)
