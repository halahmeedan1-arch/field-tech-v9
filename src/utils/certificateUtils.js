// توليد شهادة إثبات إنجاز (Proof of Completion) كصورة PNG باستخدام
// Canvas، تجمع بيانات الطلب وتوقيع المشترك في مستند واحد قابل للمشاركة
// أو الطباعة دون الحاجة لأي مكتبة PDF خارجية.

export const generateCompletionCertificate = async (workOrder) => {
  const canvas = document.createElement('canvas');
  const width = 900;
  const height = 1150;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // خلفية
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(1, '#020617');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // إطار متوهج
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 34px Arial';
  ctx.fillText('Service Completion Certificate', width / 2, 100);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '18px Arial';
  ctx.fillText('Proof of Completion — Field Tech', width / 2, 135);

  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(60, 165);
  ctx.lineTo(width - 60, 165);
  ctx.stroke();

  const rows = [
    ['Order Number', workOrder.id],
    ['Subscriber Name', workOrder.subscriberName],
    ['Service Type', workOrder.serviceType],
    ['Address', workOrder.address],
    ['Completion Date', new Date(workOrder.completedAt || Date.now()).toLocaleString('en-US')],
    ['Optical Power Reading', workOrder.opticalPower != null ? `${workOrder.opticalPower} dBm` : '—'],
  ];

  ctx.textAlign = 'left';
  let y = 220;
  rows.forEach(([label, value]) => {
    ctx.fillStyle = '#64748b';
    ctx.font = '16px Arial';
    ctx.fillText(label, 60, y);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 20px Arial';
    ctx.fillText(String(value || '—'), 60, y + 28);

    y += 70;
  });

  // Signature area
  ctx.fillStyle = '#64748b';
  ctx.font = '16px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('Subscriber Signature', 60, y + 20);

  const sigBoxY = y + 40;
  const sigBoxH = 220;
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(60, sigBoxY, width - 120, sigBoxH);

  if (workOrder.signature) {
    // توقيع المشترك مرسوم أصلًا على خلفية بيضاء بخط داكن (راجع SignaturePad.jsx)،
    // لذا نضع مربعًا أبيض خلفه فقط للحواف الملساء، دون تغطية الخط الداكن.
    const img = await loadImage(workOrder.signature);
    const maxW = width - 160;
    const maxH = sigBoxH - 30;
    const ratio = Math.min(maxW / img.width, maxH / img.height);
    const w = img.width * ratio;
    const h = img.height * ratio;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(width / 2 - w / 2 - 10, sigBoxY + (sigBoxH - h) / 2 - 10, w + 20, h + 20);
    ctx.drawImage(img, width / 2 - w / 2, sigBoxY + (sigBoxH - h) / 2, w, h);
  }

  ctx.fillStyle = '#475569';
  ctx.font = '13px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('This certificate was issued automatically via the Field Tech platform', width / 2, height - 50);

  return canvas.toDataURL('image/png');
};

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
