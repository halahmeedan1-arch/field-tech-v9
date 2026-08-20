import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Boxes, Plus, Minus, PackagePlus, AlertTriangle, History, X, Trash2 } from 'lucide-react';
import { db, INVENTORY_CATEGORIES } from '../../db/dexie-config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const InventoryView = () => {
  const { t } = useLanguage();
  const { currentUser } = useAuth();

  const canManage = !!currentUser?.permissions?.canManageInventory;

  const items = useLiveQuery(() => (canManage ? db.getAllInventoryItems() : []), [canManage]) || [];
  const transactions = useLiveQuery(() => (canManage ? db.getRecentInventoryTransactions(20) : []), [canManage]) || [];

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(INVENTORY_CATEGORIES[0]);
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [minThreshold, setMinThreshold] = useState('');
  const [showLog, setShowLog] = useState(false);

  if (!canManage) return <Navigate to="/" replace />;

  const resetForm = () => {
    setName(''); setCategory(INVENTORY_CATEGORIES[0]); setQuantity(''); setUnit('pcs'); setMinThreshold('');
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    await db.addInventoryItem({ name, category, quantity, unit, minThreshold });
    resetForm();
    setFormOpen(false);
  };

  const adjust = async (item, delta) => {
    await db.adjustInventoryStock(item.id, delta, {
      type: delta >= 0 ? 'restock' : 'usage',
      performedById: currentUser?.id,
      performedByName: currentUser?.name,
    });
  };

  const remove = async (item) => {
    await db.deleteInventoryItem(item.id);
  };

  return (
    <div className="animate-fade-in space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
          <Boxes className="w-6 h-6" style={{ color: 'var(--accent-400)' }} />
          {t('inventoryTitle')}
        </h2>
        <button onClick={() => setFormOpen((v) => !v)} className="btn-secondary p-2.5 rounded-xl">
          {formOpen ? <X className="w-4 h-4" /> : <PackagePlus className="w-4 h-4" />}
        </button>
      </div>

      {formOpen && (
        <form onSubmit={handleAdd} className="glass-card-strong p-4 space-y-3">
          <input value={name} onChange={(e) => setName(e.target.value)} className="input-field" placeholder={t('itemName')} />
          <div className="grid grid-cols-2 gap-3">
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field">
              {INVENTORY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input value={unit} onChange={(e) => setUnit(e.target.value)} className="input-field" placeholder={t('unitLabel')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input type="number" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="input-field" placeholder={t('quantityLabel')} />
            <input type="number" min="0" value={minThreshold} onChange={(e) => setMinThreshold(e.target.value)} className="input-field" placeholder={t('minThresholdLabel')} />
          </div>
          <button className="btn-primary w-full">{t('addItem')}</button>
        </form>
      )}

      <button
        onClick={() => setShowLog((v) => !v)}
        className="text-xs font-bold text-slate-400 flex items-center gap-1.5"
      >
        <History className="w-3.5 h-3.5" /> {showLog ? t('hideLog') : t('showLog')}
      </button>

      {showLog && (
        <div className="glass-card p-3 space-y-2 max-h-64 overflow-y-auto">
          {transactions.length === 0 && <p className="text-xs text-slate-500 text-center py-4">{t('noDataYet')}</p>}
          {transactions.map((tx) => (
            <div key={tx.id} className="flex items-center justify-between text-xs border-b border-slate-800/60 pb-1.5 last:border-0">
              <span className="text-slate-300 truncate">{tx.itemName}</span>
              <span className={tx.delta >= 0 ? 'text-emerald-300' : 'text-red-300'}>
                {tx.delta >= 0 ? `+${tx.delta}` : tx.delta}
              </span>
              <span className="text-slate-600">{tx.createdAt?.slice(0, 10)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2.5">
        {items.length === 0 && (
          <div className="glass-card p-6 text-center">
            <p className="text-slate-500 text-sm">{t('noItemsYet')}</p>
          </div>
        )}
        {items.map((item) => {
          const low = item.minThreshold > 0 && item.quantity <= item.minThreshold;
          return (
            <div key={item.id} className="glass-card p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-100 text-sm truncate flex items-center gap-1.5">
                  {item.name}
                  {low && <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{item.category}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button onClick={() => adjust(item, -1)} className="w-7 h-7 rounded-lg bg-slate-800/70 flex items-center justify-center text-slate-300">
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className={`w-10 text-center font-extrabold text-sm ${low ? 'text-amber-300' : 'text-white'}`}>
                  {item.quantity}
                </span>
                <button onClick={() => adjust(item, 1)} className="w-7 h-7 rounded-lg bg-slate-800/70 flex items-center justify-center text-slate-300">
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => remove(item)} className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-red-300">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default InventoryView;
