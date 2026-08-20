import React, { useRef, useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { PenLine, Camera, X, Download, Loader2 } from 'lucide-react';
import { db } from '../../db/dexie-config';
import { syncManager } from '../../db/sync-manager';
import { compressImageFile } from '../../utils/imageUtils';
import { generateCompletionCertificate } from '../../utils/certificateUtils';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { isFieldTechnician, canSignWorkOrder } from '../../utils/roleHelpers';

const SignaturePad = () => {
  const { t } = useLanguage();
  const { currentUser, accounts } = useAuth();
  const { workOrderId } = useParams();
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [images, setImages] = useState([]);
  const [workOrder, setWorkOrder] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [certificateUrl, setCertificateUrl] = useState(null);

  useEffect(() => {
    loadWorkOrder();
    initializeCanvas();
  }, [workOrderId]);

  const loadWorkOrder = async () => {
    const order = await db.getWorkOrderById(workOrderId);
    setWorkOrder(order);
    if (order?.images) {
      setImages(order.images);
    }
  };

  const persistImages = async (newImages) => {
    await db.updateWorkOrderStatus(workOrderId, workOrder?.status, {
      images: newImages,
    });
  };

  const initializeCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    canvas.width = canvas.offsetWidth * 2;
    canvas.height = canvas.offsetHeight * 2;
    ctx.scale(2, 2);
    // خلفية بيضاء صريحة + خط قلم أسود، حتى يظهر توقيع المشترك بوضوح فوقها
    // (كانت الخلفية والخط سابقًا كلاهما أسود في بعض السياقات، ما يجعل التوقيع غير مرئي).
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.offsetWidth, canvas.offsetHeight);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const startDrawing = (e) => {
    e.preventDefault();
    const coords = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    setIsDrawing(true);
    setHasSignature(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const coords = getCoordinates(e);
    const ctx = canvasRef.current.getContext('2d');
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
  };

  const stopDrawing = () => setIsDrawing(false);

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
    initializeCanvas();
  };

  const saveSignature = async () => {
    if (!hasSignature) return;
    // Signature Guard (Action-level): الحالة المسموحة الوحيدة هي فني ميداني + مسند إليه
    // التذكرة + التذكرة غير مكتملة بعد. لا تعتمد فقط على إخفاء الزر في الواجهة.
    if (!canSignWorkOrder(currentUser, workOrder)) {
      console.error('Signature action denied: ownership/role guard failed');
      return;
    }

    setSaving(true);
    try {
      const canvas = canvasRef.current;
      const signatureData = canvas.toDataURL('image/png');
      const completedAt = new Date().toISOString();

      await db.updateWorkOrderStatus(workOrderId, 'completed', {
        signature: signatureData,
        completedAt,
      });

      await syncManager.addToQueue('ADD_SIGNATURE', {
        workOrderId,
        signature: signatureData,
      });

      // عند إكمال الطلب: يصل إشعار (وصورة/شهادة الإنجاز قابلة للتنزيل PDF من صفحة
      // التذكرة) للمشرف الميداني ومنسق الدعم الفني — لا يصل تلقائيًا لكل من له صلاحية
      // إدارية عامة، فقط لهاتين الجهتين تحديدًا.
      const recipients = accounts.filter((a) => a.roleId === 'supervisor' || a.roleId === 'support_coordinator');
      if (recipients.length > 0) {
        await db.notifyUsersOfComment(
          recipients.map((r) => r.id),
          {
            workOrderId,
            subscriberName: workOrder?.subscriberName || '',
            authorName: currentUser?.name || '',
            text: t('ticketCompletedNotification'),
          }
        );
      }

      const cert = await generateCompletionCertificate({
        ...workOrder,
        signature: signatureData,
        completedAt,
      });
      setCertificateUrl(cert);
    } catch (error) {
      console.error('Save signature error:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;
    if (!canSignWorkOrder(currentUser, workOrder)) {
      console.error('Image upload denied: ownership/role guard failed');
      e.target.value = '';
      return;
    }

    setUploading(true);
    try {
      let accumulatedImages = images;

      for (const file of files) {
        const compressedBlob = await compressImageFile(file);
        const imageData = await blobToBase64(compressedBlob);
        accumulatedImages = [...accumulatedImages, imageData];
        setImages(accumulatedImages);
      }

      await persistImages(accumulatedImages);

      await syncManager.addToQueue('UPLOAD_IMAGE', {
        workOrderId,
        images: accumulatedImages,
      });
    } catch (error) {
      console.error('Image upload error:', error);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const blobToBase64 = (blob) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('File reading failed'));
      reader.readAsDataURL(blob);
    });

  const removeImage = async (index) => {
    const newImages = images.filter((_, i) => i !== index);
    setImages(newImages);
    await persistImages(newImages);
  };

  if (!workOrder) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-400">{t('loadingText')}</p>
      </div>
    );
  }

  // Component Guard: لا يكفي إخفاء الزر — نرفض عرض واجهة التوقيع بالكامل إذا لم يكن
  // المستخدم فنيًا ميدانيًا مسندة إليه هذه التذكرة تحديدًا، أو إن كانت مكتملة أصلًا.
  if (!canSignWorkOrder(currentUser, workOrder)) {
    return (
      <div className="glass-card-strong p-6 text-center space-y-2 animate-fade-in">
        <PenLine className="w-6 h-6 mx-auto text-slate-400" />
        <p className="text-slate-300 text-sm font-semibold">{t('forbiddenSection')}</p>
      </div>
    );
  }

  if (certificateUrl) {
    return (
      <div className="animate-fade-in text-center space-y-5">
        <h2 className="text-2xl font-extrabold text-white">{t('ticketCompletedSuccess')}</h2>
        <div className="glass-card-strong p-3">
          <img src={certificateUrl} alt={t('downloadCertificate')} className="w-full rounded-xl" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <a href={certificateUrl} download={`certificate-${workOrder.id}.png`} className="btn-secondary flex items-center justify-center gap-2">
            <Download className="w-4 h-4" />
            {t('downloadCertificate')}
          </a>
          <button onClick={() => navigate(`/work-order/${workOrderId}`)} className="btn-primary">
            {t('backToOrder')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <h2 className="text-2xl font-extrabold text-white mb-6 flex items-center gap-2">
        <PenLine className="w-6 h-6 text-emerald-400" />
        {t('subscriberSignatureTitle')}
      </h2>

      <div className="glass-card p-4 mb-6">
        <h3 className="font-bold text-slate-100 mb-2">{workOrder.subscriberName}</h3>
        <p className="text-sm text-slate-400 font-mono">{workOrder.id}</p>
        <p className="text-sm text-slate-500 mt-1">{workOrder.serviceType}</p>
      </div>

      <div className="glass-card p-4 mb-6">
        <label className="block text-sm font-medium text-slate-300 mb-3">{t('subscriberSignatureLabel')}</label>
        <div className="border-2 border-dashed border-slate-300/70 rounded-xl overflow-hidden bg-white">
          <canvas
            ref={canvasRef}
            className="w-full h-48 touch-none bg-white"
            onMouseDown={startDrawing}
            onMouseMove={draw}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            onTouchStart={startDrawing}
            onTouchMove={draw}
            onTouchEnd={stopDrawing}
          />
        </div>
        <div className="flex gap-2 mt-3">
          <button onClick={clearSignature} className="btn-secondary flex-1 text-sm">
            {t('clearSignature')}
          </button>
          <button onClick={saveSignature} disabled={!hasSignature || saving} className="btn-primary flex-1 text-sm flex items-center justify-center gap-2">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saving ? t('savingBtn') : t('saveSignature')}
          </button>
        </div>
      </div>

      <div className="glass-card p-4 mb-6">
        <label className="block text-sm font-medium text-slate-300 mb-3 flex items-center gap-1.5">
          <Camera className="w-4 h-4" />
          {t('installMaintenancePhotos')}
        </label>

        <div className="grid grid-cols-2 gap-3 mb-4">
          {images.map((img, index) => (
            <div key={index} className="relative rounded-xl overflow-hidden">
              <img src={img} alt={`${t('photoAlt')} ${index + 1}`} className="w-full h-32 object-cover" />
              <button
                onClick={() => removeImage(index)}
                className="absolute top-2 left-2 w-6 h-6 bg-red-600 text-white rounded-full flex items-center justify-center text-sm"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <label className="btn-secondary w-full text-center cursor-pointer flex items-center justify-center gap-2">
          <Camera className="w-5 h-5" />
          {uploading ? t('uploadingPhoto') : t('addPhotos')}
          <input type="file" accept="image/*" multiple onChange={handleImageUpload} disabled={uploading} className="hidden" />
        </label>
      </div>

      <button onClick={saveSignature} disabled={!hasSignature || saving} className="btn-primary w-full text-lg py-4 flex items-center justify-center gap-2">
        {saving && <Loader2 className="w-5 h-5 animate-spin" />}
        {saving ? t('savingBtn') : t('completeAndDeliver')}
      </button>
    </div>
  );
};

export default SignaturePad;
