import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { 
  TrendingUp, 
  DollarSign, 
  Calculator, 
  FileText, 
  Mail, 
  Calendar,
  BarChart3,
  PieChart,
  Target,
  AlertCircle,
  CheckCircle,
  Settings,
  Download,
  Eye
} from 'lucide-react';

interface CostCalculation {
  method: 'fifo' | 'lifo' | 'weighted';
  autoUpdate: boolean;
  includeShipping: boolean;
  includeTax: boolean;
}

interface ProfitAnalysis {
  autoCalculate: boolean;
  reportFrequency: 'daily' | 'weekly' | 'monthly';
  emailReports: boolean;
  alertThreshold: number;
}

interface FinancialReport {
  type: 'profit_loss' | 'inventory_value' | 'cost_analysis';
  schedule: string;
  recipients: string[];
  format: 'pdf' | 'excel' | 'csv';
}

export default function FinancialAutomation() {
  const [costCalculation, setCostCalculation] = useState<CostCalculation>({
    method: 'fifo',
    autoUpdate: true,
    includeShipping: true,
    includeTax: false
  });

  const [profitAnalysis, setProfitAnalysis] = useState<ProfitAnalysis>({
    autoCalculate: true,
    reportFrequency: 'monthly',
    emailReports: true,
    alertThreshold: 15
  });

  const [reports, setReports] = useState<FinancialReport[]>([
    {
      type: 'profit_loss',
      schedule: '0 9 1 * *',
      recipients: ['manager@company.com'],
      format: 'pdf'
    },
    {
      type: 'inventory_value',
      schedule: '0 10 1 * *',
      recipients: ['finance@company.com'],
      format: 'excel'
    }
  ]);

  return (
    <div className="space-y-6">
      {/* Cost Calculation */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Calculator className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Tự động tính Giá vốn</h3>
              <p className="text-sm text-gray-500">Tính giá vốn theo lô nhập tự động</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Method Selection */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-gray-900">Phương pháp tính giá</label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { 
                  id: 'fifo', 
                  name: 'FIFO (Nhập trước)', 
                  desc: 'Hàng nhập trước xuất trước',
                  icon: TrendingUp
                },
                { 
                  id: 'lifo', 
                  name: 'LIFO (Nhập sau)', 
                  desc: 'Hàng nhập sau xuất trước',
                  icon: BarChart3
                },
                { 
                  id: 'weighted', 
                  name: 'Trung bình', 
                  desc: 'Giá vốn trung bình',
                  icon: PieChart
                }
              ].map((method) => {
                const Icon = method.icon;
                return (
                  <button
                    key={method.id}
                    onClick={() => setCostCalculation(prev => ({ ...prev, method: method.id as any }))}
                    className={cn(
                      "p-4 border-2 rounded-lg text-left transition-all",
                      costCalculation.method === method.id
                        ? "border-blue-500 bg-blue-50"
                        : "border-gray-200 hover:border-gray-300"
                    )}
                  >
                    <Icon className={cn(
                      "w-6 h-6 mb-2",
                      costCalculation.method === method.id ? "text-blue-600" : "text-gray-400"
                    )} />
                    <h4 className="font-medium text-gray-900">{method.name}</h4>
                    <p className="text-sm text-gray-500 mt-1">{method.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cost Components */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-gray-900">Thành phần giá vốn</h4>
            
            <div className="space-y-3">
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input
                  type="checkbox"
                  checked={costCalculation.includeShipping}
                  onChange={(e) => setCostCalculation(prev => ({ ...prev, includeShipping: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 rounded border-gray-300"
                />
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <DollarSign className="w-4 h-4 text-gray-400" />
                    <span className="text-sm font-medium text-gray-900">Bao gồm phí vận chuyển</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Cộng phí vận chuyển vào giá vốn</p>
                </div>
              </label>

              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input
                  type="checkbox"
                  checked={costCalculation.includeTax}
                  onChange={(e) => setCostCalculation(prev => ({ ...prev, includeTax: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 rounded border-gray-300"
                />
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <FileText className="w-4 h-4 text-gray-400" />
                    <span className="text-sm font-medium text-gray-900">Bao gồm thuế</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Cộng thuế vào giá vốn</p>
                </div>
              </label>

              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input
                  type="checkbox"
                  checked={costCalculation.autoUpdate}
                  onChange={(e) => setCostCalculation(prev => ({ ...prev, autoUpdate: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 rounded border-gray-300"
                />
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <Target className="w-4 h-4 text-gray-400" />
                    <span className="text-sm font-medium text-gray-900">Cập nhật tự động</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Tự động cập nhật khi có nhập/xuất kho</p>
                </div>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Profit Analysis */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-green-50 rounded-lg">
              <TrendingUp className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Phân tích Lợi nhuận</h3>
              <p className="text-sm text-gray-500">Tự động cập nhật biên lợi nhuận</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Analysis Settings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-gray-900">Cài đặt phân tích</h4>
              
              <div className="space-y-3">
                <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                  <input
                    type="checkbox"
                    checked={profitAnalysis.autoCalculate}
                    onChange={(e) => setProfitAnalysis(prev => ({ ...prev, autoCalculate: e.target.checked }))}
                    className="w-4 h-4 text-blue-600 rounded border-gray-300"
                  />
                  <div className="flex-1">
                    <span className="text-sm font-medium text-gray-900">Tính tự động</span>
                    <p className="text-xs text-gray-500 mt-1">Tính lợi nhuận khi xuất hàng</p>
                  </div>
                </label>

                <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                  <input
                    type="checkbox"
                    checked={profitAnalysis.emailReports}
                    onChange={(e) => setProfitAnalysis(prev => ({ ...prev, emailReports: e.target.checked }))}
                    className="w-4 h-4 text-blue-600 rounded border-gray-300"
                  />
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <Mail className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium text-gray-900">Gửi email báo cáo</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">Tự động gửi báo cáo định kỳ</p>
                  </div>
                </label>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="text-sm font-medium text-gray-900">Tần suất báo cáo</h4>
              
              <div className="space-y-2">
                {[
                  { id: 'daily', name: 'Hàng ngày', desc: 'Báo cáo cuối ngày' },
                  { id: 'weekly', name: 'Hàng tuần', desc: 'Báo cáo cuối tuần' },
                  { id: 'monthly', name: 'Hàng tháng', desc: 'Báo cáo cuối tháng' }
                ].map((frequency) => (
                  <button
                    key={frequency.id}
                    onClick={() => setProfitAnalysis(prev => ({ ...prev, reportFrequency: frequency.id as any }))}
                    className={cn(
                      "w-full p-3 border rounded-lg text-left transition-all",
                      profitAnalysis.reportFrequency === frequency.id
                        ? "border-green-500 bg-green-50"
                        : "border-gray-200 hover:border-gray-300"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-gray-900">{frequency.name}</span>
                      {profitAnalysis.reportFrequency === frequency.id && (
                        <CheckCircle className="w-4 h-4 text-green-600" />
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{frequency.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Alert Threshold */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-900">Ngưỡng cảnh báo lợi nhuận</label>
            <div className="flex items-center space-x-3">
              <div className="flex-1">
                <div className="relative">
                  <input
                    type="number"
                    value={profitAnalysis.alertThreshold}
                    onChange={(e) => setProfitAnalysis(prev => ({ ...prev, alertThreshold: Number(e.target.value) }))}
                    className="w-full px-3 py-2 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  />
                  <span className="absolute right-3 top-2 text-gray-500">%</span>
                </div>
              </div>
              <AlertCircle className="w-4 h-4 text-orange-500" />
              <span className="text-sm text-gray-600">Cảnh báo nếu lợi nhuận dưới ngưỡng</span>
            </div>
          </div>
        </div>
      </div>

      {/* Financial Reports */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-purple-50 rounded-lg">
                <FileText className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Báo cáo Tài chính</h3>
                <p className="text-sm text-gray-500">Báo cáo định kỳ tự động</p>
              </div>
            </div>
            <button className="flex items-center space-x-2 px-3 py-2 bg-purple-50 text-purple-700 rounded-lg hover:bg-purple-100 transition-colors">
              <Settings className="w-4 h-4" />
              <span className="text-sm font-medium">Cài đặt</span>
            </button>
          </div>
        </div>

        <div className="p-6">
          <div className="space-y-4">
            {reports.map((report, index) => (
              <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-4">
                  <div className="p-2 bg-white rounded-lg">
                    <FileText className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900">
                      {report.type === 'profit_loss' ? 'Báo cáo Lãi/Lỗ' : 
                       report.type === 'inventory_value' ? 'Giá trị Tồn kho' : 'Phân tích Chi phí'}
                    </h4>
                    <div className="flex items-center space-x-4 mt-1">
                      <span className="text-xs text-gray-500 flex items-center space-x-1">
                        <Calendar className="w-3 h-3" />
                        <span>{report.schedule}</span>
                      </span>
                      <span className="text-xs text-gray-500 flex items-center space-x-1">
                        <Mail className="w-3 h-3" />
                        <span>{report.recipients.length} người nhận</span>
                      </span>
                      <span className="text-xs text-gray-500 flex items-center space-x-1">
                        <Download className="w-3 h-3" />
                        <span>{report.format.toUpperCase()}</span>
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  <button className="p-2 text-gray-400 hover:text-gray-600">
                    <Eye className="w-4 h-4" />
                  </button>
                  <button className="p-2 text-gray-400 hover:text-gray-600">
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button className="mt-4 w-full p-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 hover:border-gray-400 hover:text-gray-600 transition-colors">
            <div className="flex items-center justify-center space-x-2">
              <FileText className="w-4 h-4" />
              <span className="text-sm font-medium">Thêm báo cáo mới</span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
