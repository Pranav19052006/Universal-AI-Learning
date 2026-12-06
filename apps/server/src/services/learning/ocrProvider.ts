import { createWorker } from 'tesseract.js';

export interface OcrResult {
  text: string;
  confidence: number;
}

export interface OcrProvider {
  recognizeImage(buffer: Buffer): Promise<OcrResult>;
}

class TesseractOcrProvider implements OcrProvider {
  async recognizeImage(buffer: Buffer): Promise<OcrResult> {
    const worker = await createWorker('eng');
    try {
      const result = await worker.recognize(buffer);
      return {
        text: (result.data.text ?? '').trim(),
        confidence: result.data.confidence ?? 0,
      };
    } finally {
      await worker.terminate();
    }
  }
}

export const ocrProvider: OcrProvider = new TesseractOcrProvider();
