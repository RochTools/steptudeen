import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BookOpen, Dumbbell, Home, ListOrdered, MoreVertical, Volume2, VolumeX } from 'lucide-react';

/** نورانی قاعدہ: public/noorani-qaida/qaida.html (32 صفحات + ٹیپ پر آواز + مشقیں) پوری سکرین میں۔
 *  اوپر صرف Back اور تین ڈاٹ مینیو؛ باقی سب (صفحۂ اول، کتاب، تربیت، فہرست، آواز) مینیو میں۔
 *  آڈیو فولڈر public/noorani-qaida/audio اور /letters میں رکھے جاتے ہیں۔ */

type QState = { view: string; muted: boolean; page: number; total: number; title: string };

const MENU: { view: string; label: string; urdu: string; Icon: React.ComponentType<{ size?: number }> }[] = [
  { view: 'home', label: 'Home', urdu: 'صفحۂ اول', Icon: Home },
  { view: 'book', label: 'Book', urdu: 'کتاب', Icon: BookOpen },
  { view: 'practice', label: 'Practice', urdu: 'تربیت', Icon: Dumbbell },
  { view: 'index', label: 'Lessons', urdu: 'فہرست', Icon: ListOrdered },
];

const GRAD = 'linear-gradient(135deg,#3b8bff 0%,#1a63d8 100%)';

export const NooraniQaidaView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [state, setState] = useState<QState>({ view: 'home', muted: false, page: 1, total: 32, title: '' });

  const send = useCallback((msg: Record<string, unknown>) => {
    try { frameRef.current?.contentWindow?.postMessage({ type: 'nq-cmd', ...msg }, '*'); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow) return;
      const d = e.data as (Partial<QState> & { type?: string }) | null;
      if (d && d.type === 'nq-state') {
        setState(s => ({ ...s, view: d.view ?? s.view, muted: !!d.muted, page: d.page ?? s.page, total: d.total ?? s.total, title: d.title ?? s.title }));
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const isBook = state.view === 'book';
  const title = isBook && state.title ? `${state.title} · ${state.page}/${state.total}` : 'Noorani Qaida';

  return createPortal(
    <div className="fixed inset-0 z-[60] flex flex-col" style={{ background: '#f3f7ff' }}>
      <div
        className="relative flex items-center justify-between gap-2 px-3 pb-2"
        style={{ paddingTop: 'calc(0.5rem + var(--sat, 0px))', background: GRAD, boxShadow: '0 4px 14px rgba(26,99,216,.35)' }}
      >
        <button
          onClick={onBack}
          className="flex items-center gap-1 rounded-full bg-white px-3 py-2 text-[11px] font-bold text-[#1a63d8] shadow-md"
          aria-label="Back"
        >
          <ArrowLeft size={13} /> Back
        </button>
        <div className="min-w-0 flex-1 truncate text-center text-xs font-bold text-white" dir="auto">{title}</div>
        <button
          onClick={() => setMenuOpen(o => !o)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white"
          aria-label="Menu"
          aria-expanded={menuOpen}
        >
          <MoreVertical size={18} />
        </button>

        {menuOpen && (
          <>
            <button className="fixed inset-0 z-[61] cursor-default" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-3 z-[62] w-56 overflow-hidden rounded-2xl border border-black/10 bg-white py-1 shadow-xl" style={{ top: 'calc(100% - 4px)' }}>
              {MENU.map(({ view, label, urdu, Icon }) => {
                const active = state.view === view;
                return (
                  <button
                    key={view}
                    onClick={() => { send({ view }); setMenuOpen(false); }}
                    className={`flex w-full items-center gap-3 px-4 py-3 text-left text-[13px] font-semibold ${active ? 'bg-[#eaf2ff] text-[#1a63d8]' : 'text-slate-800'}`}
                  >
                    <Icon size={17} />
                    <span className="flex-1">{label}</span>
                    <span className="text-[12px] opacity-70" dir="rtl">{urdu}</span>
                  </button>
                );
              })}
              <div className="mx-3 my-1 h-px bg-slate-200" />
              <button
                onClick={() => { send({ toggleMute: true }); setMenuOpen(false); }}
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-[13px] font-semibold text-slate-800"
              >
                {state.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                <span className="flex-1">{state.muted ? 'Sound off' : 'Sound on'}</span>
                <span className="text-[12px] opacity-70" dir="rtl">{state.muted ? 'آواز بند' : 'آواز آن'}</span>
              </button>
            </div>
          </>
        )}
      </div>

      <iframe
        ref={frameRef}
        title="Noorani Qaida"
        src="/noorani-qaida/qaida.html?embed=1"
        allow="autoplay"
        onLoad={() => send({ ready: true })}
        className="w-full flex-1 border-0"
        style={{ background: '#f3f7ff' }}
      />
    </div>,
    document.body,
  );
};

export default NooraniQaidaView;
