import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';

/**
 * Saves an uploaded image safely.
 * On serverless/edge runtimes (Cloudflare Workers / Vercel) where local filesystem writes
 * are unavailable, returns a validated data URL so evidence uploads remain functional
 * without requiring an external storage migration.
 */
async function persistEvidenceImage(
  buffer: Buffer,
  mimeType: string,
  ext: string
): Promise<string> {
  // Try local filesystem write only in local Node.js development
  if (process.env.NODE_ENV !== 'production') {
    try {
      const fs = await import('node:fs');
      const path = await import('node:path');
      const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads', 'evidence');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }
      const cleanFilename = `${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}.${ext}`;
      const filePath = path.join(uploadsDir, cleanFilename);
      fs.writeFileSync(filePath, buffer);
      return `/uploads/evidence/${cleanFilename}`;
    } catch {
      // Fall back to validated inline data URI on read-only / Workers runtimes
    }
  }

  return `data:${mimeType};base64,${buffer.toString('base64')}`;
}

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('need_electro_token')?.value;
    const session = token ? verifyToken(token) : null;

    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized: Authentication required to upload files' },
        { status: 401 }
      );
    }

    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const body = await req.json();
      const { data } = body;

      if (!data || typeof data !== 'string') {
        return NextResponse.json({ error: 'Image data is required' }, { status: 400 });
      }

      if (data.length > 7 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'File size exceeds maximum allowed limit (5MB)' },
          { status: 400 }
        );
      }

      const match = data.match(/^data:(image\/(jpeg|png|webp));base64,(.+)$/);
      if (!match) {
        return NextResponse.json(
          { error: 'Invalid image format. Supported formats: JPEG, PNG, WEBP' },
          { status: 400 }
        );
      }

      const mimeType = match[1];
      const ext = match[2] === 'jpeg' ? 'jpg' : match[2];
      const buffer = Buffer.from(match[3], 'base64');
      const url = await persistEvidenceImage(buffer, mimeType, ext);

      return NextResponse.json({ success: true, url });
    }

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file') as File | null;

      if (!file) {
        return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
      }

      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        return NextResponse.json(
          { error: 'Invalid file type. Only JPEG, PNG, and WEBP images are permitted.' },
          { status: 400 }
        );
      }

      if (file.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: 'File size exceeds 5MB limit.' }, { status: 400 });
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const ext = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp';
      const url = await persistEvidenceImage(buffer, file.type, ext);

      return NextResponse.json({ success: true, url });
    }

    return NextResponse.json({ error: 'Unsupported upload content type' }, { status: 400 });
  } catch (error: any) {
    console.error('File upload error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process file upload' },
      { status: 500 }
    );
  }
}
