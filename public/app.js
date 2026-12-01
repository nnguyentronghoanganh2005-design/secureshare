// Global State & Constants
const esc = (v) => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function copyBoth(id, key) { copyToClipboard(`Mã tệp: ${id}\nKhóa giải mã: ${key}`); }
let selectedFiles = [];
let pendingModalAction = null;

const MAX_FILE_SIZE_MB = 100; 
const EXPIRE_MS = 24 * 60 * 60 * 1000; // 24 giờ tính theo millisecond

document.addEventListener('DOMContentLoaded', () => {
    loadLocalHistory();
    loadReceiveHistory();
    setupDragAndDrop();
});

// Hiển thị Toast thông báo ngắn
function showToast(message) {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toastMsg');
    toastMsg.innerText = String(message).replace(/^[^\p{L}\p{N}]+/u, '');
    
    toast.classList.remove('hidden');
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 2500);
}

// Custom Modal Dialog Popup
function showModal(title, message, isConfirm = false, onConfirm = null) {
    const modal = document.getElementById('customModal');
    const modalTitle = document.getElementById('modalTitle');
    const modalMessage = document.getElementById('modalMessage');
    const cancelBtn = document.getElementById('modalCancelBtn');
    const confirmBtn = document.getElementById('modalConfirmBtn');

    modalTitle.innerText = title;
    modalMessage.innerText = message;

    if (isConfirm) {
        cancelBtn.classList.remove('hidden');
        confirmBtn.className = 'btn-modal-confirm';
        confirmBtn.innerText = 'Đồng ý';
    } else {
        cancelBtn.classList.add('hidden');
        confirmBtn.className = 'btn-modal-confirm info';
        confirmBtn.innerText = 'Đã hiểu';
    }

    pendingModalAction = onConfirm;
    confirmBtn.onclick = () => {
        if (pendingModalAction) pendingModalAction();
        closeModal();
    };

    modal.classList.remove('hidden');
}

function closeModal() {
    document.getElementById('customModal').classList.add('hidden');
    pendingModalAction = null;
}

// Bộ nhớ tạm Copy Clipboard thông minh
function copyToClipboard(text) {
    if (!text) return;
    const cleanText = String(text).trim();

    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(cleanText).then(() => {
            showToast('✅ Đã sao chép vào bộ nhớ tạm!');
        }).catch(() => fallbackCopy(cleanText));
    } else {
        fallbackCopy(cleanText);
    }
}

function fallbackCopy(text) {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
        document.execCommand('copy');
        showToast('✅ Đã sao chép!');
    } catch (err) {
        showModal('Lỗi', 'Không thể tự động sao chép văn bản!');
    }
    document.body.removeChild(textArea);
}

// Chuyển Tab
function switchTab(tabName) {
    const uploadSection = document.getElementById('uploadSection');
    const downloadSection = document.getElementById('downloadSection');
    const tabUploadBtn = document.getElementById('tabUploadBtn');
    const tabDownloadBtn = document.getElementById('tabDownloadBtn');
    const uploadHistoryCard = document.getElementById('uploadHistoryCard');
    const receiveHistoryCard = document.getElementById('receiveHistoryCard');

    if (tabName === 'upload') {
        uploadSection.classList.remove('hidden');
        downloadSection.classList.add('hidden');
        tabUploadBtn.classList.add('active');
        tabDownloadBtn.classList.remove('active');
        if (uploadHistoryCard) uploadHistoryCard.classList.remove('hidden');
        if (receiveHistoryCard) receiveHistoryCard.classList.add('hidden');
    } else {
        uploadSection.classList.add('hidden');
        downloadSection.classList.remove('hidden');
        tabUploadBtn.classList.remove('active');
        tabDownloadBtn.classList.add('active');
        if (uploadHistoryCard) uploadHistoryCard.classList.add('hidden');
        if (receiveHistoryCard) receiveHistoryCard.classList.remove('hidden');
    }
}

// Đổi trạng thái Ẩn/Hiện Khóa Giải Mã
function toggleKeyVisibility() {
    const input = document.getElementById('keyInput');
    const btn = document.getElementById('toggleKey');
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    btn.textContent = showing ? 'Hiện' : 'Ẩn';
}

// Drag & Drop Handling
function setupDragAndDrop() {
    const dropZone = document.getElementById('dropZone');
    if (!dropZone) return;

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
        }, false);
    });

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
    });

    dropZone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        handleFileSelect(dt.files);
    });
}

function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function handleFileSelect(files) {
    if (!files || files.length === 0) return;
    const incoming = Array.from(files);
    incoming.forEach(f => selectedFiles.push(f));
    renderFileList();
}

function renderFileList() {
    const fileList = document.getElementById('fileList');
    const btnEncrypt = document.getElementById('btnEncrypt');
    if (!fileList) return;

    fileList.innerHTML = '';
    let totalSize = selectedFiles.reduce((acc, f) => acc + f.size, 0);

    selectedFiles.forEach((file, index) => {
        const row = document.createElement('div');
        row.className = 'file-row';
        row.innerHTML = `
            <div class="file-icon">${esc(file.name.includes('.') ? file.name.split('.').pop().slice(0, 4).toLowerCase() : 'tệp')}</div>
            <div class="file-meta">
                <div class="file-name">${esc(file.name)}</div>
                <div class="file-size">${formatBytes(file.size)}</div>
            </div>
            <button class="remove" type="button" onclick="removeSelectedFile(${index})">Xóa</button>
        `;
        fileList.appendChild(row);
    });

    if (selectedFiles.length > 0) {
        btnEncrypt.disabled = false;
        btnEncrypt.textContent = `Mã hóa và gửi (${selectedFiles.length} tệp, ${formatBytes(totalSize)})`;
    } else {
        btnEncrypt.disabled = true;
        btnEncrypt.textContent = 'Mã hóa và gửi';
    }
}

function removeSelectedFile(index) {
    selectedFiles.splice(index, 1);
    renderFileList();
}

function clearSelectedFiles() {
    selectedFiles = [];
    renderFileList();
    
    // Ẩn và làm sạch khung kết quả tải lên trước đó
    const uploadResult = document.getElementById('uploadResult');
    if (uploadResult) {
        uploadResult.classList.add('hidden');
        uploadResult.innerHTML = '';
    }
    
    const fileInput = document.getElementById('fileInput');
    if (fileInput) fileInput.value = '';
}

// Xóa lựa chọn form Nhận tệp
function clearReceiveInputs() {
    const fileIdInput = document.getElementById('fileIdInput');
    const keyInput = document.getElementById('keyInput');
    const downloadResult = document.getElementById('downloadResult');

    if (fileIdInput) fileIdInput.value = '';
    if (keyInput) keyInput.value = '';
    
    if (downloadResult) {
        downloadResult.classList.add('hidden');
        downloadResult.innerHTML = '';
    }

    showToast('🗑️ Đã xóa thông tin nhận tệp!');
}

// Helpers Convert ArrayBuffer
function bufferToHex(buffer) {
    return Array.from(new Uint8Array(buffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

function hexToBuffer(hexString) {
    const cleanHex = hexString.replace(/[^0-9a-fA-F]/g, '');
    const bytes = new Uint8Array(Math.ceil(cleanHex.length / 2));
    for (let i = 0; i < bytes.length; i++) {
        bytes[i] = parseInt(cleanHex.substr(i * 2, 2), 16);
    }
    return bytes;
}

// Hàm đoán MIME type cho tệp
function getMimeType(fileName) {
    const ext = fileName.split('.').pop().toLowerCase();
    const mimeMap = {
        'jpg': 'image/jpeg',
        'jpeg': 'image/jpeg',
        'png': 'image/png',
        'gif': 'image/gif',
        'webp': 'image/webp',
        'mp4': 'video/mp4',
        'webm': 'video/webm',
        'mp3': 'audio/mpeg',
        'pdf': 'application/pdf',
        'txt': 'text/plain'
    };
    return mimeMap[ext] || 'application/octet-stream';
}

// 1. Mã hóa và Tải tệp lên
async function encryptAndUpload() {
    const resultBox = document.getElementById('uploadResult');
    const btnEncrypt = document.getElementById('btnEncrypt');

    if (!selectedFiles || selectedFiles.length === 0) {
        showModal('Thông báo', 'Vui lòng chọn ít nhất 1 tệp tin trước khi gửi!');
        return;
    }

    let totalSize = selectedFiles.reduce((acc, f) => acc + f.size, 0);
    const totalMB = totalSize / (1024 * 1024);
    if (totalMB > MAX_FILE_SIZE_MB) {
        showModal('Quá dung lượng', `Tổng dung lượng tệp (${totalMB.toFixed(1)}MB) vượt quá giới hạn (${MAX_FILE_SIZE_MB}MB).`);
        return;
    }

    try {
        btnEncrypt.disabled = true;
        btnEncrypt.innerHTML = '<span>Đang mã hóa & nén tệp...</span>';
        resultBox.classList.add('hidden');

        let fileBuffer;
        let fileName;

        if (selectedFiles.length > 1) {
            const zip = new JSZip();
            selectedFiles.forEach(f => zip.file(f.name, f));
            fileBuffer = await zip.generateAsync({ type: 'arraybuffer' });
            fileName = `Archive_${Date.now()}.zip`;
        } else {
            const singleFile = selectedFiles[0];
            fileBuffer = await singleFile.arrayBuffer();
            fileName = singleFile.name;
        }

        const cryptoKey = await window.crypto.subtle.generateKey(
            { name: 'AES-GCM', length: 256 },
            true,
            ['encrypt', 'decrypt']
        );

        const iv = window.crypto.getRandomValues(new Uint8Array(12));
        const encryptedData = await window.crypto.subtle.encrypt(
            { name: 'AES-GCM', iv: iv },
            cryptoKey,
            fileBuffer
        );

        const exportedKey = await window.crypto.subtle.exportKey('raw', cryptoKey);
        const secretKeyHex = bufferToHex(exportedKey);

        const encoder = new TextEncoder();
        const nameBytes = encoder.encode(fileName);
        const nameLen = nameBytes.length;

        const payload = new Uint8Array(1 + nameLen + 12 + encryptedData.byteLength);
        payload[0] = nameLen;
        payload.set(nameBytes, 1);
        payload.set(iv, 1 + nameLen);
        payload.set(new Uint8Array(encryptedData), 1 + nameLen + 12);

        btnEncrypt.innerHTML = '<span>Đang tải tệp lên server...</span>';
        const blob = new Blob([payload], { type: 'application/octet-stream' });
        const formData = new FormData();
        formData.append('encryptedFile', blob, 'encrypted.bin');

        const response = await fetch('/api/upload', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            if (response.status === 413) throw new Error('Tệp vượt quá giới hạn dung lượng Server (100MB)');
            throw new Error('Lỗi từ Server khi lưu tệp');
        }

        const data = await response.json();
        const fileId = data.fileId;

        // Lưu Lịch Sử
        saveToUploadHistory(fileId, secretKeyHex, fileName);

        // Render Kết Quả
        resultBox.innerHTML = `
            <div class="slip-head"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 10 17.5 19 7"/></svg> Đã mã hóa và tải lên</div>
            <div class="slip-row">
                <span class="slip-label">Mã tệp</span>
                <div class="slip-line"><code class="chip id">${esc(fileId)}</code><button class="btn-copy" onclick="copyToClipboard('${esc(fileId)}')">Sao chép</button></div>
            </div>
            <div class="slip-row">
                <span class="slip-label">Khóa giải mã</span>
                <div class="slip-line"><code class="chip key">${secretKeyHex}</code><button class="btn-copy" onclick="copyToClipboard('${secretKeyHex}')">Sao chép</button></div>
            </div>
            <div class="slip-foot">
                <span>Gửi cả hai cho người nhận. Khóa không lưu trên máy chủ, mất khóa thì không mở lại được. Tệp tự xóa sau 24 giờ.</span>
                <button class="secondary" onclick="copyBoth('${esc(fileId)}', '${secretKeyHex}')">Sao chép cả hai</button>
            </div>`;
        resultBox.classList.remove('hidden');

    } catch (err) {
        showModal('Tải lên thất bại', err.message || 'Không thể tải tệp lên server!');
    } finally {
        btnEncrypt.disabled = false;
        btnEncrypt.textContent = selectedFiles.length ? `Mã hóa và gửi (${selectedFiles.length} tệp)` : 'Mã hóa và gửi';
    }
}

// 2. Tải về và Giải mã tệp (Hỗ trợ xem trước ảnh)
async function downloadAndDecrypt() {
    const rawFileId = document.getElementById('fileIdInput').value.trim();
    const rawKeyHex = document.getElementById('keyInput').value.trim();
    const resultBox = document.getElementById('downloadResult');
    const btnDecrypt = document.getElementById('btnDecrypt');

    if (!rawFileId || !rawKeyHex) {
        showModal('Thiếu thông tin', 'Vui lòng nhập đầy đủ Mã Tệp và Khóa Giải Mã!');
        return;
    }

    const cleanKeyHex = rawKeyHex.replace(/[^0-9a-fA-F]/g, '');
    if (cleanKeyHex.length !== 64 && cleanKeyHex.length !== 32) {
        showModal('Lỗi khóa giải mã', `Khóa AES phải dài 32 hoặc 64 ký tự Hex.`);
        return;
    }

    try {
        btnDecrypt.disabled = true;
        btnDecrypt.innerHTML = '<span>Đang tải tệp về...</span>';
        resultBox.classList.add('hidden');

        const cleanFileId = encodeURIComponent(rawFileId);
        const response = await fetch(`/api/download/${cleanFileId}`);
        
        if (!response.ok) {
            if (response.status === 404) {
                throw new Error('Mã tệp không tồn tại hoặc đã tự động xóa sau 24h!');
            }
            throw new Error('Không thể kết nối tới server tải tệp!');
        }

        const encryptedBuffer = await response.arrayBuffer();
        const bytes = new Uint8Array(encryptedBuffer);

        const nameLen = bytes[0];
        const nameBytes = bytes.slice(1, 1 + nameLen);
        const fileName = new TextDecoder().decode(nameBytes);
        const iv = bytes.slice(1 + nameLen, 1 + nameLen + 12);
        const ciphertext = bytes.slice(1 + nameLen + 12);

        const rawKey = hexToBuffer(cleanKeyHex);
        const cryptoKey = await window.crypto.subtle.importKey(
            'raw',
            rawKey,
            { name: 'AES-GCM' },
            false,
            ['decrypt']
        );

        btnDecrypt.innerHTML = '<span>Đang giải mã tệp...</span>';
        const decryptedBuffer = await window.crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: iv },
            cryptoKey,
            ciphertext
        );

        const mimeType = getMimeType(fileName);
        const blob = new Blob([decryptedBuffer], { type: mimeType });
        const downloadUrl = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();

        saveToReceiveHistory(rawFileId, cleanKeyHex, fileName);

        const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(fileName.split('.').pop().toLowerCase());
        const previewHtml = isImage ? `<img class="preview" src="${downloadUrl}" alt="${esc(fileName)}" />` : '';
        resultBox.innerHTML = `<div class="slip-head"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 10 17.5 19 7"/></svg> <span>Đã giải mã và tải về: ${esc(fileName)}</span></div>${previewHtml}`;
        resultBox.classList.remove('hidden');

    } catch (err) {
        showModal('Giải mã thất bại', err.message || 'Khóa giải mã không đúng hoặc tệp không còn tồn tại trên server!');
    } finally {
        btnDecrypt.disabled = false;
        btnDecrypt.innerHTML = 'Tải Về & Giải Mã';
    }
}

// --- LỊCH SỬ ĐÃ GỬI ---
function saveToUploadHistory(fileId, key, fileName) {
    let history = JSON.parse(localStorage.getItem('uploadHistory') || '[]');
    history.unshift({
        fileId: fileId,
        key: key,
        fileName: fileName,
        timestamp: Date.now()
    });
    localStorage.setItem('uploadHistory', JSON.stringify(history));
    loadLocalHistory();
}

function renderHistory(containerId, storeKey, emptyMsg, delFn) {
    const box = document.getElementById(containerId);
    if (!box) return;
    const history = JSON.parse(localStorage.getItem(storeKey) || '[]');
    if (!history.length) { box.innerHTML = `<p class="empty">${emptyMsg}</p>`; return; }

    const now = Date.now();
    const rows = history.map((item, i) => {
        const expired = item.timestamp && (now - item.timestamp > EXPIRE_MS);
        const d = typeof item.timestamp === 'number' ? new Date(item.timestamp) : null;
        const when = d ? d.toLocaleDateString('vi-VN') + ' ' + d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : 'N/A';
        const id = esc(item.fileId || ''), k = esc(item.key || '');
        return `<tr class="${expired ? 'expired' : ''}">
            <td><button class="chip id" onclick="copyToClipboard('${id}')" title="Sao chép mã tệp">${id.slice(0, 8)}…</button></td>
            <td><button class="chip key" onclick="copyToClipboard('${k}')" title="Sao chép khóa giải mã">${k.slice(0, 8)}…</button></td>
            <td class="when">${when}</td>
            <td><span class="st ${expired ? 'off' : 'on'}">${expired ? 'Hết hạn' : 'Còn hạn'}</span></td>
            <td class="del"><button class="btn-delete-item" onclick="${delFn}(${i})" title="Xóa dòng này" aria-label="Xóa dòng này"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3"/></svg></button></td>
        </tr>`;
    }).join('');

    box.innerHTML = `<table><thead><tr><th>Mã tệp</th><th>Khóa giải mã</th><th>Thời gian</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
}

function loadLocalHistory() { renderHistory('historyTableContainer', 'uploadHistory', 'Bạn chưa gửi tệp nào trên thiết bị này.', 'deleteUploadHistoryItem'); }
function loadReceiveHistory() { renderHistory('receiveHistoryTableContainer', 'receiveHistory', 'Bạn chưa nhận tệp nào trên thiết bị này.', 'deleteReceiveHistoryItem'); }

function deleteUploadHistoryItem(index) {
    showModal(
        'Xác nhận xóa',
        'Bạn có chắc chắn muốn xóa dòng lịch sử này khỏi máy tính không?',
        true,
        () => {
            let history = JSON.parse(localStorage.getItem('uploadHistory') || '[]');
            history.splice(index, 1);
            localStorage.setItem('uploadHistory', JSON.stringify(history));
            loadLocalHistory();
            showToast('🗑️ Đã xóa dòng lịch sử!');
        }
    );
}

// --- LỊCH SỬ ĐÃ NHẬN ---
function saveToReceiveHistory(fileId, key, fileName) {
    let history = JSON.parse(localStorage.getItem('receiveHistory') || '[]');
    history.unshift({
        fileId: fileId,
        key: key,
        fileName: fileName,
        timestamp: Date.now()
    });
    localStorage.setItem('receiveHistory', JSON.stringify(history));
    loadReceiveHistory();
}

function deleteReceiveHistoryItem(index) {
    showModal(
        'Xác nhận xóa',
        'Bạn có chắc chắn muốn xóa dòng lịch sử này khỏi máy tính không?',
        true,
        () => {
            let history = JSON.parse(localStorage.getItem('receiveHistory') || '[]');
            history.splice(index, 1);
            localStorage.setItem('receiveHistory', JSON.stringify(history));
            loadReceiveHistory();
            showToast('🗑️ Đã xóa dòng lịch sử!');
        }
    );
}

function refreshHistory(type, btnElement) {
    const titleName = type === 'upload' ? 'Lịch sử đã gửi' : 'Lịch sử đã nhận';

    showModal(
        'Xác nhận Làm mới',
        `Bạn có chắc chắn muốn làm mới và XÓA TOÀN BỘ danh sách trong "${titleName}" trên trình duyệt này không?`,
        true,
        () => {
            if (type === 'upload') {
                localStorage.removeItem('uploadHistory');
                loadLocalHistory();
            } else {
                localStorage.removeItem('receiveHistory');
                loadReceiveHistory();
            }
            showToast('🔄 Đã xóa toàn bộ lịch sử thành công!');
        }
    );
}
