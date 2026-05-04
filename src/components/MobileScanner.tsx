/**
 * Mobile Scanner Component
 * Optimized for mobile devices with touch-friendly interface and real-time updates
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Camera, 
  CameraOff, 
  Scan, 
  X, 
  Check, 
  AlertCircle,
  Zap,
  Smartphone,
  RefreshCw,
  Volume2,
  VolumeX,
  Flashlight,
  Settings
} from 'lucide-react';
import { scanBarcodeFromCamera, parseBarcodeData, ScanResult, ScanAction, validateScanResult } from '../lib/barcodeScanning';

interface MobileScannerProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (result: ScanResult) => void;
  onScanError?: (error: string) => void;
  expectedAction?: ScanAction;
  expectedData?: any;
  title?: string;
  enableSound?: boolean;
  enableVibration?: boolean;
  enableFlashlight?: boolean;
}

export default function MobileScanner({
  isOpen,
  onClose,
  onScanSuccess,
  onScanError,
  expectedAction,
  expectedData,
  title = 'Mobile Scanner',
  enableSound = true,
  enableVibration = true,
  enableFlashlight = true
}: MobileScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [lastResult, setLastResult] = useState<ScanResult | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [manualInput, setManualInput] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(enableSound);
  const [vibrationEnabled, setVibrationEnabled] = useState(enableVibration);
  const [flashlightOn, setFlashlightOn] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [scanHistory, setScanHistory] = useState<ScanResult[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Play sound effect
  const playSound = useCallback((type: 'success' | 'error' | 'beep') => {
    if (!soundEnabled) return;

    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      switch (type) {
        case 'success':
          oscillator.frequency.value = 800;
          gainNode.gain.value = 0.3;
          break;
        case 'error':
          oscillator.frequency.value = 300;
          gainNode.gain.value = 0.2;
          break;
        case 'beep':
          oscillator.frequency.value = 600;
          gainNode.gain.value = 0.1;
          break;
      }

      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.1);
    } catch (error) {
      // Ignore audio errors
    }
  }, [soundEnabled]);

  // Vibrate device
  const vibrate = useCallback((pattern: number | number[]) => {
    if (!vibrationEnabled || !('vibrate' in navigator)) return;
    
    try {
      navigator.vibrate(pattern);
    } catch (error) {
      // Ignore vibration errors
    }
  }, [vibrationEnabled]);

  // Initialize camera
  const startCamera = useCallback(async () => {
    try {
      const constraints = {
        video: {
          facingMode: cameraFacing,
          width: { ideal: 1280 },
          height: { ideal: 720 },
          torch: flashlightOn && enableFlashlight
        },
        audio: false
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setCameraActive(true);
      }
    } catch (error) {
      console.error('Camera access denied:', error);
      onScanError?.('Camera access denied. Please check permissions and try again.');
      playSound('error');
      vibrate([100, 50, 100]);
    }
  }, [cameraFacing, flashlightOn, enableFlashlight, onScanError, playSound, vibrate]);

  // Stop camera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setIsScanning(false);
    
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
  }, []);

  // Toggle flashlight
  const toggleFlashlight = useCallback(async () => {
    if (!streamRef.current || !enableFlashlight) return;

    try {
      const videoTrack = streamRef.current.getVideoTracks()[0];
      const capabilities = videoTrack.getCapabilities();
      
      if ('torch' in capabilities) {
        const newFlashlightState = !flashlightOn;
        await videoTrack.applyConstraints({
          advanced: [{ torch: newFlashlightState }]
        });
        setFlashlightOn(newFlashlightState);
      }
    } catch (error) {
      console.error('Failed to toggle flashlight:', error);
    }
  }, [flashlightOn, enableFlashlight]);

  // Switch camera
  const switchCamera = useCallback(() => {
    const newFacing = cameraFacing === 'environment' ? 'user' : 'environment';
    setCameraFacing(newFacing);
    stopCamera();
    setTimeout(() => startCamera(), 100);
  }, [cameraFacing, startCamera, stopCamera]);

  // Handle barcode scan
  const handleScan = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !isScanning || isProcessing) return;

    setIsProcessing(true);

    try {
      const result = await scanBarcodeFromCamera(videoRef.current, canvasRef.current);
      
      setLastResult(result);
      
      if (result.success) {
        // Add to history
        setScanHistory(prev => [result, ...prev.slice(0, 9)]);

        // Validate scan result if expected action is specified
        if (expectedAction) {
          const validation = validateScanResult(result, expectedAction, expectedData);
          
          if (validation.isValid) {
            setValidationErrors([]);
            playSound('success');
            vibrate([200]);
            onScanSuccess(result);
            setIsScanning(false);
          } else {
            setValidationErrors(validation.errors);
            playSound('error');
            vibrate([100, 50, 100]);
            onScanError?.(validation.errors.join(', '));
          }
        } else {
          playSound('success');
          vibrate([200]);
          onScanSuccess(result);
          setIsScanning(false);
        }
      } else {
        playSound('error');
        vibrate([100, 50, 100]);
        onScanError?.(result.error || 'Scan failed');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown scan error';
      playSound('error');
      vibrate([100, 50, 100]);
      onScanError?.(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  }, [isScanning, isProcessing, expectedAction, expectedData, onScanSuccess, onScanError, playSound, vibrate]);

  // Toggle scanning mode
  const toggleScanning = useCallback(() => {
    if (isScanning) {
      setIsScanning(false);
      if (scanIntervalRef.current) {
        clearInterval(scanIntervalRef.current);
        scanIntervalRef.current = null;
      }
    } else {
      setIsScanning(true);
      // Auto-scan every 1.5 seconds when active
      scanIntervalRef.current = setInterval(() => {
        if (isScanning) {
          handleScan();
        }
      }, 1500);
    }
  }, [isScanning, handleScan]);

  // Handle manual barcode input
  const handleManualSubmit = useCallback(() => {
    if (!manualInput.trim()) return;

    try {
      const result = parseBarcodeData(manualInput.trim());
      setLastResult(result);
      setScanHistory(prev => [result, ...prev.slice(0, 9)]);
      
      if (result.success) {
        if (expectedAction) {
          const validation = validateScanResult(result, expectedAction, expectedData);
          
          if (validation.isValid) {
            setValidationErrors([]);
            playSound('success');
            vibrate([200]);
            onScanSuccess(result);
            setShowManualInput(false);
            setManualInput('');
          } else {
            setValidationErrors(validation.errors);
            playSound('error');
            vibrate([100, 50, 100]);
            onScanError?.(validation.errors.join(', '));
          }
        } else {
          playSound('success');
          vibrate([200]);
          onScanSuccess(result);
          setShowManualInput(false);
          setManualInput('');
        }
      } else {
        playSound('error');
        vibrate([100, 50, 100]);
        onScanError?.(result.error || 'Invalid barcode format');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Invalid barcode format';
      playSound('error');
      vibrate([100, 50, 100]);
      onScanError?.(errorMessage);
    }
  }, [manualInput, expectedAction, expectedData, onScanSuccess, onScanError, playSound, vibrate]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Start camera when dialog opens
  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
    }
  }, [isOpen, startCamera, stopCamera]);

  // Cleanup scan interval
  useEffect(() => {
    return () => {
      if (scanIntervalRef.current) {
        clearInterval(scanIntervalRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black z-50 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-black bg-opacity-50">
        <button
          onClick={onClose}
          className="p-2 text-white hover:bg-white hover:bg-opacity-20 rounded-full transition-colors"
        >
          <X className="w-6 h-6" />
        </button>
        <h2 className="text-white font-semibold">{title}</h2>
        <button
          onClick={() => setShowManualInput(!showManualInput)}
          className="p-2 text-white hover:bg-white hover:bg-opacity-20 rounded-full transition-colors"
        >
          <Settings className="w-6 h-6" />
        </button>
      </div>

      {/* Camera View */}
      <div className="flex-1 relative bg-black">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover"
        />
        
        {/* Scanning overlay */}
        {isScanning && (
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
              <div className="w-64 h-64 border-2 border-green-500 rounded-lg">
                <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-green-500 rounded-tl-lg"></div>
                <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-green-500 rounded-tr-lg"></div>
                <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-green-500 rounded-bl-lg"></div>
                <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-green-500 rounded-br-lg"></div>
                
                {/* Scanning line animation */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-green-500 animate-pulse"></div>
              </div>
            </div>
          </div>
        )}

        {/* Processing indicator */}
        {isProcessing && (
          <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-black bg-opacity-50 px-3 py-2 rounded-full">
            <div className="flex items-center space-x-2 text-white">
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span className="text-sm">Processing...</span>
            </div>
          </div>
        )}

        {/* Camera status */}
        {!cameraActive && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-900 bg-opacity-75">
            <div className="text-center text-white">
              <CameraOff className="w-12 h-12 mx-auto mb-2" />
              <p>Camera not available</p>
            </div>
          </div>
        )}

        {/* Canvas for image processing */}
        <canvas ref={canvasRef} className="hidden" width="1280" height="720" />
      </div>

      {/* Controls */}
      <div className="bg-black bg-opacity-50 p-4">
        {/* Main controls */}
        <div className="flex items-center justify-center space-x-4 mb-4">
          <button
            onClick={switchCamera}
            className="p-3 bg-white bg-opacity-20 text-white rounded-full hover:bg-opacity-30 transition-colors"
          >
            <RefreshCw className="w-6 h-6" />
          </button>

          <button
            onClick={toggleScanning}
            disabled={!cameraActive}
            className={`p-4 rounded-full transition-colors ${
              isScanning 
                ? 'bg-red-500 text-white hover:bg-red-600' 
                : 'bg-green-500 text-white hover:bg-green-600'
            } ${!cameraActive ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {isScanning ? (
              <X className="w-8 h-8" />
            ) : (
              <Scan className="w-8 h-8" />
            )}
          </button>

          {enableFlashlight && (
            <button
              onClick={toggleFlashlight}
              disabled={!cameraActive}
              className={`p-3 bg-white bg-opacity-20 text-white rounded-full hover:bg-opacity-30 transition-colors ${
                !cameraActive ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              <Flashlight className={`w-6 h-6 ${flashlightOn ? 'text-yellow-400' : ''}`} />
            </button>
          )}
        </div>

        {/* Secondary controls */}
        <div className="flex items-center justify-center space-x-4">
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-2 bg-white bg-opacity-20 text-white rounded-full hover:bg-opacity-30 transition-colors"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setVibrationEnabled(!vibrationEnabled)}
            className="p-2 bg-white bg-opacity-20 text-white rounded-full hover:bg-opacity-30 transition-colors"
          >
            <Smartphone className="w-4 h-4" />
          </button>

          <button
            onClick={() => setShowManualInput(!showManualInput)}
            className="p-2 bg-white bg-opacity-20 text-white rounded-full hover:bg-opacity-30 transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Manual Input Modal */}
      {showManualInput && (
        <div className="absolute inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-sm">
            <h3 className="font-semibold mb-4">Manual Input</h3>
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleManualSubmit()}
              placeholder="Enter barcode manually..."
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4"
              autoFocus
            />
            <div className="flex space-x-2">
              <button
                onClick={handleManualSubmit}
                className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                Submit
              </button>
              <button
                onClick={() => {
                  setShowManualInput(false);
                  setManualInput('');
                }}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scan History */}
      {scanHistory.length > 0 && (
        <div className="absolute top-20 right-4 bg-black bg-opacity-50 rounded-lg p-2 max-w-xs">
          <h4 className="text-white text-sm font-medium mb-2">Recent Scans</h4>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {scanHistory.map((result, index) => (
              <div key={index} className="text-white text-xs p-1 bg-white bg-opacity-10 rounded">
                <div className="font-medium">{result.data?.type}</div>
                <div className="text-gray-300 truncate">{result.data?.value}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Validation Errors */}
      {validationErrors.length > 0 && (
        <div className="absolute bottom-20 left-4 right-4 bg-red-500 text-white p-3 rounded-lg">
          <h4 className="font-medium mb-1">Validation Issues:</h4>
          <ul className="text-sm space-y-1">
            {validationErrors.map((error, index) => (
              <li key={index}>• {error}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Instructions */}
      <div className="absolute top-20 left-4 bg-black bg-opacity-50 text-white p-3 rounded-lg max-w-xs">
        <h4 className="font-medium mb-2">Scanning Tips:</h4>
        <ul className="text-sm space-y-1">
          <li>• Position barcode within frame</li>
          <li>• Ensure good lighting</li>
          <li>• Hold steady until scan completes</li>
          {expectedAction && (
            <li>• Expected: {expectedAction.replace('_', ' ')}</li>
          )}
        </ul>
      </div>
    </div>
  );
}
