import React from 'react';
import { Shield, CheckCircle, AlertTriangle, ExternalLink } from 'lucide-react';

interface ReauthStepProps {
  onReauth: () => void;
  isReauthenticated: boolean;
  reauthEmail?: string;
}

export const ReauthStep: React.FC<ReauthStepProps> = ({
  onReauth,
  isReauthenticated,
  reauthEmail,
}) => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center">
        <Shield className="text-blue-600 mr-3" size={24} />
        <h3 className="text-lg font-medium text-gray-900">Re-authenticate with Google</h3>
      </div>

      {/* Explanation */}
      <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
        <div className="flex items-start">
          <Shield className="text-blue-600 mr-3 mt-0.5" size={20} />
          <div>
            <h4 className="text-sm font-medium text-blue-800">
              Security Verification Required
            </h4>
            <p className="text-sm text-blue-700 mt-1">
              For security, please re-authenticate with your Google account to proceed with the deletion. 
              This ensures that only authorized users can perform destructive actions.
            </p>
          </div>
        </div>
      </div>

      {/* Re-authentication Status */}
      {!isReauthenticated ? (
        <div className="space-y-4">
          {/* Google Button */}
          <div className="flex justify-center">
            <button
              onClick={onReauth}
              className="flex items-center px-6 py-3 bg-white border border-gray-300 rounded-md hover:bg-gray-50 hover:border-gray-400 transition-all duration-200 shadow-sm hover:shadow-md"
            >
              <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              <span className="text-gray-700 font-medium">Re-authenticate with Google</span>
              <ExternalLink size={16} className="ml-2 text-gray-500" />
            </button>
          </div>

          {/* Security Information */}
          <div className="bg-gray-50 border border-gray-200 rounded-md p-4">
            <h4 className="text-sm font-medium text-gray-900 mb-3">What to Expect:</h4>
            <ul className="text-sm text-gray-600 space-y-2">
              <li className="flex items-start">
                <span className="text-blue-600 mr-2">•</span>
                A secure Google authentication window will open
              </li>
              <li className="flex items-start">
                <span className="text-blue-600 mr-2">•</span>
                You'll need to sign in with your Google account
              </li>
              <li className="flex items-start">
                <span className="text-blue-600 mr-2">•</span>
                Your email must be verified and match an admin account
              </li>
              <li className="flex items-start">
                <span className="text-blue-600 mr-2">•</span>
                The verification is valid for 5 minutes
              </li>
            </ul>
          </div>

          {/* Privacy Note */}
          <div className="text-xs text-gray-500 text-center">
            <p>
              We only verify your identity with Google. No additional permissions are requested 
              and your password is never shared with our service.
            </p>
          </div>
        </div>
      ) : (
        /* Success State */
        <div className="space-y-4">
          <div className="bg-green-50 border border-green-200 rounded-md p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                  <CheckCircle size={20} className="text-green-600" />
                </div>
              </div>
              <div className="ml-3">
                <h4 className="text-sm font-medium text-green-800">
                  Successfully Authenticated
                </h4>
                <div className="mt-1 text-sm text-green-700">
                  <p>Authenticated as: <span className="font-medium">{reauthEmail}</span></p>
                  <p className="flex items-center mt-1">
                    Email verified: <CheckCircle size={14} className="ml-1 text-green-600" />
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Authentication Details */}
          <div className="bg-gray-50 border border-gray-200 rounded-md p-4">
            <h4 className="text-sm font-medium text-gray-900 mb-3">Authentication Details</h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Status:</span>
                <span className="text-green-600 font-medium">Verified</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Email:</span>
                <span className="text-gray-900">{reauthEmail}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Method:</span>
                <span className="text-gray-900">Google OAuth 2.0</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Expires:</span>
                <span className="text-gray-900">5 minutes</span>
              </div>
            </div>
          </div>

          {/* Next Steps */}
          <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
            <div className="flex items-start">
              <AlertTriangle className="text-blue-600 mr-2 mt-0.5" size={16} />
              <div>
                <h4 className="text-sm font-medium text-blue-800">Ready to Proceed</h4>
                <p className="text-sm text-blue-700 mt-1">
                  Your identity has been verified. You can now proceed to the final step 
                  to choose the deletion method and start the process.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Security Badge */}
      <div className="flex justify-center">
        <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
          <Shield size={12} className="mr-1" />
          Secured by Google OAuth 2.0
        </div>
      </div>
    </div>
  );
};
