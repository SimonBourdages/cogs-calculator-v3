// ODSP COGS Calculator Vibe 3 — Rates (FY27, matching RatesV2 sheet)
export const RATES = {
  // Compute
  spoApiPerCore: 8.527 / 5.69,           // ~$1.499
  sqlPerCore: 22.1 / 0.381,              // ~$58.005
  sqlStoragePerGB: 10.1 / (84.3 / 2) / 1.024 / 1.024, // ~$0.229
  sqlStorageGBPer1MFiles: (84.3 / 2) * 1.024 * 1.024 / 4.44, // ~9.954

  // Network
  azureBandwidthPerGB: 0.0124,
  bmOnPeakPerGB: 0.007,
  bmOffPeakPerGB: 0.0014,
  afdPerGB: 0.01185,

  // Storage
  lStoragePerGB: 2 * 0.0027,             // $0.0054
  pReadsPerGB: 0.002 / 10 / 1.024,       // ~$0.000195
  lWritesPerGB: (2 * 0.01) / 10 / 1.024, // ~$0.00195

  // Other
  tjCpsPerKOps: (0.5 * 1.705 + 0.5 * 1.92) / 82.5, // ~$0.02197
};

// CPU cores per request = 1.54 × avgCpuDurationMs / 1000
export function cpuCoresPerRequest(avgCpuDurationMs) {
  return (1.54 * avgCpuDurationMs) / 1000;
}

// SQL cores per request = avgSqlCpuMsPerRequest / 1000
export function sqlCoresPerRequest(avgSqlCpuMsPerRequest) {
  return avgSqlCpuMsPerRequest / 1000;
}

export function calculateCOGS(inputs) {
  const { apis, network, storage, other } = inputs;
  const fy27Months = 12;
  const trace = []; // debug trace of every calculation line

  // --- SPO API & SQL Compute ---
  let totalCpuCores = 0;
  let totalSqlCores = 0;
  const apiTraces = [];
  for (const api of apis) {
    if (!api.meta || !api.rps) continue;
    const cpuCores = cpuCoresPerRequest(api.meta.avgCpuDurationMs);
    const sqlCores = sqlCoresPerRequest(api.meta.avgSqlCpuMsPerRequest);
    const apiCpuCoresTotal = api.rps * cpuCores;
    const apiSqlCoresTotal = api.rps * sqlCores;
    totalCpuCores += apiCpuCoresTotal;
    totalSqlCores += apiSqlCoresTotal;
    apiTraces.push({
      name: api.name,
      rps: api.rps,
      avgCpuMs: api.meta.avgCpuDurationMs,
      cpuCoresPerReq: cpuCores,
      cpuCoresTotal: apiCpuCoresTotal,
      avgSqlCpuMs: api.meta.avgSqlCpuMsPerRequest,
      sqlCoresPerReq: sqlCores,
      sqlCoresTotal: apiSqlCoresTotal,
    });
  }
  const monthlySpoApiCOGS = totalCpuCores * RATES.spoApiPerCore;
  const monthlySqlComputeCOGS = totalSqlCores * RATES.sqlPerCore;

  if (apiTraces.length > 0) {
    trace.push({ section: 'SPO API Compute', lines: [
      ...apiTraces.map(a => ({
        formula: `${a.name}: ${a.rps} RPS × (1.54 × ${a.avgCpuMs.toFixed(2)} ms / 1000) = ${a.cpuCoresTotal.toFixed(6)} cores`,
        result: a.cpuCoresTotal,
      })),
      { formula: `Total CPU cores = ${totalCpuCores.toFixed(6)}`, result: totalCpuCores },
      { formula: `Monthly SPO API COGS = ${totalCpuCores.toFixed(6)} cores × $${RATES.spoApiPerCore.toFixed(4)}/core`, result: monthlySpoApiCOGS, isCost: true },
    ]});
    trace.push({ section: 'SQL Compute', lines: [
      ...apiTraces.map(a => ({
        formula: `${a.name}: ${a.rps} RPS × (${a.avgSqlCpuMs.toFixed(2)} ms / 1000) = ${a.sqlCoresTotal.toFixed(6)} cores`,
        result: a.sqlCoresTotal,
      })),
      { formula: `Total SQL cores = ${totalSqlCores.toFixed(6)}`, result: totalSqlCores },
      { formula: `Monthly SQL Compute COGS = ${totalSqlCores.toFixed(6)} cores × $${RATES.sqlPerCore.toFixed(4)}/core`, result: monthlySqlComputeCOGS, isCost: true },
    ]});
  }

  // --- Network ---
  const n = network;
  const networkLines = [];
  const networkTerms = [
    { val: n.userUpload, label: 'User Upload', rate: RATES.afdPerGB + RATES.bmOnPeakPerGB, rateExpr: `AFD $${RATES.afdPerGB}/GB + BM-peak $${RATES.bmOnPeakPerGB}/GB` },
    { val: n.userDownload, label: 'User Download', rate: RATES.afdPerGB + 0.3 * RATES.azureBandwidthPerGB, rateExpr: `AFD $${RATES.afdPerGB}/GB + 0.3 × AzBW $${RATES.azureBandwidthPerGB}/GB` },
    { val: n.inRegionS2SUpload, label: 'In-Region S2S Upload', rate: RATES.bmOnPeakPerGB, rateExpr: `BM-peak $${RATES.bmOnPeakPerGB}/GB` },
    { val: n.inRegionS2SDownload, label: 'In-Region S2S Download', rate: 0.3 * RATES.azureBandwidthPerGB, rateExpr: `0.3 × AzBW $${RATES.azureBandwidthPerGB}/GB` },
    { val: n.crossRegionS2SUploadPeak, label: 'Cross-Region S2S Upload (peak)', rate: RATES.bmOnPeakPerGB, rateExpr: `BM-peak $${RATES.bmOnPeakPerGB}/GB` },
    { val: n.crossRegionS2SDownloadPeak, label: 'Cross-Region S2S Download (peak)', rate: RATES.bmOnPeakPerGB + 0.3 * RATES.azureBandwidthPerGB, rateExpr: `BM-peak $${RATES.bmOnPeakPerGB}/GB + 0.3 × AzBW $${RATES.azureBandwidthPerGB}/GB` },
    { val: n.crossRegionS2SUploadOffPeak, label: 'Cross-Region S2S Upload (off-peak)', rate: RATES.bmOffPeakPerGB, rateExpr: `BM-offpeak $${RATES.bmOffPeakPerGB}/GB` },
    { val: n.crossRegionS2SDownloadOffPeak, label: 'Cross-Region S2S Download (off-peak)', rate: RATES.bmOffPeakPerGB + 0.3 * RATES.azureBandwidthPerGB, rateExpr: `BM-offpeak $${RATES.bmOffPeakPerGB}/GB + 0.3 × AzBW $${RATES.azureBandwidthPerGB}/GB` },
  ];
  let monthlyNetworkCOGS = 0;
  for (const t of networkTerms) {
    const v = t.val || 0;
    if (v === 0) continue;
    const cost = v * t.rate;
    monthlyNetworkCOGS += cost;
    networkLines.push({ formula: `${t.label}: ${v} GB × (${t.rateExpr})`, result: cost, isCost: true });
  }
  if (networkLines.length > 0) {
    networkLines.push({ formula: `Monthly Network COGS`, result: monthlyNetworkCOGS, isCost: true, isTotal: true });
    trace.push({ section: 'Network', lines: networkLines });
  }

  // --- Storage ---
  const s = storage;
  const totalUploadGB = (n.userUpload || 0) + (n.crossRegionS2SUploadPeak || 0) + (n.crossRegionS2SUploadOffPeak || 0);
  const totalDownloadGB = (n.userDownload || 0) + (n.crossRegionS2SDownloadPeak || 0) + (n.crossRegionS2SDownloadOffPeak || 0);
  const carryOverStorageFY27 = (s.carryOverMonths || 0) * totalUploadGB;
  const avgStoragePerMonth = totalUploadGB * (fy27Months * (fy27Months + 1) / 2) / 12;
  const writesGB = totalUploadGB;
  const readsGB = totalDownloadGB;
  const monthlyStorageCOGS =
    (carryOverStorageFY27 + avgStoragePerMonth) * RATES.lStoragePerGB +
    writesGB * RATES.lWritesPerGB +
    readsGB * RATES.pReadsPerGB;

  if (totalUploadGB > 0 || totalDownloadGB > 0) {
    const storageLines = [
      { formula: `Total upload GB/mo = UserUpload(${n.userUpload||0}) + XRegionPeak(${n.crossRegionS2SUploadPeak||0}) + XRegionOffPeak(${n.crossRegionS2SUploadOffPeak||0})`, result: totalUploadGB },
      { formula: `Carry-over storage = ${s.carryOverMonths||0} months × ${totalUploadGB} GB`, result: carryOverStorageFY27 },
      { formula: `Avg storage/mo = ${totalUploadGB} GB × (12 × 13 / 2) / 12`, result: avgStoragePerMonth },
      { formula: `Storage cost = (${carryOverStorageFY27.toFixed(2)} + ${avgStoragePerMonth.toFixed(2)}) GB × $${RATES.lStoragePerGB}/GB`, result: (carryOverStorageFY27 + avgStoragePerMonth) * RATES.lStoragePerGB, isCost: true },
      { formula: `Writes cost = ${writesGB} GB × $${RATES.lWritesPerGB.toFixed(6)}/GB`, result: writesGB * RATES.lWritesPerGB, isCost: true },
      { formula: `Reads cost = ${readsGB} GB × $${RATES.pReadsPerGB.toFixed(6)}/GB`, result: readsGB * RATES.pReadsPerGB, isCost: true },
      { formula: `Monthly Storage COGS`, result: monthlyStorageCOGS, isCost: true, isTotal: true },
    ];
    trace.push({ section: 'Storage', lines: storageLines });
  }

  // --- SQL Storage ---
  const avgFileSizeMB = s.avgFileSizeMB || 0;
  let monthlySqlStorageCOGS = 0;
  if (avgFileSizeMB > 0 && (totalUploadGB > 0 || carryOverStorageFY27 > 0)) {
    const carryOverFiles = carryOverStorageFY27 * 1024 / avgFileSizeMB;
    const avgFileCount = avgStoragePerMonth * 1024 / avgFileSizeMB;
    const sqlStorageGB = (carryOverFiles + avgFileCount) / 1_000_000 * RATES.sqlStorageGBPer1MFiles;
    monthlySqlStorageCOGS = sqlStorageGB * RATES.sqlStoragePerGB;
    trace.push({ section: 'SQL Storage', lines: [
      { formula: `Carry-over files = ${carryOverStorageFY27.toFixed(2)} GB × 1024 / ${avgFileSizeMB} MB`, result: carryOverFiles },
      { formula: `Avg file count/mo = ${avgStoragePerMonth.toFixed(2)} GB × 1024 / ${avgFileSizeMB} MB`, result: avgFileCount },
      { formula: `SQL storage = (${carryOverFiles.toFixed(0)} + ${avgFileCount.toFixed(0)}) files / 1M × ${RATES.sqlStorageGBPer1MFiles.toFixed(4)} GB/1M`, result: sqlStorageGB },
      { formula: `Monthly SQL Storage COGS = ${sqlStorageGB.toFixed(6)} GB × $${RATES.sqlStoragePerGB.toFixed(4)}/GB`, result: monthlySqlStorageCOGS, isCost: true, isTotal: true },
    ]});
  }

  // --- TimerJobs/CPS ---
  let fileCreateOps = 0;
  if (avgFileSizeMB > 0) {
    fileCreateOps = (n.userUpload || 0) * 1024 / avgFileSizeMB;
  }
  const totalOps = fileCreateOps + (other.additionalFileUpdateOps || 0);
  const monthlyTjCpsCOGS = (totalOps / 1000) * RATES.tjCpsPerKOps;
  if (totalOps > 0) {
    const tjLines = [];
    if (fileCreateOps > 0) {
      tjLines.push({ formula: `File create ops = ${n.userUpload||0} GB × 1024 / ${avgFileSizeMB} MB`, result: fileCreateOps });
    }
    if (other.additionalFileUpdateOps) {
      tjLines.push({ formula: `Additional update ops = ${other.additionalFileUpdateOps}`, result: other.additionalFileUpdateOps });
    }
    tjLines.push({ formula: `Total ops = ${totalOps.toFixed(0)}`, result: totalOps });
    tjLines.push({ formula: `Monthly TJ/CPS COGS = ${totalOps.toFixed(0)} / 1000 × $${RATES.tjCpsPerKOps.toFixed(5)}/1k ops`, result: monthlyTjCpsCOGS, isCost: true, isTotal: true });
    trace.push({ section: 'TimerJobs/CPS', lines: tjLines });
  }

  // --- Other ---
  const monthlyOtherCOGS = (other.monthlyRedisCOGS || 0) + (other.monthlyMeTACOGS || 0);
  if (monthlyOtherCOGS > 0) {
    const otherLines = [];
    if (other.monthlyRedisCOGS) otherLines.push({ formula: `Redis COGS`, result: other.monthlyRedisCOGS, isCost: true });
    if (other.monthlyMeTACOGS) otherLines.push({ formula: `MeTA COGS`, result: other.monthlyMeTACOGS, isCost: true });
    otherLines.push({ formula: `Monthly Other COGS`, result: monthlyOtherCOGS, isCost: true, isTotal: true });
    trace.push({ section: 'Other (Redis/MeTA)', lines: otherLines });
  }

  // --- Totals ---
  const monthlyTotal =
    monthlySpoApiCOGS +
    monthlySqlComputeCOGS +
    monthlyNetworkCOGS +
    monthlyStorageCOGS +
    monthlySqlStorageCOGS +
    monthlyTjCpsCOGS +
    monthlyOtherCOGS;

  const fyTotal = monthlyTotal * fy27Months;

  trace.push({ section: 'Total', lines: [
    { formula: `Monthly Total COGS`, result: monthlyTotal, isCost: true, isTotal: true },
    { formula: `FY27 Annual COGS = Monthly × ${fy27Months}`, result: fyTotal, isCost: true, isTotal: true },
  ]});

  return {
    monthlySpoApiCOGS,
    monthlySqlComputeCOGS,
    monthlyNetworkCOGS,
    monthlyStorageCOGS,
    monthlySqlStorageCOGS,
    monthlyTjCpsCOGS,
    monthlyOtherCOGS,
    monthlyTotal,
    fyTotal,
    trace,
    breakdown: [
      { label: 'SPO API Compute', monthly: monthlySpoApiCOGS },
      { label: 'SQL Compute', monthly: monthlySqlComputeCOGS },
      { label: 'Network', monthly: monthlyNetworkCOGS },
      { label: 'Storage', monthly: monthlyStorageCOGS },
      { label: 'SQL Storage', monthly: monthlySqlStorageCOGS },
      { label: 'TimerJobs/CPS', monthly: monthlyTjCpsCOGS },
      { label: 'Other (Redis/MeTA)', monthly: monthlyOtherCOGS },
    ],
  };
}
