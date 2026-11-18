import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { BUSINESS_TYPES, PLATFORMS, type Business } from '../types';
import { Btn, Card, Confirm, Empty, Field, inputCls, Modal, PageTitle, Spinner, useToast } from '../ui';

const blank = { name: '', type: 'coffee_shop', audience: '', platform: 'Instagram' };

export default function Businesses() {
  const toast = useToast();
  const [list, setList] = useState<Business[] | null>(null);
  const [edit, setEdit] = useState<Business | 'new' | null>(null);
  const [del, setDel] = useState<Business | null>(null);
  const [f, setF] = useState(blank);
  const [err, setErr] = useState<ApiError | null>(null);
  const load = useCallback(() => { api<Business[]>('/businesses').then(setList); }, []);
  useEffect(load, [load]);

  const open = (b: Business | 'new') => { setErr(null); setF(b === 'new' ? blank : { name: b.name, type: b.type, audience: b.audience, platform: b.platform }); setEdit(b); };
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null);
    try {
      await api(edit === 'new' ? '/businesses' : `/businesses/${(edit as Business).id}`, { method: edit === 'new' ? 'POST' : 'PUT', body: f });
      toast('ok', 'Business saved'); setEdit(null); load();
    } catch (x) { setErr(x as ApiError); }
  };

  return (
    <>
      <PageTitle title="Businesses" sub="Tell PostPlan who you are and who you sell to."><Btn onClick={() => open('new')}>+ Add business</Btn></PageTitle>
      {!list ? <Spinner /> : list.length === 0 ? <Empty>No businesses yet. Add your first one to start planning posts.</Empty> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((b) => (
            <Card key={b.id}>
              <div className="font-bold text-lg">{b.name}</div>
              <div className="text-sm text-mute">{BUSINESS_TYPES.find((t) => t[0] === b.type)?.[1]} · {b.platform}</div>
              <div className="text-sm mt-1">Audience: {b.audience}</div>
              <div className="flex gap-2 mt-3"><Btn variant="ghost" onClick={() => open(b)}>Edit</Btn><Btn variant="ghost" className="text-red-600" onClick={() => setDel(b)}>Delete</Btn></div>
            </Card>
          ))}
        </div>
      )}
      {edit && (
        <Modal title={edit === 'new' ? 'Add business' : 'Edit business'} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="flex flex-col gap-3">
            <Field label="Business name" error={err?.fieldError('name')}><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={80} /></Field>
            <Field label="Type"><select className={inputCls} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{BUSINESS_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field label="Target audience" error={err?.fieldError('audience')}><input className={inputCls} value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })} placeholder="e.g. University students" required maxLength={120} /></Field>
            <Field label="Main platform"><select className={inputCls} value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })}>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select></Field>
            {err && !err.fields && <p className="text-sm text-red-600">{err.message}</p>}
            <div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={() => setEdit(null)}>Cancel</Btn><Btn>Save</Btn></div>
          </form>
        </Modal>
      )}
      {del && <Confirm title={`Delete ${del.name}?`} text="All posts of this business will be deleted too. This cannot be undone." confirmLabel="Delete business" onClose={() => setDel(null)}
        onConfirm={async () => { try { await api(`/businesses/${del.id}`, { method: 'DELETE' }); toast('ok', 'Business deleted'); setDel(null); load(); } catch (x) { toast('err', (x as ApiError).message); } }} />}
    </>
  );
}
