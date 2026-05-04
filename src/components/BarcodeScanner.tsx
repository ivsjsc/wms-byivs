/**
 * Barcode Scanner Component
 * Provides camera-based barcode and QR code scanning functionality
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Camera, CameraOff, Scan, X, Check, AlertCircle } from 'lucide-react';
import { scanBarcodeFromCamera, parseBarcodeData, ScanResult, ScanAction, validateScanResult } from '../lib/barcodeScanning';

interface BarcodeScannerProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (result: ScanResult) => void;
  onScanError?: (error: string) => void;
  expectedAction?: ScanAction;
  expectedData?: any;
  title?: string;
  showInstructions?: boolean;
}

export default function BarcodeScanner({
  isOpen,
  onClose,
  onScanSuccess,
  onScanError,
  expectedAction,
  expectedData,
  title = 'Barcode Scanner',
  showInstructions = true
}: BarcodeScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [lastResult, setLastResult] = useState<ScanResult | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [manualInput, setManualInput] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Initialize camera
  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment', // Use back camera on mobile
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setCameraActive(true);
      }
    } catch (error) {
      console.error('Camera access denied:', error);
      onScanError?.('Camera access denied. Please check permissions and try again.');
    }
  }, [onScanError]);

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
  }, []);

  // Handle barcode scan
  const handleScan = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !isScanning) return;

    try {
      const result = await scanBarcodeFromCamera(videoRef.current, canvasRef.current);
      
      setLastResult(result);
      
      if (result.success) {
        // Validate scan result if expected action is specified
        if (expectedAction) {
          const validation = validateScanResult(result, expectedAction, expectedData);
          
          if (validation.isValid) {
            setValidationErrors([]);
            onScanSuccess(result);
            setIsScanning(false);
          } else {
            setValidationErrors(validation.errors);
            onScanError?.(validation.errors.join(', '));
          }
        } else {
          onScanSuccess(result);
          setIsScanning(false);
        }
      } else {
        onScanError?.(result.error || 'Scan failed');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown scan error';
      onScanError?.(errorMessage);
    }
  }, [isScanning, expectedAction, expectedData, onScanSuccess, onScanError]);

  // Handle manual barcode input
  const handleManualSubmit = useCallback(() => {
    if (!manualInput.trim()) return;

    try {
      const result = parseBarcodeData(manualInput.trim());
      setLastResult(result);
      
      if (result.success) {
        if (expectedAction) {
          const validation = validateScanResult(result, expectedAction, expectedData);
          
          if (validation.isValid) {
            setValidationErrors([]);
            onScanSuccess(result);
            setShowManualInput(false);
            setManualInput('');
          } else {
            setValidationErrors(validation.errors);
            onScanError?.(validation.errors.join(', '));
          }
        } else {
          onScanSuccess(result);
          setShowManualInput(false);
          setManualInput('');
        }
      } else {
        onScanError?.(result.error || 'Invalid barcode format');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Invalid barcode format';
      onScanError?.(errorMessage);
    }
  }, [manualInput, expectedAction, expectedData, onScanSuccess, onScanError]);

  // Toggle scanning mode
  const toggleScanning = useCallback(() => {
    if (isScanning) {
      setIsScanning(false);
    } else {
      setIsScanning(true);
      // Auto-scan every 2 seconds when active
      const interval = setInterval(() => {
        if (isScanning) {
          handleScan();
        } else {
          clearInterval(interval);
        }
      }, 2000);
    }
  }, [isScanning, handleScan]);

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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Camera View */}
        <div className="relative bg-black aspect-video">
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
        <div className="p-4 border-b">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <button
                onClick={cameraActive ? stopCamera : startCamera}
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors ${
                  cameraActive 
                    ? 'bg-red-500 text-white hover:bg-red-600' 
                    : 'bg-blue-500 text-white hover:bg-blue-600'
                }`}
              >
                {cameraActive ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
                <span>{cameraActive ? 'Stop Camera' : 'Start Camera'}</span>
              </button>

              {cameraActive && (
                <button
                  onClick={toggleScanning}
                  className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors ${
                    isScanning 
                      ? 'bg-orange-500 text-white hover:bg-orange-600' 
                      : 'bg-green-500 text-white hover:bg-green-600'
                  }`}
                >
                  <Scan className="w-4 h-4" />
                  <span>{isScanning ? 'Stop Scanning' : 'Start Scanning'}</span>
                </button>
              )}
            </div>

            <button
              onClick={() => setShowManualInput(!showManualInput)}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Manual Input
            </button>
          </div>

          {/* Manual Input */}
          {showManualInput && (
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleManualSubmit()}
                placeholder="Enter barcode manually..."
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={handleManualSubmit}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                Submit
              </button>
            </div>
          )}
        </div>

        {/* Instructions */}
        {showInstructions && (
          <div className="p-4 bg-blue-50 border-b">
            <h3 className="font-semibold text-blue-900 mb-2">Scanning Instructions:</h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Position the barcode within the green frame</li>
              <li>• Ensure good lighting and avoid glare</li>
              <li>• Hold steady until the scan completes</li>
              <li>• For QR codes, ensure the entire code is visible</li>
              {expectedAction && (
                <li>• Expected scan type: {expectedAction.replace('_', ' ')}</li>
              )}
            </ul>
          </div>
        )}

        {/* Last Result */}
        {lastResult && (
          <div className="p-4 border-b">
            <h3 className="font-semibold mb-2">Last Scan Result:</h3>
            <div className={`p-3 rounded-lg ${
              lastResult.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
            }`}>
              <div className="flex items-start space-x-2">
                {lastResult.success ? (
                  <Check className="w-5 h-5 text-green-600 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
                )}
                <div className="flex-1">
                  <p className="text-sm font-medium">
                    {lastResult.success ? 'Scan Successful' : 'Scan Failed'}
                  </p>
                  {lastResult.success && lastResult.data && (
                    <div className="mt-1 text-xs text-gray-600">
                      <p>Type: {lastResult.data.type}</p>
                      <p>Value: {lastResult.data.value}</p>
                      <p>Format: {lastResult.data.format}</p>
                    </div>
                  )}
                  {!lastResult.success && (
                    <p className="mt-1 text-xs text-red-600">{lastResult.error}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Validation Errors */}
        {validationErrors.length > 0 && (
          <div className="p-4 bg-yellow-50 border-b">
            <h3 className="font-semibold text-yellow-900 mb-2">Validation Issues:</h3>
            <ul className="text-sm text-yellow-800 space-y-1">
              {validationErrors.map((error, index) => (
                <li key={index}>• {error}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Footer */}
        <div className="p-4 flex justify-end space-x-2">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
