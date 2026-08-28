export type ImageCrop = { x: number; y: number; width: number; height: number };

export async function readImageFile(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the image file.'));
    reader.readAsDataURL(file);
  });
}

export async function cropImageDataUrl(source: string, crop: ImageCrop, width: number, height: number, quality: number): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('That file is not a valid image.'));
    image.src = source;
  });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image processing is not supported in this browser.');
  ctx.drawImage(
    img,
    crop.x * img.width,
    crop.y * img.height,
    crop.width * img.width,
    crop.height * img.height,
    0,
    0,
    width,
    height,
  );
  return canvas.toDataURL('image/jpeg', quality);
}
