// 화면에 보이는 한글 이름표를 한곳에 모았어요.
import type {
  AdStatus,
  Budget,
  Category,
  FeeStatus,
  HandoverWhen,
  LandlordState,
  ListingStatus,
  Mode,
  Payer,
  Residence,
  RevenueDocs,
  Role,
  Stage,
  Status,
  WantCategory,
  WantMode,
} from '@shared/domain';

export const categoryLabel: Record<Category, string> = {
  food: '음식',
  cafe: '카페·디저트',
  retail: '판매',
  stay: '숙박·체험',
};

export const wantCategoryLabel: Record<WantCategory, string> = { ...categoryLabel, undecided: '아직 못 정했어요' };

export const modeLabel: Record<Mode, string> = {
  keep: '그대로',
  change: '바꿔서',
  placeOnly: '자리만',
};

export const modeOptions: { value: WantMode; label: string; hint: string }[] = [
  { value: 'keep', label: '그대로 잇기', hint: '파는 것, 이름, 단골까지 그대로 받아요' },
  { value: 'change', label: '바꿔 잇기', hint: '자리와 단골은 받고, 파는 것은 바꿔요' },
  { value: 'placeOnly', label: '자리만 잇기', hint: '자리와 설비만 받고 새로 시작해요' },
  { value: 'unsure', label: '잘 모르겠어요', hint: '가게를 보고 같이 정해요' },
];

export const budgetLabel: Record<Budget, string> = {
  low: '1,000만 원 이하',
  mid: '1,000만~3,000만 원',
  high: '3,000만 원 이상',
};

export const residenceLabel: Record<Residence, string> = {
  living: '살고 있어요',
  moving: '이사할 생각이에요',
  commuting: '오가면서 할 생각이에요',
};

export const statusMeta: Record<Status, { label: string; desc: string }> = {
  verified: { label: '확인함', desc: '자료로 확인한 것' },
  stated: { label: '사장님 말씀', desc: '사장님이 말한 것, 아직 자료 없음' },
  unknown: { label: '미확인', desc: '아직 모르는 것' },
};

export const handoverLabel: Record<HandoverWhen, string> = {
  now: '바로',
  '1y': '1년 안',
  '3y': '3년 안',
  '5y': '5년 안',
};

export const landlordLabel: Record<LandlordState, string> = {
  agreed: '새 임차인과 계약하기로 했어요',
  talked: '이야기해 봤어요',
  not_yet: '아직 이야기 안 했어요',
};

export const revenueDocsLabel: Record<RevenueDocs, string> = {
  yes: '보여 줄 수 있어요',
  partial: '일부만',
  hard: '어려워요',
};

export const listingStatusMeta: Record<ListingStatus, { label: string; tone: string }> = {
  pending: { label: '검토 중', tone: 'bg-[#fff4e5] text-[#9a5b00]' },
  active: { label: '올라가 있음', tone: 'bg-brand text-white' },
  paused: { label: '잠시 내림', tone: 'bg-mist text-sub' },
  closed: { label: '거래 끝', tone: 'bg-mist text-sub' },
  rejected: { label: '고쳐 주세요', tone: 'bg-[#fdecec] text-[#b42318]' },
};

export const stageMeta: Record<Stage, { label: string; desc: string }> = {
  inquiry: { label: '문의', desc: '서로 인사하고 궁금한 걸 물어봐요.' },
  disclosed: { label: '정보 공개', desc: '사장님이 매출과 임대 조건을 보여 줬어요.' },
  trial: { label: '2주 체험', desc: '사장님과 2주 동안 같이 일해 봐요.' },
  contract: { label: '계약', desc: '임대차 계약은 제휴 공인중개사가 진행해요.' },
  done: { label: '이어받기 성사', desc: '잇-자리가 안착 6개월을 함께해요.' },
  cancelled: { label: '마무리됨', desc: '이 대화는 끝났어요.' },
};

export const roleLabel: Record<Role, string> = { seeker: '청년', owner: '사장님', admin: '관리자' };

export const adStatusLabel: Record<AdStatus, string> = {
  requested: '입금 확인 중',
  active: '노출 중',
  expired: '끝남',
  cancelled: '취소됨',
};

export const feeStatusLabel: Record<FeeStatus, string> = {
  pending: '청구 전',
  invoiced: '청구함',
  paid: '입금 확인',
  waived: '면제',
};

export const payerLabel: Record<Payer, string> = { owner: '사장님', seeker: '청년' };

export const AREA_NOTE = '읍·면까지만 공개돼요';
