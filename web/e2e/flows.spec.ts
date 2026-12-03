// 화면 E2E — 청년·사장님·관리자가 각자 브라우저로 실제 흐름을 밟아요.
// 전제: 로컬 도커 전체 스택 + 예시 데이터 (./deploy/scripts/start.sh local && ./deploy/scripts/seed.sh local)
import { devices, expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

const uniq = Date.now().toString(36);
const SEED_PW = 'itjari1234';
const consoleErrors: string[] = [];

async function newUser(browser: Browser): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'ko-KR', baseURL: test.info().project.use.baseURL });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(`${page.url()} ${m.text()}`);
  });
  page.on('pageerror', (e) => consoleErrors.push(`${page.url()} ${e.message}`));
  return { ctx, page };
}

async function signup(page: Page, role: 'seeker' | 'owner', name: string, email: string) {
  await page.goto(`#/signup?role=${role}`);
  await page.getByLabel('이름 또는 닉네임').fill(name);
  await page.getByLabel('이메일', { exact: true }).fill(email);
  await page.getByLabel('비밀번호', { exact: true }).fill('pass1234');
  await page.getByText('모두 동의').click();
  await page.getByRole('button', { name: '가입하기' }).click();
  await expect(page).not.toHaveURL(/#\/signup/);
}

async function login(page: Page, email: string, password = SEED_PW) {
  await page.goto('#/login');
  await page.getByLabel('이메일', { exact: true }).fill(email);
  await page.getByLabel('비밀번호', { exact: true }).fill(password);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page).not.toHaveURL(/#\/login/);
}

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `가로 스크롤 ${page.url()}`).toBeLessThanOrEqual(1);
}

test.afterAll(() => {
  expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
});

test('비로그인: 홈 → 가게 목록 → 리포트 (매출은 잠김, 숫자 없음)', async ({ browser }) => {
  const { ctx, page } = await newUser(browser);
  await page.goto('');
  await expect(page.getByRole('heading', { name: '잇-자리' })).toBeVisible();
  await noHorizontalScroll(page);

  await page.getByRole('button', { name: '가게를 이어받고 싶어요' }).click();
  await expect(page).toHaveURL(/#\/shops/);
  await expect(page.getByText('내 조건을 알려 주세요')).toBeVisible();
  await page.getByRole('heading', { name: '강화읍 떡집 A' }).click();

  await expect(page.getByText('잠김')).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/1억\s?2,400/);
  await expect(page.locator('body')).not.toContainText(/보증금\s*3,000/);
  await noHorizontalScroll(page);
  await page.getByRole('button', { name: '로그인하고 문의하기' }).first().click();
  await expect(page).toHaveURL(/#\/login\?next=/);
  await ctx.close();
});

test('청년 가입 → 조건 → 추천 → 문의 → 실시간 채팅 → 사장님 정보 공개 → 매출 보임', async ({ browser }) => {
  const seeker = await newUser(browser);
  const owner = await newUser(browser);
  const sp = seeker.page;
  const op = owner.page;

  await signup(sp, 'seeker', `청년${uniq}`, `e2e-seeker-${uniq}@itjari.test`);
  await expect(sp).toHaveURL(/#\/match/);
  await sp.getByRole('button', { name: '카페·디저트' }).click();
  await sp.getByRole('button', { name: /^바꿔 잇기/ }).click();
  await sp.getByRole('button', { name: '1,000만~3,000만 원' }).click();
  await sp.getByRole('button', { name: '이사할 생각이에요' }).click();
  await sp.getByRole('button', { name: '맞는 가게 보기' }).click();

  await expect(sp).toHaveURL(/#\/shops/);
  // 명세의 시연 순서 그대로 — 강화읍 떡집 A 가 맨 위 (광고 가게가 없을 때)
  const firstNonAd = sp.locator('li').filter({ hasNot: sp.getByText('광고', { exact: true }) }).first();
  await expect(firstNonAd.getByRole('heading')).toHaveText('강화읍 떡집 A');
  await expect(firstNonAd.getByText('가장 잘 맞아요')).toBeVisible();
  await noHorizontalScroll(sp);

  await firstNonAd.click();
  await sp.getByRole('button', { name: '사장님께 문의하기' }).click();
  await expect(sp).toHaveURL(/#\/chats\/\d+/);
  await expect(sp.getByText('강화읍 떡집 A 사장님')).toBeVisible();
  await sp.getByLabel('메시지').fill('안녕하세요, 카페로 바꿔 잇고 싶어요.');
  await sp.getByLabel('메시지').press('Enter');
  await expect(sp.getByText('안녕하세요, 카페로 바꿔 잇고 싶어요.')).toBeVisible();

  // 사장님: 대화 목록 → 방
  await login(op, 'owner@itjari.test');
  await op.goto('#/chats');
  await op.getByText(`청년${uniq}`).first().click();
  await expect(op.getByText('안녕하세요, 카페로 바꿔 잇고 싶어요.')).toBeVisible();

  // 실시간: 새로 고치지 않아도 상대 메시지가 와요
  await sp.getByLabel('메시지').fill('주말에 찾아뵈어도 될까요?');
  await sp.getByRole('button', { name: '보내기' }).click();
  await expect(op.getByText('주말에 찾아뵈어도 될까요?')).toBeVisible();
  await op.getByLabel('메시지').fill('네, 토요일 오전에 오세요.');
  await op.getByLabel('메시지').press('Enter');
  await expect(sp.getByText('네, 토요일 오전에 오세요.')).toBeVisible();

  // 정보 공개 → 청년 화면 단계가 바로 바뀌고, 리포트에서 매출이 보여요
  await op.getByRole('button', { name: '매출·임대 조건 공개하기' }).click();
  await expect(sp.getByText('사장님이 매출과 임대 조건을 공개했어요.', { exact: false }).first()).toBeVisible();
  await expect(sp.getByRole('button', { name: '2주 체험 신청하기' })).toBeVisible();
  await sp.getByRole('link', { name: '리포트', exact: true }).click();
  await expect(sp.locator('body')).toContainText(/1억\s?2,400만/); // 그래프 라벨(SVG)
  await expect(sp.getByText('지난해보다 -6% 줄었어요')).toBeVisible();
  await expect(sp.locator('body')).toContainText(/보증금\s*3,000/);
  await expect(sp.getByText('잠김')).toHaveCount(0);

  await seeker.ctx.close();
  await owner.ctx.close();
});

test('사장님 등록 → 관리자 승인 → 상위 노출(광고) → 문의 → 체험 → 계약 → 성사 → 중개료', async ({ browser }) => {
  const owner = await newUser(browser);
  const admin = await newUser(browser);
  const seeker = await newUser(browser);
  const op = owner.page;
  const ap = admin.page;
  const sp = seeker.page;
  const alias = `E2E 국수집 ${uniq}`;

  // 사장님 가입 → 바로 가게 올리기
  await signup(op, 'owner', `사장${uniq}`, `e2e-owner-${uniq}@itjari.test`);
  await expect(op).toHaveURL(/#\/owner\/listings\/new/);
  await op.getByPlaceholder('강화읍 떡집').fill(alias);
  await op.getByRole('button', { name: '음식', exact: true }).first().click();
  await op.getByPlaceholder('30', { exact: true }).fill('20');
  await op.locator('select').nth(0).selectOption('강화읍');
  await op.locator('select').nth(1).selectOption('1억~1억 5천만 원');
  await op.getByRole('button', { name: '그대로 잇기' }).click();
  await op.getByPlaceholder('1500').fill('1500');
  await op.getByPlaceholder('2500').fill('2500');
  await op.getByRole('button', { name: '1년 안' }).click();
  await op.getByRole('button', { name: '이야기해 봤어요' }).click();
  await op.getByRole('button', { name: '보여 줄 수 있어요' }).click();
  await op.getByPlaceholder('12000').first().fill('11000');
  await op.getByRole('button', { name: '등록 신청' }).click();
  await expect(op.getByText('등록 신청을 받았어요.')).toBeVisible();
  await op.getByRole('button', { name: '내 가게로' }).click();
  await expect(op.getByText(alias)).toBeVisible();
  await expect(op.getByText('검토 중')).toBeVisible();

  // 관리자 승인
  await login(ap, 'admin@itjari.test');
  await ap.goto('#/admin?tab=listings');
  await ap.getByText(alias).click();
  await ap.getByRole('button', { name: '승인' }).click();
  await expect(ap.getByText('올라가 있음')).toBeVisible();

  // 사장님 상위 노출 신청 → 관리자 입금 확인
  await op.reload();
  await op.getByRole('button', { name: '상위 노출' }).click();
  await op.getByRole('button', { name: /신청하기/ }).click();
  await expect(op.getByText('신청을 받았어요')).toBeVisible();
  await ap.goto('#/admin?tab=ads');
  await ap.locator('li').filter({ hasText: alias }).getByRole('button', { name: /입금 확인/ }).click();
  await expect(ap.locator('li').filter({ hasText: alias }).getByText('노출 중')).toBeVisible();

  // 청년: 목록 맨 위에 '광고' 와 함께
  await signup(sp, 'seeker', `청년B${uniq}`, `e2e-seeker2-${uniq}@itjari.test`);
  await sp.goto('#/shops');
  const first = sp.locator('ul > li').first();
  await expect(first.getByRole('heading')).toHaveText(alias);
  await expect(first.getByText('광고', { exact: true })).toBeVisible();

  // 문의 → 정보 공개 → 체험 → 계약 → 성사
  await first.click();
  await sp.getByRole('button', { name: '사장님께 문의하기' }).click();
  await expect(sp).toHaveURL(/#\/chats\/\d+/);
  await sp.getByRole('button', { name: '매출·임대 조건 보여 달라고 부탁하기' }).click();

  await op.goto('#/chats');
  await op.getByText(`청년B${uniq}`).first().click();
  await op.getByRole('button', { name: '매출·임대 조건 공개하기' }).click();
  await op.getByRole('button', { name: '2주 체험 시작하기' }).click();
  await op.getByRole('button', { name: '계약 단계로 넘어가기' }).click();
  await op.getByRole('button', { name: '이어받기 성사로 표시하기' }).click();
  await op.getByPlaceholder('예: 2000').fill('2000');
  await expect(op.getByText(/중개료 — 사장님 60만 원/)).toBeVisible();
  await op.getByRole('button', { name: '성사 확정' }).click();
  await expect(op.getByText('이어받기가 성사됐어요.')).toBeVisible();
  await expect(sp.getByText('이어받기가 성사됐어요.')).toBeVisible(); // 실시간
  await expect(sp.getByText(/청년 중개료 60만 원/)).toBeVisible();

  // 관리자: 중개료 2건 → 입금 확인
  await ap.goto('#/admin?tab=fees');
  const feeRows = ap.locator('li').filter({ hasText: alias });
  await expect(feeRows).toHaveCount(2);
  await feeRows.first().getByRole('button', { name: '입금 확인' }).click();
  await expect(feeRows.first().getByText('입금 확인', { exact: true })).toBeVisible();
  await ap.goto('#/admin');
  await expect(ap.getByText('중개료').first()).toBeVisible();

  // 성사된 가게는 목록에서 내려가요
  await sp.goto('#/shops');
  await expect(sp.getByRole('heading', { name: alias })).toHaveCount(0);

  await owner.ctx.close();
  await admin.ctx.close();
  await seeker.ctx.close();
});

test('내 정보: 로그아웃 뒤 보호된 화면은 로그인으로', async ({ browser }) => {
  const { ctx, page } = await newUser(browser);
  await signup(page, 'seeker', `청년C${uniq}`, `e2e-seeker3-${uniq}@itjari.test`);
  await page.goto('#/my');
  await expect(page.getByText(`e2e-seeker3-${uniq}@itjari.test`)).toBeVisible();
  await page.getByRole('button', { name: '로그아웃' }).click();
  await page.goto('#/chats');
  await expect(page).toHaveURL(/#\/login\?next=/);
  await ctx.close();
});
