const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;

export async function uploadCompanyBranding(
  companyId: number,
  kind: "letterheadImage" | "signatureImage",
  file: File,
): Promise<void> {
  const objectUrl = URL.createObjectURL(file);
  const blob = await new Promise<Blob>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const MAX_W = 1200;
      const MAX_H = 800;
      let { naturalWidth: w, naturalHeight: h } = img;
      if (w > MAX_W || h > MAX_H) {
        const scale = Math.min(MAX_W / w, MAX_H / h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
      const step = (q: number) => {
        canvas.toBlob((b) => {
          if (!b) {
            reject(new Error("Encoding failed"));
            return;
          }
          if (b.size <= MAX_IMAGE_BYTES || q <= 0.3) resolve(b);
          else step(Math.round((q - 0.15) * 100) / 100);
        }, "image/jpeg", q);
      };
      step(0.85);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not load image"));
    };
    img.src = objectUrl;
  });

  const fieldName = kind === "letterheadImage" ? "letterhead" : "signature";
  const fd = new FormData();
  fd.append(fieldName, blob, "image.jpg");

  const res = await fetch(`/api/companies/${companyId}/branding`, {
    method: "POST",
    body: fd,
    credentials: "include",
  });
  if (!res.ok) {
    let message = "Upload failed";
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
}
