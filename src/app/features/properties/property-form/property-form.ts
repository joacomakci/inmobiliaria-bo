import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { concatMap, forkJoin, from, switchMap, toArray } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AgentsService } from '../../../core/services/agents';
import { MediaService } from '../../../core/services/media';
import { PropertiesService } from '../../../core/services/properties';
import {
  Agent,
  Property,
  PropertyImage,
  PropertyOperation,
  PropertyPayload,
  PropertyStatus,
  PropertyType,
} from '../../../core/models/property.model';
import {
  OPERATION_LABELS,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
} from '../../../core/models/labels';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

@Component({
  selector: 'app-property-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './property-form.html',
  styleUrl: './property-form.scss',
})
export class PropertyForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly propertiesService = inject(PropertiesService);
  private readonly agentsService = inject(AgentsService);
  private readonly mediaService = inject(MediaService);

  // Si la URL trae :id estamos editando; si no, estamos creando
  readonly propertyId = this.route.snapshot.paramMap.get('id');
  readonly isEdit = !!this.propertyId;
  readonly justCreated = this.route.snapshot.queryParamMap.has('created');

  readonly loading = signal(this.isEdit);
  readonly loadError = signal(false);
  readonly saving = signal(false);
  readonly message = signal<string | null>(null);
  readonly formError = signal<string | null>(null);

  readonly agents = signal<Agent[]>([]);
  readonly images = signal<PropertyImage[]>([]);
  readonly uploading = signal(false);
  readonly imageBusy = signal(false);
  readonly imageError = signal<string | null>(null);

  readonly operations = Object.keys(OPERATION_LABELS) as PropertyOperation[];
  readonly types = Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[];
  readonly statuses = Object.keys(PROPERTY_STATUS_LABELS) as PropertyStatus[];
  readonly operationLabels = OPERATION_LABELS;
  readonly typeLabels = PROPERTY_TYPE_LABELS;
  readonly statusLabels = PROPERTY_STATUS_LABELS;
  readonly currencies = ['USD', 'ARS'];

  readonly form = this.fb.nonNullable.group({
    title: ['', Validators.required],
    description: ['', Validators.required],
    operation: ['venta' as PropertyOperation, Validators.required],
    type: ['casa' as PropertyType, Validators.required],
    status: ['disponible' as PropertyStatus, Validators.required],
    price: [null as number | null, [Validators.required, Validators.min(1)]],
    currency: ['USD', Validators.required],
    address: ['', Validators.required],
    city: ['', Validators.required],
    neighborhood: [''],
    areaM2: [null as number | null, [Validators.min(0), Validators.pattern(/^\d+$/)]],
    rooms: [null as number | null, [Validators.min(0), Validators.pattern(/^\d+$/)]],
    bathrooms: [null as number | null, [Validators.min(0), Validators.pattern(/^\d+$/)]],
    agentId: ['', Validators.required],
    featured: [false],
  });

  ngOnInit(): void {
    this.agentsService.findAll().subscribe({
      next: (agents) => this.agents.set(agents),
      error: (err: unknown) => console.error(err),
    });

    if (!this.propertyId) return;

    this.propertiesService.findOne(this.propertyId).subscribe({
      next: (property) => {
        this.fillForm(property);
        this.images.set(this.sortImages(property.images));
        this.loading.set(false);
      },
      error: (err: unknown) => {
        console.error(err);
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
  }

  isInvalid(name: string): boolean {
    const control = this.form.get(name);
    return !!control && control.invalid && control.touched;
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.formError.set('Revisá los campos marcados en rojo.');
      return;
    }

    this.formError.set(null);
    this.message.set(null);
    this.saving.set(true);

    const payload = this.buildPayload();

    if (!this.propertyId) {
      this.propertiesService.create(payload).subscribe({
        next: (created) => {
          this.saving.set(false);
          this.router.navigate(['/properties', created.id, 'edit'], {
            queryParams: { created: 1 },
          });
        },
        error: (err: unknown) => this.onSaveError(err),
      });
      return;
    }

    this.propertiesService.update(this.propertyId, payload).subscribe({
      next: () => {
        this.saving.set(false);
        this.message.set('Cambios guardados.');
      },
      error: (err: unknown) => this.onSaveError(err),
    });
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = ''; // permite volver a elegir el mismo archivo

    if (files.length === 0 || !this.propertyId) return;

    const invalid = files.find(
      (file) => !ALLOWED_IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_SIZE,
    );
    if (invalid) {
      this.imageError.set(
        `"${invalid.name}" no es válida: solo JPG, PNG, WEBP o AVIF de hasta 5 MB.`,
      );
      return;
    }

    const id = this.propertyId;
    this.uploading.set(true);
    this.imageError.set(null);

    // Una por una: sube el archivo y recién ahí la asocia a la propiedad
    from(files)
      .pipe(
        concatMap((file) =>
          this.mediaService
            .uploadPropertyImage(file)
            .pipe(
              switchMap((uploaded) =>
                this.propertiesService.addImage(id, `${environment.apiUrl}${uploaded.url}`),
              ),
            ),
        ),
        toArray(),
      )
      .subscribe({
        next: () => {
          this.uploading.set(false);
          this.reloadImages();
        },
        error: (err: unknown) => {
          console.error(err);
          this.uploading.set(false);
          this.imageError.set(this.errorMessage(err, 'No se pudieron subir las imágenes.'));
          this.reloadImages();
        },
      });
  }

  move(index: number, direction: -1 | 1): void {
    const id = this.propertyId;
    const target = index + direction;
    const list = [...this.images()];
    if (!id || target < 0 || target >= list.length) return;

    [list[index], list[target]] = [list[target], list[index]];

    // Guardamos solo las imágenes cuyo "order" ya no coincide con su posición
    const changes = list
      .map((image, position) => ({ image, position }))
      .filter(({ image, position }) => image.order !== position);

    const reordered = list.map((image, position) => ({ ...image, order: position }));

    if (changes.length === 0) {
      this.images.set(reordered);
      return;
    }

    this.imageBusy.set(true);
    this.imageError.set(null);

    forkJoin(
      changes.map(({ image, position }) =>
        this.propertiesService.reorderImage(id, image.id, position),
      ),
    ).subscribe({
      next: () => {
        this.images.set(reordered);
        this.imageBusy.set(false);
      },
      error: (err: unknown) => {
        console.error(err);
        this.imageError.set('No se pudo cambiar el orden.');
        this.imageBusy.set(false);
        this.reloadImages();
      },
    });
  }

  removeImage(image: PropertyImage): void {
    const id = this.propertyId;
    if (!id || !confirm('¿Eliminar esta imagen?')) return;

    this.imageBusy.set(true);
    this.imageError.set(null);

    this.propertiesService.removeImage(id, image.id).subscribe({
      next: () => {
        this.images.update((list) => list.filter((item) => item.id !== image.id));
        this.imageBusy.set(false);
      },
      error: (err: unknown) => {
        console.error(err);
        this.imageError.set('No se pudo eliminar la imagen.');
        this.imageBusy.set(false);
      },
    });
  }

  private reloadImages(): void {
    if (!this.propertyId) return;

    this.propertiesService.findOne(this.propertyId).subscribe({
      next: (property) => this.images.set(this.sortImages(property.images)),
      error: (err: unknown) => console.error(err),
    });
  }

  private sortImages(images: PropertyImage[]): PropertyImage[] {
    return [...images].sort(
      (a, b) => a.order - b.order || (a.createdAt ?? '').localeCompare(b.createdAt ?? ''),
    );
  }

  private fillForm(property: Property): void {
    this.form.patchValue({
      title: property.title,
      description: property.description,
      operation: property.operation,
      type: property.type,
      status: property.status,
      price: Number(property.price),
      currency: property.currency,
      address: property.address,
      city: property.city,
      neighborhood: property.neighborhood ?? '',
      areaM2: property.areaM2 ?? null,
      rooms: property.rooms ?? null,
      bathrooms: property.bathrooms ?? null,
      agentId: property.agent.id,
      featured: property.featured,
    });
  }

  private buildPayload(): PropertyPayload {
    const value = this.form.getRawValue();

    return {
      title: value.title.trim(),
      description: value.description.trim(),
      operation: value.operation,
      type: value.type,
      status: value.status,
      price: Number(value.price),
      currency: value.currency,
      address: value.address.trim(),
      city: value.city.trim(),
      neighborhood: value.neighborhood.trim() || null,
      areaM2: value.areaM2,
      rooms: value.rooms,
      bathrooms: value.bathrooms,
      agentId: value.agentId,
      featured: value.featured,
    };
  }

  private onSaveError(err: unknown): void {
    console.error(err);
    this.saving.set(false);
    this.formError.set(this.errorMessage(err, 'No se pudo guardar.'));
  }

  private errorMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const message = (err.error as { message?: string | string[] } | null)?.message;
      if (Array.isArray(message)) return `${fallback} ${message.join(' · ')}`;
      if (typeof message === 'string') return message;
    }
    return fallback;
  }
}