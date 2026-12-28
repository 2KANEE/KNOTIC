# KNOTIC
업무용 투두리스트
- Firebase auto deployment configured

## 접속 권한 설정 (처음 한 번)
`main` 자동 배포는 화면(Hosting)만 올려요. 보안 규칙은 아래 순서로 직접 적용해야 합니다.

1. Firebase 콘솔 > Firestore Database > 데이터: `admins` 컬렉션을 만들고, **문서 ID를 관리자 이메일(소문자)** 로 추가합니다. (필드는 아무거나 1개, 예: `ok: true`)
2. 콘솔 > Firestore Database > 규칙: `knotic-firebase/firestore.rules` 내용을 붙여넣고 게시합니다.
3. 관리자로 앱에 접속해 **팀원 · 관리** 화면에서 팀장·팀원을 초대합니다. 2번을 게시하는 순간부터, 초대되지 않은 사람은 접속할 수 없어요.

이메일 주소는 저장소 파일에 적지 마세요.
