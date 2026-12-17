import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express from 'express';
import type {NextFunction, Request, Response} from 'express';
import multer from 'multer';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral fallback secret for transfer bundle encryption (never written to client)
const TRANSFER_SECRET =
  process.env.TRANSFER_SECRET || crypto.randomBytes(32).toString('hex');

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

const ALLOWED_SCAN_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB max
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_SCAN_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          'Format file tidak didukung. Gunakan foto (JPG, PNG, WEBP, HEIC) atau PDF.'
        )
      );
    }
  },
});

// Simple sliding-window rate limiter per IP
interface RateBucket {
  count: number;
  resetAt: number;
}
const rateBuckets = new Map<string, RateBucket>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, {count: 1, resetAt: now + windowMs});
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({
        error: 'Terlalu banyak permintaan. Coba lagi beberapa saat.',
      });
      return;
    }
    bucket.count += 1;
    next();
  };
}

// Encrypted one-time device transfer store
interface TransferBundle {
  encrypted: string;
  iv: string;
  authTag: string;
  salt: string;
  expiresAt: number;
  used: boolean;
  failedAttempts: number;
}
const transferStore = new Map<string, TransferBundle>();
const TRANSFER_TTL_MS = 10 * 60 * 1000; // 10 minutes
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateTransferCode(): string {
  let raw = '';
  for (let i = 0; i < 8; i += 1) {
    raw += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return `CM-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

function hashCodeKey(code: string): string {
  return crypto
    .createHmac('sha256', TRANSFER_SECRET)
    .update(code.trim().toUpperCase())
    .digest('hex');
}

function encryptTransferData(code: string, jsonString: string): TransferBundle {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(`${code}:${TRANSFER_SECRET}`, salt, 32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(jsonString, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  const authTag = cipher.getAuthTag();
  return {
    encrypted,
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    salt: salt.toString('base64'),
    expiresAt: Date.now() + TRANSFER_TTL_MS,
    used: false,
    failedAttempts: 0,
  };
}

function decryptTransferData(code: string, bundle: TransferBundle): string {
  const salt = Buffer.from(bundle.salt, 'base64');
  const iv = Buffer.from(bundle.iv, 'base64');
  const authTag = Buffer.from(bundle.authTag, 'base64');
  const key = crypto.scryptSync(`${code}:${TRANSFER_SECRET}`, salt, 32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(bundle.encrypted, 'base64', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

// Ephemeral cached schedule documents so Step 2 avoids re-uploading multi-MB files
interface TeacherLegendItem {
  code: string;
  teacher: string;
  subject: string;
}

interface CachedScanDoc {
  base64Data: string;
  mimeType: string;
  legend: TeacherLegendItem[];
  dayTimeGuide: string;
  classOrder: string[];
  expiresAt: number;
}
const scanDocCache = new Map<string, CachedScanDoc>();
const SCAN_DOC_TTL_MS = 15 * 60 * 1000; // 15 minutes

function cacheScanDocument(doc: Omit<CachedScanDoc, 'expiresAt'>): string {
  const now = Date.now();
  if (scanDocCache.size >= 30) {
    let oldestKey: string | null = null;
    let oldestExp = Infinity;
    for (const [k, v] of scanDocCache.entries()) {
      if (v.expiresAt < oldestExp) {
        oldestExp = v.expiresAt;
        oldestKey = k;
      }
    }
    if (oldestKey) scanDocCache.delete(oldestKey);
  }
  const token = `doc_${crypto.randomBytes(12).toString('hex')}`;
  scanDocCache.set(token, {
    ...doc,
    expiresAt: now + SCAN_DOC_TTL_MS,
  });
  return token;
}

// Periodic cleanup of expired transfer bundles & cached scan documents
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of transferStore.entries()) {
    if (now > v.expiresAt || v.used) {
      transferStore.delete(k);
    }
  }
  for (const [k, v] of scanDocCache.entries()) {
    if (now > v.expiresAt) {
      scanDocCache.delete(k);
    }
  }
}, 60_000).unref();

const VALID_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;
type ValidDay = (typeof VALID_DAYS)[number];

function normalizeDay(dayRaw: string): ValidDay {
  const clean = (dayRaw || '').trim().toLowerCase();
  if (clean.includes('senin') || clean.includes('mon')) return 'Senin';
  if (clean.includes('selasa') || clean.includes('tue')) return 'Selasa';
  if (clean.includes('rabu') || clean.includes('wed')) return 'Rabu';
  if (clean.includes('kamis') || clean.includes('thu')) return 'Kamis';
  if (clean.includes('jumat') || clean.includes("jum'at") || clean.includes('fri'))
    return 'Jumat';
  if (clean.includes('sabtu') || clean.includes('sat')) return 'Sabtu';
  return 'Senin';
}

function normalizeTime(timeRaw: string, fallback: string): string {
  const match = (timeRaw || '').match(/(\d{1,2})[:.](\d{2})/);
  if (!match) return fallback;
  const h = Math.min(23, Math.max(0, Number(match[1])));
  const m = Math.min(59, Math.max(0, Number(match[2])));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

interface RawExtractedItem {
  day?: string;
  startTime?: string;
  endTime?: string;
  code?: string;
  subjectName?: string;
  teacher?: string;
  room?: string;
  notes?: string;
  isBreak?: boolean;
  isSpecialEvent?: boolean;
  confidence?: string;
  needsReview?: boolean;
  reviewReason?: string;
}

function detectConflicts(
  items: Array<{day: ValidDay; startTime: string; endTime: string; subjectName: string}>
) {
  const conflicts: Array<{day: ValidDay; message: string; indices: number[]}> = [];
  for (const day of VALID_DAYS) {
    const dayItems = items
      .map((item, index) => ({item, index}))
      .filter((entry) => entry.item.day === day)
      .sort(
        (a, b) =>
          timeToMinutes(a.item.startTime) - timeToMinutes(b.item.startTime)
      );

    for (let i = 0; i < dayItems.length - 1; i += 1) {
      const curr = dayItems[i];
      const next = dayItems[i + 1];
      const currEnd = timeToMinutes(curr.item.endTime);
      const nextStart = timeToMinutes(next.item.startTime);
      if (currEnd > nextStart) {
        conflicts.push({
          day,
          message: `${day}: "${curr.item.subjectName}" (${curr.item.startTime}-${curr.item.endTime}) bertumpuk dengan "${next.item.subjectName}" (${next.item.startTime}-${next.item.endTime})`,
          indices: [curr.index, next.index],
        });
      }
    }
  }
  return conflicts;
}

function enrichScheduleItemWithLegend(
  raw: RawExtractedItem,
  legendMap: Map<string, TeacherLegendItem>,
  idx: number,
  rIdx: number
) {
  const rawCode = String(raw.code || '').trim().toUpperCase();
  let subjectName = String(raw.subjectName || '').trim();
  let teacher = String(raw.teacher || '').trim();
  let notes = String(raw.notes || '').trim();
  let isBreak = Boolean(raw.isBreak);
  let isSpecialEvent = Boolean(raw.isSpecialEvent);
  const confRaw = String(raw.confidence || 'high').toLowerCase();
  let confidence: 'high' | 'medium' | 'low' =
    confRaw === 'medium' || confRaw === 'low' ? confRaw : 'high';
  let needsReview = Boolean(raw.needsReview) || confidence === 'low';
  let reviewReason = raw.reviewReason
    ? String(raw.reviewReason).trim().slice(0, 240)
    : undefined;

  const subjectKey = subjectName.toUpperCase();
  const teacherKey = teacher.toUpperCase();
  const matchedByCode = rawCode ? legendMap.get(rawCode) : undefined;
  const matchedBySubject = legendMap.get(subjectKey);
  const matchedByTeacher = legendMap.get(teacherKey);
  const matched = matchedByCode || matchedBySubject || matchedByTeacher;

  if (matched) {
    if ((!subjectName || matchedByCode || matchedBySubject) && matched.subject) {
      subjectName = matched.subject;
    }
    if ((!teacher || matchedByCode || matchedByTeacher) && matched.teacher) {
      teacher = matched.teacher;
    }
    if (!notes.toUpperCase().includes(matched.code)) {
      notes = notes ? `${notes} · Kode: ${matched.code}` : `Kode: ${matched.code}`;
    }
    // Clear false low-confidence flags if the code was resolved cleanly from legend
    if (
      needsReview &&
      reviewReason &&
      /kode|singkatan|guru/i.test(reviewReason)
    ) {
      needsReview = false;
      reviewReason = undefined;
      if (confidence === 'low') confidence = 'medium';
    }
  } else if (rawCode && rawCode !== '-' && !notes.toUpperCase().includes(rawCode)) {
    notes = notes ? `${notes} · Kode: ${rawCode}` : `Kode: ${rawCode}`;
  }

  if (!subjectName && rawCode) {
    subjectName = rawCode;
  }

  const lowerSubj = subjectName.toLowerCase();
  if (/\bistirahat\b|\bishoma\b/.test(lowerSubj)) {
    isBreak = true;
    isSpecialEvent = false;
  } else if (
    /\b(sholat\s+jum|sholat\s+asar|sholat\s+ashar|sholat\s+dhuha|upacara|apel|pramuka|pembinaan\s+karakter|literasi)\b/.test(
      lowerSubj
    )
  ) {
    isSpecialEvent = true;
    isBreak = false;
  }

  return {
    tempId: `scan_${Date.now()}_${rIdx}_${idx}`,
    day: normalizeDay(String(raw.day || 'Senin')),
    startTime: normalizeTime(String(raw.startTime || ''), '07:00'),
    endTime: normalizeTime(String(raw.endTime || ''), '07:45'),
    subjectName: subjectName.slice(0, 140),
    teacher: teacher.slice(0, 140),
    room: String(raw.room || '').trim().slice(0, 64),
    notes: notes.slice(0, 500),
    isBreak,
    isSpecialEvent,
    confidence,
    needsReview,
    reviewReason,
  };
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;
  async function worker() {
    while (nextIdx < items.length) {
      const idx = nextIdx;
      nextIdx += 1;
      results[idx] = await fn(items[idx], idx);
    }
  }
  const workers = Array.from(
    {length: Math.min(limit, items.length)},
    () => worker()
  );
  await Promise.all(workers);
  return results;
}

function getErrStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const rec = err as {status?: number; statusCode?: number};
  return typeof rec.status === 'number'
    ? rec.status
    : typeof rec.statusCode === 'number'
      ? rec.statusCode
      : undefined;
}

function isQuotaOrRateLimitError(err: unknown): boolean {
  const status = getErrStatus(err);
  if (status === 429) return true;
  const msg = err instanceof Error ? err.message : String(err || '');
  return /429|too_many_requests|resource_exhausted|rate limit|quota/i.test(msg);
}

type ThinkingLevel = 'low' | 'medium' | 'high';

interface NonStreamingInteractionParams {
  input: Parameters<typeof ai.interactions.create>[0]['input'];
  system_instruction?: string;
  generation_config?: {thinking_level?: ThinkingLevel; seed?: number};
  response_format?: {
    type: 'text';
    mime_type: 'application/json';
    schema?: Record<string, unknown>;
  };
  store?: boolean;
}

async function createInteractionWithFallback(
  params: NonStreamingInteractionParams,
  fallbackThinkingLevel: ThinkingLevel = 'medium'
) {
  try {
    return await ai.interactions.create({
      ...params,
      stream: false,
      model: 'gemini-4-hydrogen',
    });
  } catch (err) {
    const status = getErrStatus(err);
    if (isQuotaOrRateLimitError(err) || status === 503 || status === 500) {
      console.warn(
        `Primary model gemini-4-hydrogen unavailable (${status ?? 'error'}), falling back to gemini-3.5-flash-lite`
      );
      return await ai.interactions.create({
        ...params,
        stream: false,
        model: 'gemini-3.5-flash-lite',
        generation_config: {
          ...params.generation_config,
          thinking_level: fallbackThinkingLevel,
        },
      });
    }
    throw err;
  }
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.use(express.json({limit: '12mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'ClassMate',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
      timestamp: Date.now(),
    });
  });

  // AI Step 1: Fast detection of classes, teacher/subject code legend, and bell time guide
  app.post(
    '/api/ai/detect-classes',
    rateLimit(25, 60_000),
    (req, res, next) => {
      upload.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({
            error:
              err instanceof Error
                ? err.message
                : 'Gagal mengunggah dokumen jadwal.',
          });
          return;
        }
        next();
      });
    },
    async (req: Request, res: Response) => {
      try {
        if (!process.env.GEMINI_API_KEY) {
          res.status(503).json({
            error:
              'Layanan AI belum dikonfigurasi pada server. Pastikan GEMINI_API_KEY tersedia.',
          });
          return;
        }

        const file = req.file;
        if (!file) {
          res.status(400).json({
            error: 'Unggah foto atau file PDF jadwal sekolah terlebih dahulu.',
          });
          return;
        }

        const base64Data = file.buffer.toString('base64');
        const inputType =
          file.mimetype === 'application/pdf' ? 'document' : 'image';

        const promptText = [
          'Analisis dokumen jadwal pelajaran sekolah (foto/PDF) ini secara cepat dan presisi.',
          'Ekstrak 3 hal:',
          '1. detectedClasses: Daftar NAMA KELAS unik yang benar-benar tertera di header/kolom jadwal (misalnya X.1, X.2, XII IPA 2, 7A, Grade 10, Kelas Reguler A).',
          '   - JANGAN menduplikasi kelas yang sama jika muncul lagi di tabel Wali Kelas dengan gaya berbeda (misal kolom jadwal "X.1" dan Wali Kelas "X - 1" -> ambil format utama kolom jadwal "X.1" satu kali saja, dan cantumkan nama wali kelasnya di field note bila tersedia).',
          '   - JANGAN menganggap hari (Senin-Sabtu), jam, ruang, atau nama guru sebagai nama kelas.',
          '2. teacherLegend: Jika ada tabel/daftar KODE GURU & MATA PELAJARAN (misal NO | KODE | NAMA GURU | MATA PELAJARAN), ekstrak semua barisnya (code, teacher, subject). Jika kode tidak punya nama guru (misal PK = Pembinaan Karakter, TF = Tahfizh), isi teacher dengan string kosong "".',
          '3. dayTimeGuide: Ringkasan singkat alokasi waktu jam pelajaran per hari, termasuk catatan khusus hari tertentu (misal "Khusus Hari Jum\'at..." di bagian Keterangan), jam istirahat, dan sholat/upacara bila ada.',
        ].join('\n');

        const interaction = await createInteractionWithFallback(
          {
            store: false,
            system_instruction:
              'Extract verified school class names, teacher/subject code legend, and bell time guide into strict JSON. Never invent classes.',
            generation_config: {
              thinking_level: 'low',
            },
            input: [
              {
                type: inputType,
                mime_type: file.mimetype,
                data: base64Data,
              },
              {
                type: 'text',
                text: promptText,
              },
            ],
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  detectedClasses: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        name: {type: 'string'},
                        confidence: {type: 'string'},
                        note: {type: 'string'},
                      },
                      required: ['name', 'confidence'],
                    },
                  },
                  teacherLegend: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        code: {type: 'string'},
                        teacher: {type: 'string'},
                        subject: {type: 'string'},
                      },
                      required: ['code', 'teacher', 'subject'],
                    },
                  },
                  dayTimeGuide: {type: 'string'},
                  unreadableNotes: {
                    type: 'array',
                    items: {type: 'string'},
                  },
                },
                required: [
                  'detectedClasses',
                  'teacherLegend',
                  'dayTimeGuide',
                  'unreadableNotes',
                ],
              },
            },
          },
          'medium'
        );

        const rawJson = interaction.output_text?.trim() || '{}';
        const parsed = JSON.parse(rawJson) as {
          detectedClasses?: Array<{
            name?: string;
            confidence?: string;
            note?: string;
          }>;
          teacherLegend?: Array<{
            code?: string;
            teacher?: string;
            subject?: string;
          }>;
          dayTimeGuide?: string;
          unreadableNotes?: string[];
        };

        const seen = new Set<string>();
        const detectedClasses: Array<{
          name: string;
          confidence: 'high' | 'medium' | 'low';
          note?: string;
        }> = [];

        for (const entry of Array.isArray(parsed.detectedClasses)
          ? parsed.detectedClasses
          : []) {
          const cleanName = String(entry?.name || '')
            .trim()
            .replace(/\s+/g, ' ')
            .slice(0, 64);
          if (!cleanName) continue;
          const key = cleanName.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);

          const confRaw = String(entry?.confidence || 'medium').toLowerCase();
          const confidence: 'high' | 'medium' | 'low' =
            confRaw === 'high' || confRaw === 'low' ? confRaw : 'medium';

          detectedClasses.push({
            name: cleanName,
            confidence,
            note: entry?.note ? String(entry.note).trim().slice(0, 160) : undefined,
          });
        }

        const legendSeen = new Set<string>();
        const teacherLegend: TeacherLegendItem[] = [];
        for (const row of Array.isArray(parsed.teacherLegend)
          ? parsed.teacherLegend
          : []) {
          const code = String(row?.code || '').trim().toUpperCase().slice(0, 20);
          const subject = String(row?.subject || '').trim().slice(0, 140);
          const teacher = String(row?.teacher || '').trim().slice(0, 140);
          if (!code || (!subject && !teacher)) continue;
          if (legendSeen.has(code)) continue;
          legendSeen.add(code);
          teacherLegend.push({code, teacher, subject});
        }

        const dayTimeGuide = String(parsed.dayTimeGuide || '').trim().slice(0, 2000);

        const classOrder = detectedClasses.map((c) => c.name);
        const documentToken = cacheScanDocument({
          base64Data,
          mimeType: file.mimetype,
          legend: teacherLegend,
          dayTimeGuide,
          classOrder,
        });

        res.json({
          documentToken,
          detectedClasses: detectedClasses.slice(0, 40),
          teacherLegend: teacherLegend.slice(0, 80),
          unreadableNotes: Array.isArray(parsed.unreadableNotes)
            ? parsed.unreadableNotes.slice(0, 20)
            : [],
        });
      } catch (error) {
        console.error(
          'AI detect-classes error:',
          error instanceof Error ? error.message : 'unknown'
        );
        if (isQuotaOrRateLimitError(error)) {
          res.status(429).json({
            error:
              'Kuota permintaan AI sedang penuh. Coba lagi beberapa saat atau periksa kunci API di Settings > Secrets.',
          });
          return;
        }
        res.status(502).json({
          error:
            'Dokumen tidak dapat dianalisis saat ini. Pastikan foto atau PDF jelas lalu coba kembali.',
        });
      }
    }
  );

  // AI Step 2: Parallel per-class schedule extraction with cached documentToken & legend resolution
  app.post(
    '/api/ai/scan-schedule',
    rateLimit(20, 60_000),
    (req, res, next) => {
      if (req.is('multipart/form-data')) {
        upload.single('file')(req, res, (err) => {
          if (err) {
            res.status(400).json({
              error:
                err instanceof Error
                  ? err.message
                  : 'Gagal mengunggah dokumen jadwal.',
            });
            return;
          }
          next();
        });
      } else {
        next();
      }
    },
    async (req: Request, res: Response) => {
      try {
        if (!process.env.GEMINI_API_KEY) {
          res.status(503).json({
            error:
              'Layanan AI belum dikonfigurasi pada server. Pastikan GEMINI_API_KEY tersedia.',
          });
          return;
        }

        const documentToken = String(req.body?.documentToken || '').trim();
        const cachedDoc = documentToken ? scanDocCache.get(documentToken) : undefined;
        const file = req.file;

        let base64Data = '';
        let mimeType = '';
        if (file) {
          base64Data = file.buffer.toString('base64');
          mimeType = file.mimetype;
        } else if (cachedDoc && Date.now() <= cachedDoc.expiresAt) {
          base64Data = cachedDoc.base64Data;
          mimeType = cachedDoc.mimeType;
        }

        if (!base64Data || !mimeType) {
          res.status(400).json({
            error:
              documentToken && !cachedDoc
                ? 'Sesi dokumen telah kedaluwarsa. Unggah ulang foto atau PDF jadwal.'
                : 'Unggah foto atau file PDF jadwal sekolah terlebih dahulu.',
          });
          return;
        }

        let requestedClasses: string[] = [];
        if (Array.isArray(req.body?.classNames)) {
          requestedClasses = req.body.classNames
            .map((c: unknown) => String(c || '').trim().replace(/\s+/g, ' '))
            .filter((c: string) => c.length > 0 && c.length <= 64);
        } else if (req.body?.classNames) {
          try {
            const parsedList = JSON.parse(String(req.body.classNames));
            if (Array.isArray(parsedList)) {
              requestedClasses = parsedList
                .map((c) => String(c || '').trim().replace(/\s+/g, ' '))
                .filter((c) => c.length > 0 && c.length <= 64);
            }
          } catch {
            // Fall through to single className
          }
        }

        if (requestedClasses.length === 0 && req.body?.className) {
          const single = String(req.body.className).trim().replace(/\s+/g, ' ');
          if (single && single.length <= 64) {
            requestedClasses = [single];
          }
        }

        requestedClasses = Array.from(new Set(requestedClasses)).slice(0, 12);

        if (requestedClasses.length === 0) {
          res.status(400).json({
            error: 'Pilih minimal satu kelas terlebih dahulu sebelum mengekstrak jadwal.',
          });
          return;
        }

        // Merge legend from cache or request payload
        let legendEntries: TeacherLegendItem[] = cachedDoc?.legend || [];
        if (req.body?.teacherLegend) {
          try {
            const rawLegend = Array.isArray(req.body.teacherLegend)
              ? req.body.teacherLegend
              : JSON.parse(String(req.body.teacherLegend));
            if (Array.isArray(rawLegend) && rawLegend.length > 0) {
              legendEntries = rawLegend
                .map((r: Partial<TeacherLegendItem>) => ({
                  code: String(r?.code || '').trim().toUpperCase(),
                  teacher: String(r?.teacher || '').trim(),
                  subject: String(r?.subject || '').trim(),
                }))
                .filter((r: TeacherLegendItem) => r.code.length > 0);
            }
          } catch {
            // Keep cached legend
          }
        }

        const legendMap = new Map<string, TeacherLegendItem>();
        for (const item of legendEntries) {
          legendMap.set(item.code.toUpperCase(), item);
        }

        const legendText =
          legendEntries.length > 0
            ? legendEntries
                .map(
                  (l) =>
                    `${l.code} => Mapel: ${l.subject || '-'} | Guru: ${l.teacher || '-'}`
                )
                .join('\n')
            : '';

        const dayTimeGuide = cachedDoc?.dayTimeGuide || '';
        const classOrder = cachedDoc?.classOrder || [];
        const inputType = mimeType === 'application/pdf' ? 'document' : 'image';

        // Extract each class in parallel (up to 4 concurrent) with compact schema & legend resolution
        const normalizedResults = await mapWithConcurrency(
          requestedClasses,
          4,
          async (targetClass, rIdx) => {
            const colIndex = classOrder.findIndex(
              (c) => c.toLowerCase() === targetClass.toLowerCase()
            );
            const columnPositionGuide =
              classOrder.length > 1 && colIndex >= 0
                ? `POSISI KOLOM KELAS (kiri ke kanan di setiap blok hari): ${classOrder
                    .map((c, i) => `${i + 1}. ${c}`)
                    .join(' | ')}. Kelas target "${targetClass}" berada di KOLOM KE-${colIndex + 1} dari ${classOrder.length} kolom kelas. Hitung kolom dengan teliti dari kiri!`
                : '';

            const promptParts = [
              `Ekstrak seluruh jadwal pelajaran KHUSUS untuk kelas "${targetClass}" (Senin s.d. Sabtu yang tersedia) beserta jam Istirahat & Sholat/kegiatan.`,
              columnPositionGuide,
              dayTimeGuide ? `PANDUAN WAKTU DOKUMEN:\n${dayTimeGuide}` : '',
              legendText ? `LEGENDA KODE:\n${legendText}` : '',
              'Aturan wajib:',
              `1. Fokus HANYA pada kolom/tabel milik kelas "${targetClass}". JANGAN mengambil sel dari kolom kelas di sebelahnya!`,
              '2. Pada tabel induk multi-hari (mis. baris atas SENIN | SELASA | RABU; baris bawah KAMIS | JUM\'AT | SABTU), baca setiap blok hari secara teliti. Ikuti kolom Jam Ke- terpisah & catatan khusus di bagian Keterangan bawah (misal alokasi waktu khusus hari Jum\'at).',
              '3. GABUNGKAN jam pelajaran berurutan pada hari yang sama jika kode/mata pelajarannya sama dan tidak terpotong istirahat (misal Jam 1 06:45-07:45 SI dan Jam 2 07:45-08:30 SI -> 1 item 06:45 s.d. 08:30).',
              '4. Isi field "code" dengan kode sel asli (misal SI, DN, MA, TF, PK, PRA) atau "" jika bukan kode (misal ISTIRAHAT, SHOLAT).',
              '5. Isi "subjectName" dengan nama pelajaran (atau nama kegiatan seperti ISTIRAHAT / SHOLAT JUM\'AT / SHOLAT ASAR). Isi "teacher" hanya jika nama guru tertulis langsung di sel (jika berasal dari kode legenda, biarkan "" karena server mengisinya otomatis).',
              '6. Tandai isBreak: true untuk ISTIRAHAT / ISHOMA. Tandai isSpecialEvent: true untuk SHOLAT JUM\'AT, SHOLAT ASAR, Upacara, Pramuka, Pembinaan Karakter.',
              '7. Format waktu wajib HH:MM (24-jam). Jika ada sel buram/kode tak dikenal, tandai needsReview: true dengan reviewReason singkat.',
            ]
              .filter(Boolean)
              .join('\n');

            const interaction = await createInteractionWithFallback(
              {
                store: false,
                system_instruction:
                  'Extract one target class timetable across all visible days into compact strict JSON. Merge consecutive identical periods on the same day. Count columns carefully from left to right and never mix adjacent class columns.',
                generation_config: {
                  thinking_level: 'low',
                },
                input: [
                  {
                    type: inputType,
                    mime_type: mimeType,
                    data: base64Data,
                  },
                  {
                    type: 'text',
                    text: promptParts,
                  },
                ],
                response_format: {
                  type: 'text',
                  mime_type: 'application/json',
                  schema: {
                    type: 'object',
                    properties: {
                      unreadableNotes: {
                        type: 'array',
                        items: {type: 'string'},
                      },
                      items: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: {
                            day: {type: 'string'},
                            startTime: {type: 'string'},
                            endTime: {type: 'string'},
                            code: {type: 'string'},
                            subjectName: {type: 'string'},
                            teacher: {type: 'string'},
                            room: {type: 'string'},
                            isBreak: {type: 'boolean'},
                            isSpecialEvent: {type: 'boolean'},
                            confidence: {type: 'string'},
                            needsReview: {type: 'boolean'},
                            reviewReason: {type: 'string'},
                          },
                          required: [
                            'day',
                            'startTime',
                            'endTime',
                            'code',
                            'subjectName',
                            'isBreak',
                            'isSpecialEvent',
                            'needsReview',
                          ],
                        },
                      },
                    },
                    required: ['unreadableNotes', 'items'],
                  },
                },
              },
              'high'
            );

            const rawJson = interaction.output_text?.trim() || '{}';
            const parsed = JSON.parse(rawJson) as {
              unreadableNotes?: string[];
              items?: RawExtractedItem[];
            };

            const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
            const normalizedItems = rawItems
              .filter(
                (item) =>
                  item &&
                  (String(item.subjectName || '').trim().length > 0 ||
                    String(item.code || '').trim().length > 0)
              )
              .map((item, idx) =>
                enrichScheduleItemWithLegend(item, legendMap, idx, rIdx)
              );

            return {
              className: targetClass,
              items: normalizedItems,
              unreadableNotes: Array.isArray(parsed.unreadableNotes)
                ? parsed.unreadableNotes.slice(0, 20)
                : [],
              conflicts: detectConflicts(normalizedItems),
            };
          }
        );

        const mergedNotes = Array.from(
          new Set(normalizedResults.flatMap((r) => r.unreadableNotes))
        ).slice(0, 20);
        const firstResult = normalizedResults[0];

        res.json({
          selectedClass: requestedClasses[0],
          detectedClasses: requestedClasses,
          items: firstResult?.items || [],
          unreadableNotes: mergedNotes,
          conflicts: firstResult?.conflicts || [],
          results: normalizedResults,
        });
      } catch (error) {
        console.error(
          'AI scan-schedule error:',
          error instanceof Error ? error.message : 'unknown'
        );
        if (isQuotaOrRateLimitError(error)) {
          res.status(429).json({
            error:
              'Kuota permintaan AI sedang penuh. Coba lagi beberapa saat atau periksa kunci API di Settings > Secrets.',
          });
          return;
        }
        res.status(502).json({
          error:
            'Dokumen tidak dapat diproses oleh AI saat ini. Pastikan foto atau PDF jelas lalu coba kembali.',
        });
      }
    }
  );

  // AI Impor Tugas dari Dokumen (Gemini API - Server Side)
  app.post(
    '/api/ai/import-tasks',
    rateLimit(15, 60_000),
    (req, res, next) => {
      upload.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({
            error:
              err instanceof Error
                ? err.message
                : 'Gagal mengunggah dokumen tugas.',
          });
          return;
        }
        next();
      });
    },
    async (req: Request, res: Response) => {
      try {
        if (!process.env.GEMINI_API_KEY) {
          res.status(503).json({
            error:
              'Layanan AI belum dikonfigurasi pada server. Pastikan GEMINI_API_KEY tersedia.',
          });
          return;
        }

        const file = req.file;
        const rawText = String(req.body?.rawText || '').trim();

        if (!file && !rawText) {
          res.status(400).json({
            error: 'Unggah foto/PDF daftar tugas atau masukkan teks daftar tugas.',
          });
          return;
        }

        const inputBlocks: Array<
          | {type: 'image' | 'document'; mime_type: string; data: string}
          | {type: 'text'; text: string}
        > = [];

        if (file) {
          inputBlocks.push({
            type: file.mimetype === 'application/pdf' ? 'document' : 'image',
            mime_type: file.mimetype,
            data: file.buffer.toString('base64'),
          });
        }

        inputBlocks.push({
          type: 'text',
          text: [
            'Ekstrak seluruh daftar tugas atau PR siswa dari dokumen/teks ini.',
            rawText ? `Teks tambahan:\n${rawText.slice(0, 12000)}` : '',
            'Aturan:',
            '1. Ambil judul tugas yang ringkas dan jelas.',
            '2. Ambil nama mata pelajaran jika tercantum.',
            '3. Ambil deskripsi/instruksi tugas jika ada.',
            '4. Format dueDate dalam YYYY-MM-DD jika tanggal disebutkan (kosongkan jika tidak ada). Format dueTime dalam HH:MM jika waktu disebutkan.',
            '5. Jangan mengarang deadline jika tidak tertera; tandai needsReview: true jika ragu.',
          ]
            .filter(Boolean)
            .join('\n'),
        });

        const interaction = await createInteractionWithFallback(
          {
            store: false,
            system_instruction:
              'Extract student homework tasks into structured JSON accurately without inventing deadlines.',
            input: inputBlocks,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  unreadableNotes: {
                    type: 'array',
                    items: {type: 'string'},
                  },
                  tasks: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        title: {type: 'string'},
                        subjectName: {type: 'string'},
                        description: {type: 'string'},
                        dueDate: {type: 'string'},
                        dueTime: {type: 'string'},
                        confidence: {type: 'string'},
                        needsReview: {type: 'boolean'},
                      },
                      required: ['title', 'confidence', 'needsReview'],
                    },
                  },
                },
                required: ['unreadableNotes', 'tasks'],
              },
            },
          },
          'medium'
        );

        const rawJson = interaction.output_text?.trim() || '{}';
        const parsed = JSON.parse(rawJson) as {
          unreadableNotes?: string[];
          tasks?: Array<{
            title?: string;
            subjectName?: string;
            description?: string;
            dueDate?: string;
            dueTime?: string;
            confidence?: string;
            needsReview?: boolean;
          }>;
        };

        const tasks = (Array.isArray(parsed.tasks) ? parsed.tasks : [])
          .filter((t) => t && String(t.title || '').trim().length > 0)
          .map((t, idx) => {
            const confRaw = String(t.confidence || 'medium').toLowerCase();
            const confidence: 'high' | 'medium' | 'low' =
              confRaw === 'high' || confRaw === 'low' ? confRaw : 'medium';
            const dateMatch = String(t.dueDate || '').match(/^\d{4}-\d{2}-\d{2}$/);
            const timeMatch = String(t.dueTime || '').match(/^\d{2}:\d{2}$/);
            return {
              tempId: `imp_${Date.now()}_${idx}`,
              title: String(t.title || '').trim().slice(0, 200),
              subjectName: String(t.subjectName || '').trim().slice(0, 120),
              description: String(t.description || '').trim().slice(0, 4000),
              dueDate: dateMatch ? dateMatch[0] : '',
              dueTime: timeMatch ? timeMatch[0] : '',
              confidence,
              needsReview: Boolean(t.needsReview) || confidence === 'low',
            };
          });

        res.json({
          tasks,
          unreadableNotes: Array.isArray(parsed.unreadableNotes)
            ? parsed.unreadableNotes.slice(0, 20)
            : [],
        });
      } catch (error) {
        console.error('AI import-tasks error:', error instanceof Error ? error.message : 'unknown');
        if (isQuotaOrRateLimitError(error)) {
          res.status(429).json({
            error:
              'Kuota permintaan AI sedang penuh. Coba lagi beberapa saat atau periksa kunci API di Settings > Secrets.',
          });
          return;
        }
        res.status(502).json({
          error: 'Dokumen tugas gagal dibaca oleh AI. Periksa kejelasan file lalu coba lagi.',
        });
      }
    }
  );

  // Device Transfer: Create one-time encrypted transfer code
  app.post(
    '/api/transfer/create',
    rateLimit(10, 60_000),
    (req: Request, res: Response) => {
      try {
        const {payload} = req.body as {payload?: unknown};
        if (!payload || typeof payload !== 'object') {
          res.status(400).json({error: 'Data transfer tidak valid.'});
          return;
        }
        const serialized = JSON.stringify(payload);
        if (serialized.length > 10 * 1024 * 1024) {
          res.status(413).json({
            error: 'Ukuran data transfer melebihi batas 10 MB.',
          });
          return;
        }

        const code = generateTransferCode();
        const key = hashCodeKey(code);
        const bundle = encryptTransferData(code, serialized);
        transferStore.set(key, bundle);

        res.json({
          code,
          expiresAt: bundle.expiresAt,
        });
      } catch {
        res.status(500).json({
          error: 'Gagal membuat kode transfer perangkat.',
        });
      }
    }
  );

  // Device Transfer: Claim one-time transfer code (single-use, atomically consumed)
  app.post(
    '/api/transfer/claim',
    rateLimit(12, 60_000),
    (req: Request, res: Response) => {
      try {
        const rawCode = String(req.body?.code || '')
          .trim()
          .toUpperCase();
        if (!/^CM-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(rawCode)) {
          res.status(400).json({
            error: 'Format kode transfer tidak valid (contoh: CM-XXXX-XXXX).',
          });
          return;
        }

        const key = hashCodeKey(rawCode);
        const bundle = transferStore.get(key);

        if (!bundle) {
          res.status(404).json({
            error: 'Kode transfer tidak ditemukan, sudah digunakan, atau kadaluarsa.',
          });
          return;
        }

        if (bundle.used || Date.now() > bundle.expiresAt) {
          transferStore.delete(key);
          res.status(410).json({
            error: 'Kode transfer sudah kadaluarsa atau telah digunakan.',
          });
          return;
        }

        try {
          const decrypted = decryptTransferData(rawCode, bundle);
          // Mark used and delete immediately (strict single-use)
          bundle.used = true;
          transferStore.delete(key);
          const parsedPayload = JSON.parse(decrypted);
          res.json({payload: parsedPayload});
        } catch {
          bundle.failedAttempts += 1;
          if (bundle.failedAttempts >= 5) {
            transferStore.delete(key);
          }
          res.status(403).json({
            error: 'Kode transfer tidak valid.',
          });
        }
      } catch {
        res.status(500).json({
          error: 'Gagal memproses klaim kode transfer.',
        });
      }
    }
  );

  if (!IS_PROD) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ClassMate server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ClassMate server:', err);
  process.exit(1);
});
