import React, { useState } from 'react';
import { Plus, Search, Edit, Trash2, Truck } from 'lucide-react';
import { useLang } from '../../contexts/LangContext';
import CarrierDrawer from '../../components/partners/CarrierDrawer';
import { useAuth } from '../../contexts/AuthContext';

import { useCarriers } from '../../lib/useCarriers';
export default function CarriersPage() {
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  const { carriers, deleteCarrier } = useCarriers(currentOrgId);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingCarrier, setEditingCarrier] = useState<any>(null);

  const filteredCarriers = carriers.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDelete = async (carrierId: string, userId: string) => {
    try {
      await deleteCarrier(carrierId, userId);
    } catch (error) {
      console.error('Error deleting carrier:', error);
    }
  };

  const handleEdit = (carrier: any) => {
    setEditingCarrier(carrier);
    setIsDrawerOpen(true);
  };

  const handleAddNew = () => {
    setEditingCarrier(null);
    setIsDrawerOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white" data-lang-key="carriers_title">
          {t('carriers.title')}
        </h1>
        <button 
          onClick={handleAddNew}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
        >
          <Plus size={20} />
          {t('carriers.add')}
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder={t('common.searchPlaceholder')}
              data-lang-key="carriers_search"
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
                <th className="p-4 font-medium text-gray-600 dark:text-gray-300" data-lang-key="carriers_code">{t('carriers.code')}</th>
                <th className="p-4 font-medium text-gray-600 dark:text-gray-300" data-lang-key="carriers_name">{t('carriers.name')}</th>
                <th className="p-4 font-medium text-gray-600 dark:text-gray-300" data-lang-key="carriers_services">{t('carriers.services')}</th>
                <th className="p-4 font-medium text-gray-600 dark:text-gray-300" data-lang-key="carriers_status">{t('carriers.status')}</th>
                <th className="p-4 font-medium text-gray-600 dark:text-gray-300 text-right" data-lang-key="carriers_action">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500 dark:text-gray-400">
                    {t('common.loading')}
                  </td>
                </tr>
              ) : filteredCarriers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500 dark:text-gray-400">
                    {t('common.noResults')}
                  </td>
                </tr>
              ) : (
                filteredCarriers.map((carrier) => (
                  <tr key={carrier.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <td className="p-4 text-sm font-medium text-gray-900 dark:text-white">{carrier.code}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <Truck size={16} className="text-gray-400" />
                        <td className="p-4 font-medium text-gray-900 dark:text-white">{carrier.name}</td>
                      </div>
                    </td>
                    <td className="p-4 text-sm text-gray-600 dark:text-gray-300">
                      {carrier.serviceType === 'standard' ? t('carriers_standard_service') : t('carriers_express_service')}
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                        carrier.status === 'active' 
                          ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                          : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                      }`}>
                        {carrier.status === 'active' ? (t('common.active')) : (t('common.inactive'))}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button 
                          onClick={() => handleEdit(carrier)}
                          className="p-1 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded"
                          title={t('common.edit')}
                          data-lang-key="common_edit"
                        >
                          <Edit size={18} />
                        </button>
                        <button 
                          onClick={() => handleDelete(carrier.id, user.uid)}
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

      <CarrierDrawer 
        open={isDrawerOpen} 
        onClose={() => setIsDrawerOpen(false)} 
        carrier={editingCarrier}
        onSave={() => setIsDrawerOpen(false)}
      />
    </div>
  );
}


