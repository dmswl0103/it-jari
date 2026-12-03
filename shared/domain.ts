// 프런트엔드와 백엔드가 같이 쓰는 타입·상수·요금 계산.
// 백엔드는 Node가 .ts를 그대로 실행해요(타입만 지우는 방식). 그래서 enum·namespace 같은
// "지우기만으로 안 되는 문법"은 쓰지 않아요.

// ── 기본 값 ────────────────────────────────────────────────────────────

export type Role = 'seeker' | 'owner' | 'admin'; // 청년(이어받을 사람) / 사장님 / 관리자
export type Category = 'food' | 'cafe' | 'retail' | 'stay';
export type Mode = 'keep' | 'change' | 'placeOnly';
/** 확인함 / 사장님 말씀 / 미확인 */
export type Status = 'verified' | 'stated' | 'unknown';
export type ListingStatus = 'pending' | 'active' | 'paused' | 'closed' | 'rejected';
export type HandoverWhen = 'now' | '1y' | '3y' | '5y';
export type LandlordState = 'agreed' | 'talked' | 'not_yet';
export type RevenueDocs = 'yes' | 'partial' | 'hard';

/** 대화(매칭) 단계. done = 이어받기 성사 → 중개료 기록이 생겨요. */
export type Stage = 'inquiry' | 'disclosed' | 'trial' | 'contract' | 'done' | 'cancelled';
export const STAGE_FLOW: Stage[] = ['inquiry', 'disclosed', 'trial', 'contract', 'done'];

export type AdPlan = 'week' | 'month';
export type AdStatus = 'requested' | 'active' | 'expired' | 'cancelled';
export type FeeStatus = 'pending' | 'invoiced' | 'paid' | 'waived';
export type Payer = 'owner' | 'seeker';

export const CATEGORIES: Category[] = ['food', 'cafe', 'retail', 'stay'];
export const MODES: Mode[] = ['keep', 'change', 'placeOnly'];
export const HANDOVER_WHEN: HandoverWhen[] = ['now', '1y', '3y', '5y'];
export const LANDLORD_STATES: LandlordState[] = ['agreed', 'talked', 'not_yet'];
export const REVENUE_DOCS: RevenueDocs[] = ['yes', 'partial', 'hard'];

export const AREAS = [
  '강화읍', '선원면', '불은면', '길상면', '화도면', '양도면', '내가면',
  '하점면', '양사면', '송해면', '교동면', '삼산면', '서도면',
];

export const REVENUE_BANDS = [
  '3천만 원 이하',
  '3천만~5천만 원',
  '5천만~8천만 원',
  '8천만~1억 원',
  '1억~1억 5천만 원',
  '1억 5천만~2억 원',
  '2억 원 이상',
];

/** 확인 표시를 붙이는 항목. 사장님이 쓴 값은 처음에 '사장님 말씀', 관리자가 자료를 보고 '확인함'으로 바꿔요. */
export const VERIFIABLE_FIELDS = ['reason', 'assets', 'allowedUse', 'revenue', 'rent', 'landlord'] as const;
export type VerifiableField = (typeof VERIFIABLE_FIELDS)[number];
export type Verification = Record<VerifiableField, Status>;

// ── 매물 ───────────────────────────────────────────────────────────────

export interface Assets {
  place: string;
  regulars: string;
  equipment: string;
  knowhow: string;
}

/** 자리와 평판 — 코디네이터(관리자)가 공공 데이터·지도 리뷰를 보고 채워요. */
export interface PlaceInfo {
  footTraffic: { weekday: number; weekend: number; peak: string; status: Status };
  nearby: { sameCategory: number; marketDistanceM: number; busStopDistanceM: number; status: Status };
  reviews: { rating: number; count: number; tags: string[]; status: Status };
  summary: string;
}

export interface RevenueYear {
  year: number;
  amount: number; // 만 원
}

/** 사장님이 매물을 올리거나 고칠 때 보내는 값 */
export interface ListingInput {
  // 공개 (이름 없이 요약만)
  alias: string; // 별칭 — "강화읍 떡집". 실제 상호는 쓰지 않아요.
  category: Category;
  convertibleTo: Category[]; // 이 자리에서 할 수 있는 업종
  years: number;
  area: string; // 읍·면
  areaDetail: string; // "풍물시장 근처"처럼 범위만
  revenueBand: string;
  modes: Mode[];
  transferMin: number; // 예상 양도대금, 만 원
  transferMax: number;
  handoverWhen: HandoverWhen;
  ownerNote: string;
  reason: string;
  assets: Assets;
  allowedUse: string;
  // 비공개 (사장님이 '정보 공개'를 누른 상대에게만)
  revenue: RevenueYear[];
  deposit: number | null; // 만 원
  monthlyRent: number | null; // 만 원
  landlordState: LandlordState;
  landlordNote: string;
  revenueDocs: RevenueDocs;
}

export type ListingPrivate = Pick<
  ListingInput,
  'revenue' | 'deposit' | 'monthlyRent' | 'landlordState' | 'landlordNote' | 'revenueDocs'
>;

export type ListingPublicFields = Omit<ListingInput, keyof ListingPrivate>;

export interface ListingPublic extends ListingPublicFields {
  id: number;
  place: PlaceInfo | null;
  verification: Verification;
  status: ListingStatus;
  featured: boolean; // 상위 노출(광고) 중
  createdAt: string;
  updatedAt: string;
}

export interface ListingViewer {
  isOwner: boolean;
  isAdmin: boolean;
  conversationId: number | null;
  stage: Stage | null;
}

export interface ListingDetail extends ListingPublic {
  private: ListingPrivate | null; // 볼 수 없으면 null — 숫자를 아예 보내지 않아요
  viewer: ListingViewer;
}

export interface MyListing extends ListingPublic {
  private: ListingPrivate;
  viewCount: number;
  inquiryCount: number;
  featuredUntil: string | null;
  pendingAd: boolean;
  rejectReason: string | null;
}

// ── 회원 ───────────────────────────────────────────────────────────────

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  phone: string | null;
  createdAt: string;
}

/** 로그인·가입·토큰 갱신 응답. 웹·앱 모두 Authorization: Bearer <accessToken> */
export interface AuthTokens {
  accessToken: string; // JWT, 짧게 (1시간)
  refreshToken: string; // 길게 (30일), 한 번 쓰면 새것으로 바뀜
  expiresIn: number; // accessToken 유효 시간(초)
}

export interface AuthResponse extends AuthTokens {
  user: User;
}

export type WantCategory = Category | 'undecided';
export type WantMode = Mode | 'unsure';
export type Budget = 'low' | 'mid' | 'high';
export type Residence = 'living' | 'moving' | 'commuting';

export interface Preferences {
  category: WantCategory;
  mode: WantMode;
  budget: Budget;
  residence: Residence;
}

export const WANT_CATEGORIES: WantCategory[] = [...CATEGORIES, 'undecided'];
export const WANT_MODES: WantMode[] = [...MODES, 'unsure'];
export const BUDGETS: Budget[] = ['low', 'mid', 'high'];
export const RESIDENCES: Residence[] = ['living', 'moving', 'commuting'];

// ── 대화 ───────────────────────────────────────────────────────────────

export interface Message {
  id: number;
  conversationId: number;
  senderId: number | null; // 시스템 메시지는 null
  kind: 'text' | 'system';
  body: string;
  createdAt: string;
}

export interface ConversationSummary {
  id: number;
  listingId: number;
  listingAlias: string;
  stage: Stage;
  myRole: 'owner' | 'seeker';
  counterpartName: string;
  lastMessage: string | null;
  lastMessageAt: string | null;
  unread: number;
}

export interface ConversationDetail extends ConversationSummary {
  listingStatus: ListingStatus;
  dealPrice: number | null; // 만 원
  messages: Message[];
}

export type ConversationAction =
  | 'request_disclose' // 청년: 자세한 정보 보여 달라고 부탁
  | 'request_trial' // 청년: 2주 체험 신청
  | 'disclose' // 사장님: 매출·임대 조건 공개
  | 'start_trial' // 사장님: 2주 체험 시작
  | 'start_contract' // 사장님: 계약 단계로
  | 'complete' // 사장님: 이어받기 성사 (양도대금 입력)
  | 'cancel'; // 둘 다: 그만두기

/** 서버가 SSE로 보내는 실시간 알림 */
export type ServerEvent =
  | { type: 'message'; message: Message }
  | { type: 'conversation'; conversationId: number; stage: Stage }
  | { type: 'hello' };

// ── 관리자 ─────────────────────────────────────────────────────────────

export interface AdminListing extends MyListing {
  owner: { id: number; name: string; email: string; phone: string | null };
  approvedAt: string | null;
}

export interface AdOrder {
  id: number;
  listingId: number;
  listingAlias: string;
  ownerName: string;
  ownerEmail: string;
  plan: AdPlan;
  days: number;
  amountWon: number;
  status: AdStatus;
  requestedAt: string;
  confirmedAt: string | null;
  startsAt: string | null;
  endsAt: string | null;
  memo: string | null;
}

export interface FeeRecord {
  id: number;
  conversationId: number;
  listingId: number;
  listingAlias: string;
  payer: Payer;
  payerName: string;
  payerEmail: string;
  payerPhone: string | null;
  dealPrice: number; // 만 원
  ratePercent: number;
  amountWon: number;
  status: FeeStatus;
  memo: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface AdminSummary {
  users: Record<Role, number>;
  listings: Record<ListingStatus, number>;
  conversations: Record<Stage, number>;
  revenue: { adsPaidWon: number; feesPaidWon: number; feesOpenWon: number };
  pending: { listings: number; ads: number; fees: number };
  events: { event: string; count: number }[];
}

export interface AdminUser extends User {
  listingCount: number;
  conversationCount: number;
}

// ── 수익 모델: 중개료 + 상위 노출 광고료 ─────────────────────────────────
// 금액은 팀이 세운 가정이에요. 바뀌면 이 묶음만 고치면 돼요.
// 결제는 아직 붙이지 않았어요. 신청·성사 내역을 기록하고, 관리자가 입금을 확인해 상태를 바꿔요.

export const PRICING = {
  /** 이어받기 성사 때 내는 중개료. 양도대금 × 요율, 최소 금액 보장. 사장님은 "못 넘기면 0원". */
  brokerage: [
    { payer: 'owner', ratePercent: 3, minWon: 300_000 },
    { payer: 'seeker', ratePercent: 3, minWon: 300_000 },
  ] as { payer: Payer; ratePercent: number; minWon: number }[],
  /** 상위 노출 — 목록 맨 위에 '광고' 표시와 함께 보여요. */
  adPlans: {
    week: { label: '7일', days: 7, priceWon: 30_000 },
    month: { label: '30일', days: 30, priceWon: 90_000 },
  } as Record<AdPlan, { label: string; days: number; priceWon: number }>,
};

/** 양도대금(만 원) → 쪽마다 낼 중개료(원). 천 원 단위로 반올림해요. */
export function brokerageFees(dealPriceManwon: number): { payer: Payer; ratePercent: number; amountWon: number }[] {
  return PRICING.brokerage.map((b) => {
    const raw = (dealPriceManwon * 10_000 * b.ratePercent) / 100;
    const rounded = Math.round(raw / 1000) * 1000;
    return { payer: b.payer, ratePercent: b.ratePercent, amountWon: Math.max(b.minWon, rounded) };
  });
}

/** 30 → "30만 원", 3000 → "3,000만 원", 12400 → "1억 2,400만 원" */
export function formatManwon(v: number): string {
  if (v >= 10000) {
    const eok = Math.floor(v / 10000);
    const rest = v % 10000;
    return rest ? `${eok}억 ${rest.toLocaleString('ko-KR')}만 원` : `${eok}억 원`;
  }
  return `${v.toLocaleString('ko-KR')}만 원`;
}

/** 30000 → "3만 원", 125000 → "12만 5,000원", 900 → "900원" */
export function formatWon(v: number): string {
  if (v >= 10_000) {
    const man = Math.floor(v / 10_000);
    const rest = v % 10_000;
    return rest ? `${man.toLocaleString('ko-KR')}만 ${rest.toLocaleString('ko-KR')}원` : `${man.toLocaleString('ko-KR')}만 원`;
  }
  return `${v.toLocaleString('ko-KR')}원`;
}

/** 단계 순서상 뒤인지 (cancelled는 비교하지 않아요) */
export function stageAtLeast(stage: Stage | null, min: Stage): boolean {
  if (!stage || stage === 'cancelled') return false;
  return STAGE_FLOW.indexOf(stage) >= STAGE_FLOW.indexOf(min);
}
