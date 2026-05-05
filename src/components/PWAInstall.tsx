import React, { useState, useEffect } from 'react';
import { X, Download, Smartphone, Monitor } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export default function PWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstall, setShowInstall] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    // Check if already installed
    const checkInstalled = () => {
      const isInStandaloneMode = 
        window.matchMedia('(display-mode: standalone)').matches ||
        ('standalone' in window.navigator && (window.navigator as any).standalone) ||
        document.referrer.includes('android-app://');
      
      setIsStandalone(isInStandaloneMode);
      setIsInstalled(isInStandaloneMode);

      // Check if iOS
      const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent);
      setIsIOS(isIOSDevice);
    };

    checkInstalled();

    // Listen for beforeinstallprompt
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowInstall(true);
    };

    // Listen for app installed
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setShowInstall(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      
      if (outcome === 'accepted') {
        setShowInstall(false);
        setDeferredPrompt(null);
      }
    } catch (error) {
      console.error('PWA install failed:', error);
    }
  };

  const handleDismiss = () => {
    setShowInstall(false);
    // Don't show again for this session
    sessionStorage.setItem('pwa-install-dismissed', 'true');
  };

  useEffect(() => {
    // Check if user has dismissed in this session
    const dismissed = sessionStorage.getItem('pwa-install-dismissed');
    if (dismissed === 'true') {
      setShowInstall(false);
    }
    
    // Debug log
    console.log('PWA Debug:', {
      deferredPrompt: !!deferredPrompt,
      showInstall,
      isInstalled,
      isStandalone,
      dismissed
    });
  }, [showInstall, deferredPrompt, isInstalled, isStandalone]);

  // Don't show if already installed or in standalone mode
  if (isInstalled || isStandalone || !showInstall) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-sm">
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-4 mb-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Download className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Cài đặt WMS</h3>
              <p className="text-sm text-gray-600">Trải nghiệm tốt hơn với ứng dụng</p>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="flex items-center space-x-2 text-sm text-gray-600">
            <Smartphone className="w-4 h-4" />
            <span>Truy cập nhanh từ màn hình chính</span>
          </div>
          <div className="flex items-center space-x-2 text-sm text-gray-600">
            <Monitor className="w-4 h-4" />
            <span>Làm việc offline khi cần</span>
          </div>
        </div>

        <div className="mt-4 flex space-x-2">
          {isIOS ? (
            <div className="flex-1">
              <p className="text-xs text-gray-500 mb-2">
                Để cài đặt trên iOS:
              </p>
              <ol className="text-xs text-gray-600 space-y-1">
                <li>1. Nhấn icon Share</li>
                <li>2. Chọn "Thêm vào Màn hình chính"</li>
                <li>3. Nhấn "Thêm" để xác nhận</li>
              </ol>
            </div>
          ) : (
            <button
              onClick={handleInstall}
              className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
            >
              Cài đặt ngay
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
