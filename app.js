const startScanBtn = document.getElementById('startScanBtn');
const clearDataBtn = document.getElementById('clearDataBtn');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const manualForm = document.getElementById('manualForm');
const plateInput = document.getElementById('plateInput');
const scannerStatus = document.getElementById('scannerStatus');
const recordList = document.getElementById('recordList');
const cameraView = document.getElementById('cameraView');
const loginForm = document.getElementById('loginForm');
const idNumberInput = document.getElementById('idNumberInput');
const pinInput = document.getElementById('pinInput');
const loginError = document.getElementById('loginError');
const changePinForm = document.getElementById('changePinForm');
const currentIdInput = document.getElementById('currentIdInput');
const currentPinInput = document.getElementById('currentPinInput');
const newIdInput = document.getElementById('newIdInput');
const newPinInput = document.getElementById('newPinInput');
const pinChangeStatus = document.getElementById('pinChangeStatus');
const logoutBtn = document.getElementById('logoutBtn');
const loginScreen = document.getElementById('loginScreen');
const registerScreen = document.getElementById('registerScreen');
const appContent = document.getElementById('appContent');
let cameraStream = null;
let activeUser = null;
let recordData = [];

function initializeUI() {
  loginScreen.hidden = false;
  loginScreen.style.display = 'block';
  appContent.hidden = true;
  appContent.style.display = 'none';
}
let detector = null;
let scanning = false;

function normalizePlate(text) {
  return text.trim().toUpperCase().replace(/\s+/g, ' ');
}

function loadRecords() {
  const saved = localStorage.getItem('vehicleRecords');
  recordData = saved ? JSON.parse(saved) : [];
}

function saveRecords() {
  localStorage.setItem('vehicleRecords', JSON.stringify(recordData));
}

function formatTimestamp(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString();
}

function parseDepartureInput(value) {
  if (!value) return Date.now();
  const [datePart, timePart = '00:00'] = value.trim().split(' ');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hours, minutes] = timePart.split(':').map(Number);

  if (![year, month, day, hours, minutes].every((num) => Number.isFinite(num))) return null;

  const timestamp = new Date(year, month - 1, day, hours, minutes).getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

function updateRecordTable() {
  recordList.innerHTML = '';
  if (!recordData.length) {
    recordList.innerHTML = '<tr><td colspan="4" style="color:#8b96a9; padding:18px 12px">No plate records yet.</td></tr>';
    return;
  }

  recordData.slice().reverse().forEach((record) => {
    const statusText = record.departureTime ? 'Gone' : 'Inside';

    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${record.plate}</td>
      <td>${formatTimestamp(record.entryTime)}</td>
      <td>${formatTimestamp(record.departureTime)}</td>
      <td class="${record.departureTime ? 'status-left' : 'status-active'}">
        ${statusText}
        ${record.departureTime ? '' : `<button class="record-action" data-plate="${record.plate}">Mark gone</button>`}
      </td>
    `;
    recordList.appendChild(row);
  });
}

function markDeparture(plate, timestamp = Date.now()) {
  const normalized = normalizePlate(plate);
  const existingActive = recordData.find((item) => item.plate === normalized && !item.departureTime);
  if (!existingActive) {
    scannerStatus.textContent = `No active entry found for ${normalized}`;
    return;
  }

  existingActive.departureTime = timestamp;
  saveRecords();
  updateRecordTable();
  scannerStatus.textContent = `Manual departure recorded for ${normalized}`;
}

recordList.addEventListener('click', (event) => {
  const button = event.target.closest('.record-action');
  if (!button) return;

  const plate = button.dataset.plate;
  const input = prompt('Enter departure date/time in YYYY-MM-DD HH:MM or leave blank to use now:');
  if (input === null) return;

  const timestamp = parseDepartureInput(input);
  if (timestamp === null) {
    scannerStatus.textContent = 'Invalid departure date/time format.';
    return;
  }

  markDeparture(plate, timestamp);
});

function logPlate(plate) {
  const normalized = normalizePlate(plate);
  if (!normalized) return;

  const now = Date.now();
  const existingActive = recordData.find((item) => item.plate === normalized && !item.departureTime);

  if (existingActive) {
    existingActive.departureTime = now;
    scannerStatus.textContent = `Departure recorded for ${normalized}`;
  } else {
    recordData.push({ plate: normalized, entryTime: now, departureTime: null });
    scannerStatus.textContent = `Entry recorded for ${normalized}`;
  }

  saveRecords();
  updateRecordTable();
}

async function setupBarcodeDetector() {
  if ('BarcodeDetector' in window) {
    try {
      const supported = await BarcodeDetector.getSupportedFormats();
      if (supported.includes('qr_code')) {
        detector = new BarcodeDetector({ formats: ['qr_code'] });
        scannerStatus.textContent = 'Ready to scan QR codes from the camera.';
        return;
      }
    } catch (error) {
      console.error(error);
    }
  }

  scannerStatus.textContent = 'Camera scan is unavailable in this browser. Use the manual form.';
}

async function startCameraScan() {
  if (scanning) return;

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    cameraView.srcObject = cameraStream;
    scanning = true;
    scanLoop();
    scannerStatus.textContent = 'Scanning for QR plate codes...';
  } catch (error) {
    scannerStatus.textContent = 'Failed to start camera. Use manual entry.';
    console.error(error);
  }
}

async function scanLoop() {
  if (!scanning || !detector || !cameraStream) return;

  try {
    const track = cameraStream.getVideoTracks()[0];
    const imageCapture = new ImageCapture(track);
    const bitmap = await imageCapture.grabFrame();
    const results = await detector.detect(bitmap);
    bitmap.close();

    if (results.length) {
      const qrText = results[0].rawValue;
      if (qrText) {
        logPlate(qrText);
        stopCameraScan();
      }
    }
  } catch (err) {
    // ignore occasional detection errors
  }

  requestAnimationFrame(scanLoop);
}

function stopCameraScan() {
  scanning = false;
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }
  cameraView.srcObject = null;
}

function hashPin(pin) {
  let hash = 0;
  for (let i = 0; i < pin.length; i += 1) {
    hash = (hash << 5) - hash + pin.charCodeAt(i);
    hash |= 0;
  }
  return String(hash);
}

function getSingleAuthorizedUser() {
  const saved = localStorage.getItem('singleAuthorizedUser');
  if (saved) {
    return JSON.parse(saved);
  }

  const defaultUser = {
    idNumber: '123456',
    pin: hashPin('0000'),
    role: 'admin'
  };

  localStorage.setItem('singleAuthorizedUser', JSON.stringify(defaultUser));
  return defaultUser;
}

function updateAccessControls() {
  clearDataBtn.disabled = false;
  exportCsvBtn.disabled = false;
  clearDataBtn.style.opacity = '1';
  exportCsvBtn.style.opacity = '1';
}

function changePin(event) {
  event.preventDefault();

  const currentId = currentIdInput.value.trim();
  const currentPin = currentPinInput.value.trim();
  const newId = newIdInput.value.trim();
  const newPin = newPinInput.value.trim();
  const authorizedUser = getSingleAuthorizedUser();

  if (!currentId || !currentPin) {
    pinChangeStatus.textContent = 'Please enter your current ID and PIN.';
    return;
  }

  if (currentId !== authorizedUser.idNumber || hashPin(currentPin) !== authorizedUser.pin) {
    pinChangeStatus.textContent = 'Current ID or PIN is incorrect.';
    return;
  }

  if (!newId && !newPin) {
    pinChangeStatus.textContent = 'Enter a new ID, new PIN, or both.';
    return;
  }

  const updatedUser = {
    ...authorizedUser,
    idNumber: newId || authorizedUser.idNumber,
    pin: newPin ? hashPin(newPin) : authorizedUser.pin
  };

  localStorage.setItem('singleAuthorizedUser', JSON.stringify(updatedUser));
  pinChangeStatus.textContent = 'Credentials updated successfully.';
  changePinForm.reset();
}

function authenticateUser(event) {
  event.preventDefault();

  const idNumber = idNumberInput.value.trim();
  const pin = pinInput.value.trim();
  const authorizedUser = getSingleAuthorizedUser();
  const isMatch = idNumber === authorizedUser.idNumber && hashPin(pin) === authorizedUser.pin;

  if (isMatch) {
    activeUser = authorizedUser;
    loginScreen.hidden = true;
    loginScreen.style.display = 'none';
    appContent.hidden = false;
    appContent.style.display = 'block';
    loginError.textContent = '';
    updateAccessControls();
    scannerStatus.textContent = 'Welcome supervisor. Press Start camera scan to begin.';
    return;
  }

  loginError.textContent = 'Invalid ID number or PIN.';
}

function logoutUser() {
  activeUser = null;
  loginScreen.hidden = false;
  loginScreen.style.display = 'block';
  appContent.hidden = true;
  appContent.style.display = 'none';
  idNumberInput.value = '';
  pinInput.value = '';
  currentIdInput.value = '';
  currentPinInput.value = '';
  newIdInput.value = '';
  newPinInput.value = '';
  pinChangeStatus.textContent = '';
  loginError.textContent = '';
  scannerStatus.textContent = 'You have been logged out. Please sign in again.';
}

function clearRecords() {
  if (!confirm('Clear all saved vehicle records?')) return;
  recordData = [];
  saveRecords();
  updateRecordTable();
  scannerStatus.textContent = 'All records cleared. Ready to scan again.';
}

function exportCsv() {
  if (!recordData.length) return;

  const headers = ['Plate', 'Entry time', 'Departure time', 'Status'];
  const rows = recordData.map((record) => [
    record.plate,
    formatTimestamp(record.entryTime),
    formatTimestamp(record.departureTime),
    record.departureTime ? 'Gone' : 'Inside',
  ]);

  const csvContent = [headers, ...rows]
    .map((line) => line.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'vehicle_records.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

manualForm.addEventListener('submit', (event) => {
  event.preventDefault();
  logPlate(plateInput.value);
  plateInput.value = '';
});

startScanBtn.addEventListener('click', () => {
  if (!detector) {
    setupBarcodeDetector().then(startCameraScan);
  } else {
    startCameraScan();
  }
});

loginForm.addEventListener('submit', authenticateUser);
changePinForm.addEventListener('submit', changePin);
logoutBtn.addEventListener('click', logoutUser);
clearDataBtn.addEventListener('click', clearRecords);
exportCsvBtn.addEventListener('click', exportCsv);

window.addEventListener('beforeunload', () => stopCameraScan());

initializeUI();
loadRecords();
updateRecordTable();
setupBarcodeDetector();
updateAccessControls();
