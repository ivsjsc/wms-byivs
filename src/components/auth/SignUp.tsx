import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { 
  Eye, 
  EyeOff, 
  Mail, 
  Lock, 
  User, 
  Building,
  CheckCircle,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { 
  createUserWithEmailAndPassword, 
  sendEmailVerification,
  updateProfile
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { auth, functions } from '../../lib/firebase';
import { ensureSessionMemberships } from '../../lib/sessionBootstrap';

interface SignUpForm {
  email: string;
  password: string;
  confirmPassword: string;
  displayName: string;
  organization: string;
  agreeTerms: boolean;
}

interface FormErrors {
  email?: string;
  password?: string;
  confirmPassword?: string;
  displayName?: string;
  agreeTerms?: string;
  general?: string;
}

export default function SignUp() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  
  const [formData, setFormData] = useState<SignUpForm>({
    email: '',
    password: '',
    confirmPassword: '',
    displayName: '',
    organization: '',
    agreeTerms: false
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Set<string>>(new Set());

  // Password validation
  const validatePassword = (password: string): { isValid: boolean; strength: number; errors: string[] } => {
    const errors: string[] = [];
    let strength = 0;

    if (password.length < 8) {
      errors.push('Tối thiểu 8 ký tự');
    } else {
      strength += 1;
    }

    if (!/[A-Z]/.test(password)) {
      errors.push('Ít nhất 1 chữ hoa');
    } else {
      strength += 1;
    }

    if (!/[a-z]/.test(password)) {
      errors.push('Ít nhất 1 chữ thường');
    } else {
      strength += 1;
    }

    if (!/\d/.test(password)) {
      errors.push('Ít nhất 1 chữ số');
    } else {
      strength += 1;
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('Ít nhất 1 ký tự đặc biệt');
    } else {
      strength += 1;
    }

    return {
      isValid: errors.length === 0,
      strength,
      errors
    };
  };

  // Email validation
  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  // Form validation
  const validateForm = (): FormErrors => {
    const newErrors: FormErrors = {};

    // Email validation
    if (!formData.email.trim()) {
      newErrors.email = 'Email là bắt buộc';
    } else if (!validateEmail(formData.email)) {
      newErrors.email = 'Email không hợp lệ';
    }

    // Password validation
    const passwordValidation = validatePassword(formData.password);
    if (!formData.password) {
      newErrors.password = 'Mật khẩu là bắt buộc';
    } else if (!passwordValidation.isValid) {
      newErrors.password = 'Mật khẩu không đủ mạnh';
    }

    // Confirm password validation
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Xác nhận mật khẩu là bắt buộc';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Mật khẩu không khớp';
    }

    // Display name validation
    if (!formData.displayName.trim()) {
      newErrors.displayName = 'Tên hiển thị là bắt buộc';
    } else if (formData.displayName.trim().length < 2) {
      newErrors.displayName = 'Tên hiển thị tối thiểu 2 ký tự';
    }

    // Terms validation
    if (!formData.agreeTerms) {
      newErrors.agreeTerms = 'Bạn phải đồng ý điều khoản sử dụng';
    }

    return newErrors;
  };

  // Handle input change
  const handleInputChange = (field: keyof SignUpForm, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Clear error for this field when user starts typing
    if (touched.has(field)) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  // Handle input blur
  const handleInputBlur = (field: keyof SignUpForm) => {
    setTouched(prev => new Set(prev).add(field));
    
    // Validate this specific field
    const fieldErrors = validateField(field);
    setErrors(prev => ({ ...prev, ...fieldErrors }));
  };

  // Validate individual field
  const validateField = (field: keyof SignUpForm): Partial<FormErrors> => {
    const fieldErrors: Partial<FormErrors> = {};

    switch (field) {
      case 'email':
        if (!formData.email.trim()) {
          fieldErrors.email = 'Email là bắt buộc';
        } else if (!validateEmail(formData.email)) {
          fieldErrors.email = 'Email không hợp lệ';
        }
        break;

      case 'password':
        const passwordValidation = validatePassword(formData.password);
        if (!formData.password) {
          fieldErrors.password = 'Mật khẩu là bắt buộc';
        } else if (!passwordValidation.isValid) {
          fieldErrors.password = 'Mật khẩu không đủ mạnh';
        }
        break;

      case 'confirmPassword':
        if (!formData.confirmPassword) {
          fieldErrors.confirmPassword = 'Xác nhận mật khẩu là bắt buộc';
        } else if (formData.password !== formData.confirmPassword) {
          fieldErrors.confirmPassword = 'Mật khẩu không khớp';
        }
        break;

      case 'displayName':
        if (!formData.displayName.trim()) {
          fieldErrors.displayName = 'Tên hiển thị là bắt buộc';
        } else if (formData.displayName.trim().length < 2) {
          fieldErrors.displayName = 'Tên hiển thị tối thiểu 2 ký tự';
        }
        break;

      case 'agreeTerms':
        if (!formData.agreeTerms) {
          fieldErrors.agreeTerms = 'Bạn phải đồng ý điều khoản sử dụng';
        }
        break;
    }

    return fieldErrors;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate all fields
    const formErrors = validateForm();
    setErrors(formErrors);
    
    if (Object.keys(formErrors).length > 0) {
      return;
    }

    setIsLoading(true);
    setErrors({});

    try {
      // Create user with Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(
        auth, 
        formData.email, 
        formData.password
      );

      // Update display name
      await updateProfile(userCredential.user, {
        displayName: formData.displayName
      });

      // Send email verification (best-effort)
      await sendEmailVerification(userCredential.user).catch((err) => {
        console.warn('sendEmailVerification skipped/failed:', err);
      });

      // Spark Plan compatible onboarding: try Cloud Function if deployed, otherwise
      // bootstrap organization + owner membership directly via Firestore Rules.
      try {
        const createUserProfile = httpsCallable(functions, 'createUserProfile');
        await createUserProfile({
          uid: userCredential.user.uid,
          displayName: formData.displayName,
          organization: formData.organization || null,
        });
      } catch (fnErr: any) {
        const code = String(fnErr?.code || '');
        if (code === 'permission-denied' || code === 'functions/permission-denied') {
          throw fnErr;
        }
        await ensureSessionMemberships(
          userCredential.user,
          formData.organization.trim() || undefined,
        );
      }

      setIsSuccess(true);
      
      // Redirect to login with a clean reload so AuthContext reflects updated orgName
      setTimeout(() => {
        window.location.replace('/login');
      }, 1500);

    } catch (error: any) {
      console.error('Sign up error:', error);
      
      // Handle specific Firebase errors with user-friendly messages
      let errorMessage = 'Không thể hoàn tất đăng ký. Vui lòng thử lại hoặc đăng nhập.';
      
      switch (error.code) {
        case 'auth/email-already-in-use':
          errorMessage = 'Không thể hoàn tất đăng ký. Vui lòng thử lại hoặc đăng nhập.';
          break;
        case 'auth/weak-password':
          errorMessage = 'Mật khẩu không đủ mạnh. Vui lòng chọn mật khẩu khác.';
          break;
        case 'auth/invalid-email':
          errorMessage = 'Email không hợp lệ. Vui lòng kiểm tra lại.';
          break;
        case 'auth/network-request-failed':
          errorMessage = 'Lỗi kết nối. Vui lòng kiểm tra mạng và thử lại.';
          break;
        case 'permission-denied':
        case 'internal':
          errorMessage = 'Không thể hoàn tất đăng ký. Vui lòng thử lại sau.';
          break;
        default:
          errorMessage = 'Không thể hoàn tất đăng ký. Vui lòng thử lại hoặc đăng nhập.';
      }
      
      setErrors({ general: errorMessage });
    } finally {
      setIsLoading(false);
    }
  };

  const passwordValidation = validatePassword(formData.password);
  const getPasswordStrengthColor = () => {
    switch (passwordValidation.strength) {
      case 0:
      case 1:
        return 'bg-red-500';
      case 2:
      case 3:
        return 'bg-yellow-500';
      case 4:
      case 5:
        return 'bg-green-500';
      default:
        return 'bg-gray-300';
    }
  };

  const getPasswordStrengthText = () => {
    switch (passwordValidation.strength) {
      case 0:
      case 1:
        return 'Yếu';
      case 2:
      case 3:
        return 'Trung bình';
      case 4:
      case 5:
        return 'Mạnh';
      default:
        return '';
    }
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
          <div className="text-center">
            <div className="mx-auto h-12 w-12 bg-green-100 rounded-full flex items-center justify-center">
              <CheckCircle className="h-6 w-6 text-green-600" />
            </div>
            <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
              Đăng ký thành công!
            </h2>
            <p className="mt-2 text-center text-sm text-gray-600">
              Vui lòng kiểm tra email để xác thực tài khoản. Bạn sẽ được chuyển đến trang đăng nhập trong vài giây...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            Tạo tài khoản mới
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Hoặc{' '}
            <Link to="/login" className="font-medium text-blue-600 hover:text-blue-500">
              đăng nhập với tài khoản có sẵn
            </Link>
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {/* General Error */}
          {errors.general && (
            <div className="rounded-md bg-red-50 p-4" role="alert">
              <div className="flex">
                <AlertCircle className="h-5 w-5 text-red-400" />
                <div className="ml-3">
                  <p className="text-sm text-red-800">{errors.general}</p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-4">
            {/* Email Field */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                Email
              </label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  onBlur={() => handleInputBlur('email')}
                  className={cn(
                    "appearance-none relative block w-full pl-10 pr-3 py-2 border rounded-md placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-blue-500 focus:border-blue-500",
                    errors.email ? "border-red-300" : "border-gray-300"
                  )}
                  placeholder="nhap@email.com"
                  aria-invalid={errors.email ? 'true' : 'false'}
                  aria-describedby={errors.email ? 'email-error' : undefined}
                />
              </div>
              {errors.email && (
                <p id="email-error" className="mt-2 text-sm text-red-600" role="alert">
                  {errors.email}
                </p>
              )}
            </div>

            {/* Display Name Field */}
            <div>
              <label htmlFor="displayName" className="block text-sm font-medium text-gray-700">
                Tên hiển thị
              </label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="displayName"
                  name="displayName"
                  type="text"
                  autoComplete="name"
                  required
                  value={formData.displayName}
                  onChange={(e) => handleInputChange('displayName', e.target.value)}
                  onBlur={() => handleInputBlur('displayName')}
                  className={cn(
                    "appearance-none relative block w-full pl-10 pr-3 py-2 border rounded-md placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-blue-500 focus:border-blue-500",
                    errors.displayName ? "border-red-300" : "border-gray-300"
                  )}
                  placeholder="Nguyễn Văn A"
                  aria-invalid={errors.displayName ? 'true' : 'false'}
                  aria-describedby={errors.displayName ? 'displayName-error' : undefined}
                />
              </div>
              {errors.displayName && (
                <p id="displayName-error" className="mt-2 text-sm text-red-600" role="alert">
                  {errors.displayName}
                </p>
              )}
            </div>

            {/* Organization Field */}
            <div>
              <label htmlFor="organization" className="block text-sm font-medium text-gray-700">
                Tổ chức (tùy chọn)
              </label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Building className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="organization"
                  name="organization"
                  type="text"
                  value={formData.organization}
                  onChange={(e) => handleInputChange('organization', e.target.value)}
                  className="appearance-none relative block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Công ty ABC"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Mật khẩu
              </label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={formData.password}
                  onChange={(e) => handleInputChange('password', e.target.value)}
                  onBlur={() => handleInputBlur('password')}
                  className={cn(
                    "appearance-none relative block w-full pl-10 pr-10 py-2 border rounded-md placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-blue-500 focus:border-blue-500",
                    errors.password ? "border-red-300" : "border-gray-300"
                  )}
                  placeholder="••••••••"
                  aria-invalid={errors.password ? 'true' : 'false'}
                  aria-describedby={errors.password ? 'password-error' : undefined}
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-gray-400" />
                  ) : (
                    <Eye className="h-5 w-5 text-gray-400" />
                  )}
                </button>
              </div>
              
              {/* Password Strength Indicator */}
              {formData.password && (
                <div className="mt-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-gray-600">Độ mạnh mật khẩu:</span>
                    <span className="text-xs font-medium text-gray-900">{getPasswordStrengthText()}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all duration-300 ${getPasswordStrengthColor()}`}
                      style={{ width: `${(passwordValidation.strength / 5) * 100}%` }}
                    />
                  </div>
                  {passwordValidation.errors.length > 0 && (
                    <ul className="mt-2 text-xs text-gray-600 space-y-1">
                      {passwordValidation.errors.map((error, index) => (
                        <li key={index} className="flex items-center">
                          <AlertCircle className="h-3 w-3 text-gray-400 mr-1" />
                          {error}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              
              {errors.password && (
                <p id="password-error" className="mt-2 text-sm text-red-600" role="alert">
                  {errors.password}
                </p>
              )}
            </div>

            {/* Confirm Password Field */}
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">
                Xác nhận mật khẩu
              </label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={formData.confirmPassword}
                  onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                  onBlur={() => handleInputBlur('confirmPassword')}
                  className={cn(
                    "appearance-none relative block w-full pl-10 pr-10 py-2 border rounded-md placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-blue-500 focus:border-blue-500",
                    errors.confirmPassword ? "border-red-300" : "border-gray-300"
                  )}
                  placeholder="••••••••"
                  aria-invalid={errors.confirmPassword ? 'true' : 'false'}
                  aria-describedby={errors.confirmPassword ? 'confirmPassword-error' : undefined}
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-5 w-5 text-gray-400" />
                  ) : (
                    <Eye className="h-5 w-5 text-gray-400" />
                  )}
                </button>
              </div>
              {errors.confirmPassword && (
                <p id="confirmPassword-error" className="mt-2 text-sm text-red-600" role="alert">
                  {errors.confirmPassword}
                </p>
              )}
            </div>

            {/* Terms Checkbox */}
            <div>
              <div className="flex items-center">
                <input
                  id="agreeTerms"
                  name="agreeTerms"
                  type="checkbox"
                  checked={formData.agreeTerms}
                  onChange={(e) => handleInputChange('agreeTerms', e.target.checked)}
                  onBlur={() => handleInputBlur('agreeTerms')}
                  className={cn(
                    "h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded",
                    errors.agreeTerms ? "border-red-300" : ""
                  )}
                  aria-invalid={errors.agreeTerms ? 'true' : 'false'}
                  aria-describedby={errors.agreeTerms ? 'agreeTerms-error' : undefined}
                />
                <label htmlFor="agreeTerms" className="ml-2 block text-sm text-gray-900">
                  Tôi đồng ý với{' '}
                  <a href="/terms" className="text-blue-600 hover:text-blue-500">
                    Điều khoản sử dụng
                  </a>{' '}
                  và{' '}
                  <a href="/privacy" className="text-blue-600 hover:text-blue-500">
                    Chính sách bảo mật
                  </a>
                </label>
              </div>
              {errors.agreeTerms && (
                <p id="agreeTerms-error" className="mt-2 text-sm text-red-600" role="alert">
                  {errors.agreeTerms}
                </p>
              )}
            </div>
          </div>

          {/* Submit Button */}
          <div>
            <button
              type="submit"
              disabled={isLoading}
              className={cn(
                "group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500",
                isLoading
                  ? "bg-gray-400 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-700"
              )}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Đang xử lý...
                </>
              ) : (
                'Đăng ký'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
