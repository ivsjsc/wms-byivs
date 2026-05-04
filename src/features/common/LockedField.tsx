import React from 'react';
import { Lock, Unlock } from 'lucide-react';

interface LockedFieldProps {
  children: React.ReactNode;
  isLocked: boolean;
  lockedMessage?: string;
  className?: string;
}

/**
 * Field wrapper that disables content when locked
 * Used for transactions that have been locked (status='LOCKED')
 */
export function LockedField({ 
  children, 
  isLocked, 
  lockedMessage = 'Đã khóa - không thể chỉnh sửa',
  className = ''
}: LockedFieldProps) {
  if (isLocked) {
    return (
      <div className={`relative ${className}`}>
        <div className="opacity-50 pointer-events-none">
          {children}
        </div>
        <div className="absolute inset-0 flex items-center justify-center bg-black/5 rounded-md">
          <div className="bg-warning/10 text-warning px-2 py-1 rounded text-xs font-medium flex items-center gap-1">
            <Lock className="h-3 w-3" />
            {lockedMessage}
          </div>
        </div>
      </div>
    );
  }

  return <div className={className}>{children}</div>;
}

interface LockedInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'disabled'> {
  isLocked: boolean;
  lockedMessage?: string;
  allowNoteEdit?: boolean;
  disabled?: boolean;
}

/**
 * Input field that can be locked but optionally allow note editing
 */
export function LockedInput({ 
  isLocked, 
  lockedMessage, 
  allowNoteEdit = false,
  disabled,
  ...props 
}: LockedInputProps) {
  const shouldDisable = isLocked && !(allowNoteEdit && props.name === 'note');
  
  return (
    <div className="relative">
      <input
        {...props}
        disabled={disabled || shouldDisable}
        className={`${props.className || ''} ${shouldDisable ? 'opacity-50 cursor-not-allowed' : ''}`}
      />
      {isLocked && !allowNoteEdit && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <Lock className="h-4 w-4 text-muted-foreground" />
        </div>
      )}
      {isLocked && allowNoteEdit && props.name === 'note' && (
        <div className="absolute -top-6 right-0 text-xs text-warning flex items-center gap-1">
          <Unlock className="h-3 w-3" />
          Chỉ ghi chú có thể sửa
        </div>
      )}
    </div>
  );
}

interface LockedSelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'disabled'> {
  isLocked: boolean;
  lockedMessage?: string;
  disabled?: boolean;
}

/**
 * Select field that can be locked
 */
export function LockedSelect({ 
  isLocked, 
  lockedMessage, 
  disabled,
  ...props 
}: LockedSelectProps) {
  return (
    <div className="relative">
      <select
        {...props}
        disabled={disabled || isLocked}
        className={`${props.className || ''} ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
      />
      {isLocked && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <Lock className="h-4 w-4 text-muted-foreground" />
        </div>
      )}
    </div>
  );
}

interface LockedTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'disabled'> {
  isLocked: boolean;
  lockedMessage?: string;
  allowNoteEdit?: boolean;
  disabled?: boolean;
}

/**
 * Textarea field that can be locked but optionally allow note editing
 */
export function LockedTextarea({ 
  isLocked, 
  lockedMessage, 
  allowNoteEdit = false,
  disabled,
  ...props 
}: LockedTextareaProps) {
  const shouldDisable = isLocked && !(allowNoteEdit && props.name === 'note');
  
  return (
    <div className="relative">
      <textarea
        {...props}
        disabled={disabled || shouldDisable}
        className={`${props.className || ''} ${shouldDisable ? 'opacity-50 cursor-not-allowed' : ''}`}
      />
      {isLocked && !allowNoteEdit && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <Lock className="h-4 w-4 text-muted-foreground" />
        </div>
      )}
      {isLocked && allowNoteEdit && props.name === 'note' && (
        <div className="absolute -top-6 right-0 text-xs text-warning flex items-center gap-1">
          <Unlock className="h-3 w-3" />
          Chỉ ghi chú có thể sửa
        </div>
      )}
    </div>
  );
}

interface TransactionLockStatusProps {
  status?: string;
  className?: string;
}

/**
 * Display lock status badge for transactions
 */
export function TransactionLockStatus({ status, className = '' }: TransactionLockStatusProps) {
  if (status === 'LOCKED') {
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md bg-warning/10 text-warning text-xs font-medium ${className}`}>
        <Lock className="h-3 w-3" />
        Đã khóa
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md bg-success/10 text-success text-xs font-medium ${className}`}>
      <Unlock className="h-3 w-3" />
      Có thể chỉnh sửa
    </span>
  );
}

interface LockActionProps {
  isLocked: boolean;
  onLock: () => void;
  onUnlock: () => void;
  disabled?: boolean;
  loading?: boolean;
  canManageLocks?: boolean;
}

/**
 * Lock/unlock action button
 */
export function LockAction({ 
  isLocked, 
  onLock, 
  onUnlock, 
  disabled = false,
  loading = false,
  canManageLocks = true
}: LockActionProps) {
  if (!canManageLocks) {
    return null;
  }

  if (isLocked) {
    return (
      <button
        onClick={onUnlock}
        disabled={disabled || loading}
        className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-warning/30 bg-warning/5 hover:bg-warning/10 text-warning text-sm font-medium disabled:opacity-50"
      >
        <Unlock className="h-4 w-4" />
        {loading ? 'Đang mở khóa...' : 'Mở khóa'}
      </button>
    );
  }

  return (
    <button
      onClick={onLock}
      disabled={disabled || loading}
      className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-sm font-medium disabled:opacity-50"
    >
      <Lock className="h-4 w-4" />
      {loading ? 'Đang khóa...' : 'Khóa phiếu'}
    </button>
  );
}
