import { Clock, FilePlus2, FolderOpen, History, Trash2, X } from 'lucide-react';
import { formatRelativeTime, type ProjectSnapshot } from '../projectStorage';

interface HistoryModalProps {
  items: ProjectSnapshot[];
  activeId: string;
  onClose: () => void;
  onSelect: (snap: ProjectSnapshot) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onStartNew: () => void;
}

export function HistoryModal({
  items, activeId, onClose, onSelect, onDelete, onClearAll, onStartNew,
}: HistoryModalProps) {
  return (
    <div
      className="au-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-modal-title"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 560,
          maxHeight: 'min(86dvh, 680px)',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 20,
          background: '#fff',
          color: '#0c1f19',
          boxShadow: '0 30px 80px rgba(0,0,0,.45)',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '16px 20px',
            background: 'linear-gradient(160deg,#06211a 0%,#0b3a2e 65%,#0f4a3a 100%)',
            color: '#fff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <History size={20} style={{ color: '#7be3b4', flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <h2 id="history-modal-title" style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                Riwayat Pengerjaan
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: 'rgba(255,255,255,.78)' }}>
                Tersimpan otomatis di penyimpanan browser (localStorage)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup riwayat"
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,.2)',
              background: 'rgba(255,255,255,.1)',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Action bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '12px 20px',
            borderBottom: '1px solid #e2ece6',
            background: '#f6faf8',
          }}
        >
          <button
            type="button"
            className="gl-btn gl-btn--primary gl-btn--sm"
            onClick={() => { onStartNew(); onClose(); }}
          >
            <FilePlus2 size={14} /> Mulai Layout Baru
          </button>
          {items.length > 0 && (
            <button
              type="button"
              className="gl-btn gl-btn--danger gl-btn--sm"
              onClick={() => {
                if (window.confirm('Hapus semua riwayat pengerjaan yang tersimpan di browser ini?')) {
                  onClearAll();
                }
              }}
            >
              <Trash2 size={14} /> Hapus Semua
            </button>
          )}
        </div>

        {/* List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 16px', color: '#647a70' }}>
              <History size={34} style={{ opacity: 0.35, marginBottom: 8 }} />
              <div style={{ fontSize: 14, fontWeight: 600, color: '#0c1f19' }}>Belum ada riwayat tersimpan</div>
              <div style={{ fontSize: 12.5, marginTop: 4 }}>
                Pilih wilayah atau unggah data peta untuk mulai menyimpan otomatis.
              </div>
            </div>
          ) : (
            items.map((item) => {
              const isActive = item.id === activeId;
              const d = item.data;
              const aoiCount = d.aoiList?.length || 0;
              const drawCount = d.drawnItems?.length || 0;
              const customCount = d.customLayers?.length || 0;
              const layoutLabel = d.layoutMode === 'portrait' ? 'Potret' : d.layoutMode === 'big' ? 'Perka BIG' : 'Lanskap';

              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 12,
                    border: isActive ? '1.5px solid #0b7a56' : '1px solid #d5e3db',
                    background: isActive ? '#f0faf5' : '#fff',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: '#0c1f19', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                        {item.title || 'Peta Tanpa Judul'}
                      </span>
                      {isActive && (
                        <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: '#0b7a56', color: '#fff' }}>
                          Aktif
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: '#53685e', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.subtitle || d.judulUtama}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 6, fontSize: 11, color: '#647a70' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={11} /> {formatRelativeTime(item.updatedAt)}
                      </span>
                      <span>• {layoutLabel}</span>
                      {aoiCount > 0 && <span>• {aoiCount} AOI</span>}
                      {drawCount > 0 && <span>• {drawCount} Gambar</span>}
                      {customCount > 0 && <span>• {customCount} Layer</span>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    {!isActive && (
                      <button
                        type="button"
                        className="gl-btn gl-btn--primary gl-btn--sm"
                        onClick={() => { onSelect(item); onClose(); }}
                        title="Buka kembali layout ini"
                      >
                        <FolderOpen size={13} /> Buka
                      </button>
                    )}
                    <button
                      type="button"
                      className="gl-btn gl-btn--sm"
                      aria-label={`Hapus riwayat ${item.title}`}
                      title="Hapus dari riwayat"
                      onClick={() => onDelete(item.id)}
                      style={{ color: '#b91c1c', borderColor: '#fecaca', background: '#fef2f2' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
