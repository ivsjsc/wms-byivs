import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck, Plus, Search, Filter, Download, TrendingUp, Package, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { useCarriers, type Carrier } from '../../lib/useCarriers';
import VirtualTable from '../common/VirtualTable';
import KPICard from '../common/KPICard';
import CarrierDrawer from './CarrierDrawer';
import { useLang } from '../../contexts/LangContext';
import { useAuth } from '../../contexts/AuthContext';

export default function CarriersPage() {
  const { t } = useLang();
  const navigate = useNavigate();
  const { currentOrgId, user } = useAuth();
  const { carriers, createCarrier, updateCarrier } = useCarriers(currentOrgId);
  const loading = false;
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCarrier, setSelectedCarrier] = useState<Carrier | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filters, setFilters] = useState({
    status: 'all',
    serviceType: 'all'
  });

  // Calculate KPIs
  const kpis = useMemo(() => {
    const total = carriers.length;
    const active = carriers.filter(c => c.status === 'ACTIVE').length;
    const avgOnTime = carriers.reduce((sum, c) => sum + ((c.onTimeRate || 0) * 100), 0) / (total || 1);
    const avgCost = carriers.reduce((sum, c) => sum + (c.avgCost || 0), 0) / (total || 1);

    return {
      total,
      active,
      avgOnTime: avgOnTime.toFixed(1),
      avgCost: avgCost.toFixed(0),
      activeRate: total > 0 ? ((active / total) * 100).toFixed(1) : '0'
    };
  }, [carriers]);

  // Filter carriers
  const filteredCarriers = useMemo(() => {
    return carriers.filter(carrier => {
      const matchesSearch = !searchTerm || 
        carrier.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        carrier.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (carrier.phone && carrier.phone.includes(searchTerm)) ||
        (carrier.email && carrier.email.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesStatus = filters.status === 'all' || carrier.status === filters.status;
      const matchesServiceType = filters.serviceType === 'all' ||
        (carrier.serviceTypes && carrier.serviceTypes.includes(filters.serviceType as any));

      return matchesSearch && matchesStatus && matchesServiceType;
    });
  }, [carriers, searchTerm, filters]);

  // Table columns
  const columns = [
    {
      key: 'code',
      label: t('carriers.code'),
      width: '100px',
      render: (carrier: Carrier) => (
        <span className="font-mono text-sm font-medium">{carrier.code}</span>
      )
    },
    {
      key: 'name',
      label: t('carriers.name'),
      width: '300px',
      render: (carrier: Carrier) => (
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-purple-50 rounded-lg">
            <Truck className="w-4 h-4 text-purple-600" />
          </div>
          <div>
            <div className="font-medium text-gray-900">{carrier.name}</div>
            {carrier.serviceTypes?.join(', ') && (
              <div className="text-xs text-gray-500">{carrier.serviceTypes?.join(', ')}</div>
            )}
          </div>
        </div>
      )
    },
    {
      key: 'serviceType',
      label: t('carriers.serviceType'),
      width: '120px',
      render: (carrier: Carrier) => (
        <span className="px-2 py-1 text-xs bg-purple-100 text-purple-700 rounded-full">
          {carrier.serviceTypes && carrier.serviceTypes.length > 0 ? carrier.serviceTypes[0] : '—'}
        </span>
      )
    },
    {
      key: 'phone',
      label: t('carriers.phone'),
      width: '120px',
      render: (carrier: Carrier) => carrier.phone || '—'
    },
    {
      key: 'email',
      label: t('carriers.email'),
      width: '200px',
      render: (carrier: Carrier) => carrier.email || '—'
    },
    {
      key: 'status',
      label: t('carriers.status'),
      width: '120px',
      render: (carrier: Carrier) => (
        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
          carrier.status === 'ACTIVE' 
            ? 'bg-green-100 text-green-700' 
            : carrier.status === 'PAUSED'
            ? 'bg-yellow-100 text-yellow-700'
            : 'bg-red-100 text-red-700'
        }`}>
          {carrier.status === 'ACTIVE' ? t('carriers.active') : 
           carrier.status === 'PAUSED' ? t('carriers.paused') : t('carriers.terminated')}
        </span>
      )
    },
    {
      key: 'onTimeRate',
      label: t('carriers.onTimeRate'),
      width: '100px',
      render: (carrier: Carrier) => {
        const rate = (carrier.onTimeRate || 0) * 100;
        return (
          <div className="flex items-center space-x-1">
            <span className={`font-medium ${
              rate >= 95 ? 'text-green-600' :
              rate >= 90 ? 'text-yellow-600' :
              'text-red-600'
            }`}>
              {rate.toFixed(0)}%
            </span>
            {rate >= 95 && (
              <CheckCircle className="w-4 h-4 text-green-600" />
            )}
            {rate < 90 && rate > 0 && (
              <AlertCircle className="w-4 h-4 text-red-600" />
            )}
          </div>
        );
      }
    },
    {
      key: 'avgCost',
      label: t('carriers.avgCost'),
      width: '120px',
      render: (carrier: Carrier) => (
        <span className="font-medium text-gray-900">
          ₫{((carrier.avgCost || 0) / 1000).toFixed(0)}K
        </span>
      )
    },
    {
      key: 'actions',
      label: t('common.actions'),
      width: '120px',
      render: (carrier: Carrier) => (
        <div className="flex items-center space-x-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/admin/carriers/${encodeURIComponent(carrier.code)}`);
            }}
            className="p-1 text-gray-400 hover:text-blue-600"
            title={t('carriers.viewDetails')}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setSelectedCarrier(carrier);
              setDrawerOpen(true);
            }}
            className="p-1 text-gray-400 hover:text-green-600"
            title={t('carriers.edit')}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            onClick={(e) => e.stopPropagation()}
            className="p-1 text-muted-foreground hover:text-red-600"
            title={t('carriers.delete')}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-purple-50 rounded-lg">
              <Truck className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <h1 className="text-xl font-semibold" data-lang-key="carriers_title">{t('carriers.title')}</h1>
              <p className="text-sm text-muted-foreground" data-lang-key="carriers_subtitle">{t('carriers.subtitle')}</p>
            </div>
          </div>
          <button
            onClick={() => {
              setSelectedCarrier(null);
              setDrawerOpen(true);
            }}
            className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="text-sm font-medium" data-lang-key="carriers_add">{t('carriers.add')}</span>
          </button>
        </div>
      </div>

      {/* KPI Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title={t('carriers.total')}
          value={kpis.total}
          icon={<Truck className="w-5 h-5 text-purple-600" />}
          color="purple"
        />
        <KPICard
          title={t('carriers.active')}
          value={kpis.active}
          subtitle={`${kpis.activeRate}% ${t('carriers.activeRate')}`}
          icon={<CheckCircle className="w-5 h-5 text-green-600" />}
          color="green"
        />
        <KPICard
          title={t('carriers.avgOnTime')}
          value={`${kpis.avgOnTime}%`}
          icon={<Clock className="w-5 h-5 text-blue-600" />}
          color="blue"
        />
        <KPICard
          title={t('carriers.avgCost')}
          value={`₫${(Number(kpis.avgCost) / 1000).toFixed(0)}K`}
          icon={<Package className="w-5 h-5 text-orange-600" />}
          color="orange"
        />
      </div>

      {/* Search and Filters */}
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('carriers.searchPlaceholder')}
              data-lang-key="carriers_search"
              className="w-full pl-10 pr-4 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            />
          </div>
          
          <div className="flex items-center space-x-2">
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="px-3 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            >
              <option value="all">{t('carriers.allStatus')}</option>
              <option value="ACTIVE">{t('carriers.active')}</option>
              <option value="PAUSED">{t('carriers.paused')}</option>
              <option value="TERMINATED">{t('carriers.terminated')}</option>
            </select>
            
            <select
              value={filters.serviceType}
              onChange={(e) => setFilters({ ...filters, serviceType: e.target.value })}
              className="px-3 py-2 border border-input bg-background rounded-md focus:ring-2 focus:ring-ring focus:border-primary outline-none"
            >
              <option value="all">{t('carriers.allTypes')}</option>
              <option value="DOMESTIC">{t('carriers.domestic')}</option>
              <option value="INTERNATIONAL">{t('carriers.international')}</option>
              <option value="EXPRESS">{t('carriers.express')}</option>
              <option value="STANDARD">{t('carriers.standard')}</option>
              <option value="COD">{t('carriers.cod')}</option>
              <option value="COLD_CHAIN">{t('carriers.coldChain')}</option>
            </select>

            <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
              <Download className="w-4 h-4" />
              <span className="text-sm font-medium" data-lang-key="carriers_export_excel">{t('carriers.exportExcel')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Virtual Table */}
      <div className="bg-card border border-border rounded-lg">
        <VirtualTable
          data={filteredCarriers}
          columns={columns}
          loading={loading}
          searchable={false}
          filterable={false}
          onRowClick={(c: Carrier) => navigate(`/admin/carriers/${encodeURIComponent(c.code)}`)}
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            showQuickJumper: true
          }}
        />
      </div>

      {/* Carrier Detail Drawer */}
      <CarrierDrawer
        carrier={selectedCarrier}
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setSelectedCarrier(null);
        }}
        onSave={() => {
          setDrawerOpen(false);
          setSelectedCarrier(null);
        }}
      />
    </div>
  );
}