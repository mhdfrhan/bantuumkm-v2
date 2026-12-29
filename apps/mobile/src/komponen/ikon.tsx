import { ArrowLeftRightIcon, CalendarClockIcon, BadgePercentIcon, CircleHelpIcon, CreditCardIcon, PrinterIcon, ArrowUpRightIcon, BanknoteIcon, BoxesIcon, CalendarDaysIcon, CalendarRangeIcon, ChartNoAxesColumnIcon, ChefHatIcon, ClipboardListIcon, ContactIcon, FactoryIcon, FolderOpenIcon, GlobeIcon, HourglassIcon, HouseIcon, ListChecksIcon, PackageCheckIcon, RefreshCwIcon, TicketIcon, Undo2Icon, WrenchIcon, PackageIcon, ReceiptTextIcon, SettingsIcon, ShoppingBasketIcon, ShoppingBagIcon, SmartphoneIcon, StoreIcon, TagIcon, ToggleRightIcon, UsersIcon, WalletIcon, type LucideIcon } from 'lucide-react-native';

const IKON: Record<string, LucideIcon> = {
  ringkasan: HouseIcon, kasir: BanknoteIcon, katalog: TagIcon, stok: BoxesIcon, pembelian: ShoppingBasketIcon, transaksi: ReceiptTextIcon, kas: WalletIcon, pengeluaran: ArrowLeftRightIcon, pelanggan: ContactIcon,
  laporan: ChartNoAxesColumnIcon, karyawan: UsersIcon, cabang: StoreIcon, pengaturan: SettingsIcon, pesanan: ClipboardListIcon, jadwal: CalendarDaysIcon, fitur: ToggleRightIcon, perangkat: SmartphoneIcon, tambahan: ShoppingBagIcon, absensi: CalendarClockIcon, komisi: BadgePercentIcon, paket: CreditCardIcon, alat: PrinterIcon, bantuan: CircleHelpIcon,
  dapur: ChefHatIcon, pekerjaan: ClipboardListIcon, servis: WrenchIcon, sewa: CalendarRangeIcon, produksi: FactoryIcon, proyek: FolderOpenIcon, toko_online: GlobeIcon,
};
const BAGIAN: Record<string, LucideIcon> = { proses: RefreshCwIcon, 'siap-diambil': PackageCheckIcon, antrean: TicketIcon, keluar: ArrowUpRightIcon, kembali: Undo2Icon, tagihan: ReceiptTextIcon, diproses: HourglassIcon, tugas: ListChecksIcon };
export const ikonModul = (modul: string, bagian?: string | null): LucideIcon => (bagian ? BAGIAN[bagian] : undefined) ?? IKON[modul] ?? PackageIcon;
