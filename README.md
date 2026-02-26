# Trivocab Beta (Expo + Supabase)

최소 기능(MVP) 베타용 iOS/Android 앱.

- 로그인: **Supabase Auth (Google 목표)** + **이메일 OTP(대체)**
- 코어 루프: 하루 3문제(출석)
- 문제: 영어 문장(타겟 단어 하이라이트) → 4지선다 한국어 뜻
- 데이터: `vocab_entries`, `vocab_meanings` (이미 채워져 있다고 가정)
- 기록: `vocab_attempts`
- 바이럴: 초대 코드(`user_profiles`) + 초대받은 유저들 리더보드

## 1) 로컬 실행

### 요구사항
- Node 18+
- Expo Go 또는 iOS Simulator / Android Emulator

### 설치
```bash
cd apps/trivocab-beta
npm install
```

### 환경변수
Expo에서 런타임에 읽도록 `EXPO_PUBLIC_` prefix 사용.

`.env` 생성:
```bash
EXPO_PUBLIC_SUPABASE_URL="https://YOURPROJECT.supabase.co"
EXPO_PUBLIC_SUPABASE_ANON_KEY="YOUR_ANON_KEY"
```

실행:
```bash
npx expo start
```

## 2) Supabase SQL 마이그레이션

Supabase 대시보드 → SQL Editor에서 아래 파일 실행:

- `sql/001_trivocab_beta.sql`

> 주의: `vocab_entries`, `vocab_meanings`에 RLS가 켜져 있으면 **읽기 정책**이 필요합니다. 같은 파일 하단에 예시가 있습니다.

## 3) Google OAuth 설정(필수, 아직 미완료면 이메일 OTP로 대체 가능)

앱에서는 `supabase.auth.signInWithOAuth({ provider: 'google' })` + Expo AuthSession(PKCE) 흐름을 사용합니다.

### Supabase 쪽
1. Supabase Dashboard → Authentication → Providers → Google 활성화
2. Google OAuth client id/secret 입력
3. Redirect URLs 설정
   - Expo 개발 단계에서는 redirect가 기기/환경에 따라 달라질 수 있습니다.
   - 본 프로젝트는 `app.json`에 `scheme: "trivocab"`를 등록했고, 코드에서 `AuthSession.makeRedirectUri({ scheme: 'trivocab' })`를 사용합니다.

### Google Cloud 쪽
1. Google Cloud Console → OAuth 동의 화면 구성
2. OAuth Client 생성(웹/안드/iOS는 상황에 맞게)
3. Supabase 문서 기준으로 Authorized redirect URI 등록

> 실제로 Google OAuth를 완성하려면 **Supabase 프로젝트 URL + Redirect URL**을 확정해야 합니다.

## 4) 베타 빌드 (EAS)

### 준비
```bash
npm i -g eas-cli
cd apps/trivocab-beta
```

Expo 계정 로그인:
```bash
eas login
```

프로젝트 연결:
```bash
eas init
```

### 빌드
iOS TestFlight:
```bash
eas build -p ios --profile preview
```

Android internal testing:
```bash
eas build -p android --profile preview
```

> iOS는 Apple Developer Program 계정이 필요합니다.
> Android는 Google Play Console 계정이 필요(스토어 배포 시).

## 5) 현재 구현 상태 / 제한

- 일일 3문제는 **로컬 AsyncStorage**로 고정됩니다(서버 세션 테이블 없음).
- 포인트는 `vocab_attempts.awarded_points` 합으로 리더보드에서 집계합니다.
- 출석 보너스/스트릭 보너스는 MVP에서 로컬 합산만 하고 DB에 별도 row로 저장하지 않습니다.
  - 필요하면 `points_events` 같은 테이블로 확장 권장.

## 파일 구조
- `src/lib/supabase.ts` : Supabase 클라이언트
- `src/screens/AuthScreen.tsx` : Google OAuth + 이메일 OTP 로그인
- `src/screens/QuizScreen.tsx` : 일일 3문제 퀴즈
- `src/screens/LeaderboardScreen.tsx` : 초대한 유저들 리더보드

