function dataURL(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
export async function compress(file: File) {
  if (file.type.startsWith("image/") && file.size <= 8000000) {
    const source = await createImageBitmap(file);
    const c = document.createElement("canvas"),
      ratio = Math.min(1, 1280 / Math.max(source.width, source.height));
    c.width = source.width * ratio;
    c.height = source.height * ratio;
    c.getContext("2d")!.drawImage(source, 0, 0, c.width, c.height);
    source.close();
    return c.toDataURL("image/jpeg", 0.8);
  }
  if (!["video/webm", "video/mp4"].includes(file.type) || file.size > 30000000) throw Error();
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  const url = URL.createObjectURL(file);
  try {
    await new Promise<void>((ok, fail) => {
      v.onloadedmetadata = () => ok();
      v.onerror = fail;
      v.src = url;
    });
    if (!Number.isFinite(v.duration) || v.duration > 15) throw Error();
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported("video/webm")) {
      if (file.size > 2500000) throw Error();
      return dataURL(file);
    }
    const canvas = document.createElement("canvas"),
      ratio = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
    canvas.width = v.videoWidth * ratio;
    canvas.height = v.videoHeight * ratio;
    const ctx = canvas.getContext("2d")!,
      stream = canvas.captureStream(20);
    let frame = 0,
      timer = 0;
    try {
      const blob = await new Promise<Blob>((ok, fail) => {
        const rec = new MediaRecorder(stream, { mimeType: "video/webm", videoBitsPerSecond: 950000 });
        const chunks: Blob[] = [];
        const draw = () => {
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
          frame = requestAnimationFrame(draw);
        };
        rec.ondataavailable = (e) => chunks.push(e.data);
        rec.onerror = fail;
        rec.onstop = () => ok(new Blob(chunks, { type: "video/webm" }));
        v.onended = () => rec.stop();
        v.onerror = fail;
        timer = window.setTimeout(fail, 22000);
        rec.start();
        draw();
        v.play().catch(fail);
      });
      if (blob.size > 2500000) throw Error();
      return dataURL(blob);
    } finally {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
    }
  } finally {
    v.pause();
    URL.revokeObjectURL(url);
  }
}
