'use client';

import InventoryTab from '@/components/shorsight/InventoryTab';

/**
 * Compact rendering of the inventory for screens below lg, where ShorSight's own UI
 * (embedded on /cbom from lg upwards) does not fit. Same data: the signed cbom.json.
 */
export default function ShorSightReport() {
  return <InventoryTab />;
}
