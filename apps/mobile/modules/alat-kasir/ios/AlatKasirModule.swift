import CoreBluetooth
import ExpoModulesCore
import UIKit

/// iPhone cuma bisa Bluetooth hemat daya (BLE). Printer yang cuma punya Bluetooth biasa nggak bakal ketemu di sini.
public class AlatKasirModule: Module {
  private lazy var printer = PrinterBle()

  public func definition() -> ModuleDefinition {
    Name("AlatKasir")

    AsyncFunction("siap") { (promise: Promise) in
      self.printer.siap { promise.resolve($0) }
    }.runOnQueue(.main)

    AsyncFunction("daftar") { (promise: Promise) in
      self.printer.daftar { promise.resolve($0.map { ["id": $0.identifier.uuidString, "nama": $0.name ?? ""] }) }
    }.runOnQueue(.main)

    AsyncFunction("cetak") { (id: String, isi: Data, promise: Promise) in
      self.printer.cetak(id, isi) { galat in
        if let galat { promise.reject("PRINTER", galat) } else { promise.resolve() }
      }
    }.runOnQueue(.main)

    AsyncFunction("kecilkan") { (berkas: String, maks: Int) -> String in
      try kecilkan(berkas, maks)
    }

    /// Logo dari galeri: dimuat utuh dalam 400x400 di atas putih, tanpa keterangan foto aslinya.
    AsyncFunction("logo") { (isi: Data, maks: Int) -> String in
      guard let asli = UIImage(data: isi), asli.size.width > 0, asli.size.height > 0 else { throw FotoGagal() }
      return try keJpeg(pas(asli, CGSize(width: 400, height: 400), penuh: false), maks)
    }

    /// Foto toko dari galeri: sisi panjangnya paling besar `sisi`, ditegakkan dulu, dan keterangan fotonya (tempat, jam, HP) nggak ikut.
    AsyncFunction("foto") { (isi: Data, sisi: Int, maks: Int) -> String in
      guard (100...1600).contains(sisi), let asli = UIImage(data: isi), asli.size.width > 0, asli.size.height > 0 else { throw FotoGagal() }
      let kecil = min(CGFloat(sisi), max(asli.size.width, asli.size.height))
      return try keJpeg(pas(asli, CGSize(width: kecil, height: kecil), penuh: false), maks)
    }

    /// Satu bita tiap titik, 0 hitam sampai 255 putih. Diubah jadi titik cetak di packages/data/src/cetak.ts.
    AsyncFunction("abu") { (jpeg: String, lebar: Int, tinggi: Int) -> Data in
      guard (8...576).contains(lebar), (8...400).contains(tinggi), let isi = Data(base64Encoded: jpeg), let asli = UIImage(data: isi), asli.size.width > 0, asli.size.height > 0,
            let gambar = pas(asli, CGSize(width: lebar, height: tinggi), penuh: true).cgImage else { throw FotoGagal() }
      var titik = [UInt8](repeating: 255, count: lebar * tinggi)
      let jadi = titik.withUnsafeMutableBytes { alas -> Bool in
        guard let kertas = CGContext(data: alas.baseAddress, width: lebar, height: tinggi, bitsPerComponent: 8, bytesPerRow: lebar, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return false }
        kertas.draw(gambar, in: CGRect(x: 0, y: 0, width: lebar, height: tinggi))
        return true
      }
      guard jadi else { throw FotoGagal() }
      return Data(titik)
    }

    /// Database antreannya terkunci dan kuncinya nggak ikut pindah HP, jadi menyalinnya ke iCloud nggak ada gunanya.
    Function("jagaDariCadangan") { (berkas: String) -> Bool in
      for akhiran in ["", "-wal", "-shm"] {
        var alamat = URL(fileURLWithPath: berkas + akhiran)
        guard FileManager.default.fileExists(atPath: alamat.path) else { continue }
        var nilai = URLResourceValues()
        nilai.isExcludedFromBackup = true
        try? alamat.setResourceValues(nilai)
      }
      return true
    }
  }
}

private struct FotoGagal: Error {}
private func kecilkan(_ alamat: String, _ maks: Int) throws -> String {
  let berkas = (URL(string: alamat) ?? URL(fileURLWithPath: alamat)).standardizedFileURL.resolvingSymlinksInPath()
  let tempat = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].resolvingSymlinksInPath()
  guard berkas.path.hasPrefix(tempat.path + "/") else { throw FotoGagal() }
  defer { try? FileManager.default.removeItem(at: berkas) }
  guard let asli = UIImage(contentsOfFile: berkas.path), asli.size.width > 0, asli.size.height > 0 else { throw FotoGagal() }
  let ukuran = CGSize(width: 360, height: 480)
  let kali = max(ukuran.width / asli.size.width, ukuran.height / asli.size.height)
  let jadi = CGSize(width: asli.size.width * kali, height: asli.size.height * kali)
  let bentuk = UIGraphicsImageRendererFormat()
  bentuk.scale = 1
  let kecil = UIGraphicsImageRenderer(size: ukuran, format: bentuk).image { _ in
    asli.draw(in: CGRect(x: (ukuran.width - jadi.width) / 2, y: (ukuran.height - jadi.height) / 2, width: jadi.width, height: jadi.height))
  }
  return try keJpeg(kecil, maks)
}

/// `penuh` menambah putih di pinggirnya sampai ukurannya persis. Tanpa itu, ukurannya ikut bentuk gambarnya.
private func pas(_ asli: UIImage, _ kotak: CGSize, penuh: Bool) -> UIImage {
  let kali = min(kotak.width / asli.size.width, kotak.height / asli.size.height)
  let jadi = CGSize(width: max(1, (asli.size.width * kali).rounded(.down)), height: max(1, (asli.size.height * kali).rounded(.down)))
  let kertas = penuh ? kotak : jadi
  let bentuk = UIGraphicsImageRendererFormat()
  bentuk.scale = 1
  bentuk.opaque = true
  return UIGraphicsImageRenderer(size: kertas, format: bentuk).image { k in
    UIColor.white.setFill()
    k.fill(CGRect(origin: .zero, size: kertas))
    asli.draw(in: CGRect(x: (kertas.width - jadi.width) / 2, y: 0, width: jadi.width, height: jadi.height))
  }
}

private func keJpeg(_ gambar: UIImage, _ maks: Int) throws -> String {
  for mutu in stride(from: 0.8, through: 0.2, by: -0.12) {
    if let teks = gambar.jpegData(compressionQuality: mutu)?.base64EncodedString(), teks.count <= maks { return teks }
  }
  throw FotoGagal()
}

/// Satu pekerjaan sekali jalan. Semuanya di antrean utama, jadi nggak ada yang balapan.
private final class PrinterBle: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
  private var pusat: CBCentralManager?
  private var nunggu: [() -> Void] = []
  private var ketemu: [UUID: CBPeripheral] = [:]
  private var kini: CBPeripheral?
  private var sisa = Data()
  private var tujuan: CBCharacteristic?
  private var cara: CBCharacteristicWriteType = .withoutResponse
  private var belumDicek = 0
  private var selesai: ((String?) -> Void)?
  private var batas: DispatchWorkItem?
  /// Layanan yang dipakai printer struk BLE. Yang di atas didahulukan.
  private static let kenal = ["18F0", "FF00", "FFE0", "49535343-FE7D-4AE5-8FA9-9FAFD205E455", "E7810A71-73AE-499D-8C15-FAA9AEF0C3F2"].map { CBUUID(string: $0) }

  func siap(_ jawab: @escaping (String) -> Void) {
    nyala {
      switch self.pusat?.state {
      case .poweredOn: jawab("siap")
      case .unauthorized: jawab("izin")
      case .unsupported: jawab("tidak_ada")
      default: jawab("mati")
      }
    }
  }

  /// Dialog izinnya baru muncul waktu CBCentralManager pertama kali dibuat.
  private func nyala(_ kerja: @escaping () -> Void) {
    if let pusat, pusat.state != .unknown, pusat.state != .resetting { kerja(); return }
    nunggu.append(kerja)
    if pusat == nil { pusat = CBCentralManager(delegate: self, queue: .main) }
  }
  func centralManagerDidUpdateState(_ central: CBCentralManager) {
    if central.state == .unknown || central.state == .resetting { return }
    let kerja = nunggu
    nunggu = []
    kerja.forEach { $0() }
    if central.state != .poweredOn { akhiri("Bluetooth-nya mati") }
  }

  func daftar(_ jawab: @escaping ([CBPeripheral]) -> Void) {
    nyala {
      guard let pusat = self.pusat, pusat.state == .poweredOn else { jawab([]); return }
      self.ketemu = [:]
      pusat.scanForPeripherals(withServices: nil)
      DispatchQueue.main.asyncAfter(deadline: .now() + 6) {
        pusat.stopScan()
        jawab(self.ketemu.values.filter { !($0.name ?? "").isEmpty }.sorted { ($0.name ?? "").lowercased() < ($1.name ?? "").lowercased() })
      }
    }
  }
  func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral, advertisementData: [String: Any], rssi RSSI: NSNumber) {
    ketemu[peripheral.identifier] = peripheral
  }

  func cetak(_ id: String, _ isi: Data, _ jawab: @escaping (String?) -> Void) {
    nyala {
      guard self.selesai == nil else { jawab("Masih nyetak yang tadi"); return }
      guard let pusat = self.pusat, pusat.state == .poweredOn, let nomor = UUID(uuidString: id), !isi.isEmpty, isi.count <= 200_000,
            let alat = self.ketemu[nomor] ?? pusat.retrievePeripherals(withIdentifiers: [nomor]).first else { jawab("Printernya nggak ketemu"); return }
      self.selesai = jawab
      self.sisa = isi
      self.tujuan = nil
      self.kini = alat
      alat.delegate = self
      self.pasangBatas(10)
      pusat.connect(alat)
    }
  }
  private func pasangBatas(_ detik: Double) {
    batas?.cancel()
    let b = DispatchWorkItem { [weak self] in self?.akhiri("Printernya nggak nyahut") }
    batas = b
    DispatchQueue.main.asyncAfter(deadline: .now() + detik, execute: b)
  }
  private func akhiri(_ galat: String?) {
    guard let jawab = selesai else { return }
    selesai = nil
    batas?.cancel()
    sisa = Data()
    if let kini { pusat?.cancelPeripheralConnection(kini) }
    kini = nil
    tujuan = nil
    jawab(galat)
  }
  func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
    guard peripheral === kini else { return }
    peripheral.discoverServices(nil)
  }
  func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?) { if peripheral === kini { akhiri("Printernya nggak nyahut") } }
  func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?) { if peripheral === kini { akhiri("Sambungan ke printernya putus") } }
  func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
    guard peripheral === kini else { return }
    let layanan = peripheral.services ?? []
    guard error == nil, !layanan.isEmpty else { akhiri("Alat ini bukan printer"); return }
    belumDicek = layanan.count
    layanan.forEach { peripheral.discoverCharacteristics(nil, for: $0) }
  }
  func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
    guard peripheral === kini, tujuan == nil else { return }
    belumDicek -= 1
    guard belumDicek == 0 else { return }
    /* Cuma layanan yang dikenal. Menulis ke alat yang nggak dikenal bisa mengubah pengaturannya. */
    let urut = Self.kenal.compactMap { k in peripheral.services?.first { $0.uuid == k } }
    let bisa = urut.flatMap { $0.characteristics ?? [] }.first { $0.properties.contains(.writeWithoutResponse) || $0.properties.contains(.write) }
    guard let bisa else { akhiri("Alat ini bukan printer yang dikenal"); return }
    tujuan = bisa
    cara = bisa.properties.contains(.write) ? .withResponse : .withoutResponse
    pasangBatas(25)
    kirim()
  }
  private func kirim() {
    guard let kini, let tujuan else { return }
    let sekali = max(20, min(kini.maximumWriteValueLength(for: cara), 180))
    while !sisa.isEmpty {
      if cara == .withoutResponse && !kini.canSendWriteWithoutResponse { return }
      let potong = sisa.prefix(sekali)
      sisa = Data(sisa.dropFirst(potong.count))
      kini.writeValue(Data(potong), for: tujuan, type: cara)
      if cara == .withResponse { return }
    }
    /* Kalau langsung diputus, baris terakhirnya sering nggak ikut kecetak. */
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { [weak self] in
      if self?.kini === kini { self?.akhiri(nil) }
    }
  }
  func peripheralIsReady(toSendWriteWithoutResponse peripheral: CBPeripheral) { if peripheral === kini { kirim() } }
  func peripheral(_ peripheral: CBPeripheral, didWriteValueFor characteristic: CBCharacteristic, error: Error?) {
    guard peripheral === kini else { return }
    if error != nil { akhiri("Sambungan ke printernya putus") } else { kirim() }
  }
}
