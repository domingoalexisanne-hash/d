/* BGHMC Census Dashboard */

/* 1. SETTINGS */

const data = window.BGHMC_DATA;
const MONTHS = data.months; // ["January", "February", ...]
const SHORT_MONTHS = MONTHS.map((month) => month.slice(0, 3)); // ["Jan", "Feb", ...]
const HOSPITAL = 'ALL DEPARTMENTS'; // the hospital-wide total row
const TOTAL_BEDS = 600;

const COLOR = {
  green: '#2fb36b',
  darkGreen: '#178a48',
  lightGreen: '#8fd96b',
  yellow: '#f2b705',
  red: '#e5484d',
  blue: '#2a78d6',
  grey: '#c9d6cd',
};

/*
 * PICTURES: the big picture at the top of each page (right side).
 * If you like to change the picture: copy it into the images folder,
 * then change the file name.
 * .svg, .png and .jpg all work.
 */
const PICTURES = {
  overview: 'images/hospital.png',
  census: 'images/ward.png',
  profile: 'images/ward.png',
  occupancy: 'images/ward.png',
  turnover: 'images/ward.png',
  mortality: 'images/monitor.jpg',
  infections: 'images/germs.jpeg',
  outcomes: 'images/ward.png',
  deliveries: 'images/nursery.jpg',
  inpatientCauses: 'images/research.jpg',
  inpatientOrigin: 'images/map.svg',
  opdCensus: 'images/clinic.jpg',
  opdPatients: 'images/clinic.jpg',
  opdOrigin: 'images/map.svg',
  erCensus: 'images/er.jpg',
  erFlow: 'images/er.jpg',
  erCauses: 'images/er.jpg',
  erOrigin: 'images/map.svg',
};

/*
 * ICONS: the small icons on cards and in the menu.
 * How to change icons: copy it into the images/icons folder,
 * then change the file name after the icon's name.
 */
const ICONS = {
  bed: 'images/icons/bed.svg', // in-patients, wards, beds
  stethoscope: 'images/icons/stethoscope.svg', // OPD
  ambulance: 'images/icons/ambulance.svg', // ER
  heart: 'images/icons/heart.svg', // deaths
  germ: 'images/icons/germ.svg', // infections
  baby: 'images/icons/baby.svg', // deliveries, babies
  clock: 'images/icons/clock.svg', // length of stay, waiting time
  people: 'images/icons/people.svg', // patients
  male: 'images/icons/male.svg', // male patients
  female: 'images/icons/female.svg', // female patients
  pin: 'images/icons/pin.svg', // patient origin
  hospital: 'images/icons/hospital.svg', // discharges, "A typical day"
  book: 'images/icons/book.svg', // leading causes
  chart: 'images/icons/chart.svg', // visits per patient
  bulb: 'images/icons/bulb.svg', // "Key points" boxes
};

// For date: 'ytd' (year to date) or a month number (0 = January)
let selectedPeriod = 'ytd'; // 'ytd' (all months) or a month number 0-11
let selectedDepartment = 'all'; // 'all' or a department / service name

/* 2. SMALL HELPERS */

// 1234.5 -> "1,235"   (decimals)
function formatNumber(value, decimals = 0) {
  if (value == null || !isFinite(value)) return '–';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

// Percentages are shown as whole numbers: 0.0469 -> "5%". For small values above 0 show as "<1%".
function formatPercent(value) {
  if (value == null || !isFinite(value)) return '–';
  if (value > 0 && value < 0.005) return '<1%';
  return formatNumber(value * 100) + '%';
}

// Adds up a list, treating missing values as 0
function sum(list) {
  return list.reduce((total, value) => total + (value || 0), 0);
}

// Adds up one monthly series over the chosen months
function sumMonths(series, months) {
  return sum(months.map((month) => series[month]));
}

// Months (0-11) that have data for each part of the hospital
const MONTHS_WITH_DATA = {
  inpatient: monthsWhere((m) => data.ip[HOSPITAL].discharges[m] > 0),
  census: monthsWhere((m) => data.ip[HOSPITAL].avg_daily_census[m] > 0), // bed occupancy data
  OPD: monthsWhere((m) => data.sum.OPD.patients[m] > 0),
  ER: monthsWhere((m) => data.sum.ER.patients[m] > 0),
};

function monthsWhere(test) {
  return [...Array(12).keys()].filter(test);
}

// The months to show for one part of the hospital, given the selected period
function chosenMonths(part) {
  const available = MONTHS_WITH_DATA[part];
  if (selectedPeriod === 'ytd') return available;
  return available.includes(selectedPeriod) ? [selectedPeriod] : [];
}

// [0, 1, 2] -> "Jan–Mar 2026"
function periodLabel(months) {
  if (months.length === 0) return 'no data';
  if (months.length === 1) return MONTHS[months[0]] + ' ' + data.year;
  return SHORT_MONTHS[months[0]] + '–' + SHORT_MONTHS[months[months.length - 1]] + ' ' + data.year;
}

// In-patient departments, without the hospital total and without Well Babies (who have no beds)
const DEPARTMENTS = Object.keys(data.ip).filter((d) => d !== HOSPITAL && d !== 'Well Babies');

// Filter for Department
function focusDepartment() {
  return selectedDepartment === 'all' ? HOSPITAL : selectedDepartment;
}

// "All departments" or the chosen department (command for choosing which dept.)
function focusLabel() {
  return selectedDepartment === 'all' ? 'All departments' : selectedDepartment;
}

// Starts a sentence with "In Medicine, " when a department is chosen;
// otherwise just capitalises the sentence
function inFocus(text) {
  if (selectedDepartment !== 'all') return `In <b>${selectedDepartment}</b>, ` + text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Marks the chosen department in charts and tables
function mark(name) {
  return name === selectedDepartment ? `<b>▶ ${name}</b>` : name;
}

// Patient-level summaries from the raw sheets
const RAW = data.raw || null;

// The chosen months that have coded diagnosis in a raw sheet ('ip', 'opd' or 'er')
function codedMonths(part, months) {
  return months.filter((m) => RAW[part].coded[m] > 0);
}

// The n largest items of a { name: [12 monthly counts] } list over some months
function topItems(byMonth, months, n = 10) {
  return Object.entries(byMonth || {})
    .map(([name, series]) => ({ name, count: sumMonths(series, months) }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, n);
}

/* 3. SUMMARIES */

// Totals and rates for one in-patient department (or HOSPITAL) over some months
function inpatientSummary(department, months) {
  const d = data.ip[department];
  const discharges = sumMonths(d.discharges, months);
  const deaths = sumMonths(d.deaths, months);

  // Bed occupancy only uses months whose daily census has been encoded
  const censusMonths = months.filter((m) => d.avg_daily_census[m] > 0);
  const patientDays = sum(censusMonths.map((m) => d.avg_daily_census[m] * d.days_in_month[m]));
  const bedDays = sum(censusMonths.map((m) => d.allocated_beds[m] * d.days_in_month[m]));
  const days = sumMonths(d.days_in_month, censusMonths);

  // Average stay and infection rate are weighted by each month's discharges
  const stayDays = sum(months.map((m) => (d.alos_days[m] || 0) * d.discharges[m]));
  const infections = sum(months.map((m) => (d.hai_rate[m] || 0) * d.discharges[m]));
  const hasInfectionData = months.some((m) => d.hai_rate[m] != null);

  return {
    beds: d.allocated_beds[0],
    discharges,
    deaths,
    male: sumMonths(d.male, months),
    female: sumMonths(d.female, months),
    recovered: sumMonths(d.recovered, months),
    improved: sumMonths(d.improved, months),
    unimproved: sumMonths(d.unimproved, months),
    leftAgainstAdvice: sumMonths(d.dama, months),
    patientsPerDay: days ? patientDays / days : null,
    occupancy: bedDays ? patientDays / bedDays : null,
    averageStay: discharges ? stayDays / discharges : null,
    deathRate: discharges ? deaths / discharges : null,
    infections: hasInfectionData ? infections : null,
    infectionRate: hasInfectionData && discharges ? infections / discharges : null,
  };
}

// Bed turnover for one department (or HOSPITAL = all departments with beds) over some months.
//   perBedPerMonth: patients discharged per bed per month (bed turnover rate)
//   interval: days a bed stays empty between two patients (negative = the next patient
//             arrives before the bed is free, so patients share or wait)
function turnoverSummary(department, months) {
  const wards = department === HOSPITAL ? DEPARTMENTS : [department];
  const beds = sum(wards.map((d) => data.ip[d].allocated_beds[0]));
  const discharges = sum(wards.map((d) => sumMonths(data.ip[d].discharges, months)));
  const stayDays = sum(
    wards.map((d) =>
      sum(months.map((m) => (data.ip[d].alos_days[m] || 0) * (data.ip[d].discharges[m] || 0)))
    )
  );
  // The empty-bed interval needs the daily census, so it uses only months with census data
  const censusMonths = months.filter((m) => data.ip[HOSPITAL].avg_daily_census[m] > 0);
  const patientDays = sum(
    wards.map((d) =>
      sum(censusMonths.map((m) => data.ip[d].avg_daily_census[m] * data.ip[d].days_in_month[m]))
    )
  );
  const bedDays = beds * sumMonths(data.ip[HOSPITAL].days_in_month, censusMonths);
  const censusDischarges = sum(wards.map((d) => sumMonths(data.ip[d].discharges, censusMonths)));
  return {
    beds,
    discharges,
    perBedPerMonth: months.length ? discharges / beds / months.length : null,
    averageStay: discharges ? stayDays / discharges : null,
    interval: censusDischarges ? (bedDays - patientDays) / censusDischarges : null,
    occupancy: bedDays ? patientDays / bedDays : null,
  };
}

// OPD or ER totals over some months, with patients per service
function visitSummary(setting, months) {
  const s = data.sum[setting];
  const byService = Object.entries(data.svc[setting]).map(([service, series]) => ({
    name: service,
    patients: sumMonths(series, months),
  })); // workbook order
  const patients = sumMonths(s.patients, months);
  const admissions = sumMonths(s.admissions, months);
  const days = sumMonths(s.days, months);
  return {
    patients,
    admissions,
    days,
    perDay: patients / days,
    admittedShare: admissions / patients,
    byService,
  };
}

// Patient Origin: by area (Baguio, Benguet, ...), by province and by region
function originSummary(setting, months) {
  const byArea = {
    'Baguio City': 0,
    Benguet: 0,
    'Rest of the Cordillera': 0,
    'Outside the Cordillera': 0,
  };
  const byRegion = {};
  const byProvince = [];
  for (const [province, series] of Object.entries(data.org[setting])) {
    const patients = sumMonths(series, months);
    if (patients === 0 || province === 'Unknown') continue;
    const area = data.area[province];
    const group =
      area === 'Baguio City'
        ? 'Baguio City'
        : area === 'Benguet'
          ? 'Benguet'
          : area === 'Other CAR'
            ? 'Rest of the Cordillera'
            : 'Outside the Cordillera';
    byArea[group] += patients;
    byRegion[data.region[province]] = (byRegion[data.region[province]] || 0) + patients;
    byProvince.push({ name: province, patients });
  }
  byProvince.sort((a, b) => b.patients - a.patients);
  return { byArea, byRegion, byProvince, total: sum(Object.values(byArea)) };
}

// Deliveries by type over some months
function deliverySummary(months) {
  const byType = Object.entries(data.ob).map(([type, series]) => ({
    name: type,
    count: sumMonths(series, months),
  }));
  const total = sum(byType.map((row) => row.count));
  const count = (name) => byType.find((row) => row.name.startsWith(name)).count;
  return { byType, total, normal: count('Normal'), caesarean: count('Caesarean') };
}

/* 4. BUILDING BLOCKS */

// If a picture is missing, tries the same file name as .png, then .jpg, then .jpeg.
// So a picture can be replaced by pasting a PNG or JPG just make sure it has the same name.
function tryOtherFormat(img) {
  const formats = ['.svg', '.png', '.jpg', '.jpeg'];
  const src = img.getAttribute('src');
  const dot = src.lastIndexOf('.');
  const next = formats[formats.indexOf(src.slice(dot).toLowerCase()) + 1];
  if (next) img.src = src.slice(0, dot) + next;
}

function icon(name) {
  return `<img class="icon" src="${ICONS[name]}" onerror="tryOtherFormat(this)" alt="">`;
}

// Illustrated banner at the top of a page. image = a page name from PICTURES
function banner(image, section, title, subtitle) {
  return `
    <div class="banner">
      <div class="banner-text">
        <span class="section-tag">${section}</span>
        <h2>${title}</h2>
        <p>${subtitle}</p>
      </div>
      <img class="banner-picture" src="${PICTURES[image]}" onerror="tryOtherFormat(this)" alt="">
    </div>`;
}

// Box with the page's key points (empty points are left out)
function keyPoints(sentences) {
  return `
    <div class="card simple-words">
      <h3>${icon('bulb')} Key points</h3>
      <ul>${sentences.filter(Boolean).map((s) => `<li>${s}</li>`).join('')}</ul>
    </div>`;
}

// One headline number with an icon. tone: 'green', 'yellow' or 'red'
function numberCard(iconName, value, label, tone = 'green') {
  return `
    <div class="number-card">
      <span class="icon-bubble ${tone}">${icon(iconName)}</span>
      <strong>${value}</strong>
      <span>${label}</span>
    </div>`;
}

function numberCards(cards) {
  return `<div class="number-cards">${cards.join('')}</div>`;
}

function card(iconName, title, subtitle, content, wide = false) {
  return `
    <div class="card ${wide ? 'wide' : ''}">
      <h3>${icon(iconName)} ${title}</h3>
      <p class="subtitle">${subtitle}</p>
      ${content}
    </div>`;
}

// Cards side by side
function row(...cards) {
  return `<div class="row">${cards.join('')}</div>`;
}

// Horizontal bar chart. rows: [{ name, value, color, label (optional text instead of the value) }]. line100 draws a dashed line at 100.
// wideLabels leaves more room for long names (diagnosis)
function barChart(rows, { suffix = '', decimals = 0, line100 = false, wideLabels = false } = {}) {
  const largest = Math.max(...rows.map((r) => r.value), line100 ? 108 : 0);
  const bars = rows
    .map((r) => {
      const width = (r.value / largest) * 100;
      const line = line100 ? `<b class="line-100" style="left:${(100 / largest) * 100}%"></b>` : '';
      return `
        <div class="bar-row">
          <span>${r.name}</span>
          <div class="bar-track">${line}<i style="width:${width}%;background:${r.color || COLOR.green}"></i></div>
          <span class="bar-value">${r.label || formatNumber(r.value, decimals) + suffix}</span>
        </div>`;
    })
    .join('');
  const note = line100 ? '<p class="subtitle">Dashed red line = 100% (every bed taken)</p>' : '';
  return `<div class="bar-chart ${wideLabels ? 'wide-labels' : ''}">${bars}</div>${note}`;
}

// Monthly line chart. values: one number per month in `months`.
function lineChart(
  months,
  values,
  { color = COLOR.green, suffix = '', decimals = 0, line100 = false } = {}
) {
  const width = 480,
    height = 220,
    left = 50,
    right = 15,
    top = 15,
    bottom = 30;
  const largest = Math.max(...values.filter((v) => isFinite(v)), line100 ? 100 : 0) || 1; // 1 if all zero
  const step = roundStep((largest * 1.1) / 4); // gap between grid lines
  const highest = step * 4;
  const x = (i) => left + (i * (width - left - right)) / Math.max(1, months.length - 1);
  const y = (v) => top + (1 - v / highest) * (height - top - bottom);

  // Four horizontal grid lines with labels
  let svg = '';
  for (let i = 0; i <= 4; i++) {
    const value = step * i;
    svg += `<line x1="${left}" x2="${width - right}" y1="${y(value)}" y2="${y(value)}" class="grid"/>`;
    svg += `<text x="${left - 6}" y="${y(value) + 4}" text-anchor="end">${formatNumber(value, step % 1 ? 1 : 0)}${suffix}</text>`;
  }
  if (line100) {
    svg += `<line x1="${left}" x2="${width - right}" y1="${y(100)}" y2="${y(100)}" class="line-100"/>`;
  }
  // Month names along the bottom
  months.forEach((month, i) => {
    svg += `<text x="${x(i)}" y="${height - 8}" text-anchor="middle">${SHORT_MONTHS[month]}</text>`;
  });
  // The line, a shaded area under it, and a dot per month (hover a dot to see its value)
  const points = values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  svg += `<polygon points="${x(0)},${y(0)} ${points} ${x(values.length - 1)},${y(0)}" fill="${color}" opacity="0.12"/>`;
  svg += `<polyline points="${points}" fill="none" stroke="${color}" stroke-width="2.5"/>`;
  values.forEach((v, i) => {
    svg += `<circle cx="${x(i)}" cy="${y(v)}" r="4.5" fill="${color}">
      <title>${MONTHS[months[i]]}: ${formatNumber(v, decimals)}${suffix}</title></circle>`;
  });
  return `<svg class="line-chart" viewBox="0 0 ${width} ${height}">${svg}</svg>`;
}

// Vertical bar chart. labels and values: one per bar. every: label every nth bar
function columnChart(labels, values, { color = COLOR.green, every = 1 } = {}) {
  const width = 480,
    height = 200,
    left = 50,
    top = 10,
    bottom = 26;
  const step = roundStep(((Math.max(...values) || 1) * 1.1) / 4);
  const highest = step * 4;
  const slot = (width - left - 5) / values.length;
  const y = (v) => top + (1 - v / highest) * (height - top - bottom);
  let svg = '';
  for (let i = 0; i <= 4; i++) {
    svg += `<line x1="${left}" x2="${width - 5}" y1="${y(step * i)}" y2="${y(step * i)}" class="grid"/>`;
    svg += `<text x="${left - 6}" y="${y(step * i) + 4}" text-anchor="end">${formatNumber(step * i)}</text>`;
  }
  values.forEach((v, i) => {
    const x = left + i * slot;
    svg += `<rect x="${x + slot * 0.15}" y="${y(v)}" width="${slot * 0.7}" height="${y(0) - y(v)}" rx="2" fill="${color}">
      <title>${labels[i]}: ${formatNumber(v)}</title></rect>`;
    if (i % every === 0) {
      svg += `<text x="${x + slot / 2}" y="${height - 8}" text-anchor="middle">${labels[i]}</text>`;
    }
  });
  return `<svg class="line-chart" viewBox="0 0 ${width} ${height}">${svg}</svg>`;
}

// Age and sex pyramid. ageSex: { '<1': { male: [12 months], female: [12 months] }, ... }
function pyramid(ageSex, months) {
  const rows = Object.keys(ageSex)
    .reverse() // oldest at the top
    .map((group) => ({
      group,
      male: sumMonths(ageSex[group].male, months),
      female: sumMonths(ageSex[group].female, months),
    }));
  const total = sum(rows.map((r) => r.male + r.female));
  const largest = Math.max(...rows.map((r) => Math.max(r.male, r.female)));
  const bars = rows
    .map(
      (r) => `
      <div class="pyramid-row">
        <span>${formatPercent(r.male / total)}</span>
        <div class="pyramid-track left"><i style="width:${(r.male / largest) * 100}%;background:${COLOR.green}"></i></div>
        <b>${r.group}</b>
        <div class="pyramid-track"><i style="width:${(r.female / largest) * 100}%;background:${COLOR.yellow}"></i></div>
        <span>${formatPercent(r.female / total)}</span>
      </div>`
    )
    .join('');
  return `
    <div class="pyramid">
      <div class="pyramid-row pyramid-head"><span></span><span>Male</span><b>Age</b><span>Female</span><span></span></div>
      ${bars}
    </div>`;
}

function noRawMessage() {
  return `<div class="note">This page needs the raw (patient-level) sheets. Run tools/update_data.py with the folder of raw workbooks.</div>`;
}

// Rounds a gap up to a tidy number: 1, 2, 2.5 or 5 times 10, 100, 1,000...
function roundStep(value) {
  const power = 10 ** Math.floor(Math.log10(value));
  const tidy = [1, 2, 2.5, 5, 10].find((n) => n * power >= value);
  return tidy * power;
}

// Simple table. headers: ['Name', 'Value', ...]; rows: [['Medicine', '1,234'], ...]
function table(headers, rows) {
  const head = headers.map((h) => `<th>${h}</th>`).join('');
  const body = rows
    .map((r) => {
      const bold = String(r[0]).includes('▶') ? ' style="font-weight:800"' : '';
      return `<tr>${r.map((cell) => `<td${bold}>${cell}</td>`).join('')}</tr>`;
    })
    .join('');
  return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

// Table cell with a small bar and its value. share = value ÷ the largest value (0 to 1)
function barCell(share, text, color = COLOR.green) {
  const width = Math.max(0, Math.min(1, share || 0)) * 100;
  return `<div style="display:flex;align-items:center;gap:8px;min-width:150px">
      <div style="flex:1;height:10px;background:#eef5f0;border-radius:5px;overflow:hidden">
        <div style="width:${width}%;height:100%;background:${color};border-radius:5px"></div>
      </div>
      <span style="min-width:58px;text-align:right">${text}</span>
    </div>`;
}

// "Out of 100" picture grid. groups: [{ name, count, color }]. shape: 'person', 'bed' or 'baby'
// (the shapes are defined once at the bottom of index.html)
function pictureGrid(
  title,
  subtitle,
  groups,
  { shape = 'person', perRow = 20, scaleTo100 = true } = {}
) {
  const counts = scaleTo100
    ? scaleToHundred(groups.map((g) => g.count))
    : groups.map((g) => g.count);
  let pictures = '';
  groups.forEach((g, i) => {
    for (let n = 0; n < counts[i]; n++) {
      pictures += `<svg viewBox="${SHAPE_SIZE[shape]}" style="color:${g.color}"><use href="#shape-${shape}"/></svg>`;
    }
  });
  const legend = groups
    .map((g, i) =>
      counts[i]
        ? `<span><i style="background:${g.color}"></i><b>${counts[i]}</b> ${g.name}</span>`
        : ''
    )
    .join('');
  return `
    <div class="card">
      <h3>${icon(shape === 'person' ? 'people' : shape)} ${title}</h3>
      <p class="subtitle">${subtitle}</p>
      <div class="picture-grid" style="--per-row:${perRow}">${pictures}</div>
      <div class="legend">${legend}</div>
    </div>`;
}

// Size of each picture-grid shape
const SHAPE_SIZE = { person: '0 0 20 24', bed: '0 0 24 18', baby: '0 0 20 22' };

// Turns counts into whole numbers that add up to exactly 100
function scaleToHundred(counts) {
  const total = sum(counts) || 1;
  const exact = counts.map((c) => (c / total) * 100);
  const rounded = exact.map(Math.floor);
  let missing = 100 - sum(rounded);
  exact
    .map((value, i) => ({ i, remainder: value - rounded[i] }))
    .sort((a, b) => b.remainder - a.remainder)
    .forEach(({ i }) => {
      if (missing > 0) {
        rounded[i]++;
        missing--;
      }
    });
  return rounded;
}

// Colour for an occupancy value: red above 100%, yellow 85-100%, green below
function occupancyColor(occupancy) {
  if (occupancy > 1) return COLOR.red;
  if (occupancy > 0.85) return COLOR.yellow;
  return COLOR.green;
}

function noDataMessage(part) {
  return `<div class="note">${part} data for ${MONTHS[selectedPeriod]} have not been encoded yet. Please select another month or "All months".</div>`;
}

// Whole days, or whole hours when under one day: 6.7 -> "7 days", -0.54 -> "-13 hours"
function daysOrHours(days) {
  if (days == null) return '–';
  if (Math.abs(days) >= 1) {
    const whole = Math.round(days);
    return formatNumber(whole) + (Math.abs(whole) === 1 ? ' day' : ' days');
  }
  return formatNumber(Math.round(days * 24)) + ' hours';
}

// Hours as whole hours and minutes: 1.92 -> "1 h 55 min"
function hoursMinutes(hours) {
  if (hours == null) return '–';
  const minutes = Math.round(hours * 60);
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/* 5. PAGES */

function overviewPage() {
  const months = chosenMonths('inpatient');
  const censusMonths = chosenMonths('census');
  if (!censusMonths.length || !chosenMonths('OPD').length || !chosenMonths('ER').length) {
    return `<div class="note">Data for ${MONTHS[selectedPeriod]} are not yet complete, so the overview cannot be shown.
      Please select "All months" or another month.</div>`;
  }
  const hospital = inpatientSummary(HOSPITAL, months);
  const beds = inpatientSummary(HOSPITAL, censusMonths);
  const opd = visitSummary('OPD', chosenMonths('OPD'));
  const er = visitSummary('ER', chosenMonths('ER'));
  const wards = DEPARTMENTS.map((d) => ({ name: d, ...inpatientSummary(d, censusMonths) }))
    .filter((w) => w.occupancy != null)
    .sort((a, b) => b.occupancy - a.occupancy);
  const busiest = wards[0];
  const daysCovered = sumMonths(data.ip[HOSPITAL].days_in_month, months);
  const births = deliverySummary(months).total;
  const patientsPer50Beds = Math.round(beds.occupancy * 50);

  return `
    <div class="hero">
      <div class="banner-text">
        <h2>Baguio General Hospital and Medical Center</h2>
        <p>Census of inpatients, outpatients and emergency patients.</p>
        <p class="chips">
          <span><i style="background:${COLOR.green}"></i>Inpatient</span>
          <span><i style="background:${COLOR.yellow}"></i>OPD</span>
          <span><i style="background:${COLOR.red}"></i>ER</span>
        </p>
      </div>
      <img class="hero-picture" src="${PICTURES.overview}" onerror="tryOtherFormat(this)" alt="Illustration of the hospital among Baguio pine trees">
    </div>

    ${card(
      'hospital',
      'A typical day at BGHMC',
      (months.length === 1 ? MONTHS[months[0]].toUpperCase() : periodLabel(months)),
      `
      <div class="day-grid">
        ${numberCard('bed', formatNumber(beds.patientsPerDay), 'inpatients in the wards')}
        ${numberCard('stethoscope', formatNumber(opd.perDay), 'OPD consultations', 'yellow')}
        ${numberCard('ambulance', formatNumber(er.perDay), 'ER patients', 'red')}
        ${numberCard('hospital', formatNumber(hospital.discharges / daysCovered), 'patients discharged')}
        ${numberCard('baby', formatNumber(births / daysCovered), 'deliveries', 'yellow')}
        ${numberCard('heart', formatNumber(hospital.deaths / daysCovered), 'inpatient deaths', 'red')}
      </div>`,
      true
    )}

    ${row(
      pictureGrid(
        `For every 50 beds, ${patientsPer50Beds} patients`,
        'Red = patients beyond the bed capacity',
        [
          { name: 'patients in a bed', count: 50, color: COLOR.green },
          { name: 'patients beyond capacity', count: patientsPer50Beds - 50, color: COLOR.red },
        ],
        { shape: 'bed', perRow: 10, scaleTo100: false }
      ),
      pictureGrid('Out of 100 ER patients', 'How many were admitted', [
        { name: 'treated and sent home', count: er.patients - er.admissions, color: COLOR.green },
        { name: 'admitted to a ward', count: er.admissions, color: COLOR.red },
      ])
    )}

    ${numberCards([
      numberCard('bed', formatNumber(hospital.discharges), 'Inpatient discharges'),
      numberCard('stethoscope', formatNumber(opd.patients), 'OPD consultations', 'yellow'),
      numberCard('ambulance', formatNumber(er.patients), 'ER patients', 'red'),
      numberCard('bed', formatPercent(beds.occupancy, 0), 'Bed occupancy', 'red'),
      numberCard('heart', formatPercent(hospital.deathRate, 2), 'Death rate', 'red'),
      numberCard('ambulance', formatPercent(er.admittedShare), 'ER patients admitted', 'red'),
    ])}

    ${row(
      card(
        'bed',
        'Bed occupancy by department',
        periodLabel(censusMonths),
        barChart(
          wards.map((w) => ({
            name: w.name,
            value: w.occupancy * 100,
            color: occupancyColor(w.occupancy),
          })),
          { suffix: '%', line100: true }
        )
      ),
      keyPoints([
        `The hospital had <b>more patients than beds</b>: about ${formatNumber(beds.occupancy * 100)} patients for every 100 beds.`,
        `<b>${busiest.name}</b> was the most crowded department, at ${formatPercent(busiest.occupancy, 0)} occupancy.`,
        `About <b>1 in ${formatNumber(1 / hospital.deathRate)}</b> inpatients died, mostly critically ill patients in Medicine.`,
        `About <b>${formatNumber(er.admittedShare * 10)} in 10</b> ER patients were admitted to a ward.`,
        `Most patients live in Baguio City and Benguet.`,
      ])
    )}

    ${row(
      card(
        'bed',
        'Inpatient discharges per month',
        'All departments',
        lineChart(
          MONTHS_WITH_DATA.inpatient,
          MONTHS_WITH_DATA.inpatient.map((m) => data.ip[HOSPITAL].discharges[m])
        )
      ),
      card(
        'stethoscope',
        'OPD consultations per month',
        'All services',
        lineChart(
          MONTHS_WITH_DATA.OPD,
          MONTHS_WITH_DATA.OPD.map((m) => data.sum.OPD.patients[m]),
          { color: COLOR.darkGreen }
        )
      ),
      card(
        'ambulance',
        'ER patients per month',
        'All departments',
        lineChart(
          MONTHS_WITH_DATA.ER,
          MONTHS_WITH_DATA.ER.map((m) => data.sum.ER.patients[m]),
          { color: COLOR.red }
        )
      )
    )}`;
}

function censusPage() {
  const months = chosenMonths('inpatient');
  if (!months.length) return noDataMessage('Inpatient');
  const allDepartments = inpatientSummary(HOSPITAL, months);
  const hospital = inpatientSummary(focusDepartment(), months);
  const departments = [...DEPARTMENTS, 'Well Babies']
    .map((d) => ({ name: d, ...inpatientSummary(d, months) }))
    .sort((a, b) => b.discharges - a.discharges);

  return `
    ${banner('census', 'Inpatient', 'Census by Department', 'Patients discharged from each department')}
    ${row(
      keyPoints([
        inFocus(`<b>${formatNumber(hospital.discharges)}</b> patients were discharged, including those who died.`),
        selectedDepartment === 'all'
          ? `<b>${departments[0].name}</b> discharged the most patients (${formatPercent(departments[0].discharges / allDepartments.discharges, 0)} of all inpatients).`
          : `This is ${formatPercent(hospital.discharges / allDepartments.discharges, 0)} of all inpatient discharges.`,
        `<b>Well Babies</b> are healthy newborns roomed in with their mothers; they do not occupy hospital beds.`,
      ]),
      card(
        'bed',
        'Discharges per month',
        focusLabel(),
        lineChart(
          MONTHS_WITH_DATA.inpatient,
          MONTHS_WITH_DATA.inpatient.map((m) => data.ip[focusDepartment()].discharges[m])
        )
      )
    )}
    ${numberCards([
      numberCard('bed', formatNumber(hospital.discharges), 'Patients discharged'),
      numberCard('male', formatNumber(hospital.male), 'Male'),
      numberCard('female', formatNumber(hospital.female), 'Female', 'yellow'),
    ])}
    ${card(
      'bed',
      'Discharges by department',
      periodLabel(months),
      table(
        ['Department', 'Discharges', 'Share', 'Male', 'Female', 'Average length of stay'],
        departments.map((d) => [
          mark(d.name),
          formatNumber(d.discharges),
          formatPercent(d.discharges / allDepartments.discharges, 0),
          formatNumber(d.male),
          formatNumber(d.female),
          daysOrHours(d.averageStay),
        ])
      ),
      true
    )}`;
}

function occupancyPage() {
  const months = chosenMonths('census');
  if (!months.length) return noDataMessage('Bed occupancy');
  const hospital = inpatientSummary(focusDepartment(), months);
  const extraPatients = hospital.patientsPerDay - hospital.beds;
  const wards = DEPARTMENTS.map((d) => ({ name: d, ...inpatientSummary(d, months) })).sort(
    (a, b) => b.occupancy - a.occupancy
  );
  const overCapacity = wards.filter((w) => w.occupancy > 1);
  const patientsPer50Beds = Math.round(hospital.occupancy * 50);
  const highest = wards[0].occupancy;
  const bedsNeeded = (w) => Math.ceil(w.patientsPerDay / 0.85);

  return `
    ${banner('occupancy', 'Inpatient', 'Bed Occupancy Rate', 'Patients in the wards compared with the beds allocated')}
    ${row(
      keyPoints([
        `Bed occupancy is the average number of patients per day divided by the number of beds. Above 100% means there were more patients than beds.`,
        `The recommended level is about <b>85%</b>, which keeps beds free for emergencies.`,
        `<b>${overCapacity.length} of ${wards.length}</b> departments had more patients than beds: ${overCapacity.map((w) => w.name).join(', ')}.`,
      ]),
      pictureGrid(
        `${formatPercent(hospital.occupancy, 0)} occupancy: ${patientsPer50Beds} patients for every 50 beds`,
        focusLabel() + ' · red = patients beyond the bed capacity',
        [
          { name: 'patients in a bed', count: Math.min(50, patientsPer50Beds), color: COLOR.green },
          { name: 'patients beyond capacity', count: Math.max(0, patientsPer50Beds - 50), color: COLOR.red },
          { name: 'vacant beds', count: Math.max(0, 50 - patientsPer50Beds), color: COLOR.grey },
        ],
        { shape: 'bed', perRow: 10, scaleTo100: false }
      )
    )}
    ${numberCards([
      numberCard('bed', formatNumber(hospital.beds), 'Allocated beds'),
      numberCard('people', formatNumber(hospital.patientsPerDay), 'Average patients per day'),
      extraPatients > 0
        ? numberCard('people', formatNumber(extraPatients), 'Patients beyond capacity per day', 'red')
        : numberCard('bed', formatNumber(-extraPatients), 'Vacant beds per day'),
      numberCard('bed', formatNumber(bedsNeeded(hospital)), 'Beds needed for 85% occupancy', 'yellow'),
    ])}
    ${row(
      card(
        'bed',
        'Bed occupancy by department',
        periodLabel(months) + ' · red = above 100%, yellow = 85–100%, green = below 85%',
        table(
          ['Department', 'Beds', 'Patients per day', 'Beds needed for 85%', 'Occupancy'],
          wards.map((w) => [
            mark(w.name),
            formatNumber(w.beds),
            formatNumber(w.patientsPerDay),
            formatNumber(bedsNeeded(w)),
            barCell(w.occupancy / highest, formatPercent(w.occupancy, 0), occupancyColor(w.occupancy)),
          ])
        )
      ),
      card(
        'bed',
        'Bed occupancy per month',
        focusLabel(),
        lineChart(
          MONTHS_WITH_DATA.census,
          MONTHS_WITH_DATA.census.map(
            (m) => inpatientSummary(focusDepartment(), [m]).occupancy * 100
          ),
          { suffix: '%', line100: true }
        )
      )
    )}`;
}

function turnoverPage() {
  const months = chosenMonths('inpatient');
  if (!months.length) return noDataMessage('Inpatient');
  const hospital = turnoverSummary(focusDepartment(), months);
  const wards = DEPARTMENTS.map((d) => ({ name: d, ...turnoverSummary(d, months) })).sort(
    (a, b) => b.perBedPerMonth - a.perBedPerMonth
  );
  const fastest = wards[0].perBedPerMonth;
  const intervalSentence =
    hospital.interval == null
      ? 'The daily census for this month has not been encoded, so the turnover interval cannot be computed.'
      : hospital.interval < 0
        ? `Beds had <b>no vacant time</b> between patients (interval of ${daysOrHours(hospital.interval)}), so incoming patients waited for or shared beds.`
        : `A bed stayed vacant for about <b>${daysOrHours(hospital.interval)}</b> between two patients.`;

  return `
    ${banner('turnover', 'Inpatient', 'Bed Turnover', 'How many patients each bed served, and how long beds stayed vacant')}
    ${row(
      keyPoints([
        `<b>Bed turnover rate</b> = patients discharged ÷ beds ÷ months. <b>Turnover interval</b> = average vacant time of a bed between two patients.`,
        inFocus(`each bed served about <b>${formatNumber(hospital.perBedPerMonth)} patients per month</b>.`),
        intervalSentence,
        `<b>${wards[0].name}</b> had the fastest turnover; <b>${wards[wards.length - 1].name}</b> had the slowest, as its patients stay longer.`,
      ]),
      card(
        'bed',
        'Patients per bed per month',
        focusLabel(),
        lineChart(
          MONTHS_WITH_DATA.inpatient,
          MONTHS_WITH_DATA.inpatient.map(
            (m) => turnoverSummary(focusDepartment(), [m]).discharges / hospital.beds
          )
        )
      )
    )}
    ${numberCards([
      numberCard('bed', formatNumber(hospital.beds), 'Beds'),
      numberCard('hospital', formatNumber(hospital.discharges), 'Patients discharged'),
      numberCard('bed', formatNumber(hospital.perBedPerMonth), 'Patients per bed per month'),
      numberCard('clock', daysOrHours(hospital.averageStay), 'Average length of stay'),
      numberCard(
        'clock',
        daysOrHours(hospital.interval),
        'Turnover interval',
        hospital.interval != null && hospital.interval < 0 ? 'red' : 'green'
      ),
    ])}
    ${card(
      'bed',
      'Bed turnover by department',
      periodLabel(months) + ' · a negative interval means there was no vacant time between patients',
      table(
        ['Department', 'Beds', 'Patients discharged', 'Patients per bed per month', 'Average length of stay', 'Turnover interval', 'Occupancy'],
        wards.map((w) => [
          mark(w.name),
          formatNumber(w.beds),
          formatNumber(w.discharges),
          barCell(w.perBedPerMonth / fastest, formatNumber(w.perBedPerMonth), occupancyColor(w.occupancy)),
          daysOrHours(w.averageStay),
          w.interval != null && w.interval < 0 ? `<b style="color:${COLOR.red}">${daysOrHours(w.interval)}</b>` : daysOrHours(w.interval),
          formatPercent(w.occupancy, 0),
        ])
      ),
      true
    )}`;
}

function mortalityPage() {
  const months = chosenMonths('inpatient');
  if (!months.length) return noDataMessage('Inpatient');
  const allDepartments = inpatientSummary(HOSPITAL, months);
  const hospital = inpatientSummary(focusDepartment(), months);
  const named = selectedDepartment === 'all' ? 'Medicine' : selectedDepartment;
  const wards = DEPARTMENTS.map((d) => ({ name: d, ...inpatientSummary(d, months) })).sort(
    (a, b) => b.deathRate - a.deathRate
  );
  const highest = wards[0].deathRate;
  // Deaths within 48 hours of admission, from the raw sheet
  const earlyFor = (department) => {
    if (!RAW) return null;
    const series = department === 'all' ? RAW.ip.deathsWithin48h : RAW.ip.byDept[department] && RAW.ip.byDept[department].deathsWithin48h;
    return series ? sumMonths(series, months) : null;
  };
  const netRate = (deaths, discharges, early) => (early != null ? (deaths - early) / (discharges - early) : null);
  const early = earlyFor(selectedDepartment);

  return `
    ${banner('mortality', 'Inpatient', 'Mortality Rate', 'Deaths among discharged patients, by department')}
    ${row(
      keyPoints([
        `The <b>gross death rate</b> counts all deaths. The <b>net death rate</b> leaves out deaths within 48 hours of admission, which usually reflect the patient's condition on arrival.`,
        `<b>${named}</b> accounted for ${formatPercent(inpatientSummary(named, months).deaths / allDepartments.deaths, 0)} of all inpatient deaths.`,
        `Medicine and Neuroscience care for the most critically ill patients, so higher rates are expected there.`,
      ]),
      card(
        'heart',
        'Death rate per month',
        focusLabel(),
        lineChart(
          MONTHS_WITH_DATA.inpatient,
          MONTHS_WITH_DATA.inpatient.map(
            (m) => inpatientSummary(focusDepartment(), [m]).deathRate * 100
          ),
          { color: COLOR.red, suffix: '%' }
        )
      )
    )}
    ${numberCards([
      numberCard('hospital', formatNumber(hospital.discharges), 'Patients discharged'),
      numberCard('heart', formatNumber(hospital.deaths), 'Deaths', 'red'),
      numberCard('heart', formatPercent(hospital.deathRate, 2), 'Gross death rate', 'red'),
      ...(early != null
        ? [
            numberCard('clock', formatNumber(early), 'Deaths within 48 hours', 'red'),
            numberCard('heart', formatPercent(netRate(hospital.deaths, hospital.discharges, early), 2), 'Net death rate', 'red'),
          ]
        : []),
    ])}
    ${card(
      'heart',
      'Mortality by department',
      periodLabel(months),
      table(
  ['Department', 'Patients discharged', 'Deaths', 'Gross death rate', 'Net death rate'],
  wards.map((w) => [
    mark(w.name),
    formatNumber(w.discharges),
    formatNumber(w.deaths),
    barCell(w.deathRate / highest, formatPercent(w.deathRate, 2), COLOR.red),
    formatPercent(netRate(w.deaths, w.discharges, earlyFor(w.name)), 2),
  ])
),
      true
    )}`;
}

function infectionPage() {
  const months = chosenMonths('inpatient');
  if (!months.length) return noDataMessage('Inpatient');
  const hospital = inpatientSummary(focusDepartment(), months);
  const wards = DEPARTMENTS.map((d) => ({ name: d, ...inpatientSummary(d, months) }))
    .filter((w) => w.infectionRate != null)
    .sort((a, b) => b.infectionRate - a.infectionRate);
  const noInfections = wards.filter((w) => w.infections === 0).map((w) => w.name);
  const mostCases = [...wards].sort((a, b) => b.infections - a.infections)[0];
  const topRate = wards[0].infectionRate;

  // Monthly rate of the chosen department (or the hospital), and its highest month
  const monthly = MONTHS_WITH_DATA.inpatient.map((m) => ({
    month: m,
    rate: inpatientSummary(focusDepartment(), [m]).infectionRate,
  }));
  const peak = monthly.reduce((a, b) => (b.rate > a.rate ? b : a));
  const first = monthly[0];
  const last = monthly[monthly.length - 1];

  // Shaded cell for the department-by-month table: darker = higher rate
  const highest = Math.max(
    ...wards.flatMap((w) => months.map((m) => data.ip[w.name].hai_rate[m] || 0))
  );
  const heatCell = (rate) =>
    rate == null
      ? '–'
      : `<span style="display:block;padding:2px 6px;border-radius:4px;text-align:right;background:rgba(242,183,5,${(0.08 + 0.72 * (rate / highest)).toFixed(2)})">${formatPercent(rate, 1)}</span>`;

  return `
    ${banner('infections', 'Inpatient', 'Hospital-Acquired Infections', 'Infections acquired during the hospital stay')}
    ${row(
      keyPoints([
        `This rate counts infections acquired <b>during</b> the hospital stay, not the illness for which the patient was admitted. Infections that show up <b>within 48 hours</b> of admission are not counted, because they were likely already present on arrival.`,
        peak.rate > 0
          ? inFocus(
              `the infection rate went from ${formatPercent(first.rate, 1)} in ${MONTHS[first.month]} to a peak of <b>${formatPercent(peak.rate, 1)} in ${MONTHS[peak.month]}</b>, and was ${formatPercent(last.rate, 1)} in ${MONTHS[last.month]}.`
            )
          : inFocus(`no infections were reported in any month.`),
        `<b>${wards[0].name}</b> had the highest rate, while <b>${mostCases.name}</b> had the most patients with an infection because it admits the most patients.`,
        noInfections.length
          ? `${noInfections.join(' and ')} reported no infections. Gynecology has no infection data in the census.`
          : `Gynecology has no infection data in the census.`,
      ]),
      card(
        'germ',
        'Infection rate per month',
        focusLabel(),
        lineChart(
          monthly.map((x) => x.month),
          monthly.map((x) => x.rate * 100),
          { color: COLOR.yellow, suffix: '%' }
        )
      )
    )}
    ${numberCards([
      numberCard('germ', formatPercent(hospital.infectionRate, 2), 'Infection rate', 'yellow'),
      numberCard('germ', formatNumber(hospital.infections), 'Estimated patients with an infection', 'yellow'),
      numberCard('germ', peak.rate > 0 ? MONTHS[peak.month] : 'None', 'Month with the highest rate', 'red'),
    ])}
    ${card(
      'germ',
      'Infections by department',
      periodLabel(months) + ' · estimated patients = infection rate × discharges',
      table(
        ['Department', 'Patients discharged', 'Estimated patients with an infection', 'Infection rate'],
        wards.map((w) => [
          mark(w.name),
          formatNumber(w.discharges),
          formatNumber(w.infections),
          barCell(topRate ? w.infectionRate / topRate : 0, formatPercent(w.infectionRate, 2), COLOR.yellow),
        ])
      ),
      true
    )}
    ${card(
      'germ',
      'Infection rate by department and month',
      'Darker cells = higher rate; this shows where and when infections clustered',
      table(
        ['Department', ...months.map((m) => SHORT_MONTHS[m])],
        wards.map((w) => [mark(w.name), ...months.map((m) => heatCell(data.ip[w.name].hai_rate[m]))])
      ),
      true
    )}`;
}

function outcomesPage() {
  const months = chosenMonths('inpatient');
  if (!months.length) return noDataMessage('Inpatient');
  const hospital = inpatientSummary(focusDepartment(), months);
  const wards = [...DEPARTMENTS, 'Well Babies']
    .map((d) => ({ name: d, ...inpatientSummary(d, months) }))
    .sort((a, b) => b.averageStay - a.averageStay);
  const longest = wards[0].averageStay;
  // The raw sheet counts every patient discharged against advice
  const damaFor = (department) => {
    if (!RAW) return null;
    const series = department === 'all' ? RAW.ip.dama : RAW.ip.byDept[department] && RAW.ip.byDept[department].dama;
    return series ? sumMonths(series, months) : null;
  };
  const leftAgainstAdvice = damaFor(selectedDepartment) ?? hospital.leftAgainstAdvice;
  const transferred = RAW && selectedDepartment === 'all' ? sumMonths(RAW.ip.transferred, months) : null;
  const medianStay =
    RAW && selectedDepartment === 'all' && months.length === 1 ? RAW.ip.losMedian[months[0]] : null;

  return `
    ${banner('outcomes', 'Inpatient', 'Discharge Outcomes and Length of Stay', 'Condition of patients on discharge, and how long they stayed')}
    ${row(
      keyPoints([
        `<b>Recovered</b>: fully well on discharge. <b>Improved</b>: better, with recovery continuing at home. <b>Unimproved</b>: no change in condition.`,
        `<b>${wards[0].name}</b> had the longest average stay; <b>${wards[wards.length - 1].name}</b> had the shortest.`,
        `Patients <b>discharged against medical advice (DAMA)</b> left before their doctor allowed it.`,
      ]),
      pictureGrid('Outcome of every 100 patients', focusLabel() + ', ' + periodLabel(months), [
        { name: 'recovered', count: hospital.recovered, color: COLOR.green },
        { name: 'improved', count: hospital.improved, color: COLOR.lightGreen },
        { name: 'unimproved', count: hospital.unimproved, color: COLOR.yellow },
        { name: 'died', count: hospital.deaths, color: COLOR.red },
      ])
    )}
    ${numberCards([
      numberCard('hospital', formatNumber(hospital.discharges), 'Patients discharged'),
      numberCard('clock', daysOrHours(hospital.averageStay), 'Average length of stay'),
      ...(medianStay != null ? [numberCard('clock', daysOrHours(medianStay), 'Median length of stay')] : []),
      numberCard('people', formatNumber(leftAgainstAdvice), 'Discharged against medical advice', 'yellow'),
      ...(transferred != null ? [numberCard('ambulance', formatNumber(transferred), 'Transferred to another hospital', 'yellow')] : []),
    ])}
    ${card(
      'hospital',
      'Discharge outcome and length of stay by department',
      'Number of patients, ' + periodLabel(months),
      table(
        ['Department', 'Discharged', 'Recovered', 'Improved', 'Unimproved', 'Died', 'DAMA', 'Average length of stay'],
        wards.map((w) => {
          const dama = damaFor(w.name);
          return [
            mark(w.name),
            formatNumber(w.discharges),
            formatNumber(w.recovered),
            formatNumber(w.improved),
            formatNumber(w.unimproved),
            formatNumber(w.deaths),
            formatNumber(dama ?? w.leftAgainstAdvice),
            barCell(w.averageStay / longest, daysOrHours(w.averageStay)),
          ];
        })
      ),
      true
    )}`;
}

function deliveriesPage() {
  const months = chosenMonths('inpatient');
  if (!months.length) return noDataMessage('Inpatient');
  const deliveries = deliverySummary(months);
  const daysCovered = sumMonths(data.ip[HOSPITAL].days_in_month, months);
  // Main reason recorded for each caesarean section (ICD-10 code in the raw sheet)
  const CS_REASONS = {
    O65: 'Obstructed labour due to pelvic abnormality',
    O64: 'Abnormal position of the baby',
    O62: 'Abnormal labour contractions',
    O68: 'Fetal distress',
    O14: 'Pre-eclampsia',
    O61: 'Failed induction of labour',
    O11: 'Pre-existing hypertension with pre-eclampsia',
    O63: 'Prolonged labour',
    O44: 'Placenta praevia',
    O13: 'Gestational hypertension',
  };
  const csReasons = RAW && RAW.ip.csIndications ? topItems(RAW.ip.csIndications, months) : [];

  return `
    ${banner('deliveries', 'Inpatient', 'Obstetric Deliveries', 'Deliveries by type, including caesarean sections')}
    ${row(
      keyPoints([
        `About <b>${formatNumber((deliveries.caesarean / deliveries.total) * 10)} in 10</b> deliveries were by caesarean section.`,
        `The high caesarean rate reflects BGHMC's role as a referral hospital for high-risk pregnancies.`,
        csReasons.length ? `The most common reason for a caesarean section was <b>${(CS_REASONS[csReasons[0].name] || csReasons[0].name).toLowerCase()}</b>.` : '',
        `Deliveries were fairly even across the months; there was no clear birth season.`,
      ]),
      card(
        'baby',
        'Deliveries by type',
        periodLabel(months),
        barChart(deliveries.byType.map((t) => ({ name: t.name, value: t.count })))
      )
    )}
    ${numberCards([
      numberCard('baby', formatNumber(deliveries.total), 'Total deliveries', 'yellow'),
      numberCard('baby', formatNumber(deliveries.total / daysCovered), 'Deliveries per day', 'yellow'),
      numberCard('baby', formatNumber(deliveries.normal), 'Normal deliveries', 'yellow'),
      numberCard('baby', formatNumber(deliveries.caesarean), 'Caesarean sections', 'yellow'),
      numberCard('baby', formatPercent(deliveries.caesarean / deliveries.total), 'Caesarean section rate', 'yellow'),
    ])}
    ${row(
      card(
        'baby',
        'Deliveries and caesarean rate per month',
        'All delivery types',
        table(
          ['Month', 'Deliveries', 'Per day', 'Caesarean sections', 'Caesarean rate'],
          MONTHS_WITH_DATA.inpatient.map((m) => {
            const d = deliverySummary([m]);
            return [
              MONTHS[m],
              formatNumber(d.total),
              formatNumber(d.total / data.ip[HOSPITAL].days_in_month[m]),
              formatNumber(d.caesarean),
              formatPercent(d.caesarean / d.total),
            ];
          })
        )
      ),
      card(
        'baby',
        'Leading reasons for caesarean section',
        'Number of caesarean sections, ' + periodLabel(months),
        csReasons.length
          ? barChart(
              csReasons.map((r) => ({ name: CS_REASONS[r.name] || r.name, value: r.count, color: COLOR.yellow })),
              { wideLabels: true }
            )
          : '<p>No reasons recorded for this period.</p>'
      )
    )}`;
}

// Patient origin page, from each workbook's demographic section
function demographicsPage(setting, part, section, people) {
  const originPicture = { Inpatient: 'inpatientOrigin', OPD: 'opdOrigin', ER: 'erOrigin' };
  const months = chosenMonths(part);
  if (!months.length) return noDataMessage(section);
  const origin = originSummary(setting, months);
  const unknown = sumMonths(data.org[setting].Unknown || [], months);
  const allPatients = origin.total + unknown;
  const largest = origin.byProvince.length ? origin.byProvince[0].patients : 1;
  const share = (area) => origin.byArea[area] / origin.total;
  const benguetAndRest = share('Benguet') + share('Rest of the Cordillera');

  return `
    ${banner(originPicture[setting], section, 'Patient Origin', 'Where our ' + people + ' come from')}
    ${row(
      keyPoints([
        `<b>${formatPercent(share('Baguio City'), 0)}</b> of ${people} live in Baguio City and <b>${formatPercent(benguetAndRest, 0)}</b> in Benguet and the rest of the Cordillera.`,
        `<b>${formatPercent(share('Outside the Cordillera'), 0)}</b> come from outside the Cordillera, mainly La Union and Pangasinan, as BGHMC serves as a referral hospital for Northern Luzon.`,
        `${people.charAt(0).toUpperCase() + people.slice(1)} came from <b>${formatNumber(origin.byProvince.length)}</b> provinces and cities.`,
      ]),
      pictureGrid('Origin of every 100 ' + people, periodLabel(months), [
        { name: 'Baguio City', count: origin.byArea['Baguio City'], color: COLOR.green },
        { name: 'Benguet', count: origin.byArea['Benguet'], color: COLOR.lightGreen },
        { name: 'rest of the Cordillera', count: origin.byArea['Rest of the Cordillera'], color: COLOR.yellow },
        { name: 'outside the Cordillera', count: origin.byArea['Outside the Cordillera'], color: COLOR.red },
      ])
    )}
    ${card(
      'pin',
      'Patients by province and city',
      'All places of residence, largest first, ' + periodLabel(months),
      table(
        ['Province / city', 'Patients', 'Share'],
        [
          ...origin.byProvince.map((p) => [
            p.name,
            barCell(p.patients / largest, formatNumber(p.patients)),
            formatPercent(p.patients / allPatients),
          ]),
          ['Unknown', formatNumber(unknown), formatPercent(unknown / allPatients)],
          ['<b>Grand total</b>', `<b>${formatNumber(allPatients)}</b>`, '<b>100%</b>'],
        ]
      ),
      true
    )}`;
}

// "Services Rendered"
// patients, case, sex or disposition
const SERVICE_COLUMNS = {
  OPD: [
    ['patients', 'Total - Number of Patients Attended/Treated'],
    ['case', 'Total - Type of Case'],
    ['sex', 'Total - Sex'],
    ['disposition', 'Total - Disposition'],
  ],
  ER: [
    ['case', 'Classification of Urgency (Total)'],
    ['sex', 'Sex (Total)'],
    ['disposition', 'Disposition (Total)'],
  ],
};

// One service's series for a column ('patients', 'case', 'sex' or 'disposition')
function serviceSeries(setting, name, key) {
  return key === 'patients' ? data.svc[setting][name] : data.svcCols[setting][name][key];
}

// GRAND TOTAL
function grandTotalSeries(setting, key) {
  const s = data.sum[setting];
  return {
    patients: s.services_total,
    case: s.case_total,
    sex: s.sex_total,
    disposition: s.disposition_total,
  }[key];
}

// Month-by-month table with the admission rate
function monthlyTable(setting, months, labels) {
  const s = data.sum[setting];
  const showDays = setting === 'OPD'; // ER: days removed
  const [patientsLabel, averageLabel, admissionsLabel, daysLabel] = labels;
  const rows = months.map((m) => [
    MONTHS[m],
    formatNumber(s.patients[m]),
    formatNumber(s.avg_daily[m]),
    formatNumber(s.admissions[m]),
    formatPercent(s.admissions[m] / s.patients[m]),
    ...(showDays ? [formatNumber(s.days[m])] : []),
  ]);
  const days = sumMonths(s.days, months);
  const patients = sumMonths(s.patients, months);
  const admissions = sumMonths(s.admissions, months);
  rows.push([
    '<b>Total</b>',
    `<b>${formatNumber(patients)}</b>`,
    `<b>${formatNumber(patients / days)}</b>`,
    `<b>${formatNumber(admissions)}</b>`,
    `<b>${formatPercent(admissions / patients)}</b>`,
    ...(showDays ? [`<b>${formatNumber(days)}</b>`] : []),
  ]);
  return table(
    ['Month', patientsLabel, averageLabel, admissionsLabel, 'Admission rate', ...(showDays ? [daysLabel] : [])],
    rows
  );
}

// "Services Rendered" table with all its Total columns
function servicesTable(setting, months, firstColumn) {
  const columns = SERVICE_COLUMNS[setting];
  const grandTotal = sumMonths(data.sum[setting].services_total, months);
  const largest = Math.max(...Object.values(data.svc[setting]).map((series) => sumMonths(series, months)));
  const rows = Object.keys(data.svc[setting])
    .map((name) => ({ name, patients: sumMonths(data.svc[setting][name], months) }))
    .sort((a, b) => b.patients - a.patients)
    .map(({ name, patients }) => [
      mark(name),
      ...columns.map(([key]) => formatNumber(sumMonths(serviceSeries(setting, name, key), months))),
      barCell(patients / largest, formatPercent(patients / grandTotal), setting === 'ER' ? COLOR.red : COLOR.green),
    ]);
  rows.push([
    '<b>GRAND TOTAL</b>',
    ...columns.map(
      ([key]) => `<b>${formatNumber(sumMonths(grandTotalSeries(setting, key), months))}</b>`
    ),
    '<b>100%</b>',
  ]);
  return table([firstColumn, ...columns.map(([, label]) => label), 'Share'], rows);
}

// OPD page, "Hospital Outpatient Statistics Summary"
function opdPage() {
  const months = chosenMonths('OPD');
  if (!months.length) return noDataMessage('OPD');
  const s = data.sum.OPD;
  const visits = visitSummary('OPD', months);
  const ranked = [...visits.byService].sort((a, b) => b.patients - a.patients);
  const picked = visits.byService.find((x) => x.name === selectedDepartment) || null;
  const servicesTotal = sumMonths(s.services_total, months);
  const averageDaily = months.length === 1 ? s.avg_daily[months[0]] : visits.perDay;

  return `
    ${banner('opdCensus', 'Outpatient (OPD)', 'OPD Census and Admissions', 'Hospital Outpatient Statistics Summary')}
    ${row(
      keyPoints([
        `The Outpatient Department sees patients who do not need to stay in the hospital.`,
        picked
          ? `<b>${picked.name}</b> attended to ${formatNumber(picked.patients)} patients (${formatPercent(picked.patients / servicesTotal, 1)} of all OPD services).`
          : `The busiest services were <b>${ranked[0].name}</b>, <b>${ranked[1].name}</b> and <b>${ranked[2].name}</b>.`,
        `Only <b>${formatPercent(visits.admittedShare, 1)}</b> of OPD consultations led to admission.`,
      ]),
      card(
        'stethoscope',
        picked ? `${picked.name}: patients per month` : 'OPD consultations per month',
        periodLabel(MONTHS_WITH_DATA.OPD),
        lineChart(
          MONTHS_WITH_DATA.OPD,
          MONTHS_WITH_DATA.OPD.map((m) => (picked ? data.svc.OPD[picked.name][m] : s.patients[m])),
          { color: COLOR.darkGreen }
        )
      )
    )}
    ${numberCards([
      numberCard('stethoscope', formatNumber(visits.patients), 'Total OPD consultations', 'yellow'),
      numberCard('stethoscope', formatNumber(averageDaily), 'Average daily consultations', 'yellow'),
      numberCard('bed', formatNumber(visits.admissions), 'Total OPD admissions', 'yellow'),
      numberCard('clock', formatNumber(visits.days), 'OPD days', 'yellow'),
    ])}
    ${card(
      'stethoscope',
      'OPD summary by month',
      'As reported at the top of each month',
      monthlyTable('OPD', months, ['Total OPD consultations', 'Average daily consultations', 'Total OPD admissions', 'OPD days']),
      true
    )}
    ${card(
      'stethoscope',
      'Services Rendered',
      'All services, ' + periodLabel(months),
      servicesTable('OPD', months, 'Type of Service'),
      true
    )}`;
}

// ER page, "Hospital ER Statistics Summary"
function erPage() {
  const months = chosenMonths('ER');
  if (!months.length) return noDataMessage('ER');
  const s = data.sum.ER;
  const visits = visitSummary('ER', months);
  const ranked = [...visits.byService].sort((a, b) => b.patients - a.patients);
  const picked = visits.byService.find((x) => x.name === selectedDepartment) || null;
  const averageDaily = months.length === 1 ? s.avg_daily[months[0]] : visits.perDay;

  return `
    ${banner('erCensus', 'Emergency Room', 'ER Census and Admissions', 'Hospital ER Statistics Summary')}
    ${row(
      keyPoints([
        `About <b>${formatNumber(averageDaily)}</b> patients were seen in the ER each day.`,
        `<b>${formatPercent(visits.admittedShare, 0)}</b> were admitted; the rest were treated and sent home or referred.`,
        picked
          ? `<b>${picked.name}</b> handled ${formatNumber(picked.patients)} ER patients (${formatPercent(picked.patients / visits.patients, 1)} of all).`
          : `<b>${ranked[0].name}</b>, <b>${ranked[1].name}</b> and <b>${ranked[2].name}</b> handled the most ER patients.`,
      ]),
      card(
        'ambulance',
        picked ? `${picked.name}: ER patients per month` : 'ER patients per month',
        periodLabel(MONTHS_WITH_DATA.ER),
        lineChart(
          MONTHS_WITH_DATA.ER,
          MONTHS_WITH_DATA.ER.map((m) => (picked ? data.svc.ER[picked.name][m] : s.patients[m])),
          { color: COLOR.red }
        )
      )
    )}
    ${numberCards([
      numberCard('ambulance', formatNumber(visits.patients), 'Total ER patients', 'red'),
      numberCard('ambulance', formatNumber(averageDaily), 'Average daily ER patients', 'red'),
      numberCard('bed', formatNumber(visits.admissions), 'Total ER admissions', 'red'),
    ])}
    ${card(
      'ambulance',
      'ER summary by month',
      'As reported at the top of each month',
      monthlyTable('ER', months, ['Total ER patients', 'Average daily ER patients', 'Total ER admissions']),
      true
    )}
    ${card(
      'ambulance',
      'Services Rendered by Department',
      'All departments, ' + periodLabel(months),
      servicesTable('ER', months, 'Department'),
      true
    )}`;
}

// In-patient leading causes
function ipCausesPage() {
  if (!RAW) return noRawMessage();
  const months = codedMonths('ip', chosenMonths('inpatient'));
  if (!months.length) {
    return `<div class="note">Diagnosis for ${MONTHS[selectedPeriod]} have not been coded yet. Please select another month or "All months".</div>`;
  }
  const key = selectedDepartment === 'all' ? 'All departments' : selectedDepartment;
  const admissions = topItems(RAW.ip.causes[key], months);
  const deaths = topItems(RAW.ip.deaths[key], months);
  const deathsOf = (name) => sumMonths((RAW.ip.causeDeaths[key] || {})[name] || [], months);

  return `
    ${banner('inpatientCauses', 'Inpatient', 'Leading Causes of Admission and Death', 'Principal diagnosis (ICD-10) of discharged patients')}
    ${row(
      keyPoints([
        admissions.length
          ? inFocus(`the leading cause of admission was <b>${admissions[0].name}</b>.`)
          : inFocus(`no diagnosis were coded for this period.`),
        deaths.length
          ? `The leading cause of death was <b>${deaths[0].name}</b>.`
          : `There were no deaths in this period.`,
        `Normal deliveries and healthy newborns are excluded, so the list shows illnesses and injuries only.`,
      ]),
      card(
        'heart',
        'Top 10 causes of death',
        focusLabel() + ', ' + periodLabel(months),
        deaths.length
          ? barChart(
              deaths.map((d) => ({ name: d.name, value: d.count, color: COLOR.red })),
              { wideLabels: true }
            )
          : '<p>There were no deaths in this period.</p>'
      )
    )}
    ${card(
      'book',
      'Top 10 causes of admission',
      'Case fatality rate = deaths from the diagnosis ÷ patients with the diagnosis',
      table(
        ['Diagnosis', 'Patients', 'Deaths', 'Case fatality rate'],
        admissions.map((a, i) => [
          `${i + 1}. ${a.name}`,
          formatNumber(a.count),
          formatNumber(deathsOf(a.name)),
          formatPercent(deathsOf(a.name) / a.count),
        ])
      ),
      true
    )}`;
}

// In-patient profile: age, sex, payment, length of stay and operations
function ipProfilePage() {
  if (!RAW) return noRawMessage();
  const months = chosenMonths('inpatient');
  if (!months.length) return noDataMessage('Inpatient');
  const p = RAW.ip;
  const patients = sumMonths(p.records, months);
  const share = (series) => sumMonths(series, months) / patients;
  const ageCount = (group) =>
    sumMonths(p.ageSex[group].male, months) + sumMonths(p.ageSex[group].female, months);
  const operations = sumMonths(p.surgery.Major, months) + sumMonths(p.surgery.Minor, months);
  const losBands = Object.entries(p.losBands).map(([band, series]) => ({
    name: band,
    value: sumMonths(series, months),
  }));
  const payment = Object.entries(p.payment).map(([name, series]) => ({
    name,
    value: sumMonths(series, months),
  }));

  return `
    ${banner('profile', 'Inpatient', 'Patient Profile and Procedures', 'Age, sex, payment class, length of stay and operations')}
    ${row(
      keyPoints([
        `Most inpatients were infants, women aged 20–44 (largely for delivery) and older adults.`,
        `<b>${formatPercent(operations / patients, 0)}</b> of inpatients underwent an operation.`,
        `Most patients were service (charity) patients, and nearly all had a PhilHealth record.`,
      ]),
      card('people', 'Age and sex', 'Share of discharged patients, ' + periodLabel(months), pyramid(p.ageSex, months))
    )}
    ${numberCards([
      numberCard('people', formatPercent(ageCount('65+') / patients, 0), 'Aged 65 and older'),
      numberCard('baby', formatPercent(ageCount('<1') / patients, 0), 'Infants under 1 year', 'yellow'),
      numberCard('people', formatPercent(share(p.seniors), 0), 'With senior citizen discount'),
      numberCard('people', formatPercent(share(p.pwd), 1), 'With PWD discount'),
      numberCard('hospital', formatPercent(share(p.phic), 0), 'With a PhilHealth record'),
    ])}
    ${row(
      card('hospital', 'Payment class', 'Number of patients, ' + periodLabel(months), barChart(payment)),
      card('clock', 'Length of stay', 'Number of patients, ' + periodLabel(months), barChart(losBands))
    )}
    ${card(
      'hospital',
      'Operations',
      formatNumber(operations) + ' patients with an operation, ' + periodLabel(months),
      barChart([
        { name: 'Major', value: sumMonths(p.surgery.Major, months), color: COLOR.red },
        { name: 'Minor', value: sumMonths(p.surgery.Minor, months), color: COLOR.yellow },
        { name: 'Emergency', value: sumMonths(p.surgery.Emergency, months), color: COLOR.red },
        { name: 'Elective (planned)', value: sumMonths(p.surgery.Elective, months), color: COLOR.green },
      ]),
      true
    )}`;
}

// OPD patients: unique patients, repeat visits, age and sex, and leading causes
function opdPatientsPage() {
  if (!RAW) return noRawMessage();
  const months = chosenMonths('OPD');
  if (!months.length) return noDataMessage('OPD');
  const o = RAW.opd;
  const allMonths = months.length === MONTHS_WITH_DATA.OPD.length;
  const visits = sumMonths(o.counted, months);
  const patients = allMonths ? o.uniquePatients : sumMonths(o.uniqueByMonth, months);
  const diagnosis = topItems(o.causes, codedMonths('opd', months));
  const contacts = topItems(o.contacts, codedMonths('opd', months), 6);
  const perPatient = Object.entries(o.visitsPerPatient);
  const once = o.visitsPerPatient['1'] / o.uniquePatients;

  return `
    ${banner('opdPatients', 'Outpatient (OPD)', 'Patients and Leading Causes', 'Number of individual patients, return visits and diagnosis')}
    ${row(
      keyPoints([
        `From January to September, <b>${formatPercent(once, 0)}</b> of patients visited only once.`,
        `Patients who visited 12 times or more were mostly on dialysis or cancer treatment.`,
        diagnosis.length
          ? `The leading diagnosis were <b>${diagnosis[0].name}</b> and <b>${diagnosis[1].name}</b>.`
          : ``,
      ]),
      card('people', 'Age and sex', 'Share of OPD visits, ' + periodLabel(months), pyramid(o.ageSex, months))
    )}
    ${numberCards([
      numberCard('people', formatNumber(patients), 'Individual patients', 'yellow'),
      numberCard('stethoscope', formatNumber(visits), 'Visits', 'yellow'),
      numberCard('chart', formatNumber(visits / patients), 'Visits per patient', 'yellow'),
      numberCard('stethoscope', formatNumber(sumMonths(o.referredWithin, months)), 'Referred to another clinic', 'yellow'),
    ])}
    ${row(
      card(
        'book',
        'Top 10 diagnosis',
        'Illnesses and injuries, ' + periodLabel(months),
        barChart(
          diagnosis.map((d) => ({ name: d.name, value: d.count, color: COLOR.darkGreen })),
          { wideLabels: true }
        )
      ),
      card(
        'chart',
        'Number of visits per patient',
        'Patients, January–September (12 = 12 or more visits)',
        columnChart(
          perPatient.map(([k]) => (k === '12' ? '12+' : k)),
          perPatient.map(([, v]) => v),
          { color: COLOR.yellow }
        )
      )
    )}
    ${card(
      'clock',
      'Leading reasons for follow-up visits',
      'Follow-ups, dialysis, rehabilitation and check-ups (ICD-10 Z codes), ' + periodLabel(months),
      barChart(
        contacts.map((c) => ({ name: c.name, value: c.count, color: COLOR.grey })),
        { wideLabels: true }
      ),
      true
    )}`;
}

// ER triage, waiting time, length of stay and disposition
function erFlowPage() {
  if (!RAW) return noRawMessage();
  const months = chosenMonths('ER');
  if (!months.length) return noDataMessage('ER');
  const e = RAW.er;
  const patients = sumMonths(e.records, months);
  const single = months.length === 1;
  const waitMedian = single ? e.waitMedian[months[0]] : e.waitMedianAll;
  const stayMedian = single ? e.stayMedian[months[0]] : e.stayMedianAll;
  const seenIn30 = sumMonths(e.waitWithin30, months) / sumMonths(e.waitRecorded, months);
  const over4h = sumMonths(e.stayOver4h, months) / patients;
  const over6h = sumMonths(e.stayOver6h, months) / patients;
  const triage = Object.entries(e.triage).map(([level, t]) => ({
    level,
    patients: sumMonths(t.patients, months),
    admitted: sumMonths(t.admitted, months),
    died: sumMonths(t.died, months),
  }));
  const largestLevel = Math.max(...triage.map((t) => t.patients));
  const disposition = topItems(e.disposition, months, 13);
  const count = (code) => (disposition.find((d) => d.name.startsWith(code)) || { count: 0 }).count;
  const hours = [...Array(24).keys()].map((h) => String(h).padStart(2, '0'));

  return `
    ${banner('erFlow', 'Emergency Room', 'Triage and Patient Flow', 'Urgency on arrival, waiting time, length of ER stay and disposition')}
    ${row(
      keyPoints([
        `Half of ER patients were seen by a doctor within <b>${formatNumber(waitMedian)} minutes</b>.`,
        `Patients with more urgent triage levels were admitted more often.`,
        `<b>${formatNumber(count('REFAD'))}</b> patients who were advised admission refused it.`,
        `Arrivals were highest in the late afternoon and on Sundays.`,
      ]),
      card('people', 'Age and sex', 'Share of ER patients, ' + periodLabel(months), pyramid(e.ageSex, months))
    )}
    ${numberCards([
      numberCard('clock', formatNumber(waitMedian) + ' min', 'Median waiting time', 'red'),
      numberCard('clock', formatPercent(seenIn30, 0), 'Seen within 30 minutes', 'red'),
      numberCard('ambulance', hoursMinutes(stayMedian), 'Median length of ER stay', 'red'),
      numberCard('ambulance', formatPercent(over4h, 0), 'Stayed longer than 4 hours', 'red'),
      numberCard('ambulance', formatPercent(over6h, 0), 'Stayed longer than 6 hours', 'red'),
    ])}
    ${card(
      'ambulance',
      'Triage level, admission and death',
      periodLabel(months),
      table(
        ['Triage level', 'Patients', 'Share', 'Admitted', 'Admission rate', 'Died in the ER', 'Death rate'],
        triage.map((t) => [
          t.level,
          barCell(t.patients / largestLevel, formatNumber(t.patients), COLOR.red),
          formatPercent(t.patients / patients),
          formatNumber(t.admitted),
          formatPercent(t.admitted / t.patients),
          formatNumber(t.died),
          formatPercent(t.died / t.patients, 1),
        ])
      ),
      true
    )}
    ${card(
      'ambulance',
      'Disposition',
      'How patients left the ER, ' + periodLabel(months),
      barChart(
        disposition.map((d) => ({ name: d.name, value: d.count, color: COLOR.red })),
        { wideLabels: true }
      ),
      true
    )}
    ${row(
      card(
        'clock',
        'Arrivals by hour of the day',
        'All ER patients, January–September',
        columnChart(hours, e.byHour, { color: COLOR.red, every: 3 })
      ),
      card(
        'clock',
        'Arrivals by day of the week',
        'All ER patients, January–September',
        columnChart(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], e.byWeekday, { color: COLOR.red })
      )
    )}`;
}

// ER leading causes
function erCausesPage() {
  if (!RAW) return noRawMessage();
  const months = codedMonths('er', chosenMonths('ER'));
  if (!months.length) return noDataMessage('ER');
  const causes = topItems(RAW.er.causes, months);
  const deaths = topItems(RAW.er.deaths, months);

  return `
    ${banner('erCauses', 'Emergency Room', 'Leading Causes of ER Visits', 'Diagnosis (ICD-10) of ER patients')}
    ${row(
      keyPoints([
        `The leading cause of ER visits was <b>${causes[0].name}</b>.`,
        `Injuries, infections and stomach disorders made up most of the top 10.`,
        `Heart disease was the leading diagnosis among patients who died in the ER.`,
      ]),
      card(
        'heart',
        'Top 10 diagnosis of patients who died in the ER',
        periodLabel(months),
        barChart(
          deaths.map((d) => ({ name: d.name, value: d.count, color: COLOR.red })),
          { wideLabels: true }
        )
      )
    )}
    ${card(
      'book',
      'Top 10 causes of ER visits',
      'Illnesses and injuries, ' + periodLabel(months),
      barChart(
        causes.map((c) => ({ name: c.name, value: c.count, color: COLOR.red })),
        { wideLabels: true }
      ),
      true
    )}`;
}

/* 6. MENU AND START-UP */

// Every page: [address, menu label, menu group, function that draws it]
const PAGES = [
  ['overview', 'Overview', '', overviewPage],
  ['ip-census', 'Census by Department', 'Inpatient', censusPage],
  ['ip-occupancy', 'Bed Occupancy Rate', 'Inpatient', occupancyPage],
  ['ip-turnover', 'Bed Turnover', 'Inpatient', turnoverPage],
  ['ip-mortality', 'Mortality Rate', 'Inpatient', mortalityPage],
  ['ip-infection', 'Hospital-Acquired Infections', 'Inpatient', infectionPage],
  ['ip-causes', 'Leading Causes of Admission and Death', 'Inpatient', ipCausesPage],
  ['ip-outcomes', 'Discharge Outcomes and Length of Stay', 'Inpatient', outcomesPage],
  ['ip-deliveries', 'Obstetric Deliveries', 'Inpatient', deliveriesPage],
  ['ip-profile', 'Patient Profile and Procedures', 'Inpatient', ipProfilePage],
  [
    'ip-origin',
    'Patient Origin',
    'Inpatient',
    () =>
      demographicsPage('Inpatient', 'inpatient', 'Inpatient', 'inpatients'),
  ],
  ['opd-census', 'OPD Census and Admissions', 'Outpatient (OPD)', opdPage],
  ['opd-patients', 'Patients and Leading Causes', 'Outpatient (OPD)', opdPatientsPage],
  [
    'opd-origin',
    'Patient Origin',
    'Outpatient (OPD)',
    () =>
      demographicsPage('OPD', 'OPD', 'Outpatient (OPD)', 'OPD patients'),
  ],
  ['er-census', 'ER Census and Admissions', 'Emergency Room', erPage],
  ['er-flow', 'Triage and Patient Flow', 'Emergency Room', erFlowPage],
  ['er-causes', 'Leading Causes of ER Visits', 'Emergency Room', erCausesPage],
  [
    'er-origin',
    'Patient Origin',
    'Emergency Room',
    () =>
      demographicsPage('ER', 'ER', 'Emergency Room', 'ER patients'),
  ],
];

const GROUP_ICONS = {
  Inpatient: 'bed',
  'Outpatient (OPD)': 'stethoscope',
  'Emergency Room': 'ambulance',
  Reference: 'book',
};

function drawMenu(currentPage) {
  let html = '';
  let lastGroup = '';
  for (const [address, label, group] of PAGES) {
    if (group && group !== lastGroup) {
      html += `<div class="menu-group">${icon(GROUP_ICONS[group])} ${group}</div>`;
      lastGroup = group;
    }
    html += `<a class="menu-link ${address === currentPage ? 'active' : ''}" href="#${address}">${label}</a>`;
  }
  document.getElementById('menu-links').innerHTML = html;
}

// Which departments the Department filter lists on each page 
const DEPARTMENT_FILTER = {
  'ip-census': () => [...DEPARTMENTS, 'Well Babies'],
  'ip-occupancy': () => DEPARTMENTS,
  'ip-turnover': () => DEPARTMENTS,
  'ip-mortality': () => DEPARTMENTS,
  'ip-infection': () => DEPARTMENTS.filter((d) => d !== 'Gynecology'), // no infection data
  'ip-outcomes': () => [...DEPARTMENTS, 'Well Babies'],
  'opd-census': () => Object.keys(data.svc.OPD).filter((s) => sum(data.svc.OPD[s]) > 0),
  'er-census': () => Object.keys(data.svc.ER).filter((s) => sum(data.svc.ER[s]) > 0),
  'ip-causes': () => (RAW ? Object.keys(RAW.ip.causes).filter((d) => d !== 'All departments') : []),
};

// Fills the Year and Month filters
function drawPeriodPicker() {
  document.getElementById('year').innerHTML = `<option>${data.year}</option>`;
  const options = ['<option value="ytd">All months</option>'];
  MONTHS.forEach((month, i) => {
    const hasData = MONTHS_WITH_DATA.inpatient.includes(i) || MONTHS_WITH_DATA.OPD.includes(i);
    if (hasData) options.push(`<option value="${i}">${month}</option>`);
  });
  const picker = document.getElementById('period');
  picker.innerHTML = options.join('');
  picker.value = String(selectedPeriod);
}

// Fills the Department filter for the page, or hides it when the page has none
function drawDepartmentPicker(address) {
  const list = DEPARTMENT_FILTER[address] ? DEPARTMENT_FILTER[address]() : [];
  if (!list.includes(selectedDepartment)) selectedDepartment = 'all';
  const allLabel = address.startsWith('opd') ? 'All services' : 'All departments';
  document.getElementById('department-picker').style.display = list.length ? '' : 'none';
  const picker = document.getElementById('department');
  picker.innerHTML = [`<option value="all">${allLabel}</option>`]
    .concat(list.map((d) => `<option value="${d}">${d}</option>`))
    .join('');
  picker.value = selectedDepartment;
}

// Shows the page named in the address bar (for example #ip-occupancy)
function showPage() {
  const address = location.hash.slice(1) || 'overview';
  const page = PAGES.find((p) => p[0] === address) || PAGES[0];
  const [, label, group, drawPage] = page;
  document.getElementById('page-group').textContent = group || 'BGHMC Census';
  document.getElementById('page-title').textContent = label;
  drawDepartmentPicker(page[0]);
  document.getElementById('content').innerHTML = drawPage();
  drawMenu(page[0]);
  document.getElementById('sidebar').classList.remove('open');
  window.scrollTo(0, 0);
}

document.getElementById('period').addEventListener('change', (event) => {
  selectedPeriod = event.target.value === 'ytd' ? 'ytd' : Number(event.target.value);
  showPage();
});
document.getElementById('department').addEventListener('change', (event) => {
  selectedDepartment = event.target.value;
  const scroll = window.scrollY;
  showPage();
  window.scrollTo(0, scroll); // stay where you were on the page
});
document.getElementById('menu-button').addEventListener('click', () => {
  if (window.innerWidth > 860) {
    document.body.classList.toggle('collapsed'); // big screen: hide or show the menu
  } else {
    document.getElementById('sidebar').classList.toggle('open'); // phone: open or close the menu
  }
});
window.addEventListener('hashchange', showPage);

drawPeriodPicker();
showPage();
