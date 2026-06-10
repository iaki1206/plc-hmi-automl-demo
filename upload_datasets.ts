import fs from 'fs';
import path from 'path';
import axios from 'axios';
import FormData from 'form-data';

const TARGET_DIR = process.argv[2] || "C:\\Users\\iaki\\Documents\\GitHub\\SOLO\\Training_Library_10GB";
const UPLOAD_URL = "http://127.0.0.1:3000/api/ingest/upload"; // Use the internal backend port

async function uploadFile(filePath: string) {
  try {
    const fileName = path.basename(filePath);
    console.log(`Uploading ${fileName}...`);
    
    const form = new FormData();
    form.append('file', fs.createReadStream(filePath));

    // Disable authentication check internally using the proxy context bypass we did
    // No special headers needed since auth is bypassed on dev server right now
    
    const response = await axios.post(UPLOAD_URL, form, {
      headers: {
        ...form.getHeaders()
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity
    });

    console.log(`✅ Success uploading ${fileName}:`, response.data.message);
  } catch (error: any) {
    console.error(`❌ Failed to upload ${filePath}:`, error?.response?.data || error.message);
  }
}

async function main() {
  console.log(`Scanning ${TARGET_DIR} for datasets...`);
  
  if (!fs.existsSync(TARGET_DIR)) {
    console.error(`Directory not found: ${TARGET_DIR}`);
    process.exit(1);
  }

  const dirs = fs.readdirSync(TARGET_DIR, { withFileTypes: true })
    .filter(dirent => dirent.isDirectory())
    .map(dirent => dirent.name);

  for (const dir of dirs) {
    const dirPath = path.join(TARGET_DIR, dir);
    const files = fs.readdirSync(dirPath);
    
    // Process csv or pcap files in the directory
    for (const file of files) {
      if (file.endsWith('.csv') || file.endsWith('.pcap') || file.endsWith('.pcapng')) {
        const filePath = path.join(dirPath, file);
        await uploadFile(filePath);
      }
    }
  }
  
  console.log("Upload script finished.");
}

main().catch(console.error);
