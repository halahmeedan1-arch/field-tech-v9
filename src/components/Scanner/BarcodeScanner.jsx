import React, { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { BrowserMultiFormatReader, NotFoundException } from '@zxing/library';
import { ScanBarcode, Video, VideoOff, CheckCircle2, XCircle } from 'lucide-react';
import { db } from '../../db/dexie-config';
import { syncManager } from '../../db/sync-manager';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { isFieldTechnician, canManageHardware } from '../../utils/roleHelpers';

const BarcodeScanner = () => {
  const { t } = useLanguage();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  // عند الوصول عبر /scan/:workOrderId (زر "مسح باركود" داخل التذكرة نفسها)، يُقفل
  // العتاد الممسوح مباشرة على هذه التذكرة — دون قائمة اختيار منفصلة "على الجنب".
  const { workOrderId: lockedWorkOrderId } = useParams();
  const videoRef = useRef(null);
  const codeReaderRef = useRef(null);
  const [scanning, setScanning] = useState(false);
  const [scannedCode, setScannedCode] = useState('');
  const [deviceType, setDeviceType] = useState('ONT');
  const [workOrderId, setWorkOrderId] = useState(lockedWorkOrderId || '');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [workOrders, setWorkOrders] = useState([]);
  const [lockedOrder, setLockedOrder] = useState(null);

  useEffect(() => {
    if (lockedWorkOrderId) {
      loadLockedOrder();
    } else {
      loadWorkOrders();
    }
    codeReaderRef.current = new BrowserMultiFormatReader();
    return () => stopCamera();
  }, [lockedWorkOrderId]);

  const loadLockedOrder = async () => {
    const order = await db.getWorkOrderById(lockedWorkOrderId);
    setLockedOrder(order);
    setWorkOrderId(lockedWorkOrderId);
  };

  const loadWorkOrders = async () => {
    const orders = await db.getWorkOrdersByStatus('in-progress');
    // Barcode Guard: لا يجوز للفني رؤية أو اختيار تذكرة ليست مسندة إليه أصلًا في قائمة
    // "اختر طلب العمل" — حتى لا يتمكن من إضافة عتاد لتذكرة فني آخر بأي شكل.
    const own = isFieldTechnician(currentUser)
      ? orders.filter((o) => o.assignedTo === currentUser.id)
      : [];
    setWorkOrders(own);
  };

  const startCamera = async () => {
    try {
      setScanning(true);
      setMessage({ type: '', text: '' });

      await codeReaderRef.current.decodeFromVideoDevice(undefined, videoRef.current, (result, err) => {
        if (result) {
          const code = result.getText();
          setScannedCode(code);
          setMessage({ type: 'success', text: `${t('scannedPrefix')}: ${code}` });
          stopCamera();
        } else if (err && !(err instanceof NotFoundException)) {
          console.error('Scan error:', err);
        }
      });
    } catch (error) {
      setScanning(false);
      setMessage({ type: 'error', text: t('cameraFailError') });
      console.error('Camera error:', error);
    }
  };

  const stopCamera = () => {
    codeReaderRef.current?.reset();
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setScanning(false);
  };

  const saveHardwareLog = async () => {
    if (!scannedCode || !workOrderId || !deviceType) {
      setMessage({ type: 'error', text: t('fillAllRequired') });
      return;
    }

    // Action Guard: تحقق حقيقي من ملكية التذكرة قبل الكتابة — لا تعتمد على أن القائمة
    // المعروضة أعلاه محصورة بالفعل بتذاكر الفني (دفاع متعدد الطبقات).
    const targetOrder = await db.getWorkOrderById(workOrderId);
    if (!canManageHardware(currentUser, targetOrder)) {
      setMessage({ type: 'error', text: t('forbiddenSection') });
      return;
    }

    try {
      await db.addHardwareLog(workOrderId, deviceType, scannedCode);
      await syncManager.addToQueue('ADD_HARDWARE_LOG', {
        workOrderId,
        deviceType,
        serialNumber: scannedCode,
      });

      setMessage({ type: 'success', text: t('hardwareSavedSuccess') });

      if (lockedWorkOrderId) {
        // العودة للتذكرة نفسها بعد إضافة العتاد لها مباشرة، بدل البقاء في صفحة مسح منفصلة.
        setTimeout(() => navigate(`/work-order/${lockedWorkOrderId}`), 900);
        return;
      }

      setTimeout(() => {
        setScannedCode('');
        setMessage({ type: '', text: '' });
      }, 2000);
    } catch (error) {
      setMessage({ type: 'error', text: t('hardwareSaveFail') });
      console.error('Save error:', error);
    }
  };

  // Component Guard: هذه أداة فنيين ميدانيين حصريًا (SCAN_HARDWARE) — لا مدير، لا مشرف،
  // ولا منسق دعم فني، حتى لو وصل إلى هذا المسار مباشرة.
  if (!isFieldTechnician(currentUser)) {
    return (
      <div className="glass-card-strong p-6 text-center space-y-2 animate-fade-in">
        <ScanBarcode className="w-6 h-6 mx-auto text-slate-400" />
        <p className="text-slate-300 text-sm font-semibold">{t('forbiddenSection')}</p>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <h2 className="text-2xl font-extrabold text-white mb-2 flex items-center gap-2">
        <ScanBarcode className="w-6 h-6 text-emerald-400" />
        {lockedWorkOrderId ? t('scanForThisTicket') : t('scanBarcodeTitle')}
      </h2>
      {lockedOrder && (
        <p className="text-sm text-slate-400 mb-4">
          {lockedOrder.subscriberName} · <span className="font-mono text-slate-500">{lockedOrder.id}</span>
        </p>
      )}

      {message.text && (
        <div
          className={`p-4 rounded-xl mb-4 animate-bounce-in border-2 font-semibold ${
            message.type === 'success'
              ? 'bg-emerald-950 text-white border-emerald-400 shadow-glow-emerald'
              : 'bg-red-950 text-white border-red-400 shadow-glow-red'
          }`}
        >
          <div className="flex items-center gap-2">
            {message.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
            <p>{message.text}</p>
          </div>
        </div>
      )}

      <div className="glass-card p-4 mb-6">
        <div className="relative rounded-xl overflow-hidden bg-black">
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-64 object-cover" />

          {scanning && (
            <div className="absolute inset-0 border-2 border-emerald-400 animate-pulse">
              <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-emerald-400/60" />
            </div>
          )}

          {!scanning && !scannedCode && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60">
              <p className="text-slate-200 text-lg">{t('pressToScan')}</p>
            </div>
          )}
        </div>

        <div className="mt-4">
          {!scanning ? (
            <button onClick={startCamera} className="btn-primary w-full flex items-center justify-center gap-2">
              <Video className="w-5 h-5" />
              {t('startScan')}
            </button>
          ) : (
            <button onClick={stopCamera} className="btn-secondary w-full flex items-center justify-center gap-2">
              <VideoOff className="w-5 h-5" />
              {t('stopScan')}
            </button>
          )}
        </div>
      </div>

      {scannedCode && (
        <div className="glass-card p-4 mb-6 animate-slide-up">
          <div className="mb-4">
            <label className="block text-sm font-medium text-slate-300 mb-2">{t('scannedSerial')}</label>
            <div className="input-field bg-emerald-950/60 font-mono text-lg">{scannedCode}</div>
          </div>

          {!lockedWorkOrderId && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-300 mb-2">{t('workOrderNumber')}</label>
              <select value={workOrderId} onChange={(e) => setWorkOrderId(e.target.value)} className="input-field">
                <option value="">{t('chooseWorkOrder')}</option>
                {workOrders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.id} - {order.subscriberName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="mb-6">
            <label className="block text-sm font-medium text-slate-300 mb-2">{t('deviceType')}</label>
            <div className="flex gap-2">
              {['ONT', 'Router', 'Switch'].map((type) => (
                <button
                  key={type}
                  onClick={() => setDeviceType(type)}
                  className={`flex-1 py-2 px-4 rounded-xl text-sm font-medium transition-all ${
                    deviceType === type
                      ? 'bg-gradient-to-r from-emerald-500 to-emerald-700 text-white shadow-glow-emerald'
                      : 'glass-card text-slate-400 hover:text-emerald-300'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <button onClick={saveHardwareLog} className="btn-primary w-full">
            {t('saveHardwareData')}
          </button>
        </div>
      )}
    </div>
  );
};

export default BarcodeScanner;
