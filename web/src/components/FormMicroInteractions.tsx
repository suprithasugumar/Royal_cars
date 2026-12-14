import React from 'react';
import { m, useReducedMotion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';

const CONFETTI_PIECES = [
  { x: -46, y: -34, color: '#FFC83F', rotate: -25 },
  { x: -22, y: -48, color: '#16803C', rotate: 18 },
  { x: 0, y: -54, color: '#002046', rotate: -10 },
  { x: 24, y: -46, color: '#FFC83F', rotate: 28 },
  { x: 48, y: -32, color: '#0B7A67', rotate: -18 },
  { x: -38, y: -14, color: '#0B7A67', rotate: 42 },
  { x: 38, y: -12, color: '#FFC83F', rotate: -38 },
];

export const SuccessCelebration: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => {
  const reducedMotion = useReducedMotion();

  return (
    <m.div
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25 }}
      className="relative overflow-hidden rounded-card bg-success-container text-success p-4 flex flex-col gap-2"
    >
      {!reducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-7 top-6"
        >
          {CONFETTI_PIECES.map((piece, idx) => (
            <m.span
              key={idx}
              initial={{ opacity: 1, x: 0, y: 0, scale: 0.6, rotate: 0 }}
              animate={{
                opacity: [1, 1, 0],
                x: piece.x,
                y: piece.y,
                scale: [0.8, 1.15, 0.7],
                rotate: piece.rotate,
              }}
              transition={{ duration: 0.95, ease: 'easeOut', delay: idx * 0.03 }}
              style={{ backgroundColor: piece.color }}
              className="absolute h-2 w-2 rounded-[2px]"
            />
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 font-display font-bold text-sm">
        <m.span
          initial={reducedMotion ? undefined : { scale: 0.4, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 18 }}
          className="inline-flex shrink-0"
        >
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </m.span>
        <span>{title}</span>
      </div>
      <p className="text-xs leading-relaxed">{description}</p>
      {action && <div className="pt-1">{action}</div>}
    </m.div>
  );
};

export const FieldValidTick: React.FC<{ visible: boolean }> = ({ visible }) => {
  const reducedMotion = useReducedMotion();
  if (!visible) return null;
  return (
    <m.span
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      className="inline-flex items-center gap-1 text-[11px] font-semibold text-success mt-1"
    >
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Looks good</span>
    </m.span>
  );
};
