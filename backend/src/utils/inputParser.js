const pdfParse = require('pdf-parse');

function cleanText(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function parseUserInput({ file, text }) {
  // 1. Handle uploaded file (.pdf, .txt, .md, .json)
  if (file) {
    if (!file.buffer || file.size === 0) {
      throw new Error('Uploaded file is empty.');
    }

    const ext = (file.originalname || '').toLowerCase();
    const isPdf = file.mimetype === 'application/pdf' || ext.endsWith('.pdf');
    const isText =
      file.mimetype.startsWith('text/') ||
      ext.endsWith('.txt') ||
      ext.endsWith('.md') ||
      ext.endsWith('.json');

    if (isPdf) {
      try {
        const parsed = await pdfParse(file.buffer);
        const cleaned = cleanText(parsed.text);
        if (!cleaned) {
          throw new Error('PDF contains no readable text (it may be a scanned image).');
        }
        return {
          sourceType: 'pdf',
          fileName: file.originalname,
          pageCount: parsed.numpages || 1,
          charCount: cleaned.length,
          cleanedText: cleaned
        };
      } catch (err) {
        throw new Error('Invalid or corrupted PDF file: ' + err.message);
      }
    }

    if (isText) {
      const cleaned = cleanText(file.buffer.toString('utf8'));
      if (!cleaned) {
        throw new Error('Text file contains no readable content.');
      }
      return {
        sourceType: 'text_file',
        fileName: file.originalname,
        charCount: cleaned.length,
        cleanedText: cleaned
      };
    }

    throw new Error('Unsupported file format. Please upload a .pdf or .txt file.');
  }

  // 2. Handle direct text input
  if (text !== undefined) {
    const cleaned = cleanText(String(text));
    if (!cleaned) {
      throw new Error('Input text cannot be empty.');
    }
    return {
      sourceType: 'raw_text',
      charCount: cleaned.length,
      cleanedText: cleaned
    };
  }

  throw new Error('No file or text input provided.');
}

module.exports = { parseUserInput, cleanText };
