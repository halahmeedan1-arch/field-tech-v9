import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MessageSquare, Send, Loader2 } from 'lucide-react';
import { db } from '../../db/dexie-config';
import { syncManager } from '../../db/sync-manager';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const WorkOrderComments = ({ workOrderId, subscriberName, assignedTo }) => {
  const { currentUser, accounts } = useAuth();
  const { t, language } = useLanguage();
  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);

  const comments = useLiveQuery(() => db.getCommentsByWorkOrder(workOrderId), [workOrderId]) || [];

  const handlePost = async () => {
    const trimmed = text.trim();
    if (!trimmed || !currentUser) return;

    setPosting(true);
    try {
      await db.addComment(workOrderId, {
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorTitle: language === 'ar' ? currentUser.title : currentUser.titleEn,
        text: trimmed,
      });

      // إشعارات التعليق على أي تذكرة تصل حصريًا لثلاث جهات: المدير، المشرف الميداني،
      // والفني المسؤول عن التذكرة تحديدًا — بغض النظر عن من كتب التعليق (ما عدا
      // صاحب التعليق نفسه، فلا يصل له إشعار عن تعليقه هو).
      const recipientIds = Array.from(
        new Set(
          [
            ...accounts.filter((a) => a.roleId === 'manager' || a.roleId === 'supervisor').map((a) => a.id),
            ...(assignedTo ? [assignedTo] : []),
          ].filter((id) => id && id !== currentUser.id)
        )
      );

      if (recipientIds.length > 0) {
        await db.notifyUsersOfComment(recipientIds, {
          workOrderId,
          subscriberName,
          authorName: currentUser.name,
          text: trimmed,
        });
      }

      await syncManager.addToQueue('ADD_COMMENT', { workOrderId, authorName: currentUser.name });

      setText('');
    } catch (err) {
      console.error('Add comment error:', err);
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="glass-card p-4">
      <p className="text-sm text-slate-400 mb-3 flex items-center gap-1.5">
        <MessageSquare className="w-4 h-4" style={{ color: 'var(--accent-400)' }} />
        {t('commentsTitle')}
      </p>

      {comments.length === 0 ? (
        <p className="text-xs text-slate-500 text-center py-3">{t('noCommentsYet')}</p>
      ) : (
        <div className="space-y-2.5 mb-3 max-h-72 overflow-y-auto pr-1">
          {comments.map((c) => (
            <div key={c.id} className="bg-slate-800/60 border border-slate-700/70 rounded-xl p-2.5">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-bold text-slate-200">{c.authorName}</span>
                <span className="text-[10px] text-slate-500 shrink-0">
                  {new Date(c.createdAt).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    day: '2-digit',
                    month: '2-digit',
                  })}
                </span>
              </div>
              {c.authorTitle && <p className="text-[10px] mb-1" style={{ color: 'var(--accent-400)' }}>{c.authorTitle}</p>}
              <p className="text-sm text-slate-300 whitespace-pre-wrap break-words">{c.text}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('addCommentPh')}
          rows={2}
          className="input-field resize-none flex-1 text-sm"
        />
        <button
          onClick={handlePost}
          disabled={!text.trim() || posting}
          className="btn-primary px-3 py-3 shrink-0 flex items-center justify-center"
        >
          {posting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};

export default WorkOrderComments;
