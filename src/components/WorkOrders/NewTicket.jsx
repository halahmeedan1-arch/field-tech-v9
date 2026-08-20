import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams, Navigate } from 'react-router-dom';
import { BrowserMultiFormatReader, NotFoundException } from '@zxing/library';
import {
  MapPin,
  LocateFixed,
  Camera,
  ScanBarcode,
  X,
  FilePlus2,
  Trash2,
  Loader2,
  CalendarClock,
} from 'lucide-react';
import { db, PROBLEM_CATEGORIES } from '../../db/dexie-config';
import { syncManager } from '../../db/sync-manager';
import { compressImageFile } from '../../utils/imageUtils';
import { toDateStr } from '../../utils/dateUtils';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { getFieldTechnicians } from '../../utils/roleHelpers';
import ImagePicker from '../Common/ImagePicker';

const DEVICE_TYPES = ['ONU/ONT', 'Router', 'Switch', 'IPTV Receiver'];

const blobToBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('File reading failed'));
    reader.readAsDataURL(blob);
  });

const NewTicket = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentUser, accounts, cities } = useAuth();
  const { t } = useLanguage();

  const [subscriberName, setSubscriberName] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceType, setServiceType] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [categories, setCategories] = useState([]);
  const [priority, setPriority] = useState('normal');
  const [taskCity, setTaskCity] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [scheduledDate, setScheduledDate] = useState(searchParams.get('date') || '');

  // منسق الدعم الفني هو من يحدّد الفني المسؤول ويوم التنفيذ عند فتح التذكرة.
  const canAssign = !!currentUser?.permissions?.canAssignOrders;
  // قائمة الفنيين الميدانيين الفعليين فقط (منسقو الدعم مستثنون دائمًا عبر
  // isFieldTechnician)، محصورين بمدينة المهمة المختارة أعلاه.
  const cityTechnicians = getFieldTechnicians(accounts).filter((a) => a.city === taskCity);

  const [coords, setCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState('');

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanDeviceType, setScanDeviceType] = useState(DEVICE_TYPES[0]);
  const [devices, setDevices] = useState([]);
  const videoRef = useRef(null);
  const codeReaderRef = useRef(null);

  const [images, setImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // إنشاء تذكرة جديدة محصور بمنسق الدعم الفني فقط (canCreateTickets). أي رتبة أخرى —
  // بما فيها المدير والمشرف — تُعاد إلى الصفحة الرئيسية إن حاولت الوصول لهذه الصفحة مباشرة.
  if (currentUser?.permissions?.canCreateTickets === false) {
    return <Navigate to="/" replace />;
  }

  useEffect(() => {
    return () => stopScanner();
  }, []);

  const toggleCategory = (cat) => {
    setCategories((prev) => (prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]));
  };

  const detectLocation = () => {
    if (!('geolocation' in navigator)) {
      setLocateError(t('geoNotSupported'));
      return;
    }
    setLocating(true);
    setLocateError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      (err) => {
        setLocateError(t('geoFailed'));
        setLocating(false);
        console.error(err);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const startScanner = async () => {
    setScannerOpen(true);
    codeReaderRef.current = new BrowserMultiFormatReader();
    try {
      await codeReaderRef.current.decodeFromVideoDevice(undefined, videoRef.current, (result, err) => {
        if (result) {
          const code = result.getText();
          setDevices((prev) => [...prev, { deviceType: scanDeviceType, serialNumber: code }]);
          stopScanner();
        } else if (err && !(err instanceof NotFoundException)) {
          console.error('Scan error:', err);
        }
      });
    } catch (err) {
      console.error('Camera error:', err);
    }
  };

  const stopScanner = () => {
    codeReaderRef.current?.reset();
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    setScannerOpen(false);
  };

  const removeDevice = (index) => {
    setDevices((prev) => prev.filter((_, i) => i !== index));
  };

  const handleImageUpload = async (files) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      let acc = images;
      for (const file of files) {
        const compressed = await compressImageFile(file);
        const dataUrl = await blobToBase64(compressed);
        acc = [...acc, { data: dataUrl, capturedAt: new Date().toISOString() }];
        setImages(acc);
      }
    } catch (err) {
      console.error('Image upload error:', err);
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (index) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    setError('');
    if (!subscriberName.trim() || !phone.trim() || !serviceType.trim() || !address.trim()) {
      setError(t('fillRequiredFields'));
      return;
    }
    // منسق الدعم الفني ملزم بتحديد مدينة المهمة، الفني المسؤول عنها، ويوم التنفيذ
    // قبل حفظ التذكرة — فلا تُفتح تذكرة دون إسنادها لفني معروف.
    if (canAssign && (!taskCity || !assignedTo || !scheduledDate)) {
      setError(t('assignRequiredFields'));
      return;
    }

    setSaving(true);
    try {
      const assignedTech = assignedTo ? accounts.find((a) => a.id === assignedTo) : null;
      const record = await db.createWorkOrder({
        subscriberName: subscriberName.trim(),
        phone: phone.trim(),
        serviceType: serviceType.trim(),
        address: address.trim(),
        notes: notes.trim(),
        problemCategories: categories,
        priority,
        status: 'pending',
        assignedTo: canAssign ? (assignedTo || null) : currentUser.id,
        assignedToName: canAssign ? (assignedTech?.name || '') : currentUser.name,
        assignedCity: canAssign ? taskCity : (currentUser.city || ''),
        scheduledDate: scheduledDate || null,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        images: images.map((img) => img.data),
      });

      if (record.assignedTo) {
        await db.createNotification({
          userId: record.assignedTo,
          workOrderId: record.id,
          subscriberName: record.subscriberName,
          authorName: currentUser.name,
          text: t('ticketAssignedNotification'),
        });
      }

      for (const device of devices) {
        await db.addHardwareLog(record.id, device.deviceType, device.serialNumber);
      }

      await syncManager.addToQueue('CREATE_WORK_ORDER', {
        id: record.id,
        subscriberName: record.subscriberName,
        devices,
        imagesCount: images.length,
      });

      navigate(`/work-order/${record.id}`);
    } catch (err) {
      console.error('Create ticket error:', err);
      setError(t('ticketSaveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-fade-in space-y-5 pb-4">
      <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
        <FilePlus2 className="w-6 h-6" style={{ color: 'var(--accent-400)' }} />
        {t('newTicketTitle')}
      </h2>

      {error && (
        <div className="bg-red-950 border-2 border-red-400 text-white p-3 rounded-xl text-sm font-semibold shadow-glow-red">
          {error}
        </div>
      )}

      {/* بيانات المشترك */}
      <div className="glass-card-strong p-4 space-y-3">
        <h3 className="font-bold text-slate-200 text-sm">{t('subscriberData')}</h3>
        <input
          className="input-field"
          placeholder={t('subscriberNamePh')}
          value={subscriberName}
          onChange={(e) => setSubscriberName(e.target.value)}
        />
        <input
          className="input-field"
          placeholder={t('phonePh')}
          dir="ltr"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <input
          className="input-field"
          placeholder={t('serviceTypePh')}
          value={serviceType}
          onChange={(e) => setServiceType(e.target.value)}
        />
        <div className="flex gap-2">
          {[
            { key: 'normal', label: t('normalPriority') },
            { key: 'high', label: t('urgentPriority') },
          ].map((p) => (
            <button
              key={p.key}
              onClick={() => setPriority(p.key)}
              className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all border ${
                priority === p.key
                  ? p.key === 'high'
                    ? 'bg-red-950 border-red-400 text-white shadow-glow-red'
                    : 'bg-emerald-950 border-emerald-400 text-white shadow-glow-emerald'
                  : 'border-slate-700 text-slate-400'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {canAssign && (
        <div className="glass-card-strong p-4 space-y-3">
          <h3 className="font-bold text-slate-200 text-sm">{t('assignTechnician')}</h3>
          <label className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" /> {t('taskCity')}
          </label>
          <select
            value={taskCity}
            onChange={(e) => { setTaskCity(e.target.value); setAssignedTo(''); }}
            className="input-field"
          >
            <option value="">{t('selectCity')}</option>
            {cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
            className="input-field"
            disabled={!taskCity}
          >
            <option value="">{taskCity ? t('assignTechnician') : t('selectCityFirst')}</option>
            {cityTechnicians.map((tech) => (
              <option key={tech.id} value={tech.id}>
                {tech.phone ? `${tech.name} — ${tech.phone}` : tech.name}
              </option>
            ))}
          </select>
          {taskCity && cityTechnicians.length === 0 && (
            <p className="text-[11px] text-amber-300">{t('noTechniciansInCity')}</p>
          )}

          <label className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5" /> {t('executionDate')}
          </label>
          <input
            type="date"
            className="input-field"
            value={scheduledDate}
            min={toDateStr(new Date())}
            onChange={(e) => setScheduledDate(e.target.value)}
          />
        </div>
      )}

      {/* الموقع الجغرافي */}
      <div className="glass-card-strong p-4 space-y-3">
        <h3 className="font-bold text-slate-200 text-sm flex items-center gap-1.5">
          <MapPin className="w-4 h-4" style={{ color: 'var(--accent-400)' }} />
          {t('geoLocation')}
        </h3>
        <textarea
          className="input-field resize-none h-20"
          placeholder={t('addressPh')}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />
        <button onClick={detectLocation} disabled={locating} className="btn-secondary w-full flex items-center justify-center gap-2 text-sm">
          {locating ? <Loader2 className="w-4 h-4 animate-spin" /> : <LocateFixed className="w-4 h-4" />}
          {locating ? t('locatingNow') : t('detectLocationBtn')}
        </button>
        {coords && (
          <div className="bg-emerald-950 border border-emerald-500/50 rounded-xl p-2.5 text-center">
            <p className="text-emerald-200 text-xs font-mono">
              {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
            </p>
          </div>
        )}
        {locateError && <p className="text-amber-300 text-xs">{locateError}</p>}
      </div>

      {/* توثيق المشكلة */}
      <div className="glass-card-strong p-4 space-y-3">
        <h3 className="font-bold text-slate-200 text-sm">{t('problemClassification')}</h3>
        <div className="flex flex-wrap gap-2">
          {PROBLEM_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => toggleCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                categories.includes(cat)
                  ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200'
                  : 'border-slate-700 text-slate-400 hover:border-slate-600'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <textarea
          className="input-field resize-none h-20"
          placeholder={t('detailedNotesPh')}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      {/* مسح الأجهزة */}
      <div className="glass-card-strong p-4 space-y-3">
        <h3 className="font-bold text-slate-200 text-sm flex items-center gap-1.5">
          <ScanBarcode className="w-4 h-4" style={{ color: 'var(--accent-400)' }} />
          {t('hardwareDocOptional')}
        </h3>

        <div className="flex flex-wrap gap-2">
          {DEVICE_TYPES.map((type) => (
            <button
              key={type}
              onClick={() => setScanDeviceType(type)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                scanDeviceType === type
                  ? 'bg-indigo-500/15 border-indigo-400 text-indigo-200'
                  : 'border-slate-700 text-slate-400'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        {!scannerOpen && (
          <button onClick={startScanner} className="btn-secondary w-full text-sm flex items-center justify-center gap-2">
            <ScanBarcode className="w-4 h-4" />
            {t('scanSerialBtn')}
          </button>
        )}
        <div className={`relative rounded-xl overflow-hidden bg-black ${scannerOpen ? '' : 'hidden'}`}>
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-56 object-cover" />
          <div className="absolute inset-0 border-2 border-emerald-400 animate-pulse pointer-events-none" />
          <button
            onClick={stopScanner}
            className="absolute top-2 left-2 w-8 h-8 bg-black/60 rounded-full flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {devices.length > 0 && (
          <div className="space-y-1.5">
            {devices.map((d, i) => (
              <div key={i} className="flex items-center justify-between bg-slate-800/70 border border-slate-700 rounded-lg px-3 py-2">
                <div>
                  <p className="text-xs font-bold text-slate-200">{d.deviceType}</p>
                  <p className="text-xs font-mono text-slate-400">{d.serialNumber}</p>
                </div>
                <button onClick={() => removeDevice(i)} className="text-red-400 hover:text-red-300">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* الصور */}
      <div className="glass-card-strong p-4 space-y-3">
        <h3 className="font-bold text-slate-200 text-sm flex items-center gap-1.5">
          <Camera className="w-4 h-4" style={{ color: 'var(--accent-400)' }} />
          {t('workProofImages')}
        </h3>
        {images.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {images.map((img, i) => (
              <div key={i} className="relative rounded-xl overflow-hidden aspect-square">
                <img src={img.data} alt={`${t('photoAlt')} ${i + 1}`} className="w-full h-full object-cover" />
                <button
                  onClick={() => removeImage(i)}
                  className="absolute top-1 left-1 w-5 h-5 bg-red-600 text-white rounded-full flex items-center justify-center text-xs"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
        <ImagePicker onFiles={handleImageUpload} uploading={uploading} />
      </div>

      <button onClick={handleSubmit} disabled={saving} className="btn-primary w-full text-lg py-4 flex items-center justify-center gap-2">
        {saving && <Loader2 className="w-5 h-5 animate-spin" />}
        {saving ? t('savingBtn') : t('createTicketBtn')}
      </button>
    </div>
  );
};

export default NewTicket;
