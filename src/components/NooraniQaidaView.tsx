import React from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft } from 'lucide-react';

/** نورانی قاعدہ: public/noorani-qaida/qaida.html (32 صفحات + ٹیپ پر آواز + مشقیں) پوری سکرین میں۔
 *  آڈیو فولڈرز public/noorani-qaida/audio اور /letters میں رکھے جاتے ہیں۔ */
export const NooraniQaidaView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  return createPortal(
    <div className="fixed inset-0 z-[60] flex flex-col" style={{ background: '#E6E8E1' }}>
      <div
        className="flex items-center justify-between gap-2 px-3 pb-2"
        style={{ paddingTop: 'calc(0.5rem + var(--sat, 0px))', background: 'linear-gradient(180deg,#7e170f,#9c281c)', borderBottom: '3px solid #C08A2E' }}
      >
        <button
          onClick={onBack}
          className="flex items-center gap-1 rounded-full px-3 py-2 text-[11px] font-bold shadow-md"
          style={{ background: '#F7E9C9', color: '#7e170f' }}
        >
          <ArrowLeft size={13} /> Back
        </button>
        <div className="min-w-0 flex-1 truncate text-center text-xs font-bold" style={{ color: '#F7E9C9' }}>Noorani Qaida</div>
        <div className="w-[62px]" />
      </div>
      <iframe
        title="Noorani Qaida"
        src="/noorani-qaida/qaida.html?embed=1"
        allow="autoplay"
        className="w-full flex-1 border-0"
        style={{ background: '#E6E8E1' }}
      />
    </div>,
    document.body,
  );
};

export default NooraniQaidaView;
