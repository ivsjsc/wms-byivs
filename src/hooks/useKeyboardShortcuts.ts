import { useEffect } from 'react';

interface KeyboardActions {
  export?: () => void;
  skip?: () => void;
  copy?: () => void;
  reauth?: () => void;
  delete?: () => void;
}

export const useKeyboardShortcuts = (
  step: number,
  actions: KeyboardActions
): void => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Ignore if user is typing in input field, textarea, or contenteditable
      const target = event.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.contentEditable === 'true'
      ) {
        return;
      }

      const { ctrlKey, metaKey, key, shiftKey } = event;
      const isCtrlPressed = ctrlKey || metaKey; // Support both Ctrl and Cmd

      // Handle Ctrl/Cmd combinations
      if (isCtrlPressed && !shiftKey) {
        switch (key.toLowerCase()) {
          case 'e':
            if (step === 1 && actions.export) {
              event.preventDefault();
              actions.export();
            }
            break;
          case 's':
            if (step === 1 && actions.skip) {
              event.preventDefault();
              actions.skip();
            }
            break;
          case 'c':
            if (step === 3 && actions.copy) {
              event.preventDefault();
              actions.copy();
            }
            break;
          case 'r':
            if (step === 4 && actions.reauth) {
              event.preventDefault();
              actions.reauth();
            }
            break;
          case 'd':
            if (step === 5 && actions.delete) {
              event.preventDefault();
              actions.delete();
            }
            break;
        }
      }

      // Handle Escape key (close modal, but only before reauth step)
      if (key === 'Escape' && step < 4) {
        // This would be handled by the parent component
        // We just prevent default to avoid any unwanted behavior
        event.preventDefault();
      }

      // Handle Enter key for form submission
      if (key === 'Enter') {
        // This would be handled by the focused element or parent component
        // We don't prevent default here to allow normal form submission
      }
    };

    // Add event listener
    document.addEventListener('keydown', handleKeyDown);

    // Cleanup
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [step, actions]);
};
