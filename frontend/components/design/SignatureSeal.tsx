import { signaturePattern } from '@/lib/signature-pattern';

interface Props {
  /** Hex signature the picture is computed from */
  signature: string;
  /** Unique on the page: names the hatching pattern */
  id: string;
  detail?: 'full' | 'small';
  className?: string;
  /** Text alternative; without one the picture is decorative */
  label?: string;
}

/** The pattern of a signature as a woodcut-like print in three tones. */
export default function SignatureSeal({ signature, id, detail = 'small', className = '', label }: Props) {
  const p = signaturePattern(signature, detail);
  const step = detail === 'full' ? 16 : 52;
  const hatch = `seal-${id}-${detail}`;
  return (
    <svg
      viewBox="0 0 1000 1000"
      className={`block bg-pan ${className}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <pattern id={hatch} width={step} height={step} patternUnits="userSpaceOnUse" patternTransform={`rotate(${p.angle})`}>
        <rect width={step} height={step * 0.48} className="fill-safe-c" />
      </pattern>
      <path d={p.hatched} fill={`url(#${hatch})`} fillRule="evenodd" />
      <path d={p.solid} className="fill-safe-c" fillRule="evenodd" />
    </svg>
  );
}
