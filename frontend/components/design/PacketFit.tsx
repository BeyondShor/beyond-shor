import { getTranslations } from 'next-intl/server';
import ByteField from './ByteField';

const MTU = 1500;
const CIPHERTEXTS = [
  { key: 'fits', name: 'ML-KEM-768', bytes: 1088 },
  { key: 'exceeds', name: 'ML-KEM-1024', bytes: 1568 },
] as const;

/** ML-KEM ciphertexts next to the usual packet size, one square per byte. */
export default async function PacketFit() {
  const t = await getTranslations('packetFit');
  return (
    <figure className="m-0 bg-pan p-5">
      <div className="grid gap-x-7 gap-y-6 sm:grid-cols-2">
        {CIPHERTEXTS.map((c) => (
          <div key={c.key}>
            <p className="mb-2.5 font-bold">{t(c.key, { name: c.name })}</p>
            <ByteField
              id={`packet-${c.key}`} bytes={c.bytes} perRow={50} pitch={5} kind="safe" limit={MTU}
              label={t('aria', { n: c.bytes, mtu: MTU })} className="w-full"
            />
            <p className="note mt-2">{t('ciphertext', { n: c.bytes })}</p>
          </div>
        ))}
      </div>
      <figcaption className="note mt-4">{t('caption', { mtu: MTU })}</figcaption>
    </figure>
  );
}
