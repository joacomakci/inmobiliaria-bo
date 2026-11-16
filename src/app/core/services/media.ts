import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface UploadedFile {
  url: string;
  originalName: string;
  size: number;
}

@Injectable({ providedIn: 'root' })
export class MediaService {
  private readonly http = inject(HttpClient);

  uploadPropertyImage(file: File) {
    const body = new FormData();
    body.append('file', file);

    return this.http.post<UploadedFile>(`${environment.apiUrl}/media/properties`, body);
  }
}