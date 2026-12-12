import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t border-gray-100 bg-white mt-12">
      <div className="max-w-6xl mx-auto px-4 py-10 grid sm:grid-cols-3 gap-8">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #4a2482, #5c2fa0)' }}
            >
              <span className="text-white font-black text-sm">I</span>
            </div>
            <span className="font-black text-gray-900">AYFA</span>
          </div>
          <p className="text-sm text-gray-400">
            Энг сара китоблар — қоғоз нусхада ёки PDF форматда, осон ва тез буюртма.
          </p>
        </div>

        <div>
          <p className="font-semibold text-gray-900 text-sm mb-3">Тезкор ҳаволалар</p>
          <div className="flex flex-col gap-2 text-sm text-gray-500">
            <Link href="/katalog" className="hover:text-primary-700">Каталог</Link>
            <Link href="/savatcha" className="hover:text-primary-700">Саватча</Link>
            <Link href="/hisobim" className="hover:text-primary-700">Ҳисобим</Link>
          </div>
        </div>

        <div>
          <p className="font-semibold text-gray-900 text-sm mb-3">Қандай ишлайди</p>
          <p className="text-sm text-gray-400">
            Китобни танланг → тўлов чекини юкланг → тасдиқдан сўнг PDF юклаб олинг ёки уйингизга кутинг.
          </p>
        </div>
      </div>
      <div className="border-t border-gray-100 py-4 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} AYFA — Китоб дўкони
      </div>
    </footer>
  );
}
