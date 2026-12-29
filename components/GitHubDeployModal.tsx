'use client';

import { X } from 'lucide-react';

interface GitHubDeployModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    num: '01',
    title: 'Projeyi GitHub Deposuna Aktarın',
    body: 'Kodları yeni bir GitHub deposuna (örneğin ani-cami) gönderin. Depoda hazır bulunan .github/workflows/deploy-pages.yml dosyası statik derlemeyi otomatik olarak tanır.',
  },
  {
    num: '02',
    title: 'GitHub Pages Kaynağını Açın',
    body: 'Depoda Settings → Pages bölümüne girin ve Build and deployment kaynağını "GitHub Actions" olarak seçin. main dalına her gönderimde site otomatik yayına alınır.',
  },
  {
    num: '03',
    title: 'Firebase Yetkili Alan Adını Ekleyin',
    body: 'Google ile girişin GitHub Pages üzerinde çalışması için Firebase Console → Authentication → Settings → Authorized domains bölümüne <kullanici-adin>.github.io adresini ekleyin.',
  },
  {
    num: '04',
    title: 'Gizlilik ve Güvenlik Kuralları Hazır',
    body: 'Firestore güvenlik kuralları her kullanıcının ağacını ve albümünü kilitler. Başkaları yalnızca sizin e-posta ile davet ettiğiniz ve kabul ettikleri durumda salt okunur erişebilir.',
  },
];

export default function GitHubDeployModal({ open, onClose }: GitHubDeployModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0c0b]/86 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-plan-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-[2px] border border-[#ebe4d6]/16 bg-[#171513] p-6 text-[#f3eee4] shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-[#ebe4d6]/12 pb-5">
          <div>
            <h2 id="github-plan-title" className="font-serif text-2xl font-normal text-[#f5f0e7] sm:text-3xl">
              GitHub Pages Yayın Planı
            </h2>
            <p className="mt-1 text-xs text-[#9d9488]">
              Sunucu maliyeti olmadan GitHub üzerinde statik barındırma yapılandırması
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#9d9488] transition-colors hover:text-[#f3eee4]"
            aria-label="Yayın planını kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ol className="mt-2 divide-y divide-[#ebe4d6]/10">
          {STEPS.map((step) => (
            <li key={step.num} className="grid grid-cols-[2rem_1fr] gap-3 py-4">
              <span className="font-serif text-base tabular-nums text-[#a89f92]">{step.num}</span>
              <div>
                <h3 className="text-sm font-medium text-[#f5f0e7]">{step.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#a89f92]">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-6 flex justify-end border-t border-[#ebe4d6]/12 pt-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[2px] bg-[#f0eae0] px-5 py-2 text-xs font-medium text-[#141210] transition-colors hover:bg-[#ffffff]"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}
