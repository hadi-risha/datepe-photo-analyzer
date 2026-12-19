export const MAX_PHOTOS = 3;
export const MAX_MB = 8;
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export interface Picked {
  id: string;
  file: File;
  url: string;
}

export function validate(files: File[], currentCount: number): { accepted: File[]; problems: string[] } {
  const problems: string[] = [];
  const accepted: File[] = [];
  for (const f of files) {
    if (currentCount + accepted.length >= MAX_PHOTOS) {
      problems.push(`You can add up to ${MAX_PHOTOS} photos, so "${f.name}" was skipped.`);
      continue;
    }
    if (/\.(heic|heif)$/i.test(f.name) || /heic|heif/.test(f.type)) {
      problems.push(`"${f.name}" is an iPhone HEIC photo. Export it as JPG first (Photos app: Share, then Save as JPEG), or set Camera format to "Most Compatible".`);
    } else if (!OK_TYPES.includes(f.type)) {
      problems.push(`"${f.name}" is not a JPG, PNG or WebP image.`);
    } else if (f.size > MAX_MB * 1024 * 1024) {
      problems.push(`"${f.name}" is ${(f.size / 1048576).toFixed(1)} MB. The limit is ${MAX_MB} MB per photo.`);
    } else accepted.push(f);
  }
  return { accepted, problems };
}

export const toPicked = (file: File): Picked => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) });
