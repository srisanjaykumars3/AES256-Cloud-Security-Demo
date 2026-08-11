# AES-256 Cloud File Security Demo

## Project Objective
This project is an academic cybersecurity demonstration showing how files can be securely encrypted within a user's browser before being uploaded to cloud storage. This zero-knowledge approach ensures that the cloud provider (or an attacker compromising the cloud) never gains access to the plaintext data or the encryption keys.

## Technologies Used
- HTML5 & CSS3
- Vanilla JavaScript
- Browser Web Crypto API
- No external libraries or backend servers are used.

## Cryptography Details

### AES-256-GCM
Advanced Encryption Standard (AES) with a 256-bit key is used in Galois/Counter Mode (GCM). GCM provides both data confidentiality and authenticity (authenticated encryption), ensuring that not only is the data unreadable without the key, but any tampering with the ciphertext will be detected during decryption.

### PBKDF2
Password-Based Key Derivation Function 2 (PBKDF2) is used to derive a strong 256-bit cryptographic key from a user's password. It uses HMAC-SHA256 with 100,000 iterations to make brute-forcing the password computationally expensive.

### Salt and IV
- **Salt:** A cryptographically secure 16-byte random salt is generated for each encryption. This ensures that even if two users choose the same password, their derived keys will be completely different.
- **IV (Initialization Vector):** A cryptographically secure 12-byte random IV is generated for each encryption. AES-GCM requires a unique IV for every encryption operation under the same key to remain secure.

## Workflow

### Encryption Workflow
1. User selects a local file.
2. User provides a password.
3. The browser generates a random 16-byte Salt and 12-byte IV.
4. PBKDF2 derives a 256-bit AES key using the password and Salt.
5. The file is encrypted using AES-256-GCM.
6. The Salt, IV, original filename, MIME type, and ciphertext are packaged into a single `.enc` file.
7. The `.enc` file is downloaded (simulating cloud upload).

### Decryption Workflow
1. User selects an encrypted `.enc` file.
2. The browser extracts the Salt, IV, metadata, and ciphertext.
3. User provides the password.
4. PBKDF2 derives the AES key using the provided password and the extracted Salt.
5. The ciphertext is decrypted using AES-256-GCM.
6. If the password is correct and data is intact, the original file is restored and downloaded.
7. If incorrect, the decryption fails safely.

## How to Run
Simply open `index.html` in any modern web browser. No local server is required.

## Security Considerations & Limitations
- **Educational Use:** This is an educational demonstration. In a real production environment, key management, secure password recovery, and handling extremely large files (streaming encryption) would require more complex architecture.
- **Memory Limits:** Because the file is loaded entirely into memory (ArrayBuffer), encrypting very large files (e.g., >500MB) might crash the browser tab. A production system would use the Streams API.
- **Browser Security:** The security of this application relies on the host machine being free of malware that could log keystrokes or read browser memory.

## Future Improvements
- Implement the Web Streams API to support gigabyte-sized files without memory exhaustion.
- Add support for asymmetric encryption (RSA/ECC) to allow sharing encrypted files between different users.
- Connect to an actual cloud storage API (like AWS S3) for real-world upload/download demonstration.
