# 3단계 배포

## 준비할 값

| 값 | 쓰는 곳 |
|---|---|
| Supabase 프로젝트 URL과 Publishable key | `shared-config.js` |
| 게시판의 고정 HTTPS 주소 | Supabase Edge Function의 `KGU_SITE_ORIGIN` |

Supabase 관리자 키는 Edge Function 환경에서 읽습니다. 브라우저 설정 파일에는 프로젝트 URL과 공개 가능한 키만 넣습니다. [Supabase API 키](https://supabase.com/docs/guides/getting-started/api-keys), [Edge Function 환경 변수](https://supabase.com/docs/guides/functions/secrets)

## 연결 순서

이 저장소는 서울 리전의 [Supabase 프로젝트](https://supabase.com/dashboard/project/eewzvnniamngbbkthyya)에 연결되어 있습니다. DB 마이그레이션과 `kgu-posts` 배포를 적용했습니다.

1. Vercel 프로젝트는 `rainbow7cats-projects/kgu-lost-and-found`이며 고정 주소는 `https://kgu-lost-and-found.vercel.app`입니다. [Vercel 프로젝트 설정](https://vercel.com/docs/project-configuration)
2. Supabase SQL Editor에서 `supabase/migrations/20261201000100_shared_board.sql`을 한 번 실행합니다. CLI를 쓰는 경우 프로젝트를 링크한 뒤 `supabase db push --remote --yes`를 실행합니다.
3. Supabase Edge Functions에 `supabase/functions/kgu-posts/index.ts`를 `kgu-posts` 이름으로 배포합니다. CLI 명령은 `supabase functions deploy kgu-posts --use-api --no-verify-jwt --yes`입니다. 대시보드에서 배포할 때는 JWT 검사를 끕니다. Edge Function은 게시판 주소와 공개 키를 확인하고, 게시글 관리 요청의 비밀번호를 DB에서 검증합니다. Edge Function Secrets에 `KGU_SITE_ORIGIN`을 `https://kgu-lost-and-found.vercel.app`으로 등록합니다. [Supabase Edge Functions 배포](https://supabase.com/docs/guides/functions/deploy)
4. `shared-config.js`에 프로젝트 URL과 Supabase 공개 키를 채우고 Vercel 운영 주소에 배포합니다.

## 게시글과 사진

- 공개 Data API에서는 게시글을 읽을 수 있습니다. 비밀번호 해시는 비공개 스키마에 있습니다. 공개 키로 직접 쓰거나 관리 함수를 호출하는 요청은 DB에서 거절합니다. 관리 함수는 서버에서 4자리 비밀번호를 비교하고, 15분 안에 다섯 번 틀리면 해당 글을 15분간 잠급니다. [Supabase API 접근 권한](https://supabase.com/docs/guides/api/securing-your-api)
- 찾아요 사진은 `kgu-lost-photos` 공개 버킷에 저장합니다. 등록·삭제는 Edge Function이 처리합니다. 게시판 검증에는 가상 정보를 사용해 주세요. [Supabase Storage 버킷](https://supabase.com/docs/guides/storage/buckets/creating-buckets)
- 글을 삭제한 뒤 사진 정리에 실패하면 서버가 후속 삭제 요청에서 정리를 다시 시도합니다.
- `file://`에서 작성한 2단계 글은 브라우저에 남습니다. 공유하려면 운영 주소에서 새 글을 작성합니다.
- 지도는 앱에 포함된 캠퍼스 약도입니다. 기본 예시 글의 위치는 가상이며, 지도 키나 별도 서비스 설정 없이 위치를 선택할 수 있습니다.

## 운영 주소에서 확인할 항목

1. 폰 A에서 글을 등록하고 폰 B에서 지도 점과 상세를 확인합니다. 열려 있는 탭은 15초마다, 포커스를 다시 얻을 때도 공유 목록을 갱신합니다.
2. 공개 키로 `/rest/v1/kgu_posts`를 읽어 비밀번호나 해시가 응답에 없는지 봅니다. 같은 공개 키로 수정·삭제하거나 관리 RPC를 직접 호출하면 권한 오류가 나야 합니다.
3. 틀린 비밀번호로 해결 처리와 삭제가 거절되고, 올바른 비밀번호로 처리되는지 확인합니다. 주웠어요에 사진·특징을 보낼 경우 서버에서 거절되어야 합니다.
4. 운영 주소를 열어 약도가 먼저 표시되는지, 해결된 글의 점이 약도에서 사라지고 목록에는 보이는지 확인합니다.
