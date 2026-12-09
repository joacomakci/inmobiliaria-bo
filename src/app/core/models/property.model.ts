export type PropertyType = 'casa' | 'departamento' | 'terreno' | 'local' | 'oficina';
export type PropertyOperation = 'venta' | 'alquiler';
export type PropertyStatus = 'disponible' | 'reservada' | 'vendida' | 'alquilada';

export interface PropertyImage {
  id: string;
  url: string;
  order: number;
  createdAt?: string;
}

export interface Agent {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  photoUrl?: string | null;
  createdAt?: string;
  // usuario del panel vinculado (si el agente puede iniciar sesión)
  user?: { id: string; email: string; role: 'admin' | 'agente' | 'editor' } | null;
}

// Lo que se envía al crear o editar un agente
export interface AgentPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  photoUrl: string | null;
  userId: string | null;
}

export interface Property {
  id: string;
  title: string;
  slug: string;
  description: string;
  type: PropertyType;
  operation: PropertyOperation;
  price: string; // el backend manda los decimales como string ("150000.00")
  currency: string;
  address: string;
  city: string;
  neighborhood?: string | null;
  areaM2?: number | null;
  rooms?: number | null;
  bathrooms?: number | null;
  status: PropertyStatus;
  featured: boolean;
  agent: Agent;
  images: PropertyImage[];
  createdAt: string;
}

// Lo que se envía al crear o editar (el backend rechaza campos que no conoce)
export interface PropertyPayload {
  title: string;
  description: string;
  type: PropertyType;
  operation: PropertyOperation;
  status: PropertyStatus;
  price: number;
  currency: string;
  address: string;
  city: string;
  neighborhood: string | null;
  areaM2: number | null;
  rooms: number | null;
  bathrooms: number | null;
  featured: boolean;
  agentId: string;
}