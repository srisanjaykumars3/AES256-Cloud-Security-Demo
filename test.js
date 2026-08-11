const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

(async () => {
    console.log('Starting HTTP server...');
    const { exec } = require('child_process');
    const server = exec('npx http-server -p 8000', { cwd: __dirname });
    
    // Give server time to start
    await new Promise(resolve => setTimeout(resolve, 2000));

    const downloadPath = path.join(__dirname, 'downloads');
    if (!fs.existsSync(downloadPath)){
        fs.mkdirSync(downloadPath);
    }

    console.log('Launching browser...');
    const browser = await puppeteer.launch({ headless: 'new' });
    const page = await browser.newPage();
    
    // Set download path
    const client = await page.target().createCDPSession();
    await client.send('Page.setDownloadBehavior', {
        behavior: 'allow',
        downloadPath: downloadPath,
    });

    console.log('Navigating to app...');
    await page.goto(`file:///${__dirname.replace(/\\/g, '/')}/index.html`);
    
    // 1. Check for JS errors
    page.on('console', msg => {
        if (msg.type() === 'error') {
            console.error('Browser JS Error:', msg.text());
        }
    });

    // Create a test file
    const testFilePath = path.join(__dirname, 'test.txt');
    fs.writeFileSync(testFilePath, 'Hello World! This is a test file for encryption.');

    console.log('Uploading file...');
    const fileInput = await page.$('#fileInput');
    await fileInput.uploadFile(testFilePath);

    console.log('Entering password and encrypting...');
    await page.type('#passwordInput', 'testpass123');
    await page.click('#encryptBtn');

    // Wait for download
    await new Promise(resolve => setTimeout(resolve, 4000));
    const encryptedFileName = 'test.txt.enc';
    const encryptedFilePath = path.join(downloadPath, encryptedFileName);
    
    if (fs.existsSync(encryptedFilePath)) {
        console.log('✅ Encryption successful, file downloaded.');
    } else {
        console.log('❌ Encryption failed, file not downloaded.');
    }

    // Now test decryption with correct password
    console.log('Testing decryption with correct password...');
    // reload to reset state
    await page.reload();
    const fileInput2 = await page.$('#fileInput');
    await fileInput2.uploadFile(encryptedFilePath);
    await page.type('#passwordInput', 'testpass123');
    await page.click('#decryptBtn');
    
    // Wait for download
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Decrypted file will be saved as test.txt (might be test (1).txt depending on browser, but we have a clean downloads folder)
    const decryptedFilePath = path.join(downloadPath, 'test.txt');
    if (fs.existsSync(decryptedFilePath)) {
        const decryptedContent = fs.readFileSync(decryptedFilePath, 'utf8');
        if (decryptedContent === 'Hello World! This is a test file for encryption.') {
            console.log('✅ Decryption successful, content matches.');
        } else {
            console.log('❌ Decryption successful, but content mismatch.');
        }
    } else {
        console.log('❌ Decryption failed, file not downloaded.');
    }

    // Now test decryption with wrong password
    console.log('Testing decryption with wrong password...');
    await page.reload();
    const fileInput3 = await page.$('#fileInput');
    await fileInput3.uploadFile(encryptedFilePath);
    await page.type('#passwordInput', 'wrongpass');
    await page.click('#decryptBtn');
    
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Check error message
    const errorMsg = await page.$eval('#statusMessage', el => el.textContent);
    if (errorMsg.includes('failed') || errorMsg.includes('corrupted') || errorMsg.includes('incorrect')) {
        console.log('✅ Wrong password failed safely with message:', errorMsg);
    } else {
        console.log('❌ Wrong password did not show expected error. Message was:', errorMsg);
    }

    await browser.close();
    server.kill();
    process.exit(0);
})();
