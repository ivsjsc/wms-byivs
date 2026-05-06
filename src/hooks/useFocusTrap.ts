import { useEffect, RefObject } from 'react';

export const useFocusTrap = (isActive: boolean): void => {
  useEffect(() => {
    if (!isActive) return;

    const handleTabKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;

      // Get all focusable elements within the modal
      const focusableElements = document.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      
      if (focusableElements.length === 0) return;

      const firstElement = focusableElements[0] as HTMLElement;
      const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

      // Handle Shift+Tab (backward navigation)
      if (event.shiftKey) {
        if (document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        }
      } 
      // Handle Tab (forward navigation)
      else {
        if (document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };

    // Add event listener
    document.addEventListener('keydown', handleTabKey);

    // Focus the first focusable element when modal opens
    const focusableElements = document.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    
    if (focusableElements.length > 0) {
      const firstElement = focusableElements[0] as HTMLElement;
      // Use setTimeout to ensure focus is set after the modal is fully rendered
      setTimeout(() => firstElement.focus(), 100);
    }

    // Cleanup
    return () => {
      document.removeEventListener('keydown', handleTabKey);
    };
  }, [isActive]);
};
