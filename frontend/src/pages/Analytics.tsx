import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../App';
import type { Post } from '../types';
import { Card, Empty, fmtDate, PageTitle, Spinner } from '../ui';

interface Data { totals: { posts: number; likes: number; comments: number; reach: number; engagementRate: number }; best: Post[] }

export default function Analytics() {
  const { user } = useAuth();
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => { if (user.plan === 'pro') api<Data>('/analytics').then(setD); }, [user.plan]);

  if (user.plan !== 'pro') return (
    <><PageTitle title="Analytics" /><Card className="text-center py-10"><div className="text-4xl mb-2">🔒</div>
      <p className="font-bold">Analytics is a Pro feature</p><p className="text-sm text-mute mb-4">See which posts perform best and what your audience loves.</p>
      <Link to="/plan" className="inline-block rounded-lg bg-gold px-4 py-2 text-sm font-semibold">See Pro plan</Link></Card></>
  );
  if (!d) return <Spinner />;
  const max = Math.max(1, ...d.best.map((p) => p.engagement));
  const stats: [string, string | number][] = [['Published posts', d.totals.posts], ['Likes', d.totals.likes], ['Comments', d.totals.comments], ['Reach', d.totals.reach], ['Engagement rate', `${d.totals.engagementRate}%`]];
  return (
    <>
      <PageTitle title="Analytics" sub="Based on the numbers you enter for published posts." />
      <div className="grid gap-3 grid-cols-2 md:grid-cols-5 mb-6">
        {stats.map(([l, v]) => <Card key={l}><div className="text-2xl font-extrabold">{v}</div><div className="text-xs text-mute">{l}</div></Card>)}
      </div>
      <h2 className="font-bold mb-3">Best performing content</h2>
      {d.best.length === 0 ? <Empty>No data yet. Mark a post as published in the <Link to="/posts" className="text-brand underline font-semibold">Posts</Link> page and enter its likes, comments and reach.</Empty> : (
        <Card className="grid gap-4">
          {d.best.map((p, i) => (
            <div key={p.id}>
              <div className="flex justify-between gap-2 text-sm"><span className="font-semibold truncate">{i + 1}. {p.title}</span><span className="text-mute shrink-0">{p.engagement} engagements</span></div>
              <div className="h-2.5 rounded-full bg-brand-soft mt-1.5 overflow-hidden"><div className="h-full bg-brand" style={{ width: `${(p.engagement / max) * 100}%` }} /></div>
              <div className="text-xs text-mute mt-1">{fmtDate(p.date)} · {p.platform} · {p.likes} likes · {p.comments} comments · {p.reach} reach</div>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
