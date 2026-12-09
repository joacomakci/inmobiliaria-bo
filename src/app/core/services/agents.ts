import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Agent, AgentPayload } from '../models/property.model';

@Injectable({ providedIn: 'root' })
export class AgentsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/agents`;

  findAll() {
    return this.http.get<Agent[]>(this.baseUrl);
  }

  create(payload: AgentPayload) {
    return this.http.post<Agent>(this.baseUrl, payload);
  }

  update(id: string, payload: Partial<AgentPayload>) {
    return this.http.patch<Agent>(`${this.baseUrl}/${id}`, payload);
  }

  remove(id: string) {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}