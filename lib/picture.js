// Cuts a square out of the middle of a photo and makes it small, before anything leaves this device.
export async function squarePicture(file, size = 240) {
  if (!file.type.startsWith('image/')) throw new Error('Choose a picture.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new Error('This picture cannot be opened. Try a JPG or PNG.'); });
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingQuality = 'high';
    // Portraits have the face above the middle.
    ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) * 0.3, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.84);
  } finally {
    URL.revokeObjectURL(url);
  }
}
