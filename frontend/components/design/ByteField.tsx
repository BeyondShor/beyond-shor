interface Props {
  bytes: number;
  perRow: number;
  /** Edge of one byte's square in px, gap included */
  pitch: number;
  kind: 'safe' | 'vulnerable';
  label: string;
  id: string;
  className?: string;
}

/** `bytes` drawn as squares, one per byte: filled = holds against Shor, outlined = broken by it. */
export default function ByteField({ bytes, perRow, pitch, kind, label, id, className = '' }: Props) {
  const full = Math.floor(bytes / perRow);
  const rest = bytes % perRow;
  const width = (full ? perRow : rest) * pitch;
  const height = (full + (rest ? 1 : 0)) * pitch;
  const edge = pitch - Math.max(1, pitch * 0.2);
  return (
    <svg
      role="img"
      aria-label={label}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`h-auto max-w-full ${className}`}
      style={{ color: kind === 'safe' ? 'var(--safe)' : 'var(--vul)' }}
    >
      <pattern id={id} width={pitch} height={pitch} patternUnits="userSpaceOnUse">
        {kind === 'safe'
          ? <rect width={edge} height={edge} fill="currentColor" />
          : <rect x={0.6} y={0.6} width={edge - 1.2} height={edge - 1.2} fill="none" stroke="currentColor" strokeWidth={1.2} />}
      </pattern>
      {full > 0 && <rect width={perRow * pitch} height={full * pitch} fill={`url(#${id})`} />}
      {rest > 0 && <rect y={full * pitch} width={rest * pitch} height={pitch} fill={`url(#${id})`} />}
    </svg>
  );
}
