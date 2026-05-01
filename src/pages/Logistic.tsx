import { Truck, Container, FileBadge, AlertTriangle } from 'lucide-react';
import { useLang } from '../contexts/LangContext';

export default function Logistic() {
  const { t } = useLang();

  return (
    <div className="p-4 md:p-6 space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight inline-flex items-center gap-2"><Truck className="h-6 w-6 text-primary" /> {t('nav.logistics')}</h1>
        <p className="text-sm text-muted-foreground">
          {t('logistic.subtitle')}
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card title={t('logistic.containers')} icon={Container} value="0" tone="primary" />
        <Card title={t('logistic.bills')} icon={FileBadge} value="0" tone="primary" />
        <Card title={t('logistic.freeTimeAlert')} icon={AlertTriangle} value="0" tone="warning" />
      </div>

      <div className="bg-card border border-border rounded-lg p-5">
        <h2 className="font-semibold mb-2">{t('logistic.rateTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('logistic.rateDesc')}</p>
      </div>
    </div>
  );
}

function Card({ title, value, icon: Icon, tone }: { title: string; value: string; icon: any; tone: 'primary' | 'warning' }) {
  const cls = tone === 'warning' ? 'text-warning bg-warning/10' : 'text-primary bg-primary/10';
  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-muted-foreground">{title}</span>
        <span className={`h-8 w-8 rounded-md inline-flex items-center justify-center ${cls}`}><Icon className="h-4 w-4" /></span>
      </div>
      <div className="text-2xl font-bold tabular">{value}</div>
    </div>
  );
}
