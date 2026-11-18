import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api';
import type { User } from '../types';
import { Btn, Card, Field, inputCls } from '../ui';

export default function AuthPage({ mode, onAuth }: { mode: 'login' | 'register'; onAuth: (token: string, u: User) => void }) {
  const reg = mode === 'register';
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      const r = await api<{ token: string; user: User }>(reg ? '/auth/register' : '/auth/login', { method: 'POST', body: reg ? f : { email: f.email, password: f.password } });
      onAuth(r.token, r.user);
    } catch (x) { setErr(x as ApiError); } finally { setBusy(false); }
  };
  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <div className="hidden md:flex flex-col justify-center bg-brand-dark text-white p-12">
        <div className="text-3xl font-extrabold mb-4">📅 PostPlan</div>
        <h2 className="text-4xl font-extrabold leading-tight mb-4">What should I post today?<br />Answered for the whole week.</h2>
        <p className="text-white/80 max-w-md">Tell PostPlan about your shop, your customers and your offer. Get a ready-to-use weekly content calendar with ideas and captions.</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <Card className="w-full max-w-sm p-6">
          <h1 className="text-2xl font-extrabold mb-1">{reg ? 'Create your account' : 'Welcome back'}</h1>
          <p className="text-sm text-mute mb-5">{reg ? 'Free plan: 10 posts per month.' : 'Log in to your content calendar.'}</p>
          <form onSubmit={submit} className="flex flex-col gap-3">
            {reg && <Field label="Your name" error={err?.fieldError('name')}><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} maxLength={60} autoComplete="name" /></Field>}
            <Field label="Email" error={err?.fieldError('email')}><input type="email" className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required autoComplete="email" /></Field>
            <Field label="Password" error={err?.fieldError('password')}><input type="password" className={inputCls} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required minLength={reg ? 8 : 1} maxLength={72} autoComplete={reg ? 'new-password' : 'current-password'} /></Field>
            {err && !err.fields && <p className="text-sm text-red-600" role="alert">{err.message}</p>}
            <Btn disabled={busy}>{busy ? 'Please wait...' : reg ? 'Create account' : 'Log in'}</Btn>
          </form>
          <p className="text-sm text-mute mt-4">{reg ? 'Already have an account?' : 'New here?'}{' '}
            <Link to={reg ? '/login' : '/register'} className="text-brand font-semibold underline">{reg ? 'Log in' : 'Create an account'}</Link></p>
        </Card>
      </div>
    </div>
  );
}
