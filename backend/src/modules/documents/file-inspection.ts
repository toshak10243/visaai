import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
export async function inspectFile(data: Buffer, mime: string): Promise<number> {
  const key = process.env.OCR_SERVICE_KEY;
  if (!key)
    throw new ServiceUnavailableException(
      'Private file inspection is not configured.',
    );
  const form = new FormData();
  form.append(
    'file',
    new Blob([new Uint8Array(data)], { type: mime }),
    'document',
  );
  try {
    const response = await fetch(
      `${process.env.OCR_SERVICE_URL || 'http://127.0.0.1:8000'}/api/v1/documents/inspect`,
      {
        method: 'POST',
        headers: { 'X-Service-Key': key },
        body: form,
        signal: AbortSignal.timeout(15000),
      },
    );
    if (response.status === 422 || response.status === 413)
      throw new BadRequestException(
        'File could not be parsed. Use an unencrypted PDF of 1-5 pages or a valid JPG/PNG.',
      );
    if (!response.ok) throw new Error();
    const result = (await response.json()) as {
      pageCount: number;
      mime: string;
    };
    if (
      result.mime !== mime ||
      !Number.isInteger(result.pageCount) ||
      result.pageCount < 1 ||
      result.pageCount > 5 ||
      (mime !== 'application/pdf' && result.pageCount !== 1)
    )
      throw new Error();
    return result.pageCount;
  } catch (e) {
    if (e instanceof BadRequestException) throw e;
    throw new ServiceUnavailableException(
      'Private file inspection is unavailable. No upload was stored.',
    );
  }
}

// Security parsing only. This endpoint does not invoke OCR or AI extraction.
export async function inspectVaultFile(data: Buffer, mime: string) {
 const key=process.env.OCR_SERVICE_KEY
 if(!key)throw new ServiceUnavailableException('Private structural inspection is not configured')
 const body=new FormData();body.append('file',new Blob([new Uint8Array(data)],{type:mime}),'document')
 const r=await fetch((process.env.OCR_SERVICE_URL||'http://127.0.0.1:8000')+'/api/v1/documents/inspect?mode=vault',{method:'POST',headers:{'X-Service-Key':key},body,signal:AbortSignal.timeout(15000)})
 if(r.status===422 || r.status===413)throw new BadRequestException('File structure was rejected')
 if(!r.ok)throw new ServiceUnavailableException('Private structural inspection unavailable')
 const result=await r.json() as {mime:string;pageCount:number}
 if(result.mime!==mime || !Number.isInteger(result.pageCount) || result.pageCount<1 || result.pageCount>50 || (mime!=='application/pdf'&&result.pageCount!==1))throw new BadRequestException('Invalid structural inspection result')
 return result
}
