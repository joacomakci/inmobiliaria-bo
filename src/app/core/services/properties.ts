import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Property, PropertyImage, PropertyPayload } from '../models/property.model';

@Injectable({ providedIn: 'root' })
export class PropertiesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/properties`;

  // '/all' trae todos los estados; la ruta base es la pública (solo disponibles)
  findAll() {
    return this.http.get<Property[]>(`${this.baseUrl}/all`);
  }

  findOne(id: string) {
    return this.http.get<Property>(`${this.baseUrl}/${id}`);
  }

  create(payload: PropertyPayload) {
    return this.http.post<Property>(this.baseUrl, payload);
  }

  update(id: string, payload: Partial<PropertyPayload>) {
    return this.http.patch<Property>(`${this.baseUrl}/${id}`, payload);
  }

  remove(id: string) {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  addImage(id: string, url: string) {
    return this.http.post<PropertyImage>(`${this.baseUrl}/${id}/images`, { url });
  }

  removeImage(id: string, imageId: string) {
    return this.http.delete<void>(`${this.baseUrl}/${id}/images/${imageId}`);
  }

  reorderImage(id: string, imageId: string, order: number) {
    return this.http.patch<PropertyImage>(`${this.baseUrl}/${id}/images/${imageId}/order`, {
      order,
    });
  }
}