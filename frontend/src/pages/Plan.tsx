import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { useAuth } from '../App';
import type { Plan, User } from '../types';
import { Btn, Card, PageTitle, useToast } from '../ui';

export default function PlanPage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [used, setUsed] = useState<number | null>(null);
  useEffect(() => { api<{ usage: { used: number } }>('/dashboard').then((d) => setUsed(d.usage.used)); }, []);
  const switchTo = async (plan: Plan) => {
    try { const r = await api<{ user: User }>('/auth/plan', { method: 'PATCH', body: { plan } }); setUser(r.user); toast('ok', plan === 'pro' ? 'You are on Pro now' : 'Switched to Free'); }
    catch (x) { toast('err', (x as ApiError).message); }
  };
  const tiers: { id: Plan; name: string; price: string; items: string[] }[] = [
    { id: 'free', name: 'Free', price: '$0', items: ['10 posts per month', 'Weekly plan generator', 'Content calendar'] },
    { id: 'pro', name: 'Pro', price: '$9 / month', items: ['Unlimited posts', 'Analytics and best-performing content', 'Performance tracking per post', 'Templates and AI assistance (coming soon)'] },
  ];
  return (
    <>
      <PageTitle title="Plan" sub={used !== null ? `You have created ${used} posts this month.` : ''} />
      <div className="grid gap-4 md:grid-cols-2">
        {tiers.map((t) => (
          <Card key={t.id} className={`p-6 ${t.id === 'pro' ? 'border-2 border-gold' : ''}`}>
            <h2 className="text-xl font-extrabold">{t.name}</h2><div className="text-3xl font-extrabold my-2">{t.price}</div>
            <ul className="list-disc pl-5 text-sm space-y-1 mb-5">{t.items.map((i) => <li key={i}>{i}</li>)}</ul>
            {user.plan === t.id ? <Btn variant="ghost" disabled className="w-full">Current plan</Btn>
              : <Btn variant={t.id === 'pro' ? 'gold' : 'ghost'} className="w-full" onClick={() => switchTo(t.id)}>{t.id === 'pro' ? 'Upgrade to Pro' : 'Switch to Free'}</Btn>}
          </Card>
        ))}
      </div>
      <p className="text-xs text-mute mt-4">Demo project: plan switching is simulated and no payment is taken.</p>
    </>
  );
}
