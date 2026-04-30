import React from 'react';
import { Users, UserPlus, Shield, MoreHorizontal, Database, Key } from 'lucide-react';
import { Button } from "@/components/ui/button";

export default function UserManagement() {
  const users: any[] = []; // Hook up to genuine Firestore in production

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pb-4 border-b border-zinc-800">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white flex items-center gap-2">
             <Shield className="w-6 h-6 text-orange-500" />
             Access Control (IAM)
          </h1>
          <p className="text-sm text-zinc-400 mt-1">Cloud IAM Policy & Phân quyền Truy cập (RBAC)</p>
        </div>
        <Button className="bg-orange-600 hover:bg-orange-700 text-white font-bold tracking-wide text-xs uppercase shadow-sm">
          <UserPlus className="w-4 h-4 mr-2" /> Cấp quyền mới
        </Button>
      </div>

      <div className="bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-zinc-300">
            <thead className="bg-zinc-900/80 text-zinc-400">
              <tr>
                <th className="p-5 font-semibold text-xs uppercase tracking-widest text-zinc-500">Identity / Account</th>
                <th className="p-5 font-semibold text-xs uppercase tracking-widest text-zinc-500">Global Role</th>
                <th className="p-5 font-semibold text-xs uppercase tracking-widest text-zinc-500">Resource Mask</th>
                <th className="p-5 font-semibold text-xs uppercase tracking-widest text-zinc-500">Auth State</th>
                <th className="p-5 font-semibold text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-16 text-center">
                    <div className="flex flex-col items-center justify-center text-zinc-500 space-y-3">
                      <div className="w-12 h-12 bg-zinc-900 rounded-full flex items-center justify-center mb-2 border border-zinc-800 font-medium">
                         <Key className="w-5 h-5 text-zinc-600" />
                      </div>
                      <p className="font-semibold tracking-tight text-zinc-400">Không có IAM Users hiển thị.</p>
                      <p className="text-xs">Data grid synchronizing với Google Identity...</p>
                    </div>
                  </td>
                </tr>
              ) : (
                users.map((u, i) => (
                  <tr key={i} className="hover:bg-zinc-900/50 transition-colors group">
                    <td className="p-5">
                      <div className="flex items-center gap-4">
                         <div className="w-9 h-9 rounded bg-zinc-800 flex justify-center items-center font-bold text-white shadow-inner">
                            {u.email?.charAt(0).toUpperCase()}
                         </div>
                         <div className="font-semibold tracking-tight text-zinc-100">{u.email}</div>
                      </div>
                    </td>
                    <td className="p-5"><span className="px-2.5 py-1.5 bg-orange-500/10 text-orange-500 rounded text-[10px] uppercase font-bold tracking-widest border border-orange-500/20">{u.role}</span></td>
                    <td className="p-5 text-zinc-400 font-mono text-xs"><Database className="inline w-3 h-3 mr-2 opacity-50"/>{u.warehouse}</td>
                    <td className="p-5"><span className="flex items-center gap-2 text-green-500 text-xs font-bold tracking-wider uppercase"><div className="w-1.5 h-1.5 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>{u.status}</span></td>
                    <td className="p-5 text-right">
                       <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-500 hover:text-white hover:bg-zinc-800 opacity-0 group-hover:opacity-100 transition-opacity">
                          <MoreHorizontal className="w-4 h-4" />
                       </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
