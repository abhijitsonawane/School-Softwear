/* =====================================================
   SCHOOL MANAGEMENT SYSTEM - script.js
   Complete JS: DB, Login, Modules, Print, Backup
   ===================================================== */

'use strict';

// ===== GLOBAL STATE =====
let DB = null;
const DB_NAME = 'SchoolMgmtDB';
const DB_VERSION = 1;
let currentEditingLC = null;
let selectedLCStudent = null;
let selectedResultStudent = null;
let selectedLetterStudent = null;

// ===== INDEXEDDB SETUP =====
function initDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('students')) {
        const s = db.createObjectStore('students', { keyPath: 'id', autoIncrement: true });
        s.createIndex('name', 'name', { unique: false });
        s.createIndex('mobile', 'mobile', { unique: false });
        s.createIndex('aadhar', 'aadhar', { unique: false });
      }
      if (!db.objectStoreNames.contains('lcs')) {
        db.createObjectStore('lcs', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('results')) {
        db.createObjectStore('results', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('letters')) {
        db.createObjectStore('letters', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };
    req.onsuccess = e => { DB = e.target.result; resolve(DB); };
    req.onerror = () => reject(req.error);
  });
}

function dbGetAll(store) {
  return new Promise((resolve, reject) => {
    const tx = DB.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function dbGet(store, key) {
  return new Promise((resolve, reject) => {
    const tx = DB.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function dbPut(store, data) {
  return new Promise((resolve, reject) => {
    const tx = DB.transaction(store, 'readwrite');
    const req = tx.objectStore(store).put(data);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function dbDelete(store, key) {
  return new Promise((resolve, reject) => {
    const tx = DB.transaction(store, 'readwrite');
    const req = tx.objectStore(store).delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function getSetting(key, def = '') {
  const r = await dbGet('settings', key);
  return r ? r.value : def;
}

async function setSetting(key, value) {
  await dbPut('settings', { key, value });
}

// ===== LOGIN =====
async function doLogin() {
  const pw = document.getElementById('loginPassword').value;
  const savedPw = await getSetting('adminPassword', 'admin123');
  if (pw === savedPw) {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('mainApp').style.display = 'flex';
    document.getElementById('mainApp').style.flexDirection = 'row';
    await loadSettings();
    await updateDashboard();
    updateTopbarDate();
  } else {
    document.getElementById('loginError').style.display = 'block';
  }
}

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && document.getElementById('loginScreen').style.display !== 'none') doLogin();
});

function doLogout() {
  document.getElementById('mainApp').style.display = 'none';
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('loginPassword').value = '';
}

// ===== SIDEBAR & NAVIGATION =====
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

function showModule(mod) {
  document.querySelectorAll('.module').forEach(m => m.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('module-' + mod).classList.add('active');
  const navEl = document.getElementById('nav-' + mod);
  if (navEl) navEl.classList.add('active');
  const titles = {
    dashboard: 'Dashboard', admission: 'Admission Form',
    lc: 'LC Generator', result: 'Result Management',
    idcard: 'ID Card Generator', bonafide: 'Bonafide Certificate',
    letter: 'Letter / Application', backup: 'Backup & Restore', settings: 'Settings'
  };
  document.getElementById('topbarTitle').textContent = titles[mod] || '';
  document.getElementById('sidebar').classList.remove('open');

  if (mod === 'admission') loadStudentTable();
  if (mod === 'lc') loadLCTable();
  if (mod === 'result') loadResultTable();
  if (mod === 'idcard') { loadIDCardTable(); document.getElementById('idcardPreviewDiv').style.display='none'; document.getElementById('idcardFormDiv').style.display='block'; }
  if (mod === 'bonafide') { document.getElementById('bonafidePreviewDiv').style.display='none'; document.getElementById('bonafideFormDiv').style.display='block'; initBonafideForm(); }
  if (mod === 'letter') { document.getElementById('letterPreviewDiv').style.display='none'; document.getElementById('letterFormDiv').style.display='block'; initLetterForm(); }
  if (mod === 'settings') populateSettings();
  if (mod === 'dashboard') updateDashboard();
}

function updateTopbarDate() {
  const d = new Date();
  document.getElementById('topbarDate').textContent = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
}

// ===== SETTINGS =====
async function loadSettings() {
  const name = await getSetting('schoolName', 'School Name');
  document.getElementById('sidebarSchoolName').textContent = name;
  document.getElementById('schoolNameDisplay').textContent = 'Welcome — ' + name;

  const logo = await getSetting('schoolLogo', '');
  const sidebarLogo = document.getElementById('sidebarLogo');
  if (logo) { sidebarLogo.src = logo; sidebarLogo.style.display = 'block'; }
  else sidebarLogo.style.display = 'none';
}

async function populateSettings() {
  document.getElementById('set_schoolName').value = await getSetting('schoolName', '');
  document.getElementById('set_sansthaName').value = await getSetting('sansthaName', '');
  document.getElementById('set_chairmanName').value = await getSetting('chairmanName', '');
  document.getElementById('set_recogNo').value = await getSetting('recogNo', '');
  document.getElementById('set_address').value = await getSetting('address', '');
  document.getElementById('set_phone').value = await getSetting('phone', '');
  document.getElementById('set_email').value = await getSetting('email', '');
  document.getElementById('set_udise').value = await getSetting('udise', '');
  const logo = await getSetting('schoolLogo', '');
  if (logo) {
    document.getElementById('logoPreview').innerHTML = `<img src="${logo}" style="width:80px;height:80px;object-fit:contain;border:1px solid #ddd;border-radius:8px;">`;
  }
}

async function saveSettings() {
  const fields = ['schoolName', 'sansthaName', 'chairmanName', 'recogNo', 'address', 'phone', 'email', 'udise'];
  const ids    = ['set_schoolName', 'set_sansthaName', 'set_chairmanName', 'set_recogNo', 'set_address', 'set_phone', 'set_email', 'set_udise'];
  for (let i = 0; i < fields.length; i++) {
    await setSetting(fields[i], document.getElementById(ids[i]).value);
  }
  // Logo
  const logoFile = document.getElementById('set_logo').files[0];
  if (logoFile) {
    const b64 = await fileToBase64(logoFile);
    await setSetting('schoolLogo', b64);
  }
  // Password
  const np = document.getElementById('set_newpass').value;
  const cp = document.getElementById('set_confirmpass').value;
  if (np) {
    if (np !== cp) { showToast('❌ Passwords do not match!'); return; }
    await setSetting('adminPassword', np);
  }
  await loadSettings();
  document.getElementById('settingsSaved').style.display = 'block';
  setTimeout(() => document.getElementById('settingsSaved').style.display = 'none', 3000);
  showToast('✅ Settings saved!');
}

function previewLogo(input) {
  if (input.files[0]) {
    const reader = new FileReader();
    reader.onload = e => {
      document.getElementById('logoPreview').innerHTML = `<img src="${e.target.result}" style="width:80px;height:80px;object-fit:contain;border:1px solid #ddd;border-radius:8px;">`;
    };
    reader.readAsDataURL(input.files[0]);
  }
}

// ===== DASHBOARD =====
async function updateDashboard() {
  const students = await dbGetAll('students');
  const lcs = await dbGetAll('lcs');
  const results = await dbGetAll('results');
  const letters = await dbGetAll('letters');
  document.getElementById('statStudents').textContent = students.length;
  document.getElementById('statLC').textContent = lcs.length;
  document.getElementById('statResults').textContent = results.length;
  document.getElementById('statLetters').textContent = letters.length;
}

// ===== ADMISSION MODULE =====
function showStudentList() {
  document.getElementById('studentListView').style.display = 'block';
  document.getElementById('admissionFormView').style.display = 'none';
  loadStudentTable();
}

function showAdmissionForm(studentData = null) {
  document.getElementById('studentListView').style.display = 'none';
  document.getElementById('admissionFormView').style.display = 'block';
  clearAdmissionForm();
  if (studentData) {
    populateAdmissionForm(studentData);
    document.getElementById('btnPrintAdm').style.display = 'inline-flex';
  } else {
    document.getElementById('btnPrintAdm').style.display = 'none';
    document.getElementById('f_admdate').value = new Date().toISOString().split('T')[0];
  }
}

function clearAdmissionForm() {
  const fields = ['f_name','f_mother','f_father','f_aadhar','f_dob','f_gender','f_religion',
    'f_caste','f_subcaste','f_nationality','f_birthplace','f_blood','f_class','f_prevclass',
    'f_prevschool','f_pen','f_admdate','f_mobile','f_emergency','f_address','f_editId'];
  fields.forEach(f => { const el = document.getElementById(f); if(el) el.value = ''; });
  document.getElementById('f_nationality').value = 'Indian / भारतीय';
  ['photoPreview','aadharFrontPreview','aadharBackPreview'].forEach(p => {
    document.getElementById(p).innerHTML = '';
  });
  document.querySelectorAll('.field-error').forEach(e => e.textContent = '');
  document.querySelectorAll('.form-input.error').forEach(e => e.classList.remove('error'));
}

function populateAdmissionForm(s) {
  document.getElementById('f_editId').value = s.id;
  document.getElementById('f_name').value = s.name || '';
  document.getElementById('f_mother').value = s.mother || '';
  document.getElementById('f_father').value = s.father || '';
  document.getElementById('f_aadhar').value = s.aadhar || '';
  document.getElementById('f_dob').value = s.dob || '';
  document.getElementById('f_gender').value = s.gender || '';
  document.getElementById('f_religion').value = s.religion || '';
  document.getElementById('f_caste').value = s.caste || '';
  document.getElementById('f_subcaste').value = s.subcaste || '';
  document.getElementById('f_nationality').value = s.nationality || 'Indian / भारतीय';
  document.getElementById('f_birthplace').value = s.birthplace || '';
  document.getElementById('f_blood').value = s.blood || '';
  document.getElementById('f_class').value = s.cls || '';
  document.getElementById('f_prevclass').value = s.prevclass || '';
  document.getElementById('f_prevschool').value = s.prevschool || '';
  document.getElementById('f_pen').value = s.pen || '';
  document.getElementById('f_admdate').value = s.admdate || '';
  document.getElementById('f_mobile').value = s.mobile || '';
  document.getElementById('f_emergency').value = s.emergency || '';
  document.getElementById('f_address').value = s.address || '';
  if (s.photo) document.getElementById('photoPreview').innerHTML = `<img src="${s.photo}">`;
  if (s.aadharFront) document.getElementById('aadharFrontPreview').innerHTML = `<img src="${s.aadharFront}" style="height:60px;width:auto;">`;
  if (s.aadharBack) document.getElementById('aadharBackPreview').innerHTML = `<img src="${s.aadharBack}" style="height:60px;width:auto;">`;
}

function previewPhoto(input, previewId) {
  const file = input.files[0];
  if (!file) return;
  const preview = document.getElementById(previewId);
  // Validate size for student photo
  if (previewId === 'photoPreview') {
    if (file.size < 100 * 1024) { showToast('⚠️ Photo too small (min 100KB)'); input.value=''; return; }
    if (file.size > 500 * 1024) { showToast('⚠️ Photo too large (max 500KB)'); input.value=''; return; }
  }
  if (file.type === 'application/pdf') {
    preview.innerHTML = `<span style="font-size:12px;color:#1565C0;">📄 PDF Selected: ${file.name}</span>`;
    return;
  }
  const reader = new FileReader();
  reader.onload = e => { preview.innerHTML = `<img src="${e.target.result}">`; };
  reader.readAsDataURL(file);
}

function formatAadhar(input) {
  input.value = input.value.replace(/\D/g, '');
}

function validateAdmission() {
  let valid = true;
  const checks = [
    { id: 'f_name', err: 'err_name', msg: 'Student name is required' },
    { id: 'f_mother', err: 'err_mother', msg: 'Mother name is required' },
    { id: 'f_father', err: 'err_father', msg: 'Father name is required' },
    { id: 'f_dob', err: 'err_dob', msg: 'Date of birth is required' },
    { id: 'f_gender', err: 'err_gender', msg: 'Gender is required' },
    { id: 'f_class', err: 'err_class', msg: 'Applying class is required' },
    { id: 'f_mobile', err: 'err_mobile', msg: 'Mobile number is required' },
  ];
  checks.forEach(c => {
    const el = document.getElementById(c.id);
    const err = document.getElementById(c.err);
    if (!el.value.trim()) {
      el.classList.add('error'); err.textContent = c.msg; valid = false;
    } else {
      el.classList.remove('error'); err.textContent = '';
    }
  });
  // Aadhar
  const aadhar = document.getElementById('f_aadhar').value;
  if (aadhar && aadhar.length !== 12) {
    document.getElementById('f_aadhar').classList.add('error');
    document.getElementById('err_aadhar').textContent = 'Aadhar must be exactly 12 digits';
    valid = false;
  } else {
    document.getElementById('f_aadhar').classList.remove('error');
    document.getElementById('err_aadhar').textContent = '';
  }
  // Mobile
  const mobile = document.getElementById('f_mobile').value;
  if (mobile && !/^\d{10}$/.test(mobile)) {
    document.getElementById('f_mobile').classList.add('error');
    document.getElementById('err_mobile').textContent = 'Mobile must be exactly 10 digits';
    valid = false;
  } else {
    document.getElementById('f_mobile').classList.remove('error');
    if (mobile) document.getElementById('err_mobile').textContent = '';
  }
  return valid;
}

async function saveAdmission() {
  if (!validateAdmission()) { showToast('❌ Please fix the errors'); return; }

  const photo = await getFileBase64('f_photo');
  const aadharFront = await getFileBase64('f_aadharFront');
  const aadharBack = await getFileBase64('f_aadharBack');

  const editId = document.getElementById('f_editId').value;
  let grNo;

  if (editId) {
    const existing = await dbGet('students', parseInt(editId));
    grNo = existing.grNo;
  } else {
    const all = await dbGetAll('students');
    grNo = 'GR' + String(all.length + 1).padStart(4, '0');
  }

  const studentData = {
    name: document.getElementById('f_name').value.trim(),
    mother: document.getElementById('f_mother').value.trim(),
    father: document.getElementById('f_father').value.trim(),
    aadhar: document.getElementById('f_aadhar').value,
    dob: document.getElementById('f_dob').value,
    gender: document.getElementById('f_gender').value,
    religion: document.getElementById('f_religion').value,
    caste: document.getElementById('f_caste').value,
    subcaste: document.getElementById('f_subcaste').value,
    nationality: document.getElementById('f_nationality').value,
    birthplace: document.getElementById('f_birthplace').value,
    blood: document.getElementById('f_blood').value,
    cls: document.getElementById('f_class').value,
    prevclass: document.getElementById('f_prevclass').value,
    prevschool: document.getElementById('f_prevschool').value,
    pen: document.getElementById('f_pen').value,
    admdate: document.getElementById('f_admdate').value,
    mobile: document.getElementById('f_mobile').value,
    emergency: document.getElementById('f_emergency').value,
    address: document.getElementById('f_address').value,
    grNo,
    photo: photo || (editId ? (await dbGet('students', parseInt(editId))).photo : ''),
    aadharFront: aadharFront || (editId ? (await dbGet('students', parseInt(editId))).aadharFront : ''),
    aadharBack: aadharBack || (editId ? (await dbGet('students', parseInt(editId))).aadharBack : ''),
    createdAt: editId ? undefined : new Date().toISOString()
  };

  if (editId) {
    studentData.id = parseInt(editId);
    studentData.createdAt = (await dbGet('students', parseInt(editId))).createdAt;
  }

  await dbPut('students', studentData);
  showToast('✅ Student saved successfully! GR No: ' + grNo);
  document.getElementById('btnPrintAdm').style.display = 'inline-flex';
  document.getElementById('f_editId').value = studentData.id || '';
  loadStudentTable();
}

async function loadStudentTable(filter = '') {
  const students = await dbGetAll('students');
  const tbody = document.getElementById('studentTableBody');
  const filtered = filter ? students.filter(s =>
    s.name?.toLowerCase().includes(filter.toLowerCase()) ||
    s.mobile?.includes(filter) ||
    s.aadhar?.includes(filter)
  ) : students;

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#607D8B;">No students found. Add a new admission!</td></tr>';
    return;
  }
  tbody.innerHTML = filtered.map(s => `
    <tr>
      <td><strong>${s.grNo}</strong></td>
      <td>${s.name}</td>
      <td>${s.cls}</td>
      <td>${s.father}</td>
      <td>${s.mobile}</td>
      <td>
        <button class="btn-sm btn-edit" onclick="editStudent(${s.id})">✏️ Edit</button>
        <button class="btn-sm btn-print-sm" onclick="printStudentForm(${s.id})">🖨️ Print</button>
        <button class="btn-sm btn-del" onclick="deleteStudent(${s.id})">🗑️</button>
      </td>
    </tr>
  `).join('');
}

function filterStudents() {
  loadStudentTable(document.getElementById('searchStudent').value);
}

async function editStudent(id) {
  const student = await dbGet('students', id);
  showAdmissionForm(student);
}

async function deleteStudent(id) {
  if (!confirm('Delete this student? This cannot be undone.')) return;
  await dbDelete('students', id);
  loadStudentTable();
  showToast('🗑️ Student deleted');
}

async function printAdmission() {
  const editId = document.getElementById('f_editId').value;
  if (!editId) { showToast('Save first!'); return; }
  const s = await dbGet('students', parseInt(editId));
  const schoolName = await getSetting('schoolName', 'School Name');
  const logo = await getSetting('schoolLogo', '');
  const address = await getSetting('address', '');
  const phone = await getSetting('phone', '');

  const win = window.open('', '_blank');
  win.document.write(`
    <html><head><title>Admission Form - ${s.name}</title>
    <style>
      body{font-family:Arial,sans-serif;padding:20mm;font-size:12px;}
      .header{text-align:center;border-bottom:3px double #1A237E;padding-bottom:10px;margin-bottom:14px;display:flex;align-items:center;justify-content:center;gap:12px;}
      .logo{width:60px;height:60px;object-fit:contain;}
      h1{font-size:20px;color:#1A237E;margin:4px 0;}
      .meta{font-size:11px;color:#555;}
      .banner{background:#1A237E;color:white;text-align:center;padding:8px;font-size:14px;font-weight:bold;border-radius:4px;margin-bottom:12px;}
      .row{display:flex;margin-bottom:6px;font-size:11px;}
      .label{min-width:160px;font-weight:bold;}
      .val{flex:1;border-bottom:1px solid #999;padding-bottom:2px;}
      .photo-box{float:right;margin-left:10px;border:1px solid #ccc;width:60px;height:75px;display:flex;align-items:center;justify-content:center;}
      .photo-box img{width:100%;height:100%;object-fit:cover;}
      .section{margin-top:10px;font-weight:bold;background:#E3F2FD;padding:5px 8px;border-left:4px solid #1A237E;margin-bottom:8px;}
    </style>
    </head><body>
    <div class="header">
      ${logo ? `<img src="${logo}" class="logo">` : '🏫'}
      <div><h1>${schoolName}</h1><div class="meta">${address} | ${phone}</div></div>
    </div>
    <div class="banner">ADMISSION FORM / प्रवेश अर्ज</div>
    <div style="display:flex;justify-content:space-between;align-items:flex-start;">
    <div style="flex:1;">
    <div class="section">Student Information / विद्यार्थी माहिती</div>
    <div class="row"><div class="label">GR Number</div><div class="val">${s.grNo}</div></div>
    <div class="row"><div class="label">Student Name / विद्यार्थी नाव</div><div class="val">${s.name}</div></div>
    <div class="row"><div class="label">Mother Name / आईचे नाव</div><div class="val">${s.mother}</div></div>
    <div class="row"><div class="label">Father Name / वडिलांचे नाव</div><div class="val">${s.father}</div></div>
    <div class="row"><div class="label">Date of Birth / जन्मतारीख</div><div class="val">${formatDate(s.dob)}</div></div>
    <div class="row"><div class="label">Gender / लिंग</div><div class="val">${s.gender}</div></div>
    <div class="row"><div class="label">Religion / धर्म</div><div class="val">${s.religion}</div></div>
    <div class="row"><div class="label">Caste / जात</div><div class="val">${s.caste}</div></div>
    <div class="row"><div class="label">Aadhar / आधार</div><div class="val">${s.aadhar}</div></div>
    <div class="row"><div class="label">Nationality / राष्ट्रीयत्व</div><div class="val">${s.nationality}</div></div>
    </div>
    <div class="photo-box">${s.photo ? `<img src="${s.photo}">` : '<span style="font-size:10px;color:#999;">Photo</span>'}</div>
    </div>
    <div class="section">Academic Details / शैक्षणिक तपशील</div>
    <div class="row"><div class="label">Applying Class / इयत्ता</div><div class="val">${s.cls}</div></div>
    <div class="row"><div class="label">Previous Class / मागील इयत्ता</div><div class="val">${s.prevclass}</div></div>
    <div class="row"><div class="label">Previous School / मागील शाळा</div><div class="val">${s.prevschool}</div></div>
    <div class="row"><div class="label">PEN Number</div><div class="val">${s.pen}</div></div>
    <div class="row"><div class="label">Date of Admission</div><div class="val">${formatDate(s.admdate)}</div></div>
    <div class="section">Contact Details / संपर्क तपशील</div>
    <div class="row"><div class="label">Mobile / मोबाइल</div><div class="val">${s.mobile}</div></div>
    <div class="row"><div class="label">Address / पत्ता</div><div class="val">${s.address}</div></div>
    <div style="margin-top:30px;display:flex;justify-content:space-between;text-align:center;">
      <div style="border-top:1px solid #333;padding-top:4px;min-width:100px;font-size:10px;font-weight:bold;">Parent/Guardian Sign</div>
      <div style="border-top:1px solid #333;padding-top:4px;min-width:100px;font-size:10px;font-weight:bold;">Clerk Sign</div>
      <div style="border-top:1px solid #333;padding-top:4px;min-width:100px;font-size:10px;font-weight:bold;">Headmaster Sign</div>
    </div>
    <script>window.onload=()=>window.print();<\/script>
    </body></html>`);
}

async function printStudentForm(id) {
  const s = await dbGet('students', id);
  document.getElementById('f_editId').value = id;
  populateAdmissionForm(s);
  showAdmissionForm(s);
  setTimeout(printAdmission, 200);
}

// ===== LC MODULE =====
function showLCList() {
  document.getElementById('lcListView').style.display = 'block';
  document.getElementById('lcFormView').style.display = 'none';
  document.getElementById('lcPreviewDiv').style.display = 'none';
  loadLCTable();
}

function showLCForm() {
  document.getElementById('lcListView').style.display = 'none';
  document.getElementById('lcFormView').style.display = 'block';
  document.getElementById('lcPreviewDiv').style.display = 'none';
  document.getElementById('lcStudentInfo').style.display = 'none';
  document.getElementById('lcStudentSearch').value = '';
  document.getElementById('lcStudentDropdown').innerHTML = '';
  autoAssignLCNo();
}

async function autoAssignLCNo() {
  const lcs = await dbGetAll('lcs');
  document.getElementById('lc_no').value = 'LC' + String(lcs.length + 1).padStart(4, '0');
}

async function searchForLC() {
  const query = document.getElementById('lcStudentSearch').value;
  if (query.length < 2) { document.getElementById('lcStudentDropdown').innerHTML = ''; return; }
  const students = await dbGetAll('students');
  const matches = students.filter(s => s.name.toLowerCase().includes(query.toLowerCase()));
  const dd = document.getElementById('lcStudentDropdown');
  dd.innerHTML = matches.slice(0, 8).map(s => `
    <div class="dropdown-item" onclick="selectLCStudent(${s.id})">
      ${s.name} | ${s.cls} | GR: ${s.grNo}
    </div>
  `).join('') || '<div class="dropdown-item">No students found</div>';
}

async function selectLCStudent(id) {
  const s = await dbGet('students', id);
  selectedLCStudent = s;
  document.getElementById('lcStudentSearch').value = s.name + ' | ' + s.cls;
  document.getElementById('lcStudentDropdown').innerHTML = '';
  document.getElementById('lc_grno').value = s.grNo;
  document.getElementById('lc_studentId').value = s.id;
  document.getElementById('lc_leavingDate').value = new Date().toISOString().split('T')[0];
  document.getElementById('lcStudentInfo').style.display = 'block';
}

async function saveLCAndPreview() {
  if (!selectedLCStudent) { showToast('Please select a student'); return; }
  const lcs = await dbGetAll('lcs');
  const lcNo = document.getElementById('lc_no').value;
  const lcData = {
    studentId: selectedLCStudent.id,
    studentName: selectedLCStudent.name,
    grNo: selectedLCStudent.grNo,
    lcNo,
    leavingDate: document.getElementById('lc_leavingDate').value,
    reason: document.getElementById('lc_reason').value,
    conduct: document.getElementById('lc_conduct').value,
    progress: document.getElementById('lc_progress').value,
    cls: selectedLCStudent.cls,
    generatedAt: new Date().toISOString()
  };
  await dbPut('lcs', lcData);
  showToast('✅ LC saved!');
  await renderLC(lcData, selectedLCStudent);
}

// Preload an image from a base64/URL string and return a resolved Promise<HTMLImageElement>
function preloadImage(src) {
  return new Promise((resolve) => {
    if (!src) { resolve(null); return; }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null); // fail gracefully
    img.src = src;
  });
}

async function renderLC(lcData, s) {
  const schoolName   = await getSetting('schoolName',   'School Name');
  const sansthaName  = await getSetting('sansthaName',  '');
  const chairmanName = await getSetting('chairmanName', '');
  const address      = await getSetting('address',      '');
  const phone        = await getSetting('phone',        '');
  const email        = await getSetting('email',        '');
  const udise        = await getSetting('udise',        '');
  const recogNo      = await getSetting('recogNo',      '');
  const logo         = await getSetting('schoolLogo',   '');

  // ── Preload logo so it is decoded before DOM injection ──
  const logoImg = await preloadImage(logo);

  // ── Aadhar digit boxes ──
  const aadharBoxes = (s.aadhar || '            ').padEnd(12, ' ')
    .split('').map(d => `<span>${d.trim()}</span>`).join('');

  // ── DOB boxes ──
  let dobBoxes = '';
  if (s.dob) {
    const d  = new Date(s.dob);
    const dd   = String(d.getDate()).padStart(2,'0');
    const mm   = String(d.getMonth()+1).padStart(2,'0');
    const yyyy = String(d.getFullYear());
    const makeBoxes = str => str.split('').map(c=>`<span>${c}</span>`).join('');
    dobBoxes = `
      <div class="dob-part">${makeBoxes(dd)}</div>
      <span class="lc-sep">/</span>
      <div class="dob-part">${makeBoxes(mm)}</div>
      <span class="lc-sep">/</span>
      <div class="dob-part">${makeBoxes(yyyy)}</div>`;
  }

  // ── Build HTML (logo injected after via DOM, not innerHTML) ──
  const html = `
    <div class="lc-watermark">SCHOOL LEAVING CERTIFICATE</div>
    <div class="lc-content">

      <!-- HEADER -->
      <div class="lc-header">
        <div id="lcLogoSlot" style="flex-shrink:0;width:68px;height:68px;display:flex;align-items:center;justify-content:center;"></div>
        <div class="lc-header-text">
          ${chairmanName ? `<div class="chairman-name">अध्यक्ष / Chairman : ${chairmanName}</div>` : ''}
          ${sansthaName  ? `<div class="sanstha-name">${sansthaName}</div>` : ''}
          <div class="school-name-lc">${schoolName}</div>
          <div class="school-meta">${address}</div>
          <div class="school-meta">📞 ${phone} &nbsp;|&nbsp; ✉ ${email}</div>
        </div>
        <div style="width:68px;"></div><!-- spacer to balance logo -->
      </div>

      <!-- UDISE / RECOGNITION BAR -->
      <div class="lc-udise-bar">
        <span><strong>UDISE Code :</strong> ${udise || '—'}</span>
        <span><strong>Recognition No :</strong> ${recogNo || '—'}</span>
        <span><strong>GR No :</strong> ${s.grNo || '—'}</span>
        <span><strong>LC No :</strong> ${lcData.lcNo || '—'}</span>
      </div>

      <!-- TITLE -->
      <div class="lc-title-banner">
        SCHOOL LEAVING CERTIFICATE &nbsp;/&nbsp; शाळा सोडल्याचा दाखला
      </div>

      <!-- DATE ROW -->
      <div class="lc-meta">
        <span><strong>Date / दिनांक :</strong> ${formatDate(lcData.generatedAt)}</span>
        <span><strong>Academic Year / शैक्षणिक वर्ष :</strong> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
      </div>

      <!-- STUDENT FIELDS -->
      <div class="lc-field">
        <div class="lf-sno">1.</div>
        <div class="lf-label">Student Name / विद्यार्थी नाव</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${s.name || ''}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">2.</div>
        <div class="lf-label">Mother Name / आईचे नाव</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${s.mother || ''}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">3.</div>
        <div class="lf-label">Father Name / वडिलांचे नाव</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${s.father || ''}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">4.</div>
        <div class="lf-label">Aadhar No / आधार क्रमांक</div>
        <div class="lf-colon">:</div>
        <div class="lf-value"><div class="lc-aadhar-boxes">${aadharBoxes}</div></div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">5.</div>
        <div class="lf-label">Date of Birth / जन्मतारीख</div>
        <div class="lf-colon">:</div>
        <div class="lf-value"><div class="lc-dob-boxes">${dobBoxes}</div></div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">6.</div>
        <div class="lf-label">Birth Place / जन्मस्थान</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${s.birthplace || ''}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">7.</div>
        <div class="lf-label">Nationality / राष्ट्रीयत्व</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${s.nationality || 'Indian / भारतीय'}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">8.</div>
        <div class="lf-label">Religion / धर्म</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${s.religion || ''}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">9.</div>
        <div class="lf-label">Caste / जात</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${s.caste || ''}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">10.</div>
        <div class="lf-label">Sub Caste / पोट जात</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${s.subcaste || ''}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">11.</div>
        <div class="lf-label">Last Standard / शेवटची इयत्ता</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${s.cls || ''}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">12.</div>
        <div class="lf-label">PEN Number</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${s.pen || ''}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">13.</div>
        <div class="lf-label">Previous School / मागील शाळा</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${s.prevschool || ''}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">14.</div>
        <div class="lf-label">Date of Admission / प्रवेश दिनांक</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${formatDate(s.admdate)}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">15.</div>
        <div class="lf-label">Date of Leaving / शाळा सोडल्याचा दिनांक</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${formatDate(lcData.leavingDate)}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">16.</div>
        <div class="lf-label">Reason for Leaving / सोडण्याचे कारण</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${lcData.reason || ''}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">17.</div>
        <div class="lf-label">Conduct / आचरण</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${lcData.conduct || ''}</div>
      </div>
      <div class="lc-field">
        <div class="lf-sno">18.</div>
        <div class="lf-label">Progress / प्रगती</div>
        <div class="lf-colon">:</div>
        <div class="lf-value">${lcData.progress || ''}</div>
      </div>

      <!-- DECLARATION -->
      <div class="lc-declaration">
        Certified that the above information is correct to the best of my knowledge.<br>
        वरील माहिती माझ्या माहितीनुसार योग्य आहे असे प्रमाणित केले जाते.
      </div>

      <!-- 4 SIGNATURES: Chairman | Class Teacher | Clerk | Headmaster -->
      <div class="lc-signatures">
        <div class="lc-sign">
          <div class="lc-sign-line"></div>
          <div class="lc-sign-label">Chairman / अध्यक्ष</div>
          ${chairmanName ? `<div class="lc-sign-sub">${chairmanName}</div>` : ''}
        </div>
        <div class="lc-sign">
          <div class="lc-sign-line"></div>
          <div class="lc-sign-label">Class Teacher / वर्ग शिक्षक</div>
        </div>
        <div class="lc-sign">
          <div class="lc-sign-line"></div>
          <div class="lc-sign-label">Clerk / लिपिक</div>
        </div>
        <div class="lc-sign">
          <div class="lc-sign-line"></div>
          <div class="lc-sign-label">Headmaster / मुख्याध्यापक</div>
          <div class="lc-sign-sub">${schoolName}</div>
        </div>
      </div>

      <!-- BOTTOM ROW: Seal + QR -->
      <div class="lc-bottom-row">
        <div class="lc-seal-box">School<br>Seal<br>शाळेचा<br>शिक्का</div>
        <div class="lc-qr">
          <div id="lcQR"></div>
          <div>Scan to verify / स्कॅन करा</div>
        </div>
      </div>

    </div><!-- /lc-content -->
  `;

  document.getElementById('lcPrintArea').innerHTML = html;

  // ── Inject pre-decoded logo directly into DOM slot ──
  const logoSlot = document.getElementById('lcLogoSlot');
  if (logoImg) {
    logoImg.style.cssText = `
      width:68px; height:68px; object-fit:contain; display:block;
      -webkit-print-color-adjust:exact; print-color-adjust:exact;
    `;
    logoImg.setAttribute('alt', 'School Logo');
    logoSlot.appendChild(logoImg);
  } else {
    logoSlot.innerHTML = '<div style="font-size:36px;text-align:center;line-height:68px;">🏫</div>';
  }

  document.getElementById('lcFormView').style.display = 'none';
  document.getElementById('lcPreviewDiv').style.display = 'block';

  // QR Code
  setTimeout(() => {
    const qrDiv = document.getElementById('lcQR');
    if (qrDiv && typeof QRCode !== 'undefined') {
      new QRCode(qrDiv, {
        text: `LC:${lcData.lcNo}|GR:${s.grNo}|Name:${s.name}|School:${schoolName}`,
        width: 64, height: 64
      });
    }
  }, 300);
}

async function loadLCTable() {
  const lcs = await dbGetAll('lcs');
  const tbody = document.getElementById('lcTableBody');
  if (lcs.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;color:#607D8B;">No LCs generated yet.</td></tr>';
    return;
  }
  tbody.innerHTML = lcs.map(l => `
    <tr>
      <td>${l.lcNo}</td>
      <td>${l.grNo}</td>
      <td>${l.studentName}</td>
      <td>${l.cls}</td>
      <td>${formatDate(l.generatedAt)}</td>
      <td>
        <button class="btn-sm btn-view" onclick="viewLC(${l.id})">👁️ View</button>
        <button class="btn-sm btn-del" onclick="deleteLC(${l.id})">🗑️</button>
      </td>
    </tr>
  `).join('');
}

async function viewLC(id) {
  const lc = await dbGetAll('lcs').then(lcs => lcs.find(l => l.id === id));
  const student = await dbGet('students', lc.studentId);
  selectedLCStudent = student;
  await renderLC(lc, student);
}

async function deleteLC(id) {
  if (!confirm('Delete this LC?')) return;
  await dbDelete('lcs', id);
  loadLCTable();
  showToast('🗑️ LC deleted');
}

function printLC() {
  // Wait for all images in the LC area to be fully loaded before opening print dialog
  const imgs = [...document.querySelectorAll('#lcPrintArea img')];
  if (imgs.length === 0) { window.print(); return; }
  let loaded = 0;
  const tryPrint = () => { if (++loaded >= imgs.length) window.print(); };
  imgs.forEach(img => {
    if (img.complete && img.naturalWidth > 0) { tryPrint(); }
    else { img.onload = tryPrint; img.onerror = tryPrint; }
  });
}

function filterLCStudents() {
  loadLCTable();
}

// ===== RESULT MODULE =====
function showResultList() {
  document.getElementById('resultListView').style.display = 'block';
  document.getElementById('resultFormView').style.display = 'none';
  document.getElementById('resultPreviewDiv').style.display = 'none';
  loadResultTable();
}

function showResultForm(resultData = null) {
  document.getElementById('resultListView').style.display = 'none';
  document.getElementById('resultFormView').style.display = 'block';
  document.getElementById('resultPreviewDiv').style.display = 'none';
  if (!resultData) {
    document.getElementById('subjectsContainer').innerHTML = defaultSubjectRows();
    document.getElementById('res_rollno').value = '';
    document.getElementById('res_year').value = new Date().getFullYear() + '-' + (new Date().getFullYear() + 1).toString().slice(-2);
    document.getElementById('res_editId').value = '';
    document.getElementById('res_studentId').value = '';
    selectedResultStudent = null;
    calcTotal();
  }
}

function defaultSubjectRows() {
  const subjects = ['Marathi', 'Hindi', 'English', 'Mathematics', 'Science', 'Social Science'];
  return subjects.map(s => `
    <div class="subject-row">
      <input type="text" class="form-input sub-name" placeholder="Subject Name" value="${s}">
      <input type="number" class="form-input sub-max" placeholder="Max Marks" value="100">
      <input type="number" class="form-input sub-obt" placeholder="Obtained" oninput="calcTotal()" min="0">
      <button class="btn-danger-sm" onclick="removeSubject(this)">✕</button>
    </div>
  `).join('');
}

function addSubjectRow() {
  const row = document.createElement('div');
  row.className = 'subject-row';
  row.innerHTML = `
    <input type="text" class="form-input sub-name" placeholder="Subject Name">
    <input type="number" class="form-input sub-max" placeholder="Max Marks" value="100">
    <input type="number" class="form-input sub-obt" placeholder="Obtained" oninput="calcTotal()" min="0">
    <button class="btn-danger-sm" onclick="removeSubject(this)">✕</button>
  `;
  document.getElementById('subjectsContainer').appendChild(row);
}

function removeSubject(btn) {
  btn.closest('.subject-row').remove();
  calcTotal();
}

function calcTotal() {
  const rows = document.querySelectorAll('.subject-row');
  let total = 0, max = 0, allFilled = true;
  rows.forEach(row => {
    const obt = parseFloat(row.querySelector('.sub-obt').value) || 0;
    const mx = parseFloat(row.querySelector('.sub-max').value) || 100;
    total += obt; max += mx;
    if (!row.querySelector('.sub-obt').value) allFilled = false;
  });
  const pct = max > 0 ? (total / max * 100).toFixed(2) : 0;
  const grade = getGrade(parseFloat(pct));
  const status = total >= max * 0.35 ? 'PASS ✅' : 'FAIL ❌';
  document.getElementById('resTotalDisplay').textContent = total;
  document.getElementById('resMaxDisplay').textContent = max;
  document.getElementById('resPercentDisplay').textContent = pct + '%';
  document.getElementById('resGradeDisplay').textContent = grade;
  document.getElementById('resStatusDisplay').textContent = status;
}

function getGrade(pct) {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C+';
  if (pct >= 40) return 'C';
  if (pct >= 35) return 'D';
  return 'F';
}

async function searchForResult() {
  const query = document.getElementById('resultStudentSearch').value;
  if (query.length < 2) { document.getElementById('resultStudentDropdown').innerHTML = ''; return; }
  const students = await dbGetAll('students');
  const matches = students.filter(s => s.name.toLowerCase().includes(query.toLowerCase()));
  const dd = document.getElementById('resultStudentDropdown');
  dd.innerHTML = matches.slice(0, 6).map(s => `
    <div class="dropdown-item" onclick="selectResultStudent(${s.id})">
      ${s.name} | ${s.cls} | GR: ${s.grNo}
    </div>
  `).join('') || '<div class="dropdown-item">No match</div>';
}

async function selectResultStudent(id) {
  selectedResultStudent = await dbGet('students', id);
  document.getElementById('resultStudentSearch').value = selectedResultStudent.name + ' | ' + selectedResultStudent.cls;
  document.getElementById('res_studentId').value = id;
  document.getElementById('resultStudentDropdown').innerHTML = '';
}

async function saveResult() {
  if (!selectedResultStudent && !document.getElementById('res_studentId').value) {
    showToast('Please select a student'); return;
  }
  const rows = document.querySelectorAll('.subject-row');
  const subjects = [];
  rows.forEach(row => {
    subjects.push({
      name: row.querySelector('.sub-name').value,
      max: parseFloat(row.querySelector('.sub-max').value) || 100,
      obtained: parseFloat(row.querySelector('.sub-obt').value) || 0
    });
  });
  const total = subjects.reduce((s, r) => s + r.obtained, 0);
  const maxTotal = subjects.reduce((s, r) => s + r.max, 0);
  const pct = maxTotal > 0 ? (total / maxTotal * 100).toFixed(2) : 0;
  const studentId = parseInt(document.getElementById('res_studentId').value);
  const student = selectedResultStudent || await dbGet('students', studentId);

  const resultData = {
    studentId,
    studentName: student.name,
    grNo: student.grNo,
    cls: student.cls,
    rollNo: document.getElementById('res_rollno').value,
    examType: document.getElementById('res_examtype').value,
    year: document.getElementById('res_year').value,
    subjects,
    total,
    maxTotal,
    percentage: parseFloat(pct),
    grade: getGrade(parseFloat(pct)),
    status: total >= maxTotal * 0.35 ? 'Pass' : 'Fail',
    savedAt: new Date().toISOString()
  };

  const editId = document.getElementById('res_editId').value;
  if (editId) resultData.id = parseInt(editId);

  await dbPut('results', resultData);
  showToast('✅ Result saved!');
  await renderMarksheet(resultData, student);
}

async function renderMarksheet(res, student) {
  const schoolName = await getSetting('schoolName', 'School Name');
  const address = await getSetting('address', '');
  const logo = await getSetting('schoolLogo', '');

  const rows = res.subjects.map(s => `
    <tr>
      <td style="text-align:left;padding-left:12px;">${s.name}</td>
      <td>${s.max}</td>
      <td>${s.obtained}</td>
      <td>${s.obtained >= s.max * 0.35 ? '✅ Pass' : '❌ Fail'}</td>
    </tr>
  `).join('');

  const html = `
    <div class="result-header">
      ${logo ? `<img src="${logo}" style="width:60px;height:60px;object-fit:contain;margin-bottom:8px;">` : ''}
      <h2 style="color:#1A237E;font-size:20px;">${schoolName}</h2>
      <p style="color:#555;font-size:12px;">${address}</p>
      <h3 style="margin-top:8px;background:#1A237E;color:white;padding:8px 16px;border-radius:4px;font-size:14px;">
        MARKSHEET / गुणपत्रिका — ${res.examType}
      </h3>
    </div>
    <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:12px;">
      <div><strong>Student Name:</strong> ${student.name}</div>
      <div><strong>GR No:</strong> ${student.grNo}</div>
      <div><strong>Roll No:</strong> ${res.rollNo || '-'}</div>
      <div><strong>Class:</strong> ${student.cls}</div>
    </div>
    <div style="font-size:12px;margin-bottom:8px;">
      <strong>Academic Year:</strong> ${res.year} &nbsp;&nbsp;
      <strong>Father:</strong> ${student.father} &nbsp;&nbsp;
      <strong>Mother:</strong> ${student.mother}
    </div>
    <table class="marks-table">
      <thead><tr><th>Subject</th><th>Max Marks</th><th>Obtained</th><th>Result</th></tr></thead>
      <tbody>
        ${rows}
        <tr class="total-row">
          <td><strong>TOTAL / एकूण</strong></td>
          <td><strong>${res.maxTotal}</strong></td>
          <td><strong>${res.total}</strong></td>
          <td><strong>${res.status === 'Pass' ? '✅ PASS' : '❌ FAIL'}</strong></td>
        </tr>
      </tbody>
    </table>
    <div class="result-summary-print">
      <div class="result-summary-item"><div class="val">${res.total}/${res.maxTotal}</div><div>Total Marks</div></div>
      <div class="result-summary-item"><div class="val">${res.percentage}%</div><div>Percentage</div></div>
      <div class="result-summary-item"><div class="val">${res.grade}</div><div>Grade</div></div>
      <div class="result-summary-item"><div class="val ${res.status === 'Pass' ? 'result-pass' : 'result-fail'}">${res.status.toUpperCase()}</div><div>Status</div></div>
    </div>
    <div style="margin-top:30px;display:flex;justify-content:space-between;text-align:center;font-size:11px;">
      <div style="border-top:1px solid #333;padding-top:4px;min-width:100px;font-weight:bold;">Class Teacher</div>
      <div style="border-top:1px solid #333;padding-top:4px;min-width:100px;font-weight:bold;">Exam Controller</div>
      <div style="border-top:1px solid #333;padding-top:4px;min-width:100px;font-weight:bold;">Principal/HM</div>
    </div>
  `;

  document.getElementById('resultPrintArea').innerHTML = html;
  document.getElementById('resultFormView').style.display = 'none';
  document.getElementById('resultPreviewDiv').style.display = 'block';
}

async function loadResultTable(filter = '') {
  const results = await dbGetAll('results');
  const tbody = document.getElementById('resultTableBody');
  const filtered = filter ? results.filter(r =>
    r.studentName?.toLowerCase().includes(filter.toLowerCase()) ||
    r.rollNo?.includes(filter)
  ) : results;

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:20px;color:#607D8B;">No results saved yet.</td></tr>';
    return;
  }
  tbody.innerHTML = filtered.map(r => `
    <tr>
      <td>${r.rollNo || '-'}</td>
      <td>${r.studentName}</td>
      <td>${r.cls}</td>
      <td>${r.total}/${r.maxTotal}</td>
      <td>${r.percentage}%</td>
      <td>${r.grade}</td>
      <td style="color:${r.status === 'Pass' ? '#2E7D32' : '#C62828'};font-weight:bold">${r.status}</td>
      <td>
        <button class="btn-sm btn-view" onclick="viewResult(${r.id})">👁️</button>
        <button class="btn-sm btn-del" onclick="deleteResult(${r.id})">🗑️</button>
      </td>
    </tr>
  `).join('');
}

async function viewResult(id) {
  const results = await dbGetAll('results');
  const res = results.find(r => r.id === id);
  const student = await dbGet('students', res.studentId);
  selectedResultStudent = student;
  document.getElementById('res_studentId').value = res.studentId;
  await renderMarksheet(res, student);
}

async function deleteResult(id) {
  if (!confirm('Delete this result?')) return;
  await dbDelete('results', id);
  loadResultTable();
  showToast('🗑️ Result deleted');
}

function filterResults() { loadResultTable(document.getElementById('searchResult').value); }
function printResult() { window.print(); }

// ===== ID CARD MODULE =====
async function loadIDCardTable(filter = '') {
  const students = await dbGetAll('students');
  const cls = document.getElementById('idcardClassFilter').value;
  let filtered = filter ? students.filter(s =>
    s.name?.toLowerCase().includes(filter.toLowerCase())
  ) : students;
  if (cls) filtered = filtered.filter(s => s.cls === cls);

  const tbody = document.getElementById('idcardTableBody');
  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:20px;color:#607D8B;">No students found.</td></tr>';
    return;
  }
  tbody.innerHTML = filtered.map(s => `
    <tr>
      <td><input type="checkbox" class="idcard-check" value="${s.id}"></td>
      <td>${s.grNo}</td>
      <td>${s.name}</td>
      <td>${s.cls}</td>
      <td>${s.photo ? `<img src="${s.photo}" style="width:30px;height:30px;object-fit:cover;border-radius:3px;">` : '—'}</td>
    </tr>
  `).join('');
}

function filterIDCardStudents() {
  loadIDCardTable(document.getElementById('idcardSearch').value);
}

function selectAllIDCards(cb) {
  document.querySelectorAll('.idcard-check').forEach(c => c.checked = cb.checked);
}

async function generateIDCards() {
  const checked = [...document.querySelectorAll('.idcard-check:checked')].map(c => parseInt(c.value));
  if (checked.length === 0) { showToast('Please select at least one student'); return; }

  showToast('⏳ Preparing ID cards...');

  const schoolName = await getSetting('schoolName', 'School Name');
  const logo       = await getSetting('schoolLogo', '');
  const address    = await getSetting('address', '');
  const phone      = await getSetting('phone', '');

  // Preload logo once
  const logoImg = await preloadImage(logo);

  // Build all cards HTML (logo injected via DOM after)
  const cardsHTML = await Promise.all(checked.map(async id => {
    const s = await dbGet('students', id);
    return `
      <div class="id-card-wrap" data-sid="${id}">
        <div class="id-card id-card-front">
          <div class="id-card-header">
            <div class="id-logo-slot-${id}" style="display:flex;justify-content:center;margin-bottom:1mm;"></div>
            <div class="school-name-ic">${schoolName}</div>
          </div>
          <div class="id-photo-slot-${id}" style="display:flex;justify-content:center;margin:1.5mm 0 1mm;"></div>
          <div class="id-card-name">${s.name}</div>
          <div class="id-card-field"><div class="label">Class:</div><div class="value">${s.cls}</div></div>
          <div class="id-card-field"><div class="label">GR No:</div><div class="value">${s.grNo}</div></div>
          <div class="id-card-field"><div class="label">DOB:</div><div class="value">${formatDate(s.dob)}</div></div>
          <div class="id-card-field"><div class="label">Mobile:</div><div class="value">${s.mobile}</div></div>
          <div class="id-card-field"><div class="label">Blood:</div><div class="value">${s.blood || 'N/A'}</div></div>
        </div>
        <div style="height:2mm;"></div>
        <div class="id-card id-card-back">
          <div class="id-card-back-title">📍 ${schoolName}</div>
          <div class="id-card-field"><div class="label">Address:</div><div class="value" style="font-size:4pt;">${(s.address || address).substring(0,80)}</div></div>
          <div class="id-card-field"><div class="label">Emergency:</div><div class="value">${s.emergency || s.mobile}</div></div>
          <div class="id-card-field"><div class="label">School Ph:</div><div class="value">${phone}</div></div>
          <div style="margin:1mm 0;font-size:4pt;color:#111;border-top:0.5pt solid #ccc;padding-top:1mm;">
            <strong>School Rules / शाळेचे नियम:</strong><br>
            1. Always carry ID card / ओळखपत्र सोबत ठेवा.<br>
            2. Respect teachers / शिक्षकांचा आदर करा.<br>
            3. Obey school rules / शाळेचे नियम पाळा.
          </div>
          <div class="id-card-qr" id="qr_${id}"></div>
        </div>
      </div>
    `;
  }));

  document.getElementById('idcardPrintArea').innerHTML = cardsHTML.join('');

  // Now inject preloaded logo + student photos directly into DOM slots
  for (const id of checked) {
    const s = await dbGet('students', id);

    // Logo
    const logoSlot = document.querySelector(`.id-logo-slot-${id}`);
    if (logoSlot) {
      if (logoImg) {
        const li = new Image();
        li.src = logoImg.src;
        li.style.cssText = 'width:10mm;height:10mm;object-fit:contain;border-radius:50%;border:1px solid rgba(255,255,255,0.5);display:block;-webkit-print-color-adjust:exact;print-color-adjust:exact;';
        logoSlot.appendChild(li);
      } else {
        logoSlot.innerHTML = '<div style="font-size:10pt;">🏫</div>';
      }
    }

    // Student photo
    const photoSlot = document.querySelector(`.id-photo-slot-${id}`);
    if (photoSlot) {
      if (s.photo) {
        const pi = await preloadImage(s.photo);
        if (pi) {
          pi.style.cssText = 'width:20mm;height:22mm;object-fit:cover;border:2px solid #1565C0;border-radius:3px;display:block;-webkit-print-color-adjust:exact;print-color-adjust:exact;';
          photoSlot.appendChild(pi);
        } else {
          photoSlot.innerHTML = '<div class="id-card-photo-placeholder">📷</div>';
        }
      } else {
        photoSlot.innerHTML = '<div class="id-card-photo-placeholder">📷 No Photo</div>';
      }
    }
  }

  // QR codes
  setTimeout(() => {
    checked.forEach(id => {
      const qrEl = document.getElementById('qr_' + id);
      if (qrEl && typeof QRCode !== 'undefined') {
        new QRCode(qrEl, { text: 'GR:' + id, width: 28, height: 28 });
      }
    });
  }, 300);

  document.getElementById('idcardFormDiv').style.display = 'none';
  document.getElementById('idcardPreviewDiv').style.display = 'block';
  showToast('✅ ' + checked.length + ' ID card(s) ready!');
}

function printIDCards() {
  // Wait for all images to load before printing
  const imgs = [...document.querySelectorAll('#idcardPrintArea img')];
  if (imgs.length === 0) { window.print(); return; }
  let done = 0;
  const tryPrint = () => { if (++done >= imgs.length) window.print(); };
  imgs.forEach(img => {
    if (img.complete && img.naturalWidth > 0) tryPrint();
    else { img.onload = tryPrint; img.onerror = tryPrint; }
  });
}

// ===== BONAFIDE CERTIFICATE MODULE =====
function initBonafideForm() {
  document.getElementById('bon_date').value = new Date().toISOString().split('T')[0];
  const yr = new Date().getFullYear();
  document.getElementById('bon_year').value = yr + '-' + String(yr+1).slice(-2);
}

async function searchForBonafide() {
  const query = document.getElementById('bon_studentSearch').value;
  if (query.length < 2) { document.getElementById('bonafideStudentDropdown').innerHTML = ''; return; }
  const students = await dbGetAll('students');
  const matches = students.filter(s => s.name.toLowerCase().includes(query.toLowerCase()));
  const dd = document.getElementById('bonafideStudentDropdown');
  dd.innerHTML = matches.slice(0, 8).map(s => `
    <div class="dropdown-item" onclick="selectBonafideStudent(${s.id})">
      ${s.name} | Class: ${s.cls} | GR: ${s.grNo}
    </div>
  `).join('') || '<div class="dropdown-item" style="color:#999;">No students found</div>';
}

async function selectBonafideStudent(id) {
  const s = await dbGet('students', id);
  document.getElementById('bon_studentSearch').value = s.name;
  document.getElementById('bonafideStudentDropdown').innerHTML = '';
  document.getElementById('bon_studentId').value = id;
  document.getElementById('bon_name').value = s.name;
  document.getElementById('bon_class').value = s.cls;
  document.getElementById('bon_father').value = s.father;
  document.getElementById('bon_grno').value = s.grNo;
  document.getElementById('bon_dob').value = formatDate(s.dob);
}

async function generateBonafide() {
  const sid = document.getElementById('bon_studentId').value;
  const name = document.getElementById('bon_name').value;
  if (!name) { showToast('❌ Please select a student first'); return; }

  const lang    = document.getElementById('bon_lang').value;
  const date    = document.getElementById('bon_date').value;
  const year    = document.getElementById('bon_year').value;
  const purpose = document.getElementById('bon_purpose').value;
  const note    = document.getElementById('bon_note').value;
  const cls     = document.getElementById('bon_class').value;
  const father  = document.getElementById('bon_father').value;
  const grno    = document.getElementById('bon_grno').value;
  const dob     = document.getElementById('bon_dob').value;

  const schoolName   = await getSetting('schoolName',   'School Name');
  const sansthaName  = await getSetting('sansthaName',  '');
  const chairmanName = await getSetting('chairmanName', '');
  const address      = await getSetting('address',      '');
  const phone        = await getSetting('phone',        '');
  const email        = await getSetting('email',        '');
  const udise        = await getSetting('udise',        '');
  const logo         = await getSetting('schoolLogo',   '');

  const logoImg = await preloadImage(logo);

  // Build bilingual body
  let bodyEN = `This is to certify that <strong>${name}</strong>, Son/Daughter of <strong>${father}</strong>, is a bonafide student of this school. He/She is currently studying in class <strong>${cls}</strong> during the academic year <strong>${year}</strong>. His/Her date of birth as per school records is <strong>${dob}</strong> and GR Number is <strong>${grno}</strong>. His/Her conduct and character are good.${purpose ? ` This certificate is issued for the purpose of <strong>${purpose}</strong>.` : ' This certificate is issued on his/her request.'}`;
  let bodyMR = `हे प्रमाणित केले जाते की <strong>${name}</strong>, पुत्र/कन्या <strong>${father}</strong>, हे/ही शैक्षणिक वर्ष <strong>${year}</strong> मध्ये इयत्ता <strong>${cls}</strong> मध्ये शिकत आहे/आहेत. शाळेच्या नोंदीनुसार त्यांची जन्मतारीख <strong>${dob}</strong> व GR क्रमांक <strong>${grno}</strong> आहे. त्यांचे वर्तन व आचरण उत्तम आहे.${purpose ? ` हे प्रमाणपत्र <strong>${purpose}</strong> या उद्देशाने दिले जात आहे.` : ' हे प्रमाणपत्र त्यांच्या मागणीनुसार दिले जात आहे.'}`;

  const body = lang === 'en' ? bodyEN : lang === 'mr' ? bodyMR : bodyEN + '<br><br>' + bodyMR;

  const html = `
    <div id="bonHeaderSlot" style="text-align:center;border-bottom:3px double #1A237E;padding-bottom:10px;margin-bottom:12px;display:flex;align-items:center;justify-content:center;gap:14px;">
      <div id="bonLogoSlot" style="flex-shrink:0;width:65px;height:65px;display:flex;align-items:center;justify-content:center;"></div>
      <div>
        ${sansthaName ? `<div style="font-size:11px;color:#555;font-style:italic;">${sansthaName}</div>` : ''}
        <div style="font-size:20px;font-weight:bold;color:#1A237E;">${schoolName}</div>
        <div style="font-size:10px;color:#555;margin-top:2px;">${address}</div>
        <div style="font-size:10px;color:#555;">📞 ${phone} &nbsp;|&nbsp; ✉ ${email} &nbsp;|&nbsp; UDISE: ${udise}</div>
      </div>
    </div>
    <div style="text-align:center;background:#1A237E;color:white;padding:9px;font-size:14px;font-weight:bold;letter-spacing:1px;margin-bottom:16px;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
      BONAFIDE CERTIFICATE / बोनाफाईड प्रमाणपत्र
    </div>
    <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:14px;">
      <span><strong>Certificate No.:</strong> BON/${grno}/${new Date().getFullYear()}</span>
      <span><strong>Date / दिनांक:</strong> ${formatDate(date)}</span>
    </div>
    <div style="font-size:12px;line-height:2.0;text-align:justify;margin-bottom:20px;padding:0 4px;">
      ${body}
    </div>
    ${note ? `<div style="font-size:11px;font-style:italic;color:#444;margin-bottom:16px;padding:6px;border-left:3px solid #1A237E;">${note}</div>` : ''}
    <div style="margin-top:32px;display:flex;justify-content:space-between;align-items:flex-end;">
      <div style="font-size:10px;color:#555;">
        <div style="margin-bottom:4px;"><strong>Student Details / विद्यार्थी तपशील:</strong></div>
        <div>Name: ${name}</div>
        <div>Class: ${cls} &nbsp;|&nbsp; GR No: ${grno}</div>
        <div>Academic Year: ${year}</div>
      </div>
      <div style="text-align:center;">
        <div style="margin-top:40px;border-top:1.5px solid #111;padding-top:5px;min-width:130px;font-size:11px;font-weight:bold;">
          Headmaster / मुख्याध्यापक
        </div>
        <div style="font-size:10px;color:#555;">${schoolName}</div>
        ${chairmanName ? `<div style="font-size:9px;color:#777;">With seal / शिक्क्यासह</div>` : ''}
      </div>
    </div>
    <div style="margin-top:16px;border-top:1px dashed #ccc;padding-top:8px;font-size:9px;color:#888;text-align:center;">
      This certificate is computer generated and valid without signature if bearing school seal. |
      हे प्रमाणपत्र संगणकीय आहे व शाळेचा शिक्का असल्यास स्वाक्षरीशिवाय वैध आहे.
    </div>
  `;

  document.getElementById('bonafidePrintArea').innerHTML = html;

  // Inject logo
  const logoSlot = document.getElementById('bonLogoSlot');
  if (logoImg) {
    logoImg.style.cssText = 'width:65px;height:65px;object-fit:contain;display:block;-webkit-print-color-adjust:exact;print-color-adjust:exact;';
    logoSlot.appendChild(logoImg);
  } else {
    logoSlot.innerHTML = '<div style="font-size:32px;">🏫</div>';
  }

  document.getElementById('bonafideFormDiv').style.display = 'none';
  document.getElementById('bonafidePreviewDiv').style.display = 'block';
  await dbPut('letters', { type: 'bonafide', name, cls, date, generatedAt: new Date().toISOString() });
  showToast('✅ Bonafide certificate generated!');
}

function printBonafide() {
  const imgs = [...document.querySelectorAll('#bonafidePrintArea img')];
  if (imgs.length === 0) { window.print(); return; }
  let done = 0;
  const tryPrint = () => { if (++done >= imgs.length) window.print(); };
  imgs.forEach(img => {
    if (img.complete && img.naturalWidth > 0) tryPrint();
    else { img.onload = tryPrint; img.onerror = tryPrint; }
  });
}

// ===== LETTER / APPLICATION ON LETTERHEAD MODULE =====
function initLetterForm() {
  if (!document.getElementById('let_date').value)
    document.getElementById('let_date').value = new Date().toISOString().split('T')[0];
}

function clearLetterForm() {
  ['let_to','let_subject','let_message','let_cc','let_refno'].forEach(id => {
    const el = document.getElementById(id); if(el) el.value = '';
  });
  document.getElementById('let_salutation').value = 'Respected Sir/Madam,';
  document.getElementById('let_closing').value = 'Yours faithfully,';
  document.getElementById('let_date').value = new Date().toISOString().split('T')[0];
}

async function generateLetter() {
  const to          = document.getElementById('let_to').value.trim();
  const subject     = document.getElementById('let_subject').value.trim();
  const message     = document.getElementById('let_message').value.trim();
  const date        = document.getElementById('let_date').value;
  const refno       = document.getElementById('let_refno').value.trim();
  const salutation  = document.getElementById('let_salutation').value;
  const closing     = document.getElementById('let_closing').value;
  const signName    = document.getElementById('let_signName').value.trim();
  const designation = document.getElementById('let_designation').value.trim();
  const cc          = document.getElementById('let_cc').value.trim();

  if (!subject || !message) { showToast('❌ Please fill Subject and Letter Body'); return; }

  const schoolName   = await getSetting('schoolName',   'School Name');
  const sansthaName  = await getSetting('sansthaName',  '');
  const address      = await getSetting('address',      '');
  const phone        = await getSetting('phone',        '');
  const email        = await getSetting('email',        '');
  const udise        = await getSetting('udise',        '');
  const logo         = await getSetting('schoolLogo',   '');

  const logoImg = await preloadImage(logo);

  // Convert newlines in body and To field to <br>
  const toHtml      = to.replace(/\n/g, '<br>');
  const messageHtml = message.replace(/\n/g, '<br>');

  const html = `
    <!-- LETTERHEAD HEADER -->
    <div id="letHeaderSlot" style="border-bottom:3px double #1A237E;padding-bottom:10px;margin-bottom:10px;display:flex;align-items:center;gap:14px;">
      <div id="letLogoSlot" style="flex-shrink:0;width:65px;height:65px;display:flex;align-items:center;justify-content:center;"></div>
      <div style="flex:1;text-align:center;">
        ${sansthaName ? `<div style="font-size:11px;color:#555;font-style:italic;">${sansthaName}</div>` : ''}
        <div style="font-size:21px;font-weight:bold;color:#1A237E;letter-spacing:0.5px;">${schoolName}</div>
        <div style="font-size:10px;color:#555;margin-top:2px;">${address}</div>
        <div style="font-size:10px;color:#555;">📞 ${phone} &nbsp;|&nbsp; ✉ ${email} &nbsp;|&nbsp; UDISE: ${udise}</div>
      </div>
    </div>

    <!-- REF + DATE ROW -->
    <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:12px;border-bottom:1px solid #eee;padding-bottom:6px;">
      <span>${refno ? `<strong>Ref. No.:</strong> ${refno}` : ''}</span>
      <span><strong>Date:</strong> ${formatDate(date)}</span>
    </div>

    <!-- TO -->
    <div style="font-size:11.5px;margin-bottom:10px;line-height:1.7;">
      <strong>To,</strong><br>
      ${toHtml || '___________________________'}
    </div>

    <!-- SUBJECT -->
    <div style="font-size:11.5px;margin-bottom:12px;">
      <strong>Sub:</strong> <u>${subject}</u>
    </div>

    <!-- SALUTATION -->
    <div style="font-size:11.5px;margin-bottom:10px;">${salutation}</div>

    <!-- BODY -->
    <div style="font-size:11.5px;line-height:2.0;text-align:justify;margin-bottom:20px;">
      ${messageHtml}
    </div>

    <!-- CLOSING + SIGNATURE -->
    <div style="margin-top:24px;">
      <div style="font-size:11.5px;margin-bottom:40px;">${closing}</div>
      <div style="display:flex;justify-content:flex-end;">
        <div style="text-align:center;">
          <div style="border-top:1.5px solid #111;padding-top:5px;min-width:150px;font-size:11px;font-weight:bold;">
            ${signName || 'Headmaster / Principal'}
          </div>
          ${designation ? `<div style="font-size:10px;color:#555;">${designation}</div>` : ''}
          <div style="font-size:10px;color:#555;">${schoolName}</div>
        </div>
      </div>
    </div>

    <!-- CC -->
    ${cc ? `
    <div style="margin-top:16px;font-size:10.5px;border-top:1px dashed #ccc;padding-top:8px;">
      <strong>C.C. To:</strong><br>${cc.replace(/\n/g,'<br>')}
    </div>` : ''}
  `;

  document.getElementById('letterPrintArea').innerHTML = html;

  // Inject logo
  const letLogoSlot = document.getElementById('letLogoSlot');
  if (logoImg) {
    logoImg.style.cssText = 'width:65px;height:65px;object-fit:contain;display:block;-webkit-print-color-adjust:exact;print-color-adjust:exact;';
    letLogoSlot.appendChild(logoImg);
  } else {
    letLogoSlot.innerHTML = '<div style="font-size:32px;">🏫</div>';
  }

  document.getElementById('letterFormDiv').style.display = 'none';
  document.getElementById('letterPreviewDiv').style.display = 'block';
  await dbPut('letters', { type: 'letter', subject, date, generatedAt: new Date().toISOString() });
  showToast('✅ Letter generated on school letterhead!');
}

function printLetter() {
  const imgs = [...document.querySelectorAll('#letterPrintArea img')];
  if (imgs.length === 0) { window.print(); return; }
  let done = 0;
  const tryPrint = () => { if (++done >= imgs.length) window.print(); };
  imgs.forEach(img => {
    if (img.complete && img.naturalWidth > 0) tryPrint();
    else { img.onload = tryPrint; img.onerror = tryPrint; }
  });
}

// ===== BACKUP & RESTORE =====
async function doBackup() {
  const students = await dbGetAll('students');
  const lcs = await dbGetAll('lcs');
  const results = await dbGetAll('results');
  const letters = await dbGetAll('letters');
  const settingsArr = await dbGetAll('settings');

  const backup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    students, lcs, results, letters, settings: settingsArr
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `school-backup-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('✅ Backup downloaded successfully!');
  document.getElementById('backupStatus').textContent = '✅ Backup created on ' + new Date().toLocaleString('en-IN');
  document.getElementById('backupStatus').style.background = '#E8F5E9';
  document.getElementById('backupStatus').style.color = '#2E7D32';
}

async function doRestore(input) {
  const file = input.files[0];
  if (!file) return;
  if (!confirm('Restoring will OVERWRITE all existing data. Continue?')) { input.value = ''; return; }
  try {
    const text = await file.text();
    const backup = JSON.parse(text);
    if (!backup.students || !backup.settings) throw new Error('Invalid backup file');

    // Restore each store
    for (const store of ['students', 'lcs', 'results', 'letters', 'settings']) {
      const data = backup[store] || [];
      await new Promise((resolve, reject) => {
        const tx = DB.transaction(store, 'readwrite');
        tx.objectStore(store).clear().onsuccess = () => {
          let count = data.length;
          if (count === 0) { resolve(); return; }
          data.forEach(item => {
            tx.objectStore(store).put(item).onsuccess = () => {
              count--;
              if (count === 0) resolve();
            };
          });
        };
        tx.onerror = () => reject(tx.error);
      });
    }

    await loadSettings();
    await updateDashboard();
    showToast('✅ Data restored successfully!');
    document.getElementById('backupStatus').textContent = '✅ Data restored from: ' + file.name + ' on ' + new Date().toLocaleString('en-IN');
    document.getElementById('backupStatus').style.background = '#E8F5E9';
    document.getElementById('backupStatus').style.color = '#2E7D32';
  } catch (err) {
    showToast('❌ Restore failed: ' + err.message);
    document.getElementById('backupStatus').textContent = '❌ Restore failed: ' + err.message;
    document.getElementById('backupStatus').style.background = '#FFEBEE';
    document.getElementById('backupStatus').style.color = '#C62828';
  }
  input.value = '';
}

// ===== UTILS =====
function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d)) return dateStr;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch { return dateStr; }
}

function fileToBase64(inputId) {
  return new Promise(resolve => {
    const el = document.getElementById(inputId);
    if (!el || !el.files[0]) { resolve(''); return; }
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.readAsDataURL(el.files[0]);
  });
}

async function getFileBase64(inputId) {
  const el = document.getElementById(inputId);
  if (!el || !el.files[0]) return '';
  return fileToBase64(inputId);
}

function showToast(msg, duration = 3000) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), duration);
}

// ===== INIT =====
window.addEventListener('DOMContentLoaded', async () => {
  try {
    await initDB();
    updateTopbarDate();
    setInterval(updateTopbarDate, 60000);
    // Initialize letter date
    document.getElementById('let_date').value = new Date().toISOString().split('T')[0];
  } catch (err) {
    console.error('DB init failed:', err);
    alert('Database initialization failed. Please refresh the page.');
  }
});
