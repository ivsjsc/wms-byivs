import React from 'react';
import { cn } from '@/lib/utils';
import { CheckCircle, AlertCircle, Clock, Zap, Activity, Settings } from 'lucide-react';

interface AutomationTask {
  id: string;
  name: string;
  status: 'completed' | 'running' | 'pending' | 'error';
  progress?: number;
  lastRun?: string;
  nextRun?: string;
}

interface AutomationStatusProps {
  tasks: AutomationTask[];
  className?: string;
}

export default function AutomationStatus({ tasks, className }: AutomationStatusProps) {
  const getStatusIcon = (status: AutomationTask['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'running':
        return <Activity className="w-4 h-4 text-blue-500 animate-pulse" />;
      case 'pending':
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  const getStatusColor = (status: AutomationTask['status']) => {
    switch (status) {
      case 'completed':
        return 'bg-green-50 text-green-700 border-green-200';
      case 'running':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'pending':
        return 'bg-yellow-50 text-yellow-700 border-yellow-200';
      case 'error':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  const getStatusText = (status: AutomationTask['status']) => {
    switch (status) {
      case 'completed':
        return 'Hoàn thành';
      case 'running':
        return 'Đang chạy';
      case 'pending':
        return 'Chờ xử lý';
      case 'error':
        return 'Lỗi';
      default:
        return 'Không xác định';
    }
  };

  return (
    <div className={cn("bg-white rounded-lg shadow-sm border border-gray-200", className)}>
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Zap className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-semibold text-gray-900">Trạng thái Tự động hóa</h3>
          </div>
          <button className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-md transition-colors">
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-6 space-y-4">
        {tasks.map((task) => (
          <div key={task.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-3">
              {getStatusIcon(task.status)}
              <div>
                <h4 className="text-sm font-medium text-gray-900">{task.name}</h4>
                <div className="flex items-center space-x-4 mt-1">
                  <span className={cn(
                    "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border",
                    getStatusColor(task.status)
                  )}>
                    {getStatusText(task.status)}
                  </span>
                  {task.lastRun && (
                    <span className="text-xs text-gray-500">
                      Lần chạy: {task.lastRun}
                    </span>
                  )}
                  {task.nextRun && (
                    <span className="text-xs text-gray-500">
                      Tới: {task.nextRun}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {task.status === 'running' && task.progress !== undefined && (
              <div className="flex items-center space-x-2">
                <div className="w-24 bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${task.progress}%` }}
                  />
                </div>
                <span className="text-xs text-gray-600">{task.progress}%</span>
              </div>
            )}
          </div>
        ))}

        {tasks.length === 0 && (
          <div className="text-center py-8">
            <Activity className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-500 text-sm">Không có tác vụ tự động nào đang chạy</p>
          </div>
        )}
      </div>
    </div>
  );
}
