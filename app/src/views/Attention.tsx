import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { t, attention, todayISO, type Property } from '@keyring/shared';
import { useScope, FxNote } from '../data/scope';
import { ATTN_ICONS, Head } from '../ui/bits';
import { Scope } from '../ui/Scope';
import { View } from './common';

/** What needs attention in the current scope, with each item's property. */
export function attentionOf(sc: ReturnType<typeof useScope>) {
  const items = attention(sc.props, sc.txs, sc.docs, todayISO(), () => sc.cur);
  return { items, byId: Object.fromEntries(sc.props.map(p => [p.id, p])) as Record<string, Property> };
}

/** The list itself; from ten items on, it scrolls inside its card. */
export function AttentionList({ items, byId }: ReturnType<typeof attentionOf>) {
  if (!items.length) return <p className="sec">{t('Nothing open. Rent is in and no documents expire soon')}</p>;
  return (
    <div className={`att${items.length >= 10 ? ' scroll' : ''}`}>{items.map((x, i) => {
      const Icon = ATTN_ICONS[x.icon], p = byId[x.propId];
      return <Link key={i} to={`/properties/${encodeURIComponent(p.code)}`}><Icon /><div><div className="t">{x.title}</div><div className="m">{x.text}</div></div><span className="tag">{p.code}</span></Link>;
    })}</div>
  );
}

/** Every item that needs attention, on its own page. */
export default function Attention() {
  const sc = useScope(), a = attentionOf(sc);
  return (
    <View>
      <Link className="back" to="/"><ArrowLeft />{t('Overview')}</Link>
      <Head title={t('Needs attention')}><Scope /></Head>
      {sc.blocked ? <FxNote scope={sc} /> : <section className="card attn attpage"><AttentionList {...a} /></section>}
    </View>
  );
}
