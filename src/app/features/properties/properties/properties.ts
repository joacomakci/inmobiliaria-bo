import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { PropertiesService } from '../../../core/services/properties';
import {
  Property,
  PropertyOperation,
  PropertyStatus,
  PropertyType,
} from '../../../core/models/property.model';
import {
  OPERATION_LABELS,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
} from '../../../core/models/labels';

// Minúsculas y sin tildes, para que "belgrano" encuentre "Belgrano" y "Córdoba" a "cordoba"
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

@Component({
  selector: 'app-properties',
  imports: [DecimalPipe, RouterLink],
  templateUrl: './properties.html',
  styleUrl: './properties.scss',
})
export class Properties implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly propertiesService = inject(PropertiesService);

  readonly loading = signal(true);
  readonly error = signal(false);
  readonly properties = signal<Property[]>([]);

  readonly search = signal('');
  readonly operation = signal<PropertyOperation | ''>('');
  readonly type = signal<PropertyType | ''>('');
  readonly status = signal<PropertyStatus | ''>('');

  readonly deletingId = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);

  readonly isAdmin = computed(() => this.auth.user()?.role === 'admin');
  readonly canEdit = computed(() => {
    const role = this.auth.user()?.role;
    return role === 'admin' || role === 'editor';
  });

  readonly operations = Object.keys(OPERATION_LABELS) as PropertyOperation[];
  readonly types = Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[];
  readonly statuses = Object.keys(PROPERTY_STATUS_LABELS) as PropertyStatus[];
  readonly operationLabels = OPERATION_LABELS;
  readonly typeLabels = PROPERTY_TYPE_LABELS;
  readonly statusLabels = PROPERTY_STATUS_LABELS;

  readonly filtered = computed(() => {
    const term = normalize(this.search().trim());

    return this.properties().filter((property) => {
      if (this.operation() && property.operation !== this.operation()) return false;
      if (this.type() && property.type !== this.type()) return false;
      if (this.status() && property.status !== this.status()) return false;
      if (!term) return true;

      const haystack = `${property.title} ${property.address} ${property.neighborhood ?? ''} ${property.city}`;
      return normalize(haystack).includes(term);
    });
  });

  ngOnInit(): void {
    this.propertiesService.findAll().subscribe({
      next: (properties) => {
        this.properties.set(properties);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        console.error(err);
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  onOperation(event: Event): void {
    this.operation.set((event.target as HTMLSelectElement).value as PropertyOperation | '');
  }

  onType(event: Event): void {
    this.type.set((event.target as HTMLSelectElement).value as PropertyType | '');
  }

  onStatus(event: Event): void {
    this.status.set((event.target as HTMLSelectElement).value as PropertyStatus | '');
  }

  remove(property: Property): void {
    if (!confirm(`¿Eliminar "${property.title}"? Esta acción no se puede deshacer.`)) return;

    this.deletingId.set(property.id);
    this.actionError.set(null);

    this.propertiesService.remove(property.id).subscribe({
      next: () => {
        this.properties.update((list) => list.filter((p) => p.id !== property.id));
        this.deletingId.set(null);
      },
      error: (err: unknown) => {
        console.error(err);
        const message =
          err instanceof HttpErrorResponse
            ? (err.error as { message?: unknown } | null)?.message
            : undefined;
        this.actionError.set(
          typeof message === 'string' ? message : 'No se pudo eliminar la propiedad.',
        );
        this.deletingId.set(null);
      },
    });
  }
}