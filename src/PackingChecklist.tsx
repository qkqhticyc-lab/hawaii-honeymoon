import { dayPackingKits } from './data/packing';
import './packing.css';

export function PackingDayCard({ date }: { date: string }) {
  const kits = dayPackingKits(date);
  if (!kits.length) return null;
  return <section className="day-packing-card" aria-label="오늘 챙길 준비물">
    <p className="eyebrow">IN OUR DAY BAG</p><h3>오늘 챙길 준비물</h3>
    {kits.map(kit => <div key={kit.id}><h4>{kit.title}</h4><ul>{kit.items.slice(0, 2).map(item => <li key={item}>{item}</li>)}</ul></div>)}
  </section>;
}
