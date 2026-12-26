/**
 * Pembuat berkas Excel (.xlsx) tanpa pustaka tambahan. Berkasnya zip berisi XML, jadi cukup ditulis langsung.
 * Tulisan orang selalu masuk sebagai teks, tidak pernah sebagai rumus. Satu-satunya rumus adalah jumlah yang mengikuti filter.
 */
export type JenisKolom = 'teks' | 'rupiah' | 'angka' | 'persen' | 'tanggal';
export type Sel = string | number | null;
export interface KolomExcel { judul: string; jenis: JenisKolom; lebar?: number; /** Batang kecil di dalam selnya. */ batang?: boolean; /** Jumlahnya ditulis di atas tabel dan ikut berubah waktu difilter. */ jumlah?: boolean }
export interface GrafikExcel { judul: string; lembar: string; label: number; nilai: number; mendatar?: boolean; paling?: number }
export interface LembarExcel { nama: string; judul: string; ket: string; kolom: KolomExcel[]; baris: Sel[][]; catatan?: string[]; grafik?: GrafikExcel[] }

const HIJAU = '005C3D', MUDA = 'EFF9F3', BATANG = '9FD8B4', GARIS = 'DDE7E0', PUDAR = '5B6B62';
const FORMAT: Record<JenisKolom, number> = { teks: 0, rupiah: 164, angka: 3, persen: 9, tanggal: 166 };
const URUT: JenisKolom[] = ['teks', 'rupiah', 'angka', 'persen', 'tanggal'];
const MULAI = 5; // baris kepala tabel
const xml = (t: string) => t.replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const huruf = (n: number): string => (n >= 26 ? huruf(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + (n % 26));
/** 2026-12-26 jadi nomor hari yang dimengerti Excel. */
const nomorHari = (t: string) => Date.parse(`${t.slice(0, 10)}T00:00:00Z`) / 86400000 + 25569;
const KEPALA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PAKET = 'http://schemas.openxmlformats.org/package/2006';

/* Gaya sel: 0 polos, 1 judul, 2 keterangan, 3 kepala kiri, 4 kepala kanan, 5 label jumlah, 6 sampai 10 isi, 11 sampai 15 jumlah, 16 catatan, 17 angka pecahan. */
const gayaIsi = (j: JenisKolom) => 6 + URUT.indexOf(j), gayaJumlah = (j: JenisKolom) => 11 + URUT.indexOf(j);
const GAYA = (() => {
  const xf = (font: number, isi: number, garis: number, format: number, rata: string, bungkus = false) => `<xf numFmtId="${format}" fontId="${font}" fillId="${isi}" borderId="${garis}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${rata}" vertical="center"${bungkus ? ' wrapText="1"' : ''}/></xf>`;
  const rata = (j: JenisKolom) => (j === 'teks' || j === 'tanggal' ? 'left' : 'right');
  const font = (u: number, warna: string, tebal = false) => `<font>${tebal ? '<b/>' : ''}<sz val="${u}"/><color rgb="FF${warna}"/><name val="Calibri"/><family val="2"/></font>`;
  const isi = (w: string) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${w}"/><bgColor indexed="64"/></patternFill></fill>`;
  const xfs = [xf(0, 0, 0, 0, 'left'), xf(1, 2, 0, 0, 'left'), xf(2, 0, 0, 0, 'left'), xf(3, 2, 0, 0, 'left'), xf(3, 2, 0, 0, 'right'), xf(4, 3, 0, 0, 'left'), ...URUT.map((j) => xf(0, 0, 1, FORMAT[j], rata(j))), ...URUT.map((j) => xf(4, 3, 0, FORMAT[j], rata(j))), xf(0, 0, 0, 0, 'left', true), xf(0, 0, 1, 165, 'right')];
  return `${KEPALA}<styleSheet ${NS}><numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;Rp&quot;#,##0;[Red]-&quot;Rp&quot;#,##0"/><numFmt numFmtId="165" formatCode="#,##0.0##"/><numFmt numFmtId="166" formatCode="[$-421]ddd, d mmm yyyy"/></numFmts>`
    + `<fonts count="5">${font(11, '1C2B22')}${font(18, 'FFFFFF', true)}${font(11, PUDAR)}${font(11, 'FFFFFF', true)}${font(11, HIJAU, true)}</fonts>`
    + `<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${isi(HIJAU)}${isi(MUDA)}</fills>`
    + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FF${GARIS}"/></bottom><diagonal/></border></borders>`
    + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>`
    + `<dxfs count="1"><dxf><fill><patternFill patternType="solid"><fgColor rgb="FF${MUDA}"/><bgColor rgb="FF${MUDA}"/></patternFill></fill></dxf></dxfs>`
    + '<tableStyles count="1" defaultTableStyle="BantuUMKM" defaultPivotStyle="PivotStyleLight16"><tableStyle name="BantuUMKM" pivot="0" count="1"><tableStyleElement type="secondRowStripe" dxfId="0"/></tableStyle></tableStyles></styleSheet>';
})();

function susunLembar(l: LembarExcel, nomor: number, teks: (t: string) => number) {
  const tulis = (alamat: string, gaya: number, nilai: Sel, jenis: JenisKolom = 'teks') => {
    if (nilai === null || nilai === '') return `<c r="${alamat}" s="${gaya}"/>`;
    if (jenis === 'teks') return `<c r="${alamat}" s="${gaya}" t="s"><v>${teks(String(nilai))}</v></c>`;
    const angka = jenis === 'tanggal' ? nomorHari(String(nilai)) : Number(nilai);
    return Number.isFinite(angka) ? `<c r="${alamat}" s="${gaya}"><v>${angka}</v></c>` : `<c r="${alamat}" s="${gaya}"/>`;
  };
  const lebar = Math.max(l.kolom.length, 4), ujung = huruf(l.kolom.length - 1), akhir = MULAI + Math.max(l.baris.length, 1);
  const jumlah = l.kolom.some((k) => k.jumlah) && l.baris.length > 0;
  const barisnya = [
    `<row r="1" ht="36" customHeight="1">${Array.from({ length: lebar }, (_, n) => tulis(`${huruf(n)}1`, 1, n ? null : l.judul)).join('')}</row>`,
    `<row r="2" ht="22" customHeight="1">${tulis('A2', 2, l.ket)}</row>`,
    jumlah ? `<row r="4" ht="24" customHeight="1">${l.kolom.map((k, n) => { const h = huruf(n); return k.jumlah ? `<c r="${h}4" s="${gayaJumlah(k.jenis)}"><f>SUBTOTAL(109,${h}${MULAI + 1}:${h}${akhir})</f><v>${l.baris.reduce((a, b) => a + (Number(b[n]) || 0), 0)}</v></c>` : tulis(`${h}4`, 5, n ? null : 'Jumlah yang kelihatan'); }).join('')}</row>` : '',
    `<row r="${MULAI}" ht="26" customHeight="1">${l.kolom.map((k, n) => tulis(`${huruf(n)}${MULAI}`, k.jenis === 'teks' || k.jenis === 'tanggal' ? 3 : 4, k.judul)).join('')}</row>`,
    ...(l.baris.length ? l.baris : [l.kolom.map(() => null)]).map((b, i) => `<row r="${MULAI + 1 + i}" ht="21" customHeight="1">${l.kolom.map((k, n) => tulis(`${huruf(n)}${MULAI + 1 + i}`, k.jenis === 'angka' && !Number.isInteger(Number(b[n] ?? 0)) ? 17 : gayaIsi(k.jenis), b[n] ?? null, k.jenis)).join('')}</row>`),
    ...(l.catatan ?? []).map((c, i) => `<row r="${akhir + 2 + i}" ht="34" customHeight="1">${tulis(`A${akhir + 2 + i}`, 16, c)}</row>`),
  ];
  const gabung = [`A1:${huruf(lebar - 1)}1`, `A2:${huruf(lebar - 1)}2`, ...(l.catatan ?? []).map((_, i) => `A${akhir + 2 + i}:${huruf(lebar - 1)}${akhir + 2 + i}`)];
  const batang = l.kolom.flatMap((k, n) => (k.batang && l.baris.length ? [`<conditionalFormatting sqref="${huruf(n)}${MULAI + 1}:${huruf(n)}${akhir}"><cfRule type="dataBar" priority="${n + 1}"><dataBar><cfvo type="num" val="0"/><cfvo type="max"/><color rgb="FF${BATANG}"/></dataBar></cfRule></conditionalFormatting>`] : []));
  const gambar = !!l.grafik?.length;
  const isi = `${KEPALA}<worksheet ${NS} xmlns:r="${REL}"><sheetPr><tabColor rgb="FF${HIJAU}"/><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"${nomor === 1 ? ' tabSelected="1"' : ''}><pane ySplit="${MULAI}" topLeftCell="A${MULAI + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${MULAI + 1}" sqref="A${MULAI + 1}"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/>`
    + `<cols>${Array.from({ length: lebar }, (_, n) => `<col min="${n + 1}" max="${n + 1}" width="${l.kolom[n]?.lebar ?? (l.kolom[n]?.jenis === 'teks' ? 28 : 19)}" customWidth="1"/>`).join('')}</cols><sheetData>${barisnya.join('')}</sheetData><mergeCells count="${gabung.length}">${gabung.map((g) => `<mergeCell ref="${g}"/>`).join('')}</mergeCells>${batang.join('')}`
    + `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>${gambar ? '<drawing r:id="rId2"/>' : ''}<tableParts count="1"><tablePart r:id="rId1"/></tableParts></worksheet>`;
  const daerah = `A${MULAI}:${ujung}${akhir}`;
  const tabel = `${KEPALA}<table ${NS} id="${nomor}" name="Tabel${nomor}" displayName="Tabel${nomor}" ref="${daerah}" totalsRowShown="0"><autoFilter ref="${daerah}"/><tableColumns count="${l.kolom.length}">${l.kolom.map((k, n) => `<tableColumn id="${n + 1}" name="${xml(k.judul)}"/>`).join('')}</tableColumns><tableStyleInfo name="BantuUMKM" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>`;
  return { isi, tabel, lebar };
}

function susunGrafik(g: GrafikExcel, sumber: LembarExcel) {
  const banyak = Math.min(sumber.baris.length, g.paling ?? sumber.baris.length);
  const acuan = (k: number) => `'${sumber.nama}'!$${huruf(k)}$${MULAI + 1}:$${huruf(k)}$${MULAI + banyak}`;
  const isi = sumber.baris.slice(0, banyak);
  const tulisan = (kecil: number, warna: string, tebal = 0) => `<a:defRPr sz="${kecil}" b="${tebal}"><a:solidFill><a:srgbClr val="${warna}"/></a:solidFill></a:defRPr>`;
  const huruf2 = `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr>${tulisan(900, PUDAR)}</a:pPr><a:endParaRPr lang="id-ID"/></a:p></c:txPr>`;
  const tanggal = sumber.kolom[g.label]!.jenis === 'tanggal';
  const label = tanggal
    ? `<c:numRef><c:f>${xml(acuan(g.label))}</c:f><c:numCache><c:formatCode>d mmm</c:formatCode><c:ptCount val="${banyak}"/>${isi.map((b, i) => `<c:pt idx="${i}"><c:v>${nomorHari(String(b[g.label]))}</c:v></c:pt>`).join('')}</c:numCache></c:numRef>`
    : `<c:strRef><c:f>${xml(acuan(g.label))}</c:f><c:strCache><c:ptCount val="${banyak}"/>${isi.map((b, i) => `<c:pt idx="${i}"><c:v>${xml(String(b[g.label] ?? ''))}</c:v></c:pt>`).join('')}</c:strCache></c:strRef>`;
  return `${KEPALA}<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}"><c:roundedCorners val="0"/><c:chart>`
    + `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr>${tulisan(1400, '1C2B22', 1)}</a:pPr><a:r><a:rPr lang="id-ID" sz="1400" b="1"><a:solidFill><a:srgbClr val="1C2B22"/></a:solidFill></a:rPr><a:t>${xml(g.judul)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>`
    + `<c:barChart><c:barDir val="${g.mendatar ? 'bar' : 'col'}"/><c:grouping val="clustered"/><c:varyColors val="0"/><c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>${xml(sumber.kolom[g.nilai]!.judul)}</c:v></c:tx><c:spPr><a:solidFill><a:srgbClr val="${HIJAU}"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/><c:cat>${label}</c:cat><c:val><c:numRef><c:f>${xml(acuan(g.nilai))}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${banyak}"/>${isi.map((b, i) => `<c:pt idx="${i}"><c:v>${Number(b[g.nilai]) || 0}</c:v></c:pt>`).join('')}</c:numCache></c:numRef></c:val></c:ser><c:gapWidth val="45"/><c:axId val="111"/><c:axId val="222"/></c:barChart>`
    + `<c:catAx><c:axId val="111"/><c:scaling><c:orientation val="${g.mendatar ? 'maxMin' : 'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${g.mendatar ? 'l' : 'b'}"/><c:numFmt formatCode="${tanggal ? 'd mmm' : 'General'}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="${GARIS}"/></a:solidFill></a:ln></c:spPr>${huruf2}<c:crossAx val="222"/><c:crosses val="autoZero"/><c:auto val="0"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>`
    + `<c:valAx><c:axId val="222"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${g.mendatar ? 'b' : 'l'}"/><c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="${GARIS}"/></a:solidFill></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="#,##0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${huruf2}<c:crossAx val="111"/><c:crosses val="${g.mendatar ? 'max' : 'autoZero'}"/><c:crossBetween val="between"/></c:valAx>`
    + '</c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr></c:chartSpace>';
}

export function buatExcel(lembar: LembarExcel[]): Uint8Array {
  const kata = new Map<string, number>();
  let dipakai = 0;
  const teks = (t: string) => { dipakai += 1; const n = kata.get(t) ?? kata.size; kata.set(t, n); return n; };
  const isi: [string, string][] = [], jenis: string[] = [];
  const pakai = (alamat: string, tipe: string, x: string) => { isi.push([alamat, x]); jenis.push(`<Override PartName="/${alamat}" ContentType="application/vnd.openxmlformats-officedocument.${tipe}+xml"/>`); };
  const hubung = (daftar: [string, string][]) => `${KEPALA}<Relationships xmlns="${PAKET}/relationships">${daftar.map(([t, a], n) => `<Relationship Id="rId${n + 1}" Type="${REL}/${t}" Target="${a}"/>`).join('')}</Relationships>`;
  let grafikKe = 0;
  lembar.forEach((l, i) => {
    const n = i + 1, s = susunLembar(l, n, teks);
    pakai(`xl/worksheets/sheet${n}.xml`, 'spreadsheetml.worksheet', s.isi);
    pakai(`xl/tables/table${n}.xml`, 'spreadsheetml.table', s.tabel);
    isi.push([`xl/worksheets/_rels/sheet${n}.xml.rels`, hubung([['table', `../tables/table${n}.xml`], ...(l.grafik?.length ? [['drawing', `../drawings/drawing${n}.xml`] as [string, string]] : [])])]);
    if (!l.grafik?.length) return;
    const letak: string[] = [], rel: [string, string][] = [];
    l.grafik.forEach((g, ke) => {
      grafikKe += 1;
      pakai(`xl/charts/chart${grafikKe}.xml`, 'drawingml.chart', susunGrafik(g, lembar.find((x) => x.nama === g.lembar)!));
      rel.push(['chart', `../charts/chart${grafikKe}.xml`]);
      const atas = MULAI + ke * 18;
      letak.push(`<xdr:twoCellAnchor><xdr:from><xdr:col>${s.lebar + 1}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${atas}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${s.lebar + 12}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${atas + 16}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${ke + 2}" name="Grafik ${ke + 1}" descr="${xml(g.judul)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId${ke + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`);
    });
    pakai(`xl/drawings/drawing${n}.xml`, 'drawing', `${KEPALA}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}">${letak.join('')}</xdr:wsDr>`);
    isi.push([`xl/drawings/_rels/drawing${n}.xml.rels`, hubung(rel)]);
  });
  pakai('xl/workbook.xml', 'spreadsheetml.sheet.main', `${KEPALA}<workbook ${NS} xmlns:r="${REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${lembar.map((l, i) => `<sheet name="${xml(l.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`);
  pakai('xl/styles.xml', 'spreadsheetml.styles', GAYA);
  pakai('xl/sharedStrings.xml', 'spreadsheetml.sharedStrings', `${KEPALA}<sst ${NS} count="${dipakai}" uniqueCount="${kata.size}">${[...kata.keys()].map((t) => `<si><t xml:space="preserve">${xml(t)}</t></si>`).join('')}</sst>`);
  isi.push(['xl/_rels/workbook.xml.rels', hubung([...lembar.map((_, i) => ['worksheet', `worksheets/sheet${i + 1}.xml`] as [string, string]), ['styles', 'styles.xml'], ['sharedStrings', 'sharedStrings.xml']])]);
  isi.push(['_rels/.rels', hubung([['officeDocument', 'xl/workbook.xml']])]);
  return bungkus([['[Content_Types].xml', `${KEPALA}<Types xmlns="${PAKET}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${jenis.join('')}</Types>`], ...isi]);
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
/** Zip tanpa dipadatkan. */
function bungkus(berkas: [string, string][]): Uint8Array {
  const kode = new TextEncoder(), potong: Uint8Array[] = [], daftar: Uint8Array[] = [];
  let letak = 0;
  for (const [nama, teks] of berkas) {
    const n = kode.encode(nama), d = kode.encode(teks);
    let crc = 0xffffffff;
    for (const b of d) crc = CRC[(crc ^ b) & 255]! ^ (crc >>> 8);
    const umum = [20, 0x800, 0, 0, 0x5c21]; // versi, nama utf-8, tanpa padat, jam, 1 Jan 2026
    const susun = (tanda: number, awal: number[], akhir: number[][]) => {
      const b = new DataView(new ArrayBuffer(4 + awal.length * 2 + 12 + 4 + akhir.reduce((a, [u]) => a + u!, 0)));
      let p = 0;
      b.setUint32(p, tanda, true); p += 4;
      for (const x of awal) { b.setUint16(p, x, true); p += 2; }
      for (const x of [(crc ^ 0xffffffff) >>> 0, d.length, d.length]) { b.setUint32(p, x, true); p += 4; }
      for (const x of [n.length, 0]) { b.setUint16(p, x, true); p += 2; }
      for (const [u, x] of akhir) { if (u === 4) b.setUint32(p, x!, true); else b.setUint16(p, x!, true); p += u!; }
      return new Uint8Array(b.buffer);
    };
    potong.push(susun(0x04034b50, umum, []), n, d);
    daftar.push(susun(0x02014b50, [20, ...umum], [[2, 0], [2, 0], [2, 0], [4, 0], [4, letak]]), n);
    letak += 30 + n.length + d.length;
  }
  const lebar = daftar.reduce((a, b) => a + b.length, 0), tutup = new DataView(new ArrayBuffer(22));
  tutup.setUint32(0, 0x06054b50, true); tutup.setUint16(8, berkas.length, true); tutup.setUint16(10, berkas.length, true); tutup.setUint32(12, lebar, true); tutup.setUint32(16, letak, true);
  const semua = [...potong, ...daftar, new Uint8Array(tutup.buffer)], hasil = new Uint8Array(semua.reduce((a, b) => a + b.length, 0));
  let p = 0;
  for (const b of semua) { hasil.set(b, p); p += b.length; }
  return hasil;
}
