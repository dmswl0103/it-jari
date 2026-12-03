// 사장님 — 가게 올리기 / 고치기. 공개 정보와 비공개 정보(매출·임대 조건)를 나눠 받아요.
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AREAS,
  CATEGORIES,
  HANDOVER_WHEN,
  LANDLORD_STATES,
  MODES,
  REVENUE_BANDS,
  REVENUE_DOCS,
  type Category,
  type ListingInput,
  type Mode,
  type MyListing,
} from '@shared/domain';
import Button from '../../components/Button';
import ChoiceGroup from '../../components/ChoiceGroup';
import { Field, Select, TextArea, TextInput } from '../../components/Field';
import { CheckIcon } from '../../components/icons';
import Screen from '../../components/Screen';
import { ErrorBox, Loading } from '../../components/States';
import { categoryLabel, handoverLabel, landlordLabel, modeLabel, revenueDocsLabel } from '../../data/labels';
import { api, errorMessage } from '../../lib/api';
import { track } from '../../lib/track';

const thisYear = new Date().getFullYear();
const YEARS = [thisYear - 3, thisYear - 2, thisYear - 1];

interface Form {
  alias: string;
  category: Category | null;
  convertibleTo: Category[];
  years: string;
  area: string;
  areaDetail: string;
  revenueBand: string;
  modes: Mode[];
  transferMin: string;
  transferMax: string;
  handoverWhen: ListingInput['handoverWhen'] | null;
  ownerNote: string;
  reason: string;
  assets: ListingInput['assets'];
  allowedUse: string;
  revenue: Record<number, string>;
  deposit: string;
  monthlyRent: string;
  landlordState: ListingInput['landlordState'] | null;
  landlordNote: string;
  revenueDocs: ListingInput['revenueDocs'] | null;
}

const empty: Form = {
  alias: '',
  category: null,
  convertibleTo: [],
  years: '',
  area: '',
  areaDetail: '',
  revenueBand: '',
  modes: [],
  transferMin: '',
  transferMax: '',
  handoverWhen: null,
  ownerNote: '',
  reason: '',
  assets: { place: '', regulars: '', equipment: '', knowhow: '' },
  allowedUse: '',
  revenue: {},
  deposit: '',
  monthlyRent: '',
  landlordState: null,
  landlordNote: '',
  revenueDocs: null,
};

const num = (s: string) => Number(s.replace(/[^\d]/g, ''));
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

function fromListing(l: MyListing): Form {
  const p = l.private;
  return {
    alias: l.alias,
    category: l.category,
    convertibleTo: l.convertibleTo,
    years: String(l.years),
    area: l.area,
    areaDetail: l.areaDetail,
    revenueBand: l.revenueBand,
    modes: l.modes,
    transferMin: String(l.transferMin),
    transferMax: String(l.transferMax),
    handoverWhen: l.handoverWhen,
    ownerNote: l.ownerNote,
    reason: l.reason,
    assets: l.assets,
    allowedUse: l.allowedUse,
    revenue: Object.fromEntries(p.revenue.map((r) => [r.year, String(r.amount)])),
    deposit: p.deposit === null ? '' : String(p.deposit),
    monthlyRent: p.monthlyRent === null ? '' : String(p.monthlyRent),
    landlordState: p.landlordState,
    landlordNote: p.landlordNote,
    revenueDocs: p.revenueDocs,
  };
}

export default function ListingFormPage() {
  const { id } = useParams();
  const editing = !!id;
  const navigate = useNavigate();
  const [form, setForm] = useState<Form>(empty);
  const [loading, setLoading] = useState(editing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (!editing) return;
    api<{ listings: MyListing[] }>('/my/listings')
      .then(({ listings }) => {
        const l = listings.find((x) => x.id === Number(id));
        if (l) setForm(fromListing(l));
        else setError('가게를 찾지 못했어요.');
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [editing, id]);

  // 업종을 고르면 '가능한 업종'에 자동으로 넣어 줘요
  useEffect(() => {
    if (form.category && !form.convertibleTo.includes(form.category)) set('convertibleTo', [form.category, ...form.convertibleTo]);
  }, [form.category]); // eslint-disable-line react-hooks/exhaustive-deps

  const tMin = num(form.transferMin);
  const tMax = num(form.transferMax);
  const missing: string[] = [];
  if (form.alias.trim().length < 2) missing.push('별칭');
  if (!form.category) missing.push('업종');
  if (!(num(form.years) >= 0 && form.years)) missing.push('햇수');
  if (!form.area) missing.push('위치');
  if (!form.revenueBand) missing.push('매출 구간');
  if (form.modes.length === 0) missing.push('잇는 방식');
  if (!form.transferMax || tMin > tMax) missing.push('양도대금');
  if (!form.handoverWhen) missing.push('넘기는 시기');
  if (!form.landlordState) missing.push('건물주');
  if (!form.revenueDocs) missing.push('매출 자료');

  const submit = async () => {
    if (missing.length) return;
    const body: ListingInput = {
      alias: form.alias.trim(),
      category: form.category!,
      convertibleTo: form.convertibleTo.length ? form.convertibleTo : [form.category!],
      years: num(form.years),
      area: form.area,
      areaDetail: form.areaDetail.trim(),
      revenueBand: form.revenueBand,
      modes: form.modes,
      transferMin: tMin,
      transferMax: tMax,
      handoverWhen: form.handoverWhen!,
      ownerNote: form.ownerNote.trim(),
      reason: form.reason.trim(),
      assets: form.assets,
      allowedUse: form.allowedUse.trim(),
      revenue: YEARS.filter((y) => form.revenue[y]).map((y) => ({ year: y, amount: num(form.revenue[y]) })),
      deposit: form.deposit ? num(form.deposit) : null,
      monthlyRent: form.monthlyRent ? num(form.monthlyRent) : null,
      landlordState: form.landlordState!,
      landlordNote: form.landlordNote.trim(),
      revenueDocs: form.revenueDocs!,
    };
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ status: string }>(editing ? `/listings/${id}` : '/listings', { method: editing ? 'PUT' : 'POST', body });
      if (!editing) track('listing_submit', { category: body.category, area: body.area });
      setDone(r.status);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Screen
        title={editing ? '가게 고치기' : '가게 올리기'}
        bottom={
          <Button variant="outline" onClick={() => navigate('/owner/listings')}>
            내 가게로
          </Button>
        }
      >
        <div className="flex flex-col items-center pt-14 text-center">
          <span className="flex size-20 animate-pop items-center justify-center rounded-full bg-gradient-to-br from-brand-light to-brand text-white shadow-lift">
            <span className="flex size-full animate-pulse-ring items-center justify-center rounded-full">
              <CheckIcon size={34} />
            </span>
          </span>
          <h2 className="mt-6 animate-fade-up text-[24px] font-extrabold text-brand [animation-delay:150ms]">{editing ? '고친 내용을 저장했어요.' : '등록 신청을 받았어요.'}</h2>
          <p className="mt-3 text-[16px] leading-relaxed text-ink">
            {done === 'pending' ? '코디네이터가 찾아뵙고 확인한 뒤 목록에 올려 드려요.' : '바뀐 내용이 바로 보여요.'}
          </p>
          <p className="mt-6 animate-pop rounded-full bg-accent-soft px-5 py-3 text-[16px] font-bold text-accent [animation-delay:350ms]">못 넘기면 비용은 0원이에요.</p>
        </div>
      </Screen>
    );
  }

  if (loading) return <Screen title="가게 고치기" back><Loading /></Screen>;

  return (
    <Screen
      title={editing ? '가게 고치기' : '가게 올리기'}
      back
      bottom={
        <>
          {missing.length > 0 && <p className="mb-2 text-center text-[13px] text-sub">아직 안 고른 것: {missing.join(', ')}</p>}
          <Button onClick={submit} disabled={missing.length > 0} loading={busy}>
            {editing ? '저장하기' : '등록 신청'}
          </Button>
        </>
      }
    >
      <p className="animate-fade-up rounded-[18px] bg-brand/6 px-4 py-3 text-[14px] leading-relaxed text-ink">
        사장님 대신 상인회 간사님이나 가족이 입력해도 돼요. 실제 상호·전화번호는 적지 마세요.
      </p>

      <h2 className="mt-7 text-[19px] font-extrabold text-brand">누구나 보는 요약</h2>
      <div className="mt-4 space-y-6">
        <Field label="가게 별칭" hint="예: 강화읍 떡집 — 실제 상호 말고">
          <TextInput maxLength={30} value={form.alias} onChange={(e) => set('alias', e.target.value)} placeholder="강화읍 떡집" />
        </Field>
        <Field label="업종">
          <ChoiceGroup name="업종" options={CATEGORIES.map((c) => ({ value: c, label: categoryLabel[c] }))} value={form.category} onChange={(v) => set('category', v)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="가게를 한 햇수">
            <TextInput inputMode="numeric" suffix="년" value={form.years} onChange={(e) => set('years', e.target.value.replace(/[^\d]/g, ''))} placeholder="30" />
          </Field>
          <Field label="위치">
            <Select value={form.area} onChange={(e) => set('area', e.target.value)} className={form.area ? '' : 'text-sub/60'}>
              <option value="">읍·면 선택</option>
              {AREAS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="대략의 위치" hint="선택 · 가게를 특정할 수 없게">
          <TextInput maxLength={60} value={form.areaDetail} onChange={(e) => set('areaDetail', e.target.value)} placeholder="풍물시장 근처" />
        </Field>
        <Field label="연 매출 구간">
          <Select value={form.revenueBand} onChange={(e) => set('revenueBand', e.target.value)} className={form.revenueBand ? '' : 'text-sub/60'}>
            <option value="">구간 선택</option>
            {REVENUE_BANDS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="이어받는 방식" hint="여러 개 골라도 돼요">
          <ChoiceGroup
            name="잇는 방식"
            options={MODES.map((m) => ({ value: m, label: `${modeLabel[m]} 잇기` }))}
            value={form.modes}
            onChange={(v) => set('modes', toggle(form.modes, v))}
          />
        </Field>
        <Field label="이 자리에서 할 수 있는 업종" hint="바꿔 잇기 매칭에 써요">
          <ChoiceGroup
            name="가능한 업종"
            options={CATEGORIES.map((c) => ({ value: c, label: categoryLabel[c] }))}
            value={form.convertibleTo}
            onChange={(v) => set('convertibleTo', toggle(form.convertibleTo, v))}
          />
        </Field>
        <Field label="업종 관련 메모" hint="선택">
          <TextInput maxLength={200} value={form.allowedUse} onChange={(e) => set('allowedUse', e.target.value)} placeholder="주류 판매는 따로 확인 필요" />
        </Field>
        <Field label="예상 양도대금 (권리금·설비 등)" error={tMin > tMax && form.transferMax ? '최소가 최대보다 커요.' : null}>
          <div className="grid grid-cols-2 gap-3">
            <TextInput inputMode="numeric" suffix="만 원부터" value={form.transferMin} onChange={(e) => set('transferMin', e.target.value)} placeholder="1500" />
            <TextInput inputMode="numeric" suffix="만 원까지" value={form.transferMax} onChange={(e) => set('transferMax', e.target.value)} placeholder="2500" />
          </div>
        </Field>
        <Field label="넘기고 싶은 시기">
          <ChoiceGroup name="시기" options={HANDOVER_WHEN.map((w) => ({ value: w, label: handoverLabel[w] }))} value={form.handoverWhen} onChange={(v) => set('handoverWhen', v)} />
        </Field>
        <Field label="사장님 한마디" hint="목록에 보여요">
          <TextInput maxLength={200} value={form.ownerNote} onChange={(e) => set('ownerNote', e.target.value)} placeholder="단골분들이 계속 오실 수 있으면 좋겠어요." />
        </Field>
        <Field label="가게를 넘기려는 이유">
          <TextArea maxLength={2000} value={form.reason} onChange={(e) => set('reason', e.target.value)} placeholder="몸이 힘들어졌어요. 이어받을 사람이 없어요." />
        </Field>
        <Field label="넘겨줄 수 있는 것" hint="있는 것만 적어 주세요">
          <div className="space-y-2">
            {(
              [
                ['place', '자리', '시장 입구 1층 12평'],
                ['regulars', '단골', '명절 단체 주문 거래처 20여 곳'],
                ['equipment', '설비', '떡 기계·증기솥 (2021년 교체)'],
                ['knowhow', '방식', '배합과 주문 받는 순서를 2주 동안 같이'],
              ] as const
            ).map(([k, label, ph]) => (
              <div key={k} className="flex items-center gap-2">
                <span className="w-10 shrink-0 text-[14px] font-bold text-brand">{label}</span>
                <TextInput maxLength={200} value={form.assets[k]} onChange={(e) => set('assets', { ...form.assets, [k]: e.target.value })} placeholder={ph} />
              </div>
            ))}
          </div>
        </Field>
      </div>

      <h2 className="mt-10 text-[19px] font-extrabold text-brand">정보 공개를 누른 청년에게만</h2>
      <p className="mt-1 text-[13px] text-sub">대화에서 사장님이 '정보 공개'를 눌러야 보여요.</p>
      <div className="mt-4 space-y-6">
        <Field label="최근 매출" hint="만 원 · 아는 해만">
          <div className="grid grid-cols-3 gap-2">
            {YEARS.map((y) => (
              <div key={y}>
                <p className="mb-1 text-[12px] text-sub">{y}년</p>
                <TextInput inputMode="numeric" value={form.revenue[y] ?? ''} onChange={(e) => set('revenue', { ...form.revenue, [y]: e.target.value })} placeholder="12000" />
              </div>
            ))}
          </div>
        </Field>
        <Field label="매출 자료를 보여 줄 수 있나요?">
          <ChoiceGroup name="매출 자료" options={REVENUE_DOCS.map((d) => ({ value: d, label: revenueDocsLabel[d] }))} value={form.revenueDocs} onChange={(v) => set('revenueDocs', v)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="보증금">
            <TextInput inputMode="numeric" suffix="만 원" value={form.deposit} onChange={(e) => set('deposit', e.target.value)} placeholder="3000" />
          </Field>
          <Field label="월세">
            <TextInput inputMode="numeric" suffix="만 원" value={form.monthlyRent} onChange={(e) => set('monthlyRent', e.target.value)} placeholder="110" />
          </Field>
        </div>
        <Field label="건물주와 이야기해 봤나요?">
          <ChoiceGroup name="건물주" columns={1} options={LANDLORD_STATES.map((s) => ({ value: s, label: landlordLabel[s] }))} value={form.landlordState} onChange={(v) => set('landlordState', v)} />
        </Field>
        <Field label="건물주 관련 메모" hint="선택">
          <TextInput maxLength={300} value={form.landlordNote} onChange={(e) => set('landlordNote', e.target.value)} placeholder="같은 조건으로 새 임차인과 계약할 생각이 있대요." />
        </Field>

        <section className="rounded-[26px] bg-white p-5 shadow-card ring-2 ring-brand/15">
          <h3 className="text-[16px] font-bold text-brand">가게 정보는 단계별로 보여 드려요</h3>
          <ol className="mt-3 space-y-3 text-[14px] leading-relaxed text-ink">
            <li><b className="text-brand">1. 처음에는</b> 업종·햇수·매출 구간만 이름 없이 올라가요.</li>
            <li><b className="text-brand">2. 사장님이 정보 공개를 누른 청년에게만</b> 매출·임대 조건을 보여 드려요.</li>
            <li><b className="text-brand">3. 2주 체험 때</b> 실제 자료를 같이 봐요.</li>
          </ol>
        </section>
      </div>

      {error && <div className="mt-6"><ErrorBox message={error} /></div>}
    </Screen>
  );
}
