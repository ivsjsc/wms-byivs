import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import type { Role } from '../lib/auth';
import { Users, Plus, Building2, FileText, ShieldCheck } from 'lucide-react';
import { formatDateVN } from '../lib/format';

interface SubAccount {
  id: string;
  username?: string;
  role?: Role;
  warehouseAccess?: string[];
  createdAt?: any;
}

const allRoles: Role[] = ['owner', 'admin', 'ketoankho', 'thukho', 'nhanviensale', 'khach3pl'];

export default function QuanTri() {
  const { currentOrgId, role } = useAuth();
  const [subs, setSubs] = useState<SubAccount[]>([]);
  const [tab, setTab] = useState<'users' | 'warehouses' | 'logs'>('users');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<{ username: string; password: string; role: Role; warehouseAccess: string }>({ username: '', password: '', role: 'thukho', warehouseAccess: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!currentOrgId) return;
    const unsub = onSnapshot(collection(db, 'organizations', currentOrgId, 'subAccounts'), (snap) => {
      const list: SubAccount[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      setSubs(list);
    });
    return () => unsub();
  }, [currentOrgId]);

  if (role !== 'owner' && role !== 'admin') {
    return (
      <div className="p-6">
        <h1 className="text-lg font-semibold">Cần quyền admin</h1>
        <p className="text-sm text-muted-foreground">Vai trò hiện tại: <b>{role ?? '—'}</b>. Chỉ owner/admin được phép vào trang Quản trị.</p>
      </div>
    );
  }

  const create = async () => {
    if (!currentOrgId || !form.username || !form.password) return;
    setBusy(true);
    try {
      // NOTE: passwordHash MUST be created by Cloud Function (bcrypt/argon2). Client only marks "pendingHash".
      await setDoc(doc(db, 'organizations', currentOrgId, 'subAccounts', form.username), {
        username: form.username,
        role: form.role,
        warehouseAccess: form.warehouseAccess.split(',').map((s) => s.trim()).filter(Boolean),
        passwordPending: true,
        createdAt: serverTimestamp(),
      });
      // Send password to Cloud Function `setSubAccountPassword` which hashes & stores `passwordHash`.
      setOpen(false);
      setForm({ username: '', password: '', role: 'thukho', warehouseAccess: '' });
      alert('Đã tạo tài khoản. Chạy Cloud Function `setSubAccountPassword` để gán hash mật khẩu an toàn.');
    } catch (e) {
      console.error(e);
      alert('Tạo tài khoản thất bại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight inline-flex items-center gap-2"><ShieldCheck className="h-6 w-6 text-primary" /> Quản trị</h1>
        <p className="text-sm text-muted-foreground">Người dùng, danh mục, mẫu in, tích hợp & nhật ký.</p>
      </header>

      <div className="flex gap-2 border-b border-border">
        {[
          { k: 'users', label: 'Người dùng', Icon: Users },
          { k: 'warehouses', label: 'Kho & Vị trí', Icon: Building2 },
          { k: 'logs', label: 'Nhật ký', Icon: FileText },
        ].map(({ k, label, Icon }) => (
          <button
            key={k}
            onClick={() => setTab(k as any)}
            className={`px-3 py-2 text-sm inline-flex items-center gap-2 border-b-2 -mb-px ${tab === k ? 'border-primary text-primary font-medium' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium">
              <Plus className="h-4 w-4" /> Tạo tài khoản nội bộ
            </button>
          </div>
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="text-left px-3 py-2">Username</th>
                  <th className="text-left px-3 py-2">Vai trò</th>
                  <th className="text-left px-3 py-2">Kho được phép</th>
                  <th className="text-left px-3 py-2">Tạo lúc</th>
                </tr>
              </thead>
              <tbody>
                {subs.length === 0 && (
                  <tr><td colSpan={4} className="text-center text-muted-foreground p-6">Chưa có tài khoản nội bộ.</td></tr>
                )}
                {subs.map((s) => (
                  <tr key={s.id} className="border-t border-border">
                    <td className="px-3 py-2 mono">{s.username}</td>
                    <td className="px-3 py-2"><span className="tag tag-info">{s.role}</span></td>
                    <td className="px-3 py-2 text-xs">{s.warehouseAccess?.join(', ') || '—'}</td>
                    <td className="px-3 py-2 text-xs">{s.createdAt?.toDate ? formatDateVN(s.createdAt.toDate()) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'warehouses' && (
        <div className="bg-card border border-border rounded-lg p-5 text-sm">
          Cấu hình kho, zone, vị trí, NCC, KH — chưa có dữ liệu. Hãy thêm kho đầu tiên.
        </div>
      )}

      {tab === 'logs' && (
        <div className="bg-card border border-border rounded-lg p-5 text-sm">
          Nhật ký bất biến (auditLogs) — chỉ đọc. Mọi thao tác sẽ được ghi vào <span className="mono">/auditLogs</span>.
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="w-full max-w-md bg-card border-l border-border p-5 space-y-3">
            <h2 className="font-semibold">Tạo tài khoản nội bộ</h2>
            <Field label="Username" value={form.username} onChange={(v) => setForm({ ...form, username: v })} />
            <Field label="Mật khẩu tạm thời" value={form.password} onChange={(v) => setForm({ ...form, password: v })} type="password" />
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">Vai trò</span>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                {allRoles.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
            <Field label="Kho được phép (CSV)" value={form.warehouseAccess} onChange={(v) => setForm({ ...form, warehouseAccess: v })} placeholder="vd: kho-hcm, kho-hn" />
            <div className="text-[11px] text-muted-foreground bg-muted/40 rounded p-2">
              ⚠️ Mật khẩu sẽ được hash bởi Cloud Function (bcrypt/argon2). Client không lưu mật khẩu thô.
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setOpen(false)} className="h-10 px-3 rounded-md border border-input text-sm">Huỷ</button>
              <button disabled={busy || !form.username || !form.password} onClick={create} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
                {busy ? 'Đang tạo…' : 'Tạo'}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', placeholder }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-foreground/80 mb-1 block">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" />
    </label>
  );
}
