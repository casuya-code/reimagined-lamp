import { toast } from '../components/toast';

export const ASSET_LIMITS = {
  texture: 12 * 1024 * 1024,
  hdri: 30 * 1024 * 1024,
  model: 60 * 1024 * 1024,
  audio: 30 * 1024 * 1024,
} as const;

export function checkAssetSize(file: File, limit: number, label: string) {
  if (file.size <= limit) return true;
  toast(`${label} is ${(file.size / 1024 / 1024).toFixed(1)} MB; limit is ${(limit / 1024 / 1024).toFixed(0)} MB. Use a smaller/compressed asset.`, 'error', 5000);
  return false;
}
