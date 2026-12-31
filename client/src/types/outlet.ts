export interface Outlet {
  id: string;
  code: string;
  name: string;
  cityZone: string;
  address: string | null;
  managerName: string | null;
  contactInfo: string | null;
  timezone: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface OutletListResponse {
  data: Outlet[];
  pagination: PaginationMeta;
}

export interface OutletResponse {
  data: Outlet;
}

export interface OutletQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  cityZone?: string;
  isActive?: boolean;
}

export interface CreateOutletPayload {
  code: string;
  name: string;
  cityZone: string;
  address?: string | null;
  managerName?: string | null;
  contactInfo?: string | null;
  timezone?: string;
  isActive?: boolean;
}

export type UpdateOutletPayload = Partial<CreateOutletPayload>;
