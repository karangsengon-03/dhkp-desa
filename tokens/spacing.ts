/**
 * tokens/spacing.ts — Base unit 4px
 * Sinkron dengan --s* tokens di globals.css.
 * Desa: spacing lebih generous untuk touch target dan keterbacaan.
 */
export const spacing = {
  s1:  '4px',
  s2:  '8px',
  s3:  '12px',
  s4:  '16px',
  s5:  '20px',
  s6:  '24px',
  s8:  '32px',
  s10: '40px',
  s12: '48px',
  // Touch target minimum
  touch: '48px',
} as const;
