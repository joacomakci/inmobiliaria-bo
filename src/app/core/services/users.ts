import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { CreateUserPayload, UpdateUserPayload, User } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/users`;

  findAll() {
    return this.http.get<User[]>(this.baseUrl);
  }

  create(payload: CreateUserPayload) {
    return this.http.post<User>(this.baseUrl, payload);
  }

  update(id: string, payload: UpdateUserPayload) {
    return this.http.patch<User>(`${this.baseUrl}/${id}`, payload);
  }
}