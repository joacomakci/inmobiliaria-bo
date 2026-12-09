import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { AgentsService } from '../../../core/services/agents';
import { UsersService } from '../../../core/services/users';
import { Agent, AgentPayload } from '../../../core/models/property.model';
import { User } from '../../../core/models/user.model';

@Component({
  selector: 'app-agents',
  imports: [ReactiveFormsModule],
  templateUrl: './agents.html',
  styleUrl: './agents.scss',
})
export class Agents implements OnInit {
  private readonly agentsService = inject(AgentsService);
  private readonly usersService = inject(UsersService);
  private readonly fb = inject(FormBuilder);

  readonly loading = signal(true);
  readonly error = signal(false);
  readonly agents = signal<Agent[]>([]);
  readonly users = signal<User[]>([]);

  readonly panelOpen = signal(false);
  readonly editing = signal<Agent | null>(null); // null = creando uno nuevo
  readonly saving = signal(false);
  readonly deletingId = signal<string | null>(null);
  readonly formError = signal<string | null>(null);
  readonly message = signal<string | null>(null);

  // Usuarios con rol "agente" que todavía no tienen un agente asociado
  // (más el que ya está vinculado al agente que se está editando)
  readonly availableUsers = computed(() => {
    const linked = new Set(
      this.agents()
        .map((agent) => agent.user?.id)
        .filter((id): id is string => !!id),
    );
    const current = this.editing()?.user?.id;
    return this.users().filter(
      (user) =>
        user.role === 'agente' && user.active && (!linked.has(user.id) || user.id === current),
    );
  });

  readonly form = this.fb.nonNullable.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    photoUrl: [''],
    userId: [''], // '' = sin usuario vinculado
  });

  ngOnInit(): void {
    this.load();
  }

  initials(agent: Agent): string {
    return `${agent.firstName.charAt(0)}${agent.lastName.charAt(0)}`.toUpperCase();
  }

  isInvalid(name: string): boolean {
    const control = this.form.get(name);
    return !!control && control.invalid && control.touched;
  }

  openCreate(): void {
    this.editing.set(null);
    this.form.reset({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      photoUrl: '',
      userId: '',
    });
    this.openPanel();
  }

  openEdit(agent: Agent): void {
    this.editing.set(agent);
    this.form.reset({
      firstName: agent.firstName,
      lastName: agent.lastName,
      email: agent.email,
      phone: agent.phone ?? '',
      photoUrl: agent.photoUrl ?? '',
      userId: agent.user?.id ?? '',
    });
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
    const payload: AgentPayload = {
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
      email: value.email.trim(),
      phone: value.phone.trim() || null,
      photoUrl: value.photoUrl.trim() || null,
      userId: value.userId || null,
    };
    const editing = this.editing();

    this.saving.set(true);
    this.formError.set(null);

    const request = editing
      ? this.agentsService.update(editing.id, payload)
      : this.agentsService.create(payload);

    request.subscribe({
      next: () => {
        // recargamos: el backend devuelve la relación "user" ya resuelta
        this.finish(editing ? 'Cambios guardados.' : 'Agente creado.');
        this.reloadAgents();
      },
      error: (err: unknown) => this.onError(err),
    });
  }

  remove(agent: Agent): void {
    const name = `${agent.firstName} ${agent.lastName}`;
    if (!confirm(`¿Eliminar a ${name}? Esta acción no se puede deshacer.`)) return;

    this.message.set(null);
    this.deletingId.set(agent.id);

    this.agentsService.remove(agent.id).subscribe({
      next: () => {
        this.agents.update((list) => list.filter((item) => item.id !== agent.id));
        this.deletingId.set(null);
        this.message.set('Agente eliminado.');
      },
      error: (err: unknown) => {
        console.error(err);
        this.deletingId.set(null);
        this.message.set(null);
        this.formError.set(this.errorText(err, 'No se pudo eliminar el agente.'));
        // el error se muestra arriba aunque el panel esté cerrado
        this.panelOpen.set(false);
      },
    });
  }

  private load(): void {
    forkJoin({ agents: this.agentsService.findAll(), users: this.usersService.findAll() }).subscribe({
      next: ({ agents, users }) => {
        this.agents.set(agents);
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

  private reloadAgents(): void {
    this.agentsService.findAll().subscribe({
      next: (agents) => this.agents.set(agents),
      error: (err: unknown) => console.error(err),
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
    this.formError.set(this.errorText(err, 'No se pudo guardar.'));
  }

  private errorText(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const message = (err.error as { message?: string | string[] } | null)?.message;
      if (Array.isArray(message)) return `${fallback} ${message.join(' · ')}`;
      if (typeof message === 'string') return message;
    }
    return fallback;
  }
}