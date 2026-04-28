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

export function exportExcel(featureName, contacts, apis, results) {
  const { breakdown, fyTotal, monthlyTotal } = results;

  // Build a simple XLSX using a minimal XML-based approach (no dependencies)
  const sheets = [];

  // Summary sheet
  let summaryXml = '';
  summaryXml += row([cell('ODSP COGS Calculator Vibe 3 - FY2027', 's')]);
  summaryXml += row([cell('Feature Name', 's'), cell(featureName, 's')]);
  summaryXml += row([cell('Contacts', 's'), cell(contacts, 's')]);
  summaryXml += row([]);
  summaryXml += row([cell('Cost Category', 's'), cell('Monthly ($)', 's'), cell('Annual ($)', 's'), cell('% of Total', 's')]);
  for (const b of breakdown) {
    const annual = b.monthly * 12;
    const pct = fyTotal > 0 ? (annual / fyTotal) * 100 : 0;
    summaryXml += row([cell(b.label, 's'), cell(b.monthly, 'n'), cell(annual, 'n'), cell(pct.toFixed(1) + '%', 's')]);
  }
  summaryXml += row([cell('Total', 's'), cell(monthlyTotal, 'n'), cell(fyTotal, 'n'), cell('100%', 's')]);

  // API sheet
  let apiXml = '';
  apiXml += row([cell('API Name', 's'), cell('Peak RPS (FY27)', 's'), cell('Avg CPU (ms)', 's'), cell('Avg SQL CPU (ms/req)', 's')]);
  for (const a of apis) {
    apiXml += row([
      cell(a.name, 's'),
      cell(a.rps, 'n'),
      cell(a.meta?.avgCpuDurationMs ?? '', a.meta?.avgCpuDurationMs != null ? 'n' : 's'),
      cell(a.meta?.avgSqlCpuMsPerRequest ?? '', a.meta?.avgSqlCpuMsPerRequest != null ? 'n' : 's'),
    ]);
  }

  const xlsx = buildXlsx([
    { name: 'COGS Summary', data: summaryXml },
    { name: 'API Details', data: apiXml },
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
