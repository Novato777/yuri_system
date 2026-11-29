const MAX_BYTES = 700 * 1024;

/**
 * Reduce la foto en el celular antes de subirla (las de la cámara pesan varios megas).
 * `fallback` se usa si el navegador no sabe crear WEBP: PNG conserva transparencia, JPG pesa menos.
 */
export async function shrinkImage(file: File, maxSide: number, fallback: 'image/png' | 'image/jpeg'): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('No pudimos leer esa foto. Prueba con una JPG o PNG.'));
      img.src = url;
    });

    for (let side = maxSide; side >= 128; side = Math.round(side * 0.75)) {
      const scale = Math.min(1, side / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      let dataUrl = canvas.toDataURL('image/webp', 0.85);
      if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL(fallback, 0.85);
      if ((dataUrl.length * 3) / 4 < MAX_BYTES) return dataUrl;
    }
    throw new Error('La foto es demasiado pesada. Elige otra.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
