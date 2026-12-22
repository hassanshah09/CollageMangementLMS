export interface DetectedCV {
  name: string;
  dob: string;
  city: string;
  address: string;
  qualification: string;
  history: string;
  specialization?: string;
  phone?: string;
  emptyText?: boolean;
  detectedFields?: string[];
}

const MONTHS: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

const KNOWN_CITIES = [
  'Islamabad', 'Rawalpindi', 'Lahore', 'Karachi', 'Peshawar', 'Quetta',
  'Faisalabad', 'Multan', 'Gujranwala', 'Sialkot', 'Hyderabad', 'Abbottabad',
  'Mardan', 'Swat', 'Mingora', 'Bahawalpur', 'Sargodha', 'Sukkur', 'Larkana',
  'Jhelum', 'Gujrat', 'Chakwal', 'Attock', 'Wah', 'Wah Cantt', 'Taxila',
  'Haripur', 'Mansehra', 'Kohat', 'Bannu', 'Dera Ismail Khan', 'Muzaffarabad',
  'Mirpur', 'Gilgit', 'Skardu', 'Sahiwal', 'Okara', 'Kasur', 'Sheikhupura',
  'Nowshera', 'Charsadda', 'Swabi', 'Mandi Bahauddin', 'Hafizabad', 'Narowal',
  'Rahim Yar Khan', 'Dera Ghazi Khan', 'Muzaffargarh', 'Khanewal', 'Vehari',
  'Burewala', 'Jhang', 'Toba Tek Singh', 'Nawabshah', 'Mirpur Khas', 'Khairpur',
  'Gwadar', 'Turbat', 'Zhob', 'Khuzdar', 'Murree', 'Kharian', 'Kamra',
];

const HEADER_SKIP_RE = /\b(curriculum\s+vitae|resume|bio\s*-?\s*data|personal\s+(?:details|information|profile)|contact\s+(?:details|info|information)|objective|summary|career\s+objective|education|experience|skills|references|profile|qualifications?|academic|teacher|lecturer|email|phone|mobile|cell|tel|fax|cnic|nic|page\s+\d+)\b/i;

const DEGREE_RE = /\b(Ph\.?\s*D|M\.?\s*Phil|M\.?\s*Sc|B\.?\s*Sc|B\.?\s*Ed|M\.?\s*Ed|MBA|EMBA|M\.?\s*Com|B\.?\s*Com|BS|B\.S\.?|MS|M\.S\.?|MA|M\.A\.?|BA|B\.A\.?|BBA|BCS|MCS|BIT|MIT|MBBS|LLB|LLM|DPT|ADE|CT|PTC|F\.?\s*Sc|F\.?\s*A\.?|ICS|I\.?\s*Com|D\.?\s*Com|O[\s-]?Level|A[\s-]?Level|Bachelor(?:'s)?|Master(?:'s)?|Diploma|Matric(?:ulation)?|Intermediate|Qualifications?|Certificate\s+in\s+Teaching)\b/i;

const EDU_ORG_RE = /\b(university|college|institute|school|academy|campus|polytechnic|seminary|madrasa|board\s+of|bi\.?s\.?e|fbise|hec|vu|aiou|nust|pu|uop|uet|comsats|lums|fast|gcu|numl|iiui|qau)\b/i;

const SPECIALIZATION_KEYWORDS: Array<{ label: string; re: RegExp }> = [
  { label: 'Computer Science / IT', re: /\b(computer\s*science|software\s*eng|information\s*tech(?:nology)?|bcs|mcs|bs\s*cs|bs\s*it|bs\s*se|cyber\s*security|data\s*science|artificial\s*intelligence|programming|web\s*dev|python|java)\b/i },
  { label: 'Mathematics', re: /\b(mathematics|maths?|statistics|algebra|calculus|geometry|applied\s*math)\b/i },
  { label: 'Physics', re: /\b(physics|astrophysics|mechanics|quantum|optics|electronics)\b/i },
  { label: 'Chemistry', re: /\b(chemistry|biochemistry|organic\s*chem|inorganic\s*chem|chemical)\b/i },
  { label: 'Biology', re: /\b(biology|botany|zoology|genetics|microbiology|biotechnology|life\s*science)\b/i },
  { label: 'English', re: /\b(english(?:\s*literature|\s*linguistics)?|tefl|tesol|ielts|applied\s*linguistics)\b/i },
  { label: 'Urdu', re: /\b(urdu(?:\s*literature)?|adab|iqbaliat)\b/i },
  { label: 'Islamiat / Arabic', re: /\b(islamiat|islamic\s*studies|quran|nazra|hifz|arabic|shariah|usuluddin)\b/i },
  { label: 'Pakistan Studies / History', re: /\b(pakistan\s*studies|pak\s*studies|history|political\s*science|geography|social\s*studies|sociology|civics)\b/i },
  { label: 'Economics / Commerce', re: /\b(economics|commerce|accounting|finance|bba|mba|b\.?\s*com|m\.?\s*com|acca|business\s*admin|banking|audit)\b/i },
  { label: 'Arts & Fine Arts', re: /\b(fine\s*arts|graphic\s*design|drawing|painting|visual\s*arts|calligraphy|architecture)\b/i },
  { label: 'Physical Education / Sports', re: /\b(physical\s*education|sports\s*science|health\s*and\s*physical|kinesiology)\b/i },
  { label: 'Education / Pedagogy', re: /\b(b\.?\s*ed|m\.?\s*ed|early\s*childhood|montessori|pedagogy|educational\s*leadership)\b/i },
];

function extractSpecialization(raw: string): string {
  const hits: string[] = [];
  for (const item of SPECIALIZATION_KEYWORDS) {
    if (item.re.test(raw)) hits.push(item.label);
  }
  return hits.slice(0, 2).join(', ');
}

function extractPhone(raw: string): string {
  const m = raw.match(/(?:\+92|0092|0)?\s*3\d{2}[\s\-]?\d{7}\b/);
  return m ? m[0].replace(/\s+/g, '') : '';
}

function normalizeDate(yearRaw: string, monthRaw: string, dayRaw: string): string {
  let y = yearRaw.trim();
  if (y.length === 2) {
    const n = parseInt(y, 10);
    y = n >= 25 ? `19${y}` : `20${y}`;
  }
  const yn = parseInt(y, 10);
  const mn = parseInt(monthRaw, 10);
  const dn = parseInt(dayRaw, 10);
  if (yn < 1930 || yn > 2015 || mn < 1 || mn > 12 || dn < 1 || dn > 31) return '';
  return `${String(yn).padStart(4, '0')}-${String(mn).padStart(2, '0')}-${String(dn).padStart(2, '0')}`;
}

function extractDob(raw: string): string {
  // 1. Labeled text-month: "DOB: 12 March 1998" or "Date of Birth: March 12, 1998"
  const labeledBlock = raw.match(
    /(?:date\s+of\s+birth|d\.?\s*o\.?\s*b\.?|birth\s*date|born(?:\s+on)?)\s*[:\-–—.]?\s*([^\n]{4,40})/i,
  )?.[1];

  const candidates = labeledBlock ? [labeledBlock, raw] : [raw];
  for (const text of candidates) {
    const dmyText = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?[\s\-/.,]+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[\s\-/.,]+(\d{2,4})\b/i);
    if (dmyText) {
      const m = MONTHS[dmyText[2].toLowerCase()];
      const out = m ? normalizeDate(dmyText[3], m, dmyText[1]) : '';
      if (out) return out;
    }
    const mdyText = text.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[\s\-/.,]+(\d{1,2})(?:st|nd|rd|th)?[\s\-/.,]+(\d{2,4})\b/i);
    if (mdyText) {
      const m = MONTHS[mdyText[1].toLowerCase()];
      const out = m ? normalizeDate(mdyText[3], m, mdyText[2]) : '';
      if (out) return out;
    }
    // Only scan unlabeled raw text for numeric dates if it came from labeledBlock
    if (text === labeledBlock) {
      const ymd = text.match(/\b(\d{4})[./\-\s](\d{1,2})[./\-\s](\d{1,2})\b/);
      if (ymd) {
        const out = normalizeDate(ymd[1], ymd[2], ymd[3]);
        if (out) return out;
      }
      const dmy = text.match(/\b(\d{1,2})[./\-\s](\d{1,2})[./\-\s](\d{2,4})\b/);
      if (dmy) {
        // Default Pakistan/UK DD-MM-YYYY unless second part > 12
        const a = parseInt(dmy[1], 10);
        const b = parseInt(dmy[2], 10);
        const day = b > 12 && a <= 12 ? dmy[2] : dmy[1];
        const mon = b > 12 && a <= 12 ? dmy[1] : dmy[2];
        const out = normalizeDate(dmy[3], mon, day);
        if (out) return out;
      }
    }
  }
  return '';
}

function cleanFieldValue(value: string): string {
  return value
    .replace(/^[:\-–—.,\s]+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractName(lines: string[], raw: string): string {
  const labeled = raw.match(
    /(?:^|\n)\s*(?:full\s+name|candidate\s+name|applicant\s+name|teacher\s+name|name)\s*[:\-–—]\s*([^\n]{2,70})/i,
  )?.[1];
  if (labeled) {
    const cleaned = cleanFieldValue(labeled)
      .replace(/\b(?:s\/o|d\/o|w\/o|son\s+of|daughter\s+of|wife\s+of)\b.*$/i, '')
      .replace(/[|,;].*$/, '')
      .trim();
    if (cleaned.length >= 3 && !/@|\d{4,}/.test(cleaned)) {
      return cleaned.slice(0, 70);
    }
  }
  // Fallback: inspect top 8 lines for a clean personal name heading
  for (const line of lines.slice(0, 8)) {
    const cleaned = line.replace(/\s{2,}/g, ' ').trim();
    if (cleaned.length < 3 || cleaned.length > 52) continue;
    if (/@|https?:|\+?\d[\d\s\-()]{5,}|[:|]/.test(cleaned)) continue;
    if (HEADER_SKIP_RE.test(cleaned)) continue;
    if (DEGREE_RE.test(cleaned) || EDU_ORG_RE.test(cleaned)) continue;
    const words = cleaned.split(/\s+/);
    if (words.length >= 2 && words.length <= 5 && words.every((w) => /^[\p{L}.'-]+$/u.test(w))) {
      return cleaned;
    }
  }
  return '';
}

function extractAddress(lines: string[]): string {
  const labelRe = /^(?:home|permanent|present|current|residential|mailing|postal|street|complete)?\s*(?:address|residence|location)\s*[:\-–—]?\s*(.*)$/i;
  const stopRe = /^(?:phone|mobile|cell|tel|email|e-?mail|cnic|nic|dob|date\s+of\s+birth|father|husband|marital|nationality|religion|domicile|gender|education|qualification|experience|skills|objective|summary|references|languages)\b/i;

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(labelRe);
    if (!m) continue;
    const parts: string[] = [];
    const sameLine = cleanFieldValue(m[1] || '');
    if (sameLine) parts.push(sameLine);
    // Include continuation line(s) if address wraps across lines
    if (parts.join(' ').length < 60) {
      for (let j = i + 1; j < Math.min(i + 3, lines.length); j++) {
        const next = lines[j].trim();
        if (!next || stopRe.test(next) || /@|^\+?\d{7,}/.test(next)) break;
        if (next.length > 90) break;
        if (!parts.length || /[,#]|street|road|sector|block|phase|mohalla|village|colony|town|house|flat|plot|tehsil|dist/i.test(next)) {
          parts.push(next);
        } else {
          break;
        }
      }
    }
    const combined = parts.join(', ').replace(/,\s*,+/g, ', ').replace(/\s{2,}/g, ' ').trim();
    if (combined.length >= 4 && !/^(address|location)$/i.test(combined)) {
      return combined.slice(0, 260);
    }
  }
  return '';
}

function extractCity(lines: string[], address: string, raw: string): string {
  const cityLabel = raw.match(
    /(?:^|\n)\s*(?:city\s*\/?\s*village|city|village|town|district|domicile)\s*[:\-–—]\s*([^\n,|;]{2,45})/i,
  )?.[1];
  if (cityLabel) {
    const cleaned = cleanFieldValue(cityLabel);
    if (cleaned.length >= 2 && !/\d{4,}|@/.test(cleaned)) return cleaned.slice(0, 50);
  }
  if (address) {
    for (const city of KNOWN_CITIES) {
      const re = new RegExp(`\\b${city.replace(/\s+/g, '\\s+')}\\b`, 'i');
      if (re.test(address)) return city;
    }
  }
  const topText = lines.slice(0, 25).join('\n');
  for (const city of KNOWN_CITIES) {
    const re = new RegExp(`\\b${city.replace(/\s+/g, '\\s+')}\\b`, 'i');
    if (re.test(topText)) return city;
  }
  return '';
}

export async function extract(file: File, first = 1, last = 8): Promise<string> {
  if (/\.txt$/i.test(file.name)) return file.text();
  const data = new Uint8Array(await file.arrayBuffer());
  if (/\.docx$/i.test(file.name)) {
    const { unzipSync, strFromU8 } = await import('fflate');
    const entries = unzipSync(data, {
      filter: (f) =>
        (f.name === 'word/document.xml' || /^word\/header\d*\.xml$/i.test(f.name)) &&
        f.originalSize < 4_000_000,
    });
    const parser = new DOMParser();
    const parts: string[] = [];
    for (const key of Object.keys(entries).sort((a, b) => (a.includes('header') ? -1 : b.includes('header') ? 1 : a.localeCompare(b)))) {
      const doc = parser.parseFromString(strFromU8(entries[key]), 'application/xml');
      const paras = Array.from(doc.getElementsByTagNameNS('*', 'p'), (p) => (p.textContent || '').trim()).filter(Boolean);
      if (paras.length) parts.push(paras.join('\n'));
    }
    return parts.join('\n');
  }
  if (/\.doc$/i.test(file.name)) {
    throw new Error('Legacy .doc text preview is limited. Save as .docx or .pdf for automatic extraction.');
  }
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdf.GlobalWorkerOptions.workerSrc = (
    await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
  ).default;
  const task = pdf.getDocument({ data, isEvalSupported: false });
  try {
    const doc = await task.promise;
    if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last < first || first > doc.numPages || last - first >= 20) {
      throw Error('Choose a valid range of up to 20 pages.');
    }
    let text = '';
    for (let i = first; i <= Math.min(last, doc.numPages); i++) {
      const page = await doc.getPage(i);
      let prevY: number | null = null;
      for (const item of (await page.getTextContent()).items) {
        if (!('str' in item)) continue;
        const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
        if (prevY !== null && y !== null && Math.abs(prevY - y) > 4) {
          text += '\n';
        }
        text += item.str + (item.hasEOL ? '\n' : ' ');
        prevY = y;
      }
      text += '\n';
    }
    return text;
  } finally {
    await task.destroy();
  }
}

export function detect(raw: string): DetectedCV {
  const cleanedRaw = raw.replace(/\r\n?/g, '\n');
  const lines = cleanedRaw
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return {
      name: '',
      dob: '',
      city: '',
      address: '',
      qualification: '',
      history: '',
      emptyText: true,
      detectedFields: [],
    };
  }

  const pick = (re: RegExp, maxLines = 10) =>
    Array.from(new Set(lines.filter((l) => re.test(l)))).slice(0, maxLines).join('\n');

  const name = extractName(lines, cleanedRaw);
  const dob = extractDob(cleanedRaw);
  const address = extractAddress(lines);
  const city = extractCity(lines, address, cleanedRaw);
  const qualificationRaw = pick(DEGREE_RE, 8).slice(0, 1200);
  const specialization = extractSpecialization(cleanedRaw);
  const phone = extractPhone(cleanedRaw);
  const qualification = qualificationRaw || (specialization ? specialization : '');
  const history = pick(EDU_ORG_RE, 10).slice(0, 2000);

  const detectedFields: string[] = [];
  if (name) detectedFields.push('Name');
  if (dob) detectedFields.push('Date of Birth');
  if (city) detectedFields.push('City');
  if (address) detectedFields.push('Address');
  if (qualification) detectedFields.push('Qualification');
  if (specialization) detectedFields.push(`Field: ${specialization}`);
  if (phone) detectedFields.push('Phone');
  if (history) detectedFields.push('Education History');

  return {
    name,
    dob,
    city,
    address,
    qualification,
    history,
    specialization,
    phone,
    emptyText: false,
    detectedFields,
  };
}

export async function readCV(file: File): Promise<DetectedCV> {
  return detect(await extract(file));
}
