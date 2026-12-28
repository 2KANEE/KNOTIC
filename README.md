# KNOTIC
업무용 투두리스트
- Firebase auto deployment configured

## 매장과 접속 권한
- 데이터는 `stores/{매장}/…` 에 매장별로 저장되고, 다른 매장은 읽을 수 없어요.
- 관리자: `admins/{이메일 소문자}` (Firebase 콘솔에서만 추가). 모든 매장에 접근하고 매장을 만듭니다.
- 팀장·팀원: `invites/{이메일 소문자}` = `{ role, storeId }`. 앱의 팀원 화면에서 관리하며 한 사람은 한 매장에만 속해요.
- `main` 자동 배포는 화면(Hosting)만 올려요. `knotic-firebase/firestore.rules` 는 콘솔 > Firestore > 규칙에 붙여넣어 게시합니다.

이메일 주소는 저장소 파일에 적지 마세요.
