import { useRef, useState, type FormEvent } from 'react';
import type { ExpenseInput } from './privateTravel';

const categories = ['식비', '카페·간식', '교통', '쇼핑', '관광·체험', '숙박', '팁', '기타'];
export type QuickExpenseInput = { category: string; name: string; amount: string; currency: 'USD' | 'KRW'; date: string; payer: string; method: '현지 카드' | '현지 현금'; detail: string };
export function quickExpensePayload(form: QuickExpenseInput): ExpenseInput | null {
  const amount = Number(form.amount);
  if (!form.name.trim() || form.name.trim().length > 200 || !/^\d{4}-\d{2}-\d{2}$/.test(form.date) || !Number.isFinite(Date.parse(form.date)) || new Date(form.date).toISOString().slice(0,10) !== form.date || !/^\d+(?:\.\d{1,2})?$/.test(form.amount.trim()) || !Number.isFinite(amount) || amount <= 0 || amount > 999999999 || form.currency === 'KRW' && !Number.isInteger(amount)) return null;
  return { category: form.category, subcategory: form.name.trim(), vendor: '', direction: '지출', amount, currency: form.currency, payer: form.payer.trim(), payment_method: form.method === '현지 현금' ? '현금' : form.detail.trim() || '카드', payment_date: form.date, payment_plan: form.method, status: '결제 완료', memo: '', sort_order: 1000 };
}

type Props = { date: string; payers: string[]; busy: boolean; onSave: (input: ExpenseInput, id: string) => Promise<boolean> };
export default function QuickExpense({ date, payers, busy, onSave }: Props) {
  const [form, setForm] = useState<QuickExpenseInput>({ category: '식비', name: '', amount: '', currency: 'USD', date, payer: '', method: '현지 카드', detail: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState(false);
  const pending = useRef<{ id: string; input: ExpenseInput } | null>(null);
  function field<K extends keyof QuickExpenseInput>(key: K, value: QuickExpenseInput[K]) { setForm(previous => ({...previous,[key]:value})); setError(''); setMessage(''); }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const input = pending.current?.input ?? quickExpensePayload(form);
    if (!input) { setError('항목명·결제일·금액을 확인해주세요. 달러는 소수점 둘째 자리까지, 원화는 정수로 입력할 수 있어요.'); return; }
    pending.current ??= {id:crypto.randomUUID(), input};
    setError(''); setMessage('');
    if (await onSave(pending.current.input, pending.current.id)) {
      pending.current = null; setRetry(false); setForm(f => ({...f,name:'',amount:''})); setMessage('경비를 저장했어요. 아래 경비 목록과 합계에 반영됩니다.');
    } else { setRetry(true); setError('저장 결과를 확인하지 못했어요. 입력 내용은 그대로 유지돼요. 같은 요청으로 다시 시도하면 중복 등록되지 않습니다.'); }
  }
  return <section className="quick-expense paper-card" aria-label="현지 경비 간편 입력"><div className="section-line"><div><p className="eyebrow coral">QUICK EXPENSE</p><h3>현지 경비 간편 입력</h3></div><span className="subtle">결제 완료 지출</span></div><p>결제일과 USD를 기본으로 설정했어요. 새로 결제한 지출을 기록하세요. 이미 등록된 예정 지출은 아래 목록에서 결제 완료로 수정하세요.</p>
    <form onSubmit={save}><fieldset disabled={busy || retry}><legend className="sr-only">간편 지출 정보</legend><div className="quick-fields">
      <label>결제일<input aria-label="간편 결제일" type="date" value={form.date} onChange={e=>field('date',e.target.value)} required /></label><label>분류<select aria-label="간편 분류" value={form.category} onChange={e=>field('category',e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
      <label className="quick-name">항목명<input aria-label="간편 항목명" value={form.name} maxLength={200} onChange={e=>field('name',e.target.value)} placeholder="예: 포케 두 그릇" required /></label>
      <label>통화<select aria-label="간편 통화" value={form.currency} onChange={e=>field('currency',e.target.value as 'USD'|'KRW')}><option>USD</option><option>KRW</option></select></label><label>금액<input aria-label="간편 금액" inputMode="decimal" value={form.amount} onChange={e=>field('amount',e.target.value)} placeholder="0.00" required /></label>
      <label>결제수단<select aria-label="간편 결제수단" value={form.method} onChange={e=>field('method',e.target.value as QuickExpenseInput['method'])}><option>현지 카드</option><option>현지 현금</option></select></label><label>결제자<input aria-label="간편 결제자" list="quick-expense-payers" value={form.payer} maxLength={100} onChange={e=>field('payer',e.target.value)} placeholder="선택 또는 직접 입력" /><datalist id="quick-expense-payers">{payers.map(p=><option key={p} value={p} />)}</datalist></label>
      {form.method==='현지 카드' && <label className="quick-name">카드명 (선택)<input aria-label="간편 카드명" value={form.detail} maxLength={200} onChange={e=>field('detail',e.target.value)} placeholder="예: 아멕스" /></label>}
    </div></fieldset><div className="quick-footer"><button className="primary-button" disabled={busy} type="submit">{busy?'저장 중…':retry?'다시 저장 확인':'경비 저장'}</button><span>기존 경비 정산에 바로 저장</span></div></form>
    {error && <p className="notice" role="alert">{error}</p>}{message && <p className="quick-message" role="status">{message}</p>}
  </section>;
}
