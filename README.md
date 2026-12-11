# 💰 지원금줍줍 (grant-daily)

**소상공인·개인사업자·1인 창업·IT/SW 정부지원사업**을 마감 임박순으로 정리하는 정적 사이트입니다.
서버·DB·빌드 과정이 없어서 **`data/grants.json` 파일만 고치고 push하면 사이트가 바로 바뀝니다.**
자매 사이트: [퀴즈줍줍](../quiz-daily) (공공기관 퀴즈·앱테크 정답)

```
grant-daily/
├─ index.html          화면 뼈대 (SEO·Open Graph·AdSense 자리·뉴스레터 자리)
├─ style.css           디자인 (모바일 우선 → 760px 이상 2단)
├─ app.js              grants.json 을 읽어 카드·탭·검색·정렬·D-day·요약 복사 처리
├─ build.py            ★ 정적 SEO 빌드: 목록을 HTML에 심고, 공고 상세 페이지·sitemap·RSS·텔레그램 구독 배너 생성
├─ data/grants.json    ★ 공고 데이터 (여기만 고치면 됩니다)
├─ scripts/telegram_bot.py  텔레그램 구독 수집·매일 발송 (표준 라이브러리만)
├─ docs/telegram-setup.md   텔레그램 알림 켜는 순서 (BotFather → Secret → 워크플로 → 버튼)
├─ docs/workflows/     GitHub 웹에 붙여넣을 워크플로 2개 (sync·daily)
├─ data/subscribers.json    구독자 명단 (chat_id·활성 여부만, 워크플로가 커밋)
├─ data/telegram_state.json getUpdates offset·마지막 발송일
├─ g/                  공고별 상세 페이지 (build.py가 생성, 날짜별로 쌓임)
├─ about.html          사이트 소개 (애드센스 심사에 필요한 소개·운영 원칙)
├─ privacy.html        개인정보처리방침
├─ 404.html            없는 주소 안내 페이지
├─ feed.xml            RSS (네이버·다음 검색 제출용)
├─ assets/og-cover.png  SNS 공유 카드 이미지 (1200×630)
├─ sitemap.xml         검색엔진용 사이트맵 (build.py가 자동 갱신)
├─ robots.txt          크롤링 허용 + 사이트맵 위치
└─ README.md           이 문서
```

---

## 0. 데이터를 고친 뒤에는 항상 `python3 build.py`

```
python3 build.py                  # ★ 필수
git add -A && git commit -m "data: 오늘 공고 갱신"
git push origin main && git push origin main:gh-pages
```

`build.py`가 하는 일:
1. `data/grants.json`의 공고를 **index.html 안에 정적 HTML로 심습니다.** 자바스크립트를 실행하지 않는 검색로봇(네이버 예티 등)도 대상·지원금·마감일을 읽을 수 있게 하려는 것입니다. (화면에서는 app.js가 그 위에 다시 그립니다 — 사용자에게는 그대로입니다.)
2. `<title>`·description·JSON-LD 구조화 데이터를 오늘 날짜로 바꿉니다.
3. `g/{id}.html` 상세 페이지를 만듭니다. **한 번 만든 페이지는 지우지 않습니다.** 공고별 정리 페이지가 검색 유입 자산이 됩니다.
   - 제목·설명에 지역·사업명·`신청방법·지원금액·마감일` 키워드, 본문에 `h1`과 **신청 전 체크리스트 & 자주 묻는 질문(FAQ)** 을 넣습니다.
   - `FAQPage`·`BreadcrumbList` JSON-LD를 함께 넣습니다. 문항은 `data/grants.json` 의 실제 값만 씁니다(서류 목록처럼 데이터에 없는 항목은 "공고문에서 확인"으로 안내).
4. `sitemap.xml`·`feed.xml`을 다시 씁니다.

확인: `python3 build.py --check` (파일을 쓰지 않고 점검만).

---

## 텔레그램 무료 알림 (지금 먼저 키우는 채널)

유료 결제 없이, 서버 없이 **GitHub Actions 두 개**로 돌아갑니다. 지금 상태는 "토큰만 넣으면 바로 발송"입니다.

```bash
python3 scripts/telegram_bot.py --dry-run     # 토큰 없이 보낼 메시지 미리보기
python3 scripts/telegram_bot.py sync          # 새 구독자(/start) 수집 · /stop 해지 처리
python3 scripts/telegram_bot.py daily         # 활성 구독자에게 마감 임박 8건 발송
python3 scripts/telegram_bot.py whoami        # 봇이 맞는지 확인 (TELEGRAM_BOT_TOKEN 필요)
```

- 스케줄: `telegram-sync` 10분마다 / `telegram-daily` 매일 08:55 KST(UTC 23:55)
- 토큰은 **환경변수 `TELEGRAM_BOT_TOKEN`(= Actions Secret)으로만** 읽습니다. 없으면 "미설정" 로그만 남기고 정상 종료합니다.
- 사이트 상단 배너 링크: `TELEGRAM_BOT_URL` 환경변수 또는 `data/grants.json` 의 `site.telegram_bot_url`.
  둘 다 비어 있으면 링크를 지어내지 않고 "텔레그램 알림 준비 중" 버튼으로 표시됩니다.
- ⚠️ `.github/workflows/` 파일은 이 저장소의 Pickle GitHub 연동 권한으로는 **push 가 거부**됩니다. 그래서 워크플로 원본을
  `docs/workflows/` 에 두고, GitHub 웹에서 `.github/workflows/telegram-sync.yml`·`telegram-daily.yml` 로 한 번 만들어 주셔야 합니다.
  자세한 순서와 복사할 링크: **[docs/telegram-setup.md](docs/telegram-setup.md)**

---

## 1. 배포 구조 (이미 설정되어 있습니다)

- 작업 브랜치: **`main`** — 여기서 커밋하고 고칩니다.
- 배포 브랜치: **`gh-pages`** — GitHub Pages 가 이 브랜치를 그대로 서빙합니다.
  Settings → Pages: Source **Deploy from a branch** / Branch **`gh-pages`** / **`/(root)`**
- 주소: <https://jepeto79.github.io/grant-daily/>

> 이 저장소는 Pickle의 GitHub 연동에 Pages 관리 권한이 없어서, **`gh-pages` 브랜치를 push 하는 방식**으로
> Pages가 자동 활성화되었습니다. 같은 이유로 `.github/workflows` 파일은 push 할 수 없습니다(워크플로 권한 없음).
> 텔레그램 알림용 워크플로 2개는 `docs/workflows/` 에 원본을 두고, GitHub 웹에서 한 번 만들어 주셔야 합니다
> → [docs/telegram-setup.md](docs/telegram-setup.md) 3단계.

### 최초 세팅(참고)

1. <https://github.com/new> 에서 **Public** 저장소 `grant-daily` 를 만듭니다.
2. 이 폴더 파일을 저장소 루트에 올립니다. (`index.html`이 루트에 있어야 합니다.)
3. `git push origin main` → `git push origin main:gh-pages`
4. 1~2분 뒤 `https://jepeto79.github.io/grant-daily/` 에서 열립니다.

> 주소를 바꾸려면 아래 3곳을 함께 고치세요.
> `index.html`의 `canonical`·`og:url`, `sitemap.xml`의 `<loc>`, `robots.txt`의 `Sitemap:`.

### (선택) 내 도메인 붙이기

저장소에 `CNAME` 파일을 만들고 도메인 한 줄(예: `grant.example.com`)을 적습니다.
DNS에서 CNAME → `jepeto79.github.io` 로 연결하고, Settings → Pages → Custom domain 에 같은 도메인을 넣습니다.

---

## 2. 매일(또는 주 2~3회) 하는 일: 공고 갱신 → push

1. 새 공고를 찾아 `data/grants.json`의 `grants` 배열에 객체를 추가합니다.
2. `site.updated_at`을 현재 시각으로 바꿉니다. (화면 상단 "공고 업데이트" 표시에 쓰입니다)
3. **마감된 공고는 지우지 않아도 됩니다.** 마감일이 지나면 화면에서 자동으로 빠집니다.

   ```bash
   git add data/grants.json
   git commit -m "data: 2026-12-11 지원사업 갱신"
   git push origin main
   git push origin main:gh-pages    # ★ 이 줄을 빼면 사이트가 바뀌지 않습니다
   ```

4. 1~2분 뒤 사이트에 반영됩니다. (Pages 캐시로 최대 몇 분 걸릴 수 있습니다)

> **피클에게 맡기는 경우**: "매일 아침 8시에 지원금줍줍 grants.json 갱신해서 push해 줘"라고 하면
> 예약 작업(scheduled action)으로 같은 흐름을 자동 실행할 수 있습니다.
> 이때도 아래 3번의 **공고 검증 원칙**을 그대로 지켜야 합니다.

### 공고 객체 형식

```json
{
  "id": "anyang-innovation-space-2027",
  "category": "startup",
  "region": "경기",
  "title": "2027년 창업혁신공간 남서부권(안양) 신규 입주기업 모집",
  "org": "경기도경제과학진흥원(GBSA)",
  "target": "기술창업 분야 예비창업자 ~ 창업 3년 이내 스타트업",
  "benefit": "안양 연성대벤처센터 입주. 1인석·2~3인석 무료, 4인실 월 44,000원. 입주 2027.2.1~2028.1.31",
  "amount_tag": "사무공간 무료",
  "open": "2026-12-01",
  "deadline": "2027-01-03",
  "deadline_time": "23:50",
  "howto": "경기스타트업플랫폼(gsp.or.kr) 온라인 접수",
  "contact": "서부창업허브팀 031-830-8661",
  "url": "https://www.gsp.or.kr/supportProject/UVSD0001.do?sportSeq=6440",
  "source": "경기스타트업플랫폼 공고",
  "source_url": "https://www.gsp.or.kr/supportProject/UVSD0001.do?sportSeq=6440",
  "verified": "2026-12-10 · 경기스타트업플랫폼·K-Startup 공고에서 확인",
  "tags": ["안양", "입주공간", "보육", "경기"]
}
```

| 필드 | 설명 |
| --- | --- |
| `id` | 겹치지 않는 값(영문·숫자·하이픈). 카드 앵커(`#grant-…`)로도 쓰입니다. |
| `category` | `smallbiz`(소상공인) · `startup`(개인사업자·창업) · `tech`(IT·R&D·고용) |
| `region` | `전국` · `서울` · `경기` 등. 카드 배지로 보이고 **검색에도 걸립니다.** |
| `target` / `benefit` | 카드에 그대로 노출되는 핵심 요약. **공고문 문구를 사실대로** 줄여 씁니다. |
| `amount_tag` | 금액 강조 배지. 예: `최대 5억원`, `부스비 70%`, `사무공간 무료` |
| `open` | 접수 시작일. `최근 등록순` 정렬 기준입니다. |
| `deadline` / `deadline_time` | 접수 마감일·시각. **D-day 계산·정렬·자동 숨김 기준**입니다. |
| `url` | "자세히 보기" 링크(공고 원문 또는 온라인 접수 페이지). |
| `verified` | 언제 무엇을 확인했는지. 독자가 신뢰를 판단하는 근거입니다. |

### 공고 검증 원칙 (신뢰가 이 사이트의 상품입니다)

- **공고 원문 우선**: 기업마당(`bizinfo.go.kr`), K-Startup(`k-startup.go.kr`), 소상공인24(`sbiz24.kr`),
  지자체·수행기관 공고 상세에서 **대상·지원 내용·마감일**을 직접 확인합니다.
- **마감 지난 공고는 넣지 않습니다.** 넣어도 화면에서 자동 제외되지만, 데이터가 지저분해집니다.
- **금액은 공고문 기준으로만** 씁니다. 공고문에 없는 금액은 `amount_tag`를 비우고 `benefit`에
  "공고문 참조"라고 적습니다. 추측으로 채우지 않습니다.
- 제목은 **기관 공고명을 그대로** 쓰고, 끝에 이해를 돕는 짧은 설명만 덧붙입니다.
- 확인한 날짜(`verified`)를 항상 남깁니다.

---

## 3. 광고(Google AdSense) 붙이기

1. <https://adsense.google.com> 에서 사이트(`https://jepeto79.github.io/grant-daily/`)를 등록하고 승인을 받습니다.
   - 승인 전에 ① 소개·개인정보처리방침·문의 페이지가 있고 ② 글이 충분하며 ③ 꾸준히 갱신되는 것이 유리합니다.
   - 금융·지원금 주제는 **정책에 민감**합니다. "정부 지원금 대출 보장" 같은 과장 문구를 쓰지 마세요.
2. `index.html`의 `<head>` 안에 AdSense 스크립트를 넣습니다.

   ```html
   <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX" crossorigin="anonymous"></script>
   ```

3. **광고 1 / 광고 2** 주석을 풀고 `ca-pub-…`(게시자 ID)와 `data-ad-slot`(광고 단위 ID)을 채웁니다.
4. 광고 단위는 **반응형(auto)** 으로 만들면 이 레이아웃에 그대로 맞습니다.

> 광고가 붙기 전에는 점선 자리(placeholder)만 보입니다.
> 처음 며칠은 광고 없이 트래픽을 만든 뒤 신청하는 편이 승인에 유리합니다.

### 개인정보처리방침

AdSense는 쿠키를 사용하므로 `privacy.html`을 만들어 푸터에 링크하는 것을 권합니다.
(수집 항목: 접속 로그·쿠키 / 목적: 광고·통계 / 제3자: Google / 거부 방법: 브라우저 쿠키 설정)

---

## 4. 뉴스레터 붙이기

> 지금은 이메일 뉴스레터 대신 **텔레그램 무료 알림**을 쓰고 있습니다(위 섹션). 아래는 나중에 이메일도 붙일 때 참고하세요.

폼과 이메일 검증은 이미 들어 있습니다. **서비스만 골라 연결하면 됩니다.**

| 서비스 | 무료 한도 | 연결 방법 |
| --- | --- | --- |
| **Stibee** | 500명까지 무료(국내) | 주소록 → 구독 폼 → form action·input name 복사 |
| **Buttondown** | 구독자 100명까지 무료 | 대시보드 → Embed → form `action` 주소 복사 |
| **Mailchimp** | 500명까지 무료 | Audience → Signup forms → Embedded form 코드 |

1. `index.html`의 `newsletterForm` `action`을 서비스 폼 주소로 바꿉니다.
2. `app.js`의 뉴스레터 submit 핸들러에서 `event.preventDefault()` 줄을 지우면 실제 전송됩니다.
3. `nlNote` 문구를 "구독 확인 메일을 보냈습니다" 등으로 바꿉니다.

---

## 5. 검색 유입 세팅

1. [Google Search Console](https://search.google.com/search-console) → URL 접두어에 사이트 등록 → 소유 확인.
2. **Sitemaps**에 `sitemap.xml` 제출.
3. [네이버 서치어드바이저](https://searchadvisor.naver.com) → 사이트 등록 → `robots.txt` 확인 → 사이트맵 제출.
4. 색인 요청 후 2~7일이면 "소상공인 지원금", "개인사업자 지원사업" 계열 검색에 잡히기 시작합니다.

### 제목·설명은 주기적으로 손보세요

`index.html`의 `<title>`·`description`에 날짜와 대표 키워드를 넣으면 클릭률이 올라갑니다.
예: `지원금줍줍 — 소상공인·개인사업자 정부지원금 마감 임박순 (2026.12.11)`

---

## 6. 운영 체크리스트

- [ ] 주 2~3회 `grants.json` 갱신 + `site.updated_at` 수정
- [ ] 텔레그램 구독자 수 확인: `python3 -c "import json;d=json.load(open('data/subscribers.json'));print(sum(1 for s in d['subscribers'] if s.get('active')),'명 활성')"`
- [ ] 마감 지난 공고가 화면에서 사라졌는지 확인(자동)
- [ ] 새 공고의 `target`·`benefit`이 공고문과 같은지 대조
- [ ] 월 1회: 오래된 공고 정리, 광고 수익·방문자 수 확인
- [ ] 분기 1회: 분야 탭 구성이 실제 독자층과 맞는지 점검

## 7. 지켜야 할 선

- **신청 대행 금지**: 사이트는 정보 제공만 합니다. 방문자 개인정보를 받아 대신 신청하면
  개인정보·대리신청 이슈가 생깁니다.
- **금액·기간은 주관 기관 기준**: 모든 카드에 `source_url`과 `verified`를 남깁니다.
- **저작권**: 공고문 본문·이미지를 그대로 옮기지 말고 사실(대상·금액·기간)만 요약합니다.
- **사칭 주의 문구 유지**: "지원사업은 신청도 수령도 무료, 수수료 요구는 사기" 안내를 빼지 않습니다.
- **과장 금지**: "무조건 승인", "누구나 1억" 같은 표현은 넣지 않습니다.

---

## 8. 로컬에서 확인하기

`index.html`을 더블클릭하면 브라우저 보안 정책 때문에 `data/grants.json`을 읽지 못합니다.
아래처럼 간단한 서버로 엽니다.

```bash
cd grant-daily
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000
```

## 9. 라이선스

코드(HTML/CSS/JS)는 자유롭게 사용·수정하세요. 각 기관의 상표·공고문 내용은 해당 기관에 있습니다.
