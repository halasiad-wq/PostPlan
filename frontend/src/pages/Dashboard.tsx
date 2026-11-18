import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import type { Post } from '../types';
import { Card, Empty, fmtDate, PageTitle, Spinner, StatusBadge } from '../ui';
import { useAuth } from '../App';

interface Dash { plan: string; usage: { used: number; limit: number | null }; byStatus: Record<string, number>; businesses: number; upcoming: Post[] }

export default function Dashboard() {
  const { user } = useAuth();
  const [d, setD] = useState<Dash | null>(null);
  useEffect(() => { api<Dash>('/dashboard').then(setD); }, []);
  if (!d) return <Spinner />;
  const pct = d.usage.limit ? Math.min(100, (d.usage.used / d.usage.limit) * 100) : 0;
  return (
    <>
      <PageTitle title={`Hi ${user.name.split(' ')[0]} 👋`} sub="Your content at a glance." />
      {d.businesses === 0 ? (
        <Empty>Start by adding your business, then generate your first weekly plan.<br /><Link to="/businesses" className="text-brand font-semibold underline">Add a business</Link></Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="md:col-span-3">
            <div className="flex justify-between text-sm mb-2"><b>Posts this month</b>
              <span>{d.usage.limit ? `${d.usage.used} / ${d.usage.limit}` : `${d.usage.used} (unlimited)`}</span></div>
            {d.usage.limit && <div className="h-3 rounded-full bg-brand-soft overflow-hidden"><div className={`h-full ${pct >= 100 ? 'bg-red-500' : 'bg-brand'}`} style={{ width: `${pct}%` }} /></div>}
            {d.usage.limit && d.usage.used >= d.usage.limit && <p className="text-sm text-red-600 mt-2">You reached the Free limit. <Link to="/plan" className="underline font-semibold">Upgrade to Pro</Link></p>}
          </Card>
          {(['draft', 'scheduled', 'published'] as const).map((s) => (
            <Card key={s}><div className="text-3xl font-extrabold">{d.byStatus[s]}</div><div className="text-sm text-mute capitalize">{s} posts</div></Card>
          ))}
        </div>
      )}
      <h2 className="font-bold mt-8 mb-3">Upcoming posts</h2>
      {d.upcoming.length === 0 ? <Empty>No upcoming posts. <Link to="/calendar" className="text-brand font-semibold underline">Generate this week&rsquo;s plan</Link></Empty> : (
        <div className="grid gap-2">
          {d.upcoming.map((p) => (
            <Card key={p.id} className="flex items-center justify-between gap-3">
              <div className="min-w-0"><div className="font-semibold truncate">{p.title}</div><div className="text-xs text-mute">{fmtDate(p.date)} · {p.platform} · {p.businessName}</div></div>
              <StatusBadge status={p.status} />
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
