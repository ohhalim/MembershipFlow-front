<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# MembershipFlow 화면 작업 안내

백엔드, 채팅 도우미, 서버 설정은 `MembershipFlow` 저장소에 있습니다. 코드를 읽으면 알 수 있는 내용은 적지 않습니다.

## 확인 명령

| 대상 | 명령 |
|---|---|
| 고친 부분 | `npx jest 경로` |
| 전체 | `npm run lint && npx tsc --noEmit && npm test && npm run build && npm run test:e2e` |

- 브라우저 테스트(`npm run test:e2e`)는 빌드한 화면을 검사합니다. 코드를 고쳤으면 먼저 `npm run build`를 합니다.
- 3000번 포트에 이미 떠 있는 서버가 있으면 그 서버를 검사합니다. 예전 화면을 검사하지 않도록 먼저 확인합니다.

## 작업 순서

1. 이슈를 만들고 최신 `develop`에서 `<종류>/<이슈번호>/<영문-키워드>` 브랜치를 만듭니다. 이 저장소는 브랜치를 자동으로 만들지 않습니다.
2. `develop`으로 PR을 엽니다. 앞 PR이 있어야 통과하는 PR은 앞 PR을 병합한 뒤에 엽니다.
3. 검사가 통과하면 병합합니다. 브랜치는 되돌릴 때 쓰므로 지우지 않습니다.
4. 배포는 `develop`에서 `main`으로 가는 PR입니다. 병합하면 바로 운영에 반영되므로 먼저 물어봅니다. 이어서 `main`에서 `develop`으로 동기화 PR을 엽니다.

## 코드만 봐서는 모르는 것

- **배포 순서**: 화면이 새 API를 쓰면 백엔드를 먼저 배포합니다. 도우미가 새 응답을 보내면 화면을 먼저 배포합니다. 새 필드는 없을 때도 동작하게 만듭니다.
- **빈 응답**: 구독이 없으면 본문이 빈 200이 옵니다. 204만 빈 응답으로 보면 오류가 납니다.
- **오류 형식**: 백엔드 오류와 달리 채팅 도우미(`/agent/`) 오류는 `detail` 필드에 담깁니다.
- **날짜**: 하루 단위 계산은 Asia/Seoul 날짜로 합니다. 24시간으로 나누면 새벽에 하루가 어긋납니다.
- **가짜 응답**: 훅을 통째로 가짜로 바꾸면 응답 해석 오류를 놓칩니다. API 응답을 흉내 낸 테스트를 함께 둡니다.

## 하지 말 것

- CI 작업 이름 `Lint · Type Check · Test · Build`를 바꾸지 않습니다. 병합 조건이 이 이름을 봅니다.
- 테스트를 지우거나 건너뛰게 만들어 통과시키지 않습니다.
- `.env` 값, 키, 토큰을 열거나 출력하지 않습니다. 저장소가 공개이므로 아직 고치지 않은 보안 문제를 이슈와 PR에 적지 않습니다.

## 끝났다고 말하기 전에

- 화면을 고쳤으면 폰(390px)과 PC 너비에서 눈으로 확인하고, 불러오는 중, 비어 있음, 오류 상태도 봅니다.
- PR에 실행한 명령과 결과, 확인하지 못한 것을 적습니다.

## 글 형식

- 커밋과 PR 제목: `fix(price): 명사형 요약 (#번호)`. PR 본문은 명사로 끝내고, 이슈와 리뷰는 `~습니다`로 씁니다.
- 커밋하는 코드에 새 주석을 넣지 않습니다. 커밋과 PR에 자동 생성 꼬리표나 세션 링크를 넣지 않습니다.
