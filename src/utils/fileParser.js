import * as XLSX from 'xlsx';

/**
 * Parse CSV or XLSX file and return data as array of objects
 * @param {File} file - The file to parse
 * @returns {Promise<{headers: string[], data: object[]}>}
 */
export async function parseImportFile(file) {
  const fileName = file.name.toLowerCase();
  const validExtensions = ['.csv', '.xlsx', '.xls'];
  const extension = fileName.substring(fileName.lastIndexOf('.'));

  // Validate file extension
  if (!validExtensions.includes(extension)) {
    throw new Error(`Invalid file type. Only CSV and Excel (.xlsx, .xls) files are allowed.`);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        let data;
        let headers;

        if (extension === '.csv') {
          // Parse CSV
          const text = event.target.result;
          const lines = text.split('\n').filter(line => line.trim());
          
          if (lines.length < 2) {
            throw new Error('File is empty or has no data rows');
          }

          headers = parseCSVLine(lines[0]);
          data = [];

          for (let i = 1; i < lines.length; i++) {
            if (!lines[i].trim()) continue;
            const values = parseCSVLine(lines[i]);
            const row = {};
            headers.forEach((header, index) => {
              row[header] = values[index] || '';
            });
            data.push(row);
          }
        } else {
          // Parse XLSX/XLS
          const arrayBuffer = event.target.result;
          const workbook = XLSX.read(arrayBuffer, { type: 'array' });
          
          // Get first sheet
          const sheetName = workbook.SheetNames[0];
          if (!sheetName) {
            throw new Error('Excel file has no sheets');
          }

          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

          if (jsonData.length < 2) {
            throw new Error('File is empty or has no data rows');
          }

          headers = jsonData[0].map(h => String(h).trim());
          data = [];

          for (let i = 1; i < jsonData.length; i++) {
            const rowArray = jsonData[i];
            if (!rowArray || rowArray.length === 0) continue;
            
            const row = {};
            headers.forEach((header, index) => {
              row[header] = rowArray[index] !== undefined ? String(rowArray[index]).trim() : '';
            });
            data.push(row);
          }
        }

        resolve({ headers, data });
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };

    // Read file based on type
    if (extension === '.csv') {
      reader.readAsText(file);
    } else {
      reader.readAsArrayBuffer(file);
    }
  });
}

/**
 * Parse a single CSV line handling quoted values
 */
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim().replace(/^"|"$/g, ''));
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current.trim().replace(/^"|"$/g, ''));
  return result;
}

/**
 * Validate file before import
 */
export function validateImportFile(file) {
  const fileName = file.name.toLowerCase();
  const validExtensions = ['.csv', '.xlsx', '.xls'];
  const extension = fileName.substring(fileName.lastIndexOf('.'));

  if (!validExtensions.includes(extension)) {
    return {
      valid: false,
      error: `Invalid file type "${extension}". Only CSV and Excel (.xlsx, .xls) files are allowed.`
    };
  }

  // Check file size (max 10MB)
  const maxSize = 10 * 1024 * 1024;
  if (file.size > maxSize) {
    return {
      valid: false,
      error: 'File is too large. Maximum size is 10MB.'
    };
  }

  return { valid: true };
}
