# v3.1 기준판 보존 기록

## 기준

- 기준 브랜치: `main`
- 기준 커밋: `50d075e1015026f0a5e3d830bec5eced2905edcd`
- 기준 커밋 제목: `Deploy connected village road network`
- 보존 태그: `baseline/v3.1-2026-11-30`
- 개발 브랜치: `stabilization/v3.1-baseline`

루트 문서에는 v2가 최신이라고 적혀 있었지만 실제 `index.html`은 v3로 이동하며,
`prototype/v3/index.html`은 `game-v31-source.js`를 로드한다. 따라서 실제 실행 경로를
기준판으로 판정했다.

## 활성 파일 체크섬

SHA-256:

```text
a1ca945ce550b3af3a0bc65931a207992eb7de74e80c9804686d5f799cac183c  index.html
bb9268d8baca7d90d81bb5e8d9ed01e8b9456be0dd52683a6ed8f53aa8ad400e  prototype/v3/index.html
ffcc513c4a6b494deb9a234593ab36bac3f4956c3115632c97544c97f7e12090  prototype/v3/styles.css
6c3254461c2d3d7d0c37bcb344a0a853e924854512333a3cbab20f4e2b37f0b0  prototype/v3/game-v31-source.js
```

안정화 단계에서 위 파일의 게임 동작은 변경하지 않는다. 테스트와 문서는 이 기준판을
설명하고 검증하기 위해 추가한다.

## 알려진 범위

- PC 키보드와 포인터 입력을 기준으로 한다.
- 모바일 이동 UI는 존재하지 않는다.
- 버스 해금은 상태 필드만 있고 진행 로직은 없다.
- 브라우저 저장은 localStorage를 사용한다.
- 무작위 포획 성공까지의 완전한 결정론적 테스트는 후속 테스트 설계가 필요하다.
