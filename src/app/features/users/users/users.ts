import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/auth/auth.service';
import { UsersService } from '../../../core/services/users';
import { UpdateUserPayload, User, UserRole } from '../../../core/models/user.model';
import { ROLE_LABELS } from '../../../core/models/labels';

@Component({
  selector: 'app-users',
  imports: [DatePipe, ReactiveFormsModule],
  templateUrl: './users.html',
  styleUrl: './users.scss',
})
export class Users implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly usersService = inject(UsersService);
  private readonly fb = inject(FormBuilder);

  readonly loading = signal(true);
  readonly error = signal(false);
  readonly users = signal<User[]>([]);

  readonly panelOpen = signal(false);
  readonly editing = signal<User | null>(null); // null = creando uno nuevo
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);
  readonly message = signal<string | null>(null);

  readonly roles = Object.keys(ROLE_LABELS) as UserRole[];
  readonly roleLabels = ROLE_LABELS;

  readonly editingSelf = computed(() => {
    const user = this.editing();
    return !!user && user.id === this.auth.user()?.id;
  });

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    role: ['editor' as UserRole, Validators.required],
    active: [true],
  });

  ngOnInit(): void {
    this.usersService.findAll().subscribe({
      next: (users) => {
        this.users.set(users);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        console.error(err);
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  isMe(user: User): boolean {
    return user.id === this.auth.user()?.id;
  }

  isInvalid(name: string): boolean {
    const control = this.form.get(name);
    return !!control && control.invalid && control.touched;
  }

  openCreate(): void {
    this.editing.set(null);
    this.form.enable();
    this.form.controls.password.setValidators([Validators.required, Validators.minLength(8)]);
    this.form.controls.password.updateValueAndValidity();
    this.form.reset({ email: '', password: '', role: 'editor', active: true });
    this.openPanel();
  }

  openEdit(user: User): void {
    this.editing.set(user);
    this.form.enable();

    const { email, password, role, active } = this.form.controls;

    // En edición la contraseña es opcional: vacía = no se cambia
    password.setValidators([Validators.minLength(8)]);
    password.updateValueAndValidity();

    this.form.reset({ email: user.email, password: '', role: user.role, active: user.active });

    email.disable();
    if (this.isMe(user)) {
      role.disable();
      active.disable();
    }

    this.openPanel();
  }

  close(): void {
    this.panelOpen.set(false);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const editing = this.editing();

    this.saving.set(true);
    this.formError.set(null);

    if (!editing) {
      this.usersService
        .create({ email: value.email.trim(), password: value.password, role: value.role })
        .subscribe({
          next: (created) => {
            this.users.update((list) => [created, ...list]);
            this.finish('Usuario creado.');
          },
          error: (err: unknown) => this.onError(err),
        });
      return;
    }

    // Enviamos solo lo que cambió
    const changes: UpdateUserPayload = {};
    if (value.role !== editing.role) changes.role = value.role;
    if (value.active !== editing.active) changes.active = value.active;
    if (value.password) changes.password = value.password;

    if (Object.keys(changes).length === 0) {
      this.saving.set(false);
      this.close();
      return;
    }

    this.usersService.update(editing.id, changes).subscribe({
      next: (updated) => {
        this.users.update((list) => list.map((user) => (user.id === updated.id ? updated : user)));
        this.finish('Cambios guardados.');
      },
      error: (err: unknown) => this.onError(err),
    });
  }

  private openPanel(): void {
    this.formError.set(null);
    this.message.set(null);
    this.panelOpen.set(true);
  }

  private finish(message: string): void {
    this.saving.set(false);
    this.message.set(message);
    this.close();
  }

  private onError(err: unknown): void {
    console.error(err);
    this.saving.set(false);

    let text = 'No se pudo guardar.';
    if (err instanceof HttpErrorResponse) {
      const message = (err.error as { message?: string | string[] } | null)?.message;
      if (Array.isArray(message)) text = `${text} ${message.join(' · ')}`;
      else if (typeof message === 'string') text = message;
    }
    this.formError.set(text);
  }
}