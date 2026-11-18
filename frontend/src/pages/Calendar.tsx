import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api';
import { DAYS, type Business, type Post } from '../types';
import { addDays, Btn, Card, Empty, Field, fmtDate, inputCls, mondayOf, PageTitle, Spinner, StatusBadge, useToast } from '../ui';
import PostModal from './PostModal';

export default function Calendar() {
  const toast = useToast();
  const [week, setWeek] = useState(mondayOf());
  const [biz, setBiz] = useState<Business[] | null>(null);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [businessId, setBusinessId] = useState('');
  const [promotion, setPromotion] = useState('');
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<{ post: Post | null; day: number } | null>(null);

  const load = useCallback(() => { api<Post[]>(`/posts?weekStart=${week}&sort=date`).then(setPosts); }, [week]);
  useEffect(() => { setPosts(null); load(); }, [load]);
  useEffect(() => { api<Business[]>('/businesses').then((b) => { setBiz(b); setBusinessId((cur) => cur || b[0]?.id || ''); }); }, []);

  const generate = async () => {
    setBusy(true);
    try {
      const r = await api<{ posts: Post[]; truncated: boolean; requested: number }>('/plans/generate', { method: 'POST', body: { businessId, promotion, weekStart: week } });
      toast('ok', r.truncated ? `Created ${r.posts.length} of ${r.requested} posts (Free plan limit reached).` : 'Weekly plan created!');
      load();
    } catch (x) { toast('err', (x as ApiError).message); } finally { setBusy(false); }
  };

  if (!biz || !posts) return <Spinner />;
  if (!biz.length) return <><PageTitle title="Content calendar" /><Empty>Add a business first so we can plan its posts.<br /><Link to="/businesses" className="text-brand font-semibold underline">Add a business</Link></Empty></>;
  const current = biz.find((b) => b.id === businessId);

  return (
    <>
      <PageTitle title="Content calendar" sub="Generate a week of ideas, then edit anything you like." />
      <Card className="mb-5 grid gap-3 md:grid-cols-[1fr_1fr_auto] items-end">
        <Field label="Business"><select className={inputCls} value={businessId} onChange={(e) => setBusinessId(e.target.value)}>{biz.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
        <Field label="Promotion (optional)"><input className={inputCls} value={promotion} onChange={(e) => setPromotion(e.target.value)} placeholder="e.g. 20% discount" maxLength={120} /></Field>
        <Btn onClick={generate} disabled={busy || !businessId}>{busy ? 'Generating...' : 'Generate week'}</Btn>
        {current && <p className="text-xs text-mute md:col-span-3">Target: {current.audience} · Platform: {current.platform}</p>}
      </Card>
      <div className="flex items-center justify-between mb-3">
        <Btn variant="ghost" onClick={() => setWeek(addDays(week, -7))}>← Previous</Btn>
        <div className="text-center"><b>{fmtDate(week)} – {fmtDate(addDays(week, 6))}</b>{week !== mondayOf() && <button className="block mx-auto text-xs text-brand underline" onClick={() => setWeek(mondayOf())}>This week</button>}</div>
        <Btn variant="ghost" onClick={() => setWeek(addDays(week, 7))}>Next →</Btn>
      </div>
      <div className="grid gap-3">
        {DAYS.map((name, i) => {
          const day = posts.filter((p) => p.dayOfWeek === i);
          return (
            <Card key={name} className="md:grid md:grid-cols-[110px_1fr_auto] gap-4 items-start">
              <div className="mb-2 md:mb-0"><div className="font-bold">{name}</div><div className="text-xs text-mute">{fmtDate(addDays(week, i))}</div></div>
              <div className="flex flex-col gap-2 min-w-0">
                {day.length === 0 && <span className="text-sm text-mute">No post planned</span>}
                {day.map((p) => (
                  <button key={p.id} onClick={() => setModal({ post: p, day: i })} className="text-left rounded-lg border border-line p-3 hover:bg-brand-soft">
                    <div className="flex items-center justify-between gap-2"><span className="font-semibold">{p.title}</span><StatusBadge status={p.status} /></div>
                    <p className="text-sm text-mute line-clamp-2 mt-1">{p.caption}</p>
                  </button>
                ))}
              </div>
              <Btn variant="ghost" className="mt-2 md:mt-0" onClick={() => setModal({ post: null, day: i })}>+ Add</Btn>
            </Card>
          );
        })}
      </div>
      {modal && <PostModal post={modal.post} businesses={biz} defaults={{ weekStart: week, dayOfWeek: modal.day, businessId }} onClose={() => setModal(null)} onChanged={load} />}
    </>
  );
}
