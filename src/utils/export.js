import { formatCurrencyFull } from './format';

function buildExportData(featureName, contacts, apis, results) {
  const { breakdown, fyTotal, monthlyTotal } = results;

  const summary = {
    featureName,
    contacts,
    fyYear: 'FY2027',
    monthlyTotal,
    annualTotal: fyTotal,
    breakdown: breakdown.map(b => ({
      category: b.label,
      monthly: b.monthly,
      annual: b.monthly * 12,
      percentOfTotal: fyTotal > 0 ? ((b.monthly * 12) / fyTotal) * 100 : 0,
    })),
    apis: apis.map(a => ({
      name: a.name,
      peakRPS: a.rps,
      avgCpuDurationMs: a.meta?.avgCpuDurationMs ?? null,
      avgSqlCpuMsPerRequest: a.meta?.avgSqlCpuMsPerRequest ?? null,
    })),
  };

  return summary;
}

export function exportJSON(featureName, contacts, apis, results) {
  const data = buildExportData(featureName, contacts, apis, results);
  const json = JSON.stringify(data, null, 2);
  downloadFile(json, 'application/json', `${safeName(featureName)}-cogs.json`);
}

export function exportCSV(featureName, contacts, apis, results) {
  const { breakdown, fyTotal, monthlyTotal } = results;
  const lines = [];

  lines.push('ODSP COGS Calculator Vibe 3 - FY2027');
  lines.push(`Feature Name,${csvEscape(featureName)}`);
  lines.push(`Contacts,${csvEscape(contacts)}`);
  lines.push('');

  lines.push('Cost Category,Monthly ($),Annual ($),% of Total');
  for (const b of breakdown) {
    const annual = b.monthly * 12;
    const pct = fyTotal > 0 ? ((annual / fyTotal) * 100).toFixed(1) : '0.0';
    lines.push(`${csvEscape(b.label)},${b.monthly.toFixed(2)},${annual.toFixed(2)},${pct}%`);
  }
  lines.push(`Total,${monthlyTotal.toFixed(2)},${fyTotal.toFixed(2)},100%`);
  lines.push('');

  if (apis.length > 0) {
    lines.push('API Details');
    lines.push('API Name,Peak RPS (FY27),Avg CPU Duration (ms),Avg SQL CPU (ms/req)');
    for (const a of apis) {
      lines.push([
        csvEscape(a.name),
        a.rps,
        a.meta?.avgCpuDurationMs?.toFixed(1) ?? '',
        a.meta?.avgSqlCpuMsPerRequest?.toFixed(2) ?? '',
      ].join(','));
    }
  }

  downloadFile(lines.join('\n'), 'text/csv', `${safeName(featureName)}-cogs.csv`);
}

export function exportExcel(featureName, contacts, apis, results, inputs) {
  const { monthlySpoApiCOGS, monthlySqlComputeCOGS, monthlyNetworkCOGS,
          monthlyStorageCOGS, monthlySqlStorageCOGS, monthlyTjCpsCOGS,
          monthlyOtherCOGS, monthlyTotal, fyTotal } = results;

  const n = inputs?.network || {};
  const s = inputs?.storage || {};
  const o = inputs?.other || {};

  // Recompute intermediates (mirrors engine.js logic)
  const RATES_FY27 = {
    spoApiPerCore: 8.527 / 5.69,
    sqlPerCore: 22.1 / 0.381,
    sqlStoragePerGB: 0.229,
    sqlStorageGBPer1MFiles: 9.954,
    azureBandwidthPerGB: 0.0124,
    bmOnPeakPerGB: 0.007,
    bmOffPeakPerGB: 0.0014,
    afdPerGB: 0.01185,
    lStoragePerGB: 2 * 0.0027,
    pReadsPerGB: 0.002 / 10 / 1.024,
    lWritesPerGB: (2 * 0.01) / 10 / 1.024,
    tjCpsPerKOps: (0.5 * 1.705 + 0.5 * 1.92) / 82.5,
  };

  // API intermediates
  let totalCpuCores = 0;
  let totalSqlCores = 0;
  const apiRows = [];
  for (const api of apis) {
    if (!api.meta || !api.rps) continue;
    const avgCpu = api.meta.avgCpuDurationMs || 0;
    const avgSqlCpu = api.meta.avgSqlCpuMsPerRequest || 0;
    const cpuCoresPerReq = 1.54 * avgCpu / 1000;
    const sqlCoresPerReq = avgSqlCpu / 1000;
    const cpuCores = api.rps * cpuCoresPerReq;
    const sqlCores = api.rps * sqlCoresPerReq;
    totalCpuCores += cpuCores;
    totalSqlCores += sqlCores;
    apiRows.push({ name: api.name, rps: api.rps, avgCpu, cpuCoresPerReq, cpuCores, avgSqlCpu, sqlCoresPerReq, sqlCores });
  }

  // Storage intermediates
  const totalUploadGB = (n.userUpload || 0) + (n.crossRegionS2SUploadPeak || 0) + (n.crossRegionS2SUploadOffPeak || 0);
  const totalDownloadGB = (n.userDownload || 0) + (n.crossRegionS2SDownloadPeak || 0) + (n.crossRegionS2SDownloadOffPeak || 0);
  const carryOverStorageFY27 = (s.carryOverMonths || 0) * totalUploadGB;
  const avgStoragePerMonth = totalUploadGB * (12 * 13 / 2) / 12;
  const writesGB = totalUploadGB;
  const readsGB = totalDownloadGB;

  // SQL Storage intermediates
  const avgFileSizeMB = s.avgFileSizeMB || 0;
  let carryOverFiles = 0, avgFileCount = 0, sqlStorageGB = 0;
  if (avgFileSizeMB > 0) {
    carryOverFiles = carryOverStorageFY27 * 1024 / avgFileSizeMB;
    avgFileCount = avgStoragePerMonth * 1024 / avgFileSizeMB;
    sqlStorageGB = (carryOverFiles + avgFileCount) / 1_000_000 * RATES_FY27.sqlStorageGBPer1MFiles;
  }

  // TimerJobs intermediates
  let fileCreateOps = 0;
  if (avgFileSizeMB > 0) fileCreateOps = (n.userUpload || 0) * 1024 / avgFileSizeMB;
  const additionalFileUpdateOps = o.additionalFileUpdateOps || 0;
  const totalOps = fileCreateOps + additionalFileUpdateOps;

  const monthlyRedisCOGS = o.monthlyRedisCOGS || 0;
  const monthlyMeTACOGS = o.monthlyMeTACOGS || 0;

  // Column index to letter (0=A, 1=B, ..., 25=Z)
  const colLetter = (idx) => String.fromCharCode(65 + idx);

  // Build a sparse row: entries is { colIndex: { value, type } }
  let currentRow = 0;
  function sparseRow(entries) {
    currentRow++;
    if (!entries || Object.keys(entries).length === 0) return `<row r="${currentRow}"/>`;
    const cells = Object.keys(entries).sort((a, b) => a - b).map(ci => {
      const { value, type } = entries[ci];
      const ref = `${colLetter(Number(ci))}${currentRow}`;
      if (type === 'n' && value !== '' && value != null) {
        return `<c r="${ref}" t="n"><v>${Number(value)}</v></c>`;
      }
      return `<c r="${ref}" t="inlineStr"><is><t>${xmlEscape(value ?? '')}</t></is></c>`;
    });
    return `<row r="${currentRow}">${cells.join('')}</row>`;
  }
  const S = (v) => ({ value: v, type: 's' });
  const N = (v) => ({ value: v, type: 'n' });

  // ===== CalculatorV2 sheet =====
  currentRow = 0;
  let calcXml = '';
  calcXml += sparseRow({}); // Row 1 empty
  calcXml += sparseRow({ 0: S('ODSP COGS Calculator Vibe 3'), 1: S('Filled in values.') }); // Row 2
  calcXml += sparseRow({}); // Row 3
  calcXml += sparseRow({ 0: S('Feature Name'), 1: S(featureName || '') }); // Row 4
  calcXml += sparseRow({ 0: S('PM and Eng Contacts'), 1: S(contacts || '') }); // Row 5
  calcXml += sparseRow({}); // Row 6

  // SPO APIs & SQL Compute header
  calcXml += sparseRow({ 0: S('SPO APIs & SQL Compute'), 1: S('FY 2027 (Full Year)'), 5: S('SPO APIs'), 9: S('SQL Compute') }); // Row 7
  calcXml += sparseRow({ 0: S('API Name'), 1: S('RPS (peak)'), 5: S('Avg CPU Duration (ms)'), 6: S('CPU Cores/request'), 7: S('FY27 CPU cores'), 9: S('Avg SQL CPU (ms/req)'), 10: S('SQL Cores/request'), 11: S('FY27 SQL cores') }); // Row 8

  for (const a of apiRows) {
    calcXml += sparseRow({ 0: S(a.name), 1: N(a.rps), 5: N(a.avgCpu), 6: N(a.cpuCoresPerReq), 7: N(a.cpuCores), 9: N(a.avgSqlCpu), 10: N(a.sqlCoresPerReq), 11: N(a.sqlCores) });
  }

  calcXml += sparseRow({ 0: S('Monthly SPO API COGS (v2)'), 1: N(monthlySpoApiCOGS), 5: S('SUM'), 7: N(totalCpuCores), 9: S('SUM'), 11: N(totalSqlCores) });
  calcXml += sparseRow({ 0: S('Monthly SQL COGS (v2)'), 1: N(monthlySqlComputeCOGS) });
  calcXml += sparseRow({});

  // Network
  calcXml += sparseRow({ 0: S('Network'), 1: S('FY 2027 (Full Year)') });
  calcXml += sparseRow({ 0: S('User - Upload, Monthly (GB)'), 1: N(n.userUpload || 0) });
  calcXml += sparseRow({ 0: S('User - Download, Monthly (GB)'), 1: N(n.userDownload || 0) });
  calcXml += sparseRow({ 0: S('In-Region S2S - Upload, Monthly (GB)'), 1: N(n.inRegionS2SUpload || 0) });
  calcXml += sparseRow({ 0: S('In-Region S2S - Download, Monthly (GB)'), 1: N(n.inRegionS2SDownload || 0) });
  calcXml += sparseRow({ 0: S('Cross-Region S2S - Upload, Business Hrs, Monthly (GB)'), 1: N(n.crossRegionS2SUploadPeak || 0) });
  calcXml += sparseRow({ 0: S('Cross-Region S2S - Download, Business Hrs, Monthly (GB)'), 1: N(n.crossRegionS2SDownloadPeak || 0) });
  calcXml += sparseRow({ 0: S('Cross-Region S2S - Upload, Off-Peak, Monthly (GB)'), 1: N(n.crossRegionS2SUploadOffPeak || 0) });
  calcXml += sparseRow({ 0: S('Cross-Region S2S - Download, Off-Peak, Monthly (GB)'), 1: N(n.crossRegionS2SDownloadOffPeak || 0) });
  calcXml += sparseRow({ 0: S('Monthly Networking COGS (v2)'), 1: N(monthlyNetworkCOGS) });
  calcXml += sparseRow({});

  // Storage
  calcXml += sparseRow({ 0: S('Storage'), 1: S('FY 2027 (Full Year)') });
  calcXml += sparseRow({ 0: S('Carry-Over Storage from previous FY (GB)'), 1: N(carryOverStorageFY27) });
  calcXml += sparseRow({ 0: S('Remaining Months in new Fiscal Year (No)'), 1: N(12) });
  calcXml += sparseRow({ 0: S('Resulting Average Storage per Month (GB) (Logical)'), 1: N(avgStoragePerMonth) });
  calcXml += sparseRow({ 0: S('Writes (GB)'), 1: N(writesGB) });
  calcXml += sparseRow({ 0: S('Reads (GB)'), 1: N(readsGB) });
  calcXml += sparseRow({ 0: S('Monthly Storage COGS (v2)'), 1: N(monthlyStorageCOGS) });
  calcXml += sparseRow({});

  // SQL Storage
  calcXml += sparseRow({ 0: S('SQL Storage'), 1: S('FY 2027 (Full Year)') });
  calcXml += sparseRow({ 0: S('Average Upload File Size (MB)'), 1: N(avgFileSizeMB) });
  calcXml += sparseRow({ 0: S('Carry-Over File Storage from previous FY (Count)'), 1: N(carryOverFiles) });
  calcXml += sparseRow({ 0: S('Resulting Average File Storage per Month (Count)'), 1: N(avgFileCount) });
  calcXml += sparseRow({ 0: S('SQL Storage Allocation (GB) (Logical)'), 1: N(sqlStorageGB) });
  calcXml += sparseRow({ 0: S('Monthly SQL Storage COGS (v2)'), 1: N(monthlySqlStorageCOGS) });
  calcXml += sparseRow({});

  // TimerJobs and CPS
  calcXml += sparseRow({ 0: S('TimerJobs and CPS'), 1: S('FY 2027 (Full Year)') });
  calcXml += sparseRow({ 0: S('Resulting File Create Operations (Count)'), 1: N(fileCreateOps) });
  calcXml += sparseRow({ 0: S('Additional File Update Operations (Count)'), 1: N(additionalFileUpdateOps) });
  calcXml += sparseRow({ 0: S('Total File Create & Update Operations (Count)'), 1: N(totalOps) });
  calcXml += sparseRow({ 0: S('Monthly TimerJob and CPS COGS (v2)'), 1: N(monthlyTjCpsCOGS) });
  calcXml += sparseRow({});

  // Other
  calcXml += sparseRow({ 0: S('Other'), 1: S('FY 2027 (Full Year)') });
  calcXml += sparseRow({ 0: S('Monthly Redis COGS'), 1: N(monthlyRedisCOGS) });
  calcXml += sparseRow({ 0: S('Monthly MeTA COGS'), 1: N(monthlyMeTACOGS) });
  calcXml += sparseRow({ 0: S('Monthly Other COGS'), 1: N(monthlyOtherCOGS) });
  calcXml += sparseRow({});

  // Totals
  calcXml += sparseRow({ 0: S('Monthly COGS - Total'), 1: N(monthlyTotal) });
  calcXml += sparseRow({});
  calcXml += sparseRow({ 0: S('Annualized COGS - Total'), 1: N(fyTotal) });
  calcXml += sparseRow({});

  // COGS Allocations
  calcXml += sparseRow({ 0: S('COGS Allocations'), 1: S('FY 2027 (Full Year)') });
  calcXml += sparseRow({ 0: S('SPO API COGS'), 1: N(12 * monthlySpoApiCOGS) });
  calcXml += sparseRow({ 0: S('SQL COGS'), 1: N(12 * (monthlySqlComputeCOGS + monthlySqlStorageCOGS)) });
  calcXml += sparseRow({ 0: S('Networking COGS'), 1: N(12 * monthlyNetworkCOGS) });
  calcXml += sparseRow({ 0: S('Storage COGS'), 1: N(12 * monthlyStorageCOGS) });
  calcXml += sparseRow({ 0: S('TJ/CPS COGS'), 1: N(12 * monthlyTjCpsCOGS) });
  calcXml += sparseRow({ 0: S('Redis COGS'), 1: N(12 * monthlyRedisCOGS) });
  calcXml += sparseRow({ 0: S('MeTA COGS'), 1: N(12 * monthlyMeTACOGS) });
  calcXml += sparseRow({ 0: S('Fiscal Year COGS - Total'), 1: N(fyTotal) });

  // ===== APIsV2 sheet =====
  currentRow = 0;
  let apisXml = '';
  apisXml += sparseRow({ 0: S('Name of API'), 1: S('Number of API calls (sum)'), 2: S('CPU duration per call (avg)'), 3: S('SQL RTs (avg)'), 4: S('SQL Duration (avg)'), 5: S('AvgSqlCpuMsPerRequest') });
  for (const a of apis) {
    apisXml += sparseRow({
      0: S(a.name),
      1: N(a.rps || 0),
      2: N(a.meta?.avgCpuDurationMs ?? 0),
      3: N(a.meta?.avgSqlRts ?? 0),
      4: N(a.meta?.avgSqlDurationMs ?? 0),
      5: N(a.meta?.avgSqlCpuMsPerRequest ?? 0),
    });
  }

  // ===== RatesV2 sheet =====
  currentRow = 0;
  let ratesXml = '';
  ratesXml += sparseRow({}); // Row 1
  ratesXml += sparseRow({ 1: S('FY27') }); // Row 2
  ratesXml += sparseRow({}); // Row 3
  ratesXml += sparseRow({ 0: S('SPO API $/Core'), 1: N(RATES_FY27.spoApiPerCore) }); // Row 4
  ratesXml += sparseRow({ 0: S('SQL $/Core'), 1: N(RATES_FY27.sqlPerCore) }); // Row 5
  ratesXml += sparseRow({ 0: S('SQL L-Storage $/GB'), 1: N(RATES_FY27.sqlStoragePerGB) }); // Row 6
  ratesXml += sparseRow({ 0: S('SQL L-Storage GB/1M Files'), 1: N(RATES_FY27.sqlStorageGBPer1MFiles) }); // Row 7
  ratesXml += sparseRow({}); // Row 8
  ratesXml += sparseRow({ 0: S('Network') }); // Row 9
  ratesXml += sparseRow({ 0: S('Azure Bandwidth $/GB'), 1: N(RATES_FY27.azureBandwidthPerGB) }); // Row 10
  ratesXml += sparseRow({ 0: S('BM (on-peak) $/GB'), 1: N(RATES_FY27.bmOnPeakPerGB) }); // Row 11
  ratesXml += sparseRow({ 0: S('BM (off-peak) $/GB'), 1: N(RATES_FY27.bmOffPeakPerGB) }); // Row 12
  ratesXml += sparseRow({ 0: S('AFD $/GB'), 1: N(RATES_FY27.afdPerGB) }); // Row 13
  ratesXml += sparseRow({}); // Row 14
  ratesXml += sparseRow({ 0: S('Storage') }); // Row 15
  ratesXml += sparseRow({ 0: S('L-Storage $/GB'), 1: N(RATES_FY27.lStoragePerGB) }); // Row 16
  ratesXml += sparseRow({ 0: S('P-Reads $/GB'), 1: N(RATES_FY27.pReadsPerGB) }); // Row 17
  ratesXml += sparseRow({ 0: S('L-Writes $/GB'), 1: N(RATES_FY27.lWritesPerGB) }); // Row 18
  ratesXml += sparseRow({}); // Row 19
  ratesXml += sparseRow({}); // Row 20
  ratesXml += sparseRow({ 0: S('Other Costs'), 1: S('$/1k Ops') }); // Row 21
  ratesXml += sparseRow({ 0: S('TimerJobs and CPS'), 1: N(RATES_FY27.tjCpsPerKOps) }); // Row 22

  const xlsx = buildXlsx([
    { name: 'CalculatorV2', data: calcXml },
    { name: 'APIsV2', data: apisXml },
    { name: 'RatesV2', data: ratesXml },
  ]);

  downloadFile(xlsx, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    `${safeName(featureName)}-cogs.xlsx`, true);
}

// --- Helpers ---

function safeName(name) {
  return (name || 'feature').replace(/[^a-zA-Z0-9-_]/g, '_').substring(0, 50);
}

function csvEscape(val) {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function downloadFile(content, mimeType, filename, isBinary = false) {
  let blob;
  if (isBinary) {
    blob = content; // already a Blob
  } else {
    blob = new Blob([content], { type: mimeType });
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// --- Minimal XLSX builder (no library needed) ---

function xmlEscape(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function cell(value, type) {
  if (type === 'n' && value !== '' && value != null) {
    return `<c t="n"><v>${Number(value)}</v></c>`;
  }
  return `<c t="inlineStr"><is><t>${xmlEscape(value)}</t></is></c>`;
}

function row(cells) {
  return `<row>${cells.join('')}</row>`;
}

function buildXlsx(sheets) {
  // Use JSZip-like approach with raw zip construction
  // For simplicity, we'll use a Blob-based approach with the minimal OOXML structure
  const files = {};

  // [Content_Types].xml
  let contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  contentTypes += '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">';
  contentTypes += '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>';
  contentTypes += '<Default Extension="xml" ContentType="application/xml"/>';
  contentTypes += '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>';
  sheets.forEach((_, i) => {
    contentTypes += `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`;
  });
  contentTypes += '</Types>';
  files['[Content_Types].xml'] = contentTypes;

  // _rels/.rels
  let rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  rels += '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
  rels += '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>';
  rels += '</Relationships>';
  files['_rels/.rels'] = rels;

  // xl/workbook.xml
  let workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  workbook += '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
  workbook += '<sheets>';
  sheets.forEach((s, i) => {
    workbook += `<sheet name="${xmlEscape(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`;
  });
  workbook += '</sheets></workbook>';
  files['xl/workbook.xml'] = workbook;

  // xl/_rels/workbook.xml.rels
  let wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  wbRels += '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
  sheets.forEach((_, i) => {
    wbRels += `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`;
  });
  wbRels += '</Relationships>';
  files['xl/_rels/workbook.xml.rels'] = wbRels;

  // Worksheet files
  sheets.forEach((s, i) => {
    let sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    sheet += '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    sheet += `<sheetData>${s.data}</sheetData>`;
    sheet += '</worksheet>';
    files[`xl/worksheets/sheet${i + 1}.xml`] = sheet;
  });

  // Build ZIP using the compression streams API or manual ZIP
  return buildZipBlob(files);
}

function buildZipBlob(files) {
  const entries = Object.entries(files);
  const parts = [];
  const centralDir = [];
  let offset = 0;

  for (const [name, content] of entries) {
    const nameBytes = new TextEncoder().encode(name);
    const contentBytes = new TextEncoder().encode(content);
    const crc = crc32(contentBytes);

    // Local file header
    const localHeader = new ArrayBuffer(30 + nameBytes.length);
    const lv = new DataView(localHeader);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0, true); // flags
    lv.setUint16(8, 0, true); // compression (store)
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0, true); // mod date
    lv.setUint32(14, crc, true); // crc32
    lv.setUint32(18, contentBytes.length, true); // compressed size
    lv.setUint32(22, contentBytes.length, true); // uncompressed size
    lv.setUint16(26, nameBytes.length, true); // name length
    lv.setUint16(28, 0, true); // extra length
    new Uint8Array(localHeader, 30).set(nameBytes);

    // Central directory entry
    const cdEntry = new ArrayBuffer(46 + nameBytes.length);
    const cv = new DataView(cdEntry);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, contentBytes.length, true);
    cv.setUint32(24, contentBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    new Uint8Array(cdEntry, 46).set(nameBytes);

    parts.push(new Uint8Array(localHeader));
    parts.push(contentBytes);
    centralDir.push(new Uint8Array(cdEntry));

    offset += localHeader.byteLength + contentBytes.length;
  }

  const cdOffset = offset;
  let cdSize = 0;
  for (const cd of centralDir) {
    parts.push(cd);
    cdSize += cd.length;
  }

  // End of central directory
  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, cdOffset, true);
  ev.setUint16(20, 0, true);
  parts.push(new Uint8Array(eocd));

  return new Blob(parts, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

function crc32(bytes) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
