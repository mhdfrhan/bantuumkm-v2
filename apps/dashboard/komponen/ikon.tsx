import {
  ArrowLeftRightIcon, BanknoteIcon, BriefcaseIcon, ToggleRightIcon, BoxesIcon, CalendarDaysIcon, ChartNoAxesColumnIcon, ChefHatIcon, ClipboardListIcon, FileTextIcon, HandCoinsIcon, HouseIcon, KeyRoundIcon, LayoutGridIcon,
  PackageIcon, ReceiptTextIcon, SettingsIcon, ShoppingBasketIcon, StoreIcon, TagIcon, TruckIcon, UsersIcon, WalletIcon, WrenchIcon, ContactIcon, CalendarClockIcon, BadgePercentIcon, CreditCardIcon, LifeBuoyIcon, PrinterIcon, SparklesIcon, GlobeIcon, type LucideIcon,
} from 'lucide-react';

const IKON: Record<string, LucideIcon> = {
  ringkasan: HouseIcon, kasir: BanknoteIcon, katalog: TagIcon, stok: BoxesIcon, pembelian: ShoppingBasketIcon, transaksi: ReceiptTextIcon, kas: WalletIcon, pengeluaran: ArrowLeftRightIcon, pelanggan: ContactIcon,
  laporan: ChartNoAxesColumnIcon, karyawan: UsersIcon, cabang: StoreIcon, pengaturan: SettingsIcon, dapur: ChefHatIcon, pekerjaan: ClipboardListIcon, pesanan: ClipboardListIcon, servis: WrenchIcon, jadwal: CalendarDaysIcon,
  sewa: KeyRoundIcon, kirim: TruckIcon, bayar_nanti: HandCoinsIcon, penawaran: FileTextIcon, proyek: BriefcaseIcon, fitur: ToggleRightIcon, meja: LayoutGridIcon, produksi: PackageIcon,
  absensi: CalendarClockIcon, komisi: BadgePercentIcon, paket: CreditCardIcon, tambahan: SparklesIcon, alat: PrinterIcon, bantuan: LifeBuoyIcon, toko_online: GlobeIcon,
};
export function Ikon({ modul, className }: { modul: string; className?: string }) {
  const I = IKON[modul] ?? PackageIcon;
  return <I className={className} aria-hidden />;
}
