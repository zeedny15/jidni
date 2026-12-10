import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

/**
 * Dialog di dalam panggung landscape. Berada di tengah layar, tidak pernah
 * melebihi tinggi panggung (isi dapat digulir), dan lebar mengikuti `size`.
 */
export function Modal({
  open,
  onClose,
  children,
  wide = false,
  size,
  label,
  dismissable = true,
}: {
  open: boolean;
  onClose?: () => void;
  children: ReactNode;
  wide?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  label?: string;
  dismissable?: boolean;
}) {
  useEffect(() => {
    if (!open || !dismissable) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, dismissable, onClose]);
  const width = { sm: 'w-[min(440px,100%)]', md: 'w-[min(560px,100%)]', lg: 'w-[min(820px,100%)]', xl: 'w-[min(1040px,100%)]' }[size ?? (wide ? 'lg' : 'md')];
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label={label}
        >
          <div className="absolute inset-0 bg-[#020a14]/75 backdrop-blur-[3px]" onClick={() => dismissable && onClose?.()} />
          <motion.div
            className={`relative max-h-full overflow-y-auto scrollbar-thin rounded-3xl ${width}`}
            initial={{ y: 40, scale: 0.94, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 24, scale: 0.97, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          >
            {dismissable && onClose && (
              <button onClick={onClose} className="absolute right-3 top-3 z-10 grid size-9 place-items-center rounded-full bg-navy-950/70 text-white/90 ring-1 ring-white/15 hover:bg-navy-950" aria-label="Tutup" data-testid="modal-close">
                <X size={18} />
              </button>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card-surface p-5 ${className}`}>{children}</div>;
}
