import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#131110] px-6 text-center text-[#f3eee4]">
      <p className="font-serif text-sm italic text-[#9e9487]">404 — Sayfa Bulunamadı</p>
      <h1 className="mt-3 font-serif text-3xl font-normal text-[#f5f0e7] sm:text-4xl">
        Aradığınız hatıra sayfasına ulaşılamadı.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-[#a89f92]">
        Bağlantı değişmiş olabilir veya bu sayfa yalnızca yetkili hesabın erişimine açıktır.
      </p>
      <Link
        href="/"
        className="mt-7 rounded-[2px] bg-[#f0eae0] px-5 py-2.5 text-sm font-medium text-[#141210] transition-colors hover:bg-[#ffffff]"
      >
        Anı Çamı’na Dön
      </Link>
    </main>
  );
}
