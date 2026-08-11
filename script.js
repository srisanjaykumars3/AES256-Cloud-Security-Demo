// AES-256 Cloud File Security Demo Script

// UI Elements
const fileInput = document.getElementById('fileInput');
const fileDropArea = document.getElementById('fileDropArea');
const fileInfo = document.getElementById('fileInfo');
const fileNameDisplay = document.getElementById('fileName');
const fileSizeDisplay = document.getElementById('fileSize');
const fileTypeDisplay = document.getElementById('fileType');
const passwordInput = document.getElementById('passwordInput');
const encryptBtn = document.getElementById('encryptBtn');
const decryptBtn = document.getElementById('decryptBtn');
const statusMessage = document.getElementById('statusMessage');
const dataPacket = document.getElementById('dataPacket');
const cryptoLogs = document.getElementById('cryptoLogs');
const presentationModeBtn = document.getElementById('presentationModeBtn');

// State
let selectedFile = null;

// Constants
const PBKDF2_ITERATIONS = 100000;
const SALT_SIZE = 16;
const IV_SIZE = 12;

// Utility functions
function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

function logCrypto(message) {
    const time = new Date().toLocaleTimeString();
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    entry.innerHTML = `<span class="timestamp">[${time}]</span> ${message}`;
    cryptoLogs.appendChild(entry);
    cryptoLogs.scrollTop = cryptoLogs.scrollHeight;
}

function showStatus(message, isError = false) {
    statusMessage.textContent = message;
    statusMessage.className = 'status-message ' + (isError ? 'error' : 'success');
}

// File handling
fileDropArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    fileDropArea.classList.add('dragover');
});

fileDropArea.addEventListener('dragleave', () => {
    fileDropArea.classList.remove('dragover');
});

fileDropArea.addEventListener('drop', (e) => {
    e.preventDefault();
    fileDropArea.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
        handleFileSelect(e.dataTransfer.files[0]);
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFileSelect(e.target.files[0]);
    }
});

function handleFileSelect(file) {
    selectedFile = file;
    fileNameDisplay.textContent = file.name;
    fileSizeDisplay.textContent = formatBytes(file.size);
    fileTypeDisplay.textContent = file.type || 'unknown/binary';
    fileInfo.classList.remove('hidden');
    statusMessage.style.display = 'none';
    logCrypto(`File selected: ${file.name}`);
}

// Cryptography Functions

/**
 * Derives a 256-bit AES key from a password and salt using PBKDF2
 */
async function deriveKey(password, salt) {
    logCrypto('Starting PBKDF2 key derivation...');
    const encoder = new TextEncoder();
    const keyMaterial = await window.crypto.subtle.importKey(
        'raw',
        encoder.encode(password),
        { name: 'PBKDF2' },
        false,
        ['deriveBits', 'deriveKey']
    );

    const key = await window.crypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: salt,
            iterations: PBKDF2_ITERATIONS,
            hash: 'SHA-256'
        },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
    );
    
    logCrypto(`Derived 256-bit AES key (${PBKDF2_ITERATIONS} iterations)`);
    return key;
}

/**
 * Converts a string to an ArrayBuffer
 */
function str2ab(str) {
    const buf = new ArrayBuffer(str.length);
    const bufView = new Uint8Array(buf);
    for (let i = 0; i < str.length; i++) {
        bufView[i] = str.charCodeAt(i);
    }
    return buf;
}

/**
 * Converts an ArrayBuffer to a string
 */
function ab2str(buf) {
    return String.fromCharCode.apply(null, new Uint8Array(buf));
}

// Encrypt process
encryptBtn.addEventListener('click', async () => {
    if (!selectedFile) {
        showStatus('Please select a file first.', true);
        return;
    }
    const password = passwordInput.value;
    if (!password) {
        showStatus('Please enter a password.', true);
        return;
    }

    try {
        logCrypto('--- ENCRYPTION STARTED ---');
        
        // 1. Read file
        const fileBuffer = await selectedFile.arrayBuffer();
        
        // 2. Generate Random Salt and IV
        const salt = window.crypto.getRandomValues(new Uint8Array(SALT_SIZE));
        const iv = window.crypto.getRandomValues(new Uint8Array(IV_SIZE));
        logCrypto(`Generated random salt (${SALT_SIZE} bytes) and IV (${IV_SIZE} bytes)`);

        // 3. Derive Key
        const key = await deriveKey(password, salt);

        // 4. Encrypt File Content
        logCrypto('Encrypting data with AES-256-GCM...');
        const ciphertextBuffer = await window.crypto.subtle.encrypt(
            { name: 'AES-GCM', iv: iv },
            key,
            fileBuffer
        );
        
        // 5. Package the metadata and ciphertext together
        // Format: [SALT (16)] [IV (12)] [NameLength (2)] [Name] [TypeLength (2)] [Type] [Ciphertext]
        const encoder = new TextEncoder();
        const nameBytes = encoder.encode(selectedFile.name);
        const typeBytes = encoder.encode(selectedFile.type || 'application/octet-stream');
        
        const metadataSize = SALT_SIZE + IV_SIZE + 2 + nameBytes.length + 2 + typeBytes.length;
        const totalSize = metadataSize + ciphertextBuffer.byteLength;
        const finalBuffer = new Uint8Array(totalSize);
        
        let offset = 0;
        finalBuffer.set(salt, offset); offset += SALT_SIZE;
        finalBuffer.set(iv, offset); offset += IV_SIZE;
        
        // Name length (16-bit)
        finalBuffer[offset] = (nameBytes.length >> 8) & 0xff;
        finalBuffer[offset + 1] = nameBytes.length & 0xff;
        offset += 2;
        
        finalBuffer.set(nameBytes, offset); offset += nameBytes.length;
        
        // Type length (16-bit)
        finalBuffer[offset] = (typeBytes.length >> 8) & 0xff;
        finalBuffer[offset + 1] = typeBytes.length & 0xff;
        offset += 2;
        
        finalBuffer.set(typeBytes, offset); offset += typeBytes.length;
        
        // Ciphertext
        finalBuffer.set(new Uint8Array(ciphertextBuffer), offset);
        
        logCrypto('Packaged salt, IV, metadata, and ciphertext.');

        // Trigger simulation animation
        dataPacket.classList.remove('animating-packet');
        void dataPacket.offsetWidth; // trigger reflow
        dataPacket.classList.add('animating-packet');

        setTimeout(() => {
            // Trigger download
            const blob = new Blob([finalBuffer], { type: 'application/octet-stream' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = selectedFile.name + '.enc';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            showStatus(`Encryption successful! Downloaded ${selectedFile.name}.enc`);
            logCrypto('--- ENCRYPTION COMPLETE ---');
        }, 2000); // Wait for animation

    } catch (error) {
        console.error(error);
        showStatus('Encryption failed: ' + error.message, true);
    }
});

// Decrypt process
decryptBtn.addEventListener('click', async () => {
    if (!selectedFile) {
        showStatus('Please select a .enc file first.', true);
        return;
    }
    const password = passwordInput.value;
    if (!password) {
        showStatus('Please enter a password.', true);
        return;
    }

    try {
        logCrypto('--- DECRYPTION STARTED ---');
        
        const fileBuffer = await selectedFile.arrayBuffer();
        const buffer = new Uint8Array(fileBuffer);
        
        let offset = 0;
        
        // Extract Salt
        if (buffer.length < SALT_SIZE + IV_SIZE) throw new Error("File too small or corrupted.");
        const salt = buffer.slice(offset, offset + SALT_SIZE);
        offset += SALT_SIZE;
        
        // Extract IV
        const iv = buffer.slice(offset, offset + IV_SIZE);
        offset += IV_SIZE;
        logCrypto('Extracted Salt and IV from file.');

        // Extract Name
        const nameLen = (buffer[offset] << 8) | buffer[offset + 1];
        offset += 2;
        const nameBytes = buffer.slice(offset, offset + nameLen);
        offset += nameLen;
        
        // Extract Type
        const typeLen = (buffer[offset] << 8) | buffer[offset + 1];
        offset += 2;
        const typeBytes = buffer.slice(offset, offset + typeLen);
        offset += typeLen;
        
        const decoder = new TextDecoder();
        const originalName = decoder.decode(nameBytes);
        const originalType = decoder.decode(typeBytes);
        
        logCrypto(`Extracted metadata: Original file '${originalName}'`);

        // Extract Ciphertext
        const ciphertext = buffer.slice(offset);

        // Derive Key
        const key = await deriveKey(password, salt);

        // Decrypt
        logCrypto('Decrypting data with AES-256-GCM...');
        try {
            const decryptedBuffer = await window.crypto.subtle.decrypt(
                { name: 'AES-GCM', iv: iv },
                key,
                ciphertext
            );
            
            logCrypto('Decryption and authentication successful.');

            // Download restored file
            const blob = new Blob([decryptedBuffer], { type: originalType });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = originalName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            showStatus('Decryption successful! File restored.');
            logCrypto('--- DECRYPTION COMPLETE ---');
            
        } catch (e) {
            logCrypto('Decryption failed! Incorrect password or corrupted file.');
            throw new Error("Decryption failed: incorrect password or corrupted file.");
        }

    } catch (error) {
        console.error(error);
        showStatus(error.message, true);
    }
});

// Presentation Mode Toggle
presentationModeBtn.addEventListener('click', () => {
    document.body.classList.toggle('presentation-mode');
    if (document.body.classList.contains('presentation-mode')) {
        presentationModeBtn.textContent = 'Exit Presentation Mode';
    } else {
        presentationModeBtn.textContent = 'Presentation Mode';
    }
});
