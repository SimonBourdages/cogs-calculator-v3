const REPO_URL = 'https://github.com/zippyzed-arch/cogs-calculator-v3';
const MAX_URL_LENGTH = 7_500;

function roundAmount(value) {
  return Number((value || 0).toFixed(2));
}

function trimText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function compactObject(values = {}) {
  return Object.entries(values).reduce((result, [key, value]) => {
    if (typeof value === 'number' && value !== 0) {
      result[key] = value;
    } else if (typeof value === 'string' && value.trim()) {
      result[key] = value.trim();
    } else if (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length > 0) {
      result[key] = value;
    }

    return result;
  }, {});
}

function simplifyApis(apis = [], apiSampleSize = 8) {
  if (!Array.isArray(apis) || apis.length === 0) {
    return { count: 0, sample: [] };
  }

  const sample = apis.slice(0, apiSampleSize).map(api => ({
    name: api.name || 'Unknown API',
    peakRps: api.rps || 0,
    avgCpuMs: api.meta?.avgCpuDurationMs ?? null,
    avgSqlCpuMs: api.meta?.avgSqlCpuMsPerRequest ?? null,
  }));

  if (apis.length > apiSampleSize && apiSampleSize > 0) {
    sample.push({ note: `${apis.length - apiSampleSize} more APIs omitted from the issue URL payload.` });
  }

  return {
    count: apis.length,
    sample,
  };
}

function buildContextSnapshot(context, options = {}) {
  const { apiSampleSize = 8, includeBreakdown = true } = options;
  const selectedImpacts = Object.entries(context?.impacts || {})
    .filter(([, enabled]) => enabled)
    .map(([impact]) => impact);
  const breakdown = includeBreakdown
    ? (context?.results?.breakdown || [])
        .filter(item => item.monthly > 0)
        .map(item => ({
          label: item.label,
          monthly: roundAmount(item.monthly),
          annual: roundAmount(item.monthly * 12),
        }))
    : [];

  return {
    submittedAt: new Date().toISOString(),
    page: window.location.href,
    browser: navigator.userAgent,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    currentStep: context?.currentStepLabel || context?.currentStepKey || 'Unknown',
    featureName: trimText(context?.featureName) || null,
    contacts: trimText(context?.contacts) || null,
    selectedImpacts,
    totals: {
      monthly: roundAmount(context?.results?.monthlyTotal),
      annual: roundAmount(context?.results?.fyTotal),
    },
    apis: simplifyApis(context?.inputs?.apis || [], apiSampleSize),
    network: compactObject(context?.inputs?.network),
    storage: compactObject(context?.inputs?.storage),
    other: compactObject(context?.inputs?.other),
    breakdown,
  };
}

function buildIssueBody(form, context, hasScreenshot, options) {
  const screenshotSection = hasScreenshot
    ? '### Screenshot\n_A screenshot was captured in the app. Paste it into this issue with Ctrl+V / Cmd+V, or upload the downloaded PNG if clipboard access was blocked._'
    : '';
  const contact = trimText(form.contact);

  return [
    '## Bug report',
    `### What happened?\n${trimText(form.description)}`,
    `### Expected behavior\n${trimText(form.expectedBehavior) || '_Not provided_'}`,
    `### Steps to reproduce\n${trimText(form.reproductionSteps) || '_Not provided_'}`,
    screenshotSection,
    contact ? `### Reporter contact\n${contact}` : '',
    `### Calculator context\n\`\`\`json\n${JSON.stringify(buildContextSnapshot(context, options), null, 2)}\n\`\`\``,
    '---\n_Submitted via the cogs-calculator-v3 in-app bug reporter._',
  ].filter(Boolean).join('\n\n');
}

export function buildBugIssueUrl(form, context, hasScreenshot) {
  const title = `[Bug] ${trimText(form.title)}`;
  const attempts = [
    { apiSampleSize: 8, includeBreakdown: true },
    { apiSampleSize: 5, includeBreakdown: false },
    { apiSampleSize: 0, includeBreakdown: false },
  ];

  let fallbackUrl = '';

  for (const attempt of attempts) {
    const body = buildIssueBody(form, context, hasScreenshot, attempt);
    const issueUrl = `${REPO_URL}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}&labels=${encodeURIComponent('bug')}`;

    fallbackUrl = issueUrl;

    if (issueUrl.length <= MAX_URL_LENGTH) {
      return issueUrl;
    }
  }

  return fallbackUrl;
}

export async function copyImageToClipboard(dataUrl) {
  if (!dataUrl || !navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    return false;
  }

  const response = await fetch(dataUrl);
  const blob = await response.blob();
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  return true;
}
