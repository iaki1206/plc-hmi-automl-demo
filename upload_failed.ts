import fs from 'fs';
import path from 'path';
import axios from 'axios';
import FormData from 'form-data';

const FILES_TO_UPLOAD = [
  "C:\\Users\\iaki\\Documents\\GitHub\\SOLO\\Training_Library_10GB\\WADI\\WADI_14days.csv",
  "C:\\Users\\iaki\\Documents\\GitHub\\SOLO\\Training_Library_10GB\\WADI\\WADI_14days_new.csv"
];
const UPLOAD_URL = "http://127.0.0.1:3000/api/ingest/upload"; 

async function uploadFile(filePath: string) {
  try {
    const fileName = path.basename(filePath);
    console.log(`Uploading ${fileName}...`);
    
    const form = new FormData();
    form.append('file', fs.createReadStream(filePath));
    
    const response = await axios.post(UPLOAD_URL, form, {
      headers: { ...form.getHeaders() },
      maxBodyLength: Infinity,
      maxContentLength: Infinity
    });

    console.log(`✅ Success uploading ${fileName}:`, response.data.message);
  } catch (error: any) {
    console.error(`❌ Failed to upload ${filePath}:`, error?.response?.data || error.message);
  }
}

async function main() {
  for (const file of FILES_TO_UPLOAD) {
    if (fs.existsSync(file)) {
      await uploadFile(file);
    } else {
      console.error(`File not found: ${file}`);
    }
  }
  console.log("Upload script finished.");
}

main().catch(console.error);
