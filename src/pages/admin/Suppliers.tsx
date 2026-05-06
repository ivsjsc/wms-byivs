import React, { useState } from 'react';
import { Plus, Search, Edit, Trash2, Mail, Phone, MapPin } from 'lucide-react';
import { useLang } from '../../contexts/LangContext';
import SupplierDrawer from '../../components/partners/SupplierDrawer';
import { useAuth } from '../../contexts/AuthContext';

import { useSuppliers } from '../../lib/useSuppliers';
export default function SuppliersPage() {
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  const { suppliers, deleteSupplier } = useSuppliers(currentOrgId);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<any>(null);

  const filteredSuppliers = suppliers.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleEdit = (supplier: any) => {
    setEditingSupplier(supplier);
    setIsDrawerOpen(true);
  };

  const handleAddNew = () => {
    setEditingSupplier(null);
    setIsDrawerOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white" data-lang-key="suppliers_title">
          {t('suppliers.title')}
        </h1>
        <button 
          onClick={handleAddNew}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
        >
          <Plus size={20} />
          {t('suppliers.add')}
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder={t('common.searchPlaceholder')}
              data-lang-key="suppliers_search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50 border-b dark:border-gray-700">
                <th className="p-4 font-medium text-gray-600 dark:text-gray-300" data-lang-key="suppliers_code">{t('suppliers.code')}</th>
                <th className="p-4 font-medium text-gray-600 dark:text-gray-300" data-lang-key="suppliers_name">{t('suppliers.name')}</th>
                <th className="p-4 font-medium text-gray-600 dark:text-gray-300" data-lang-key="suppliers_contact">{t('common.contact')}</th>
                <th className="p-4 font-medium text-gray-600 dark:text-gray-300" data-lang-key="suppliers_status">{t('suppliers.status')}</th>
                <th className="p-4 font-medium text-gray-600 dark:text-gray-300 text-right" data-lang-key="suppliers_action">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500 dark:text-gray-400">
                    {t('common.loading')}
                  </td>
                </tr>
              ) : filteredSuppliers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500 dark:text-gray-400">
                    {t('common.noResults')}
                  </td>
                </tr>
              ) : (
                filteredSuppliers.map((supplier) => (
                  <tr key={supplier.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <td className="p-4 text-sm font-medium text-gray-900 dark:text-white">{supplier.code}</td>
                    <td className="p-4">
                      <div className="font-medium text-gray-900 dark:text-white">{supplier.name}</div>
                      {supplier.contactPerson && (
                        <div className="text-sm text-gray-500">{supplier.contactPerson}</div>
                      )}
                    </td>
                    <td className="p-4 space-y-1">
                      {supplier.email && (
                        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                          <Mail size={14} /> {supplier.email}
                        </div>
                      )}
                      {supplier.phone && (
                        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                          <Phone size={14} /> {supplier.phone}
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                        supplier.status === 'active' 
                          ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                          : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                      }`}>
                        {supplier.status === 'active' ? (t('common.active')) : (t('common.inactive'))}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button 
                          onClick={() => handleEdit(supplier)}
                          className="p-1 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded"
                          title={t('common.edit')}
                          data-lang-key="common_edit"
                        >
                          <Edit size={18} />
                        </button>
                        <button 
                          onClick={() => deleteSupplier(supplier.id, user.uid)}
                          className="p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded"
                          title={t('common.delete')}
                          data-lang-key="common_delete"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <SupplierDrawer 
        open={isDrawerOpen} 
        onClose={() => setIsDrawerOpen(false)} 
        supplier={editingSupplier}
        onSave={() => setIsDrawerOpen(false)}
      />
    </div>
  );
}


