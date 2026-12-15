import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  AlertSetting,
  AuditLogItem,
  ContractAmendment,
  ContractComment,
  ContractDetail,
  ContractDocument,
  ContractStatus,
  ContractSummary,
  ContractType,
  DashboardStatistics,
  DocumentType,
  NotificationItem,
  PagedResult,
  Role,
  ThirdParty,
  ThirdPartyType,
  User
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  // Dashboard
  getDashboardStats(filters: Record<string, string | number | undefined | null>) {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    });
    return this.http.get<DashboardStatistics>(`${this.api}/dashboard/statistics`, { params });
  }

  // Contracts
  getContracts(filters: Record<string, string | number | boolean | undefined | null>) {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    });
    return this.http.get<PagedResult<ContractSummary>>(`${this.api}/contracts`, { params });
  }

  getPendingApprovals() {
    return this.http.get<ContractSummary[]>(`${this.api}/contracts/pending-approvals`);
  }

  getCalendarDeadlines(from: string, to: string) {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http.get<ContractSummary[]>(`${this.api}/contracts/calendar`, { params });
  }

  exportContractsCsv(filters: Record<string, string | number | boolean | undefined | null>) {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    });
    return this.http.get(`${this.api}/contracts/export`, { params, responseType: 'blob' });
  }

  getContract(id: number) {
    return this.http.get<ContractDetail>(`${this.api}/contracts/${id}`);
  }

  createContract(payload: unknown) {
    return this.http.post<ContractDetail>(`${this.api}/contracts`, payload);
  }

  updateContract(id: number, payload: unknown) {
    return this.http.put<ContractDetail>(`${this.api}/contracts/${id}`, payload);
  }

  duplicateContract(id: number) {
    return this.http.post<ContractDetail>(`${this.api}/contracts/${id}/duplicate`, {});
  }

  renewContract(id: number, payload: unknown) {
    return this.http.post<ContractDetail>(`${this.api}/contracts/${id}/renew`, payload);
  }

  submitContract(id: number, comment?: string) {
    return this.http.post<ContractDetail>(`${this.api}/contracts/${id}/submit`, { comment });
  }

  approveContract(id: number, comment?: string) {
    return this.http.post<ContractDetail>(`${this.api}/contracts/${id}/approve`, { comment });
  }

  rejectContract(id: number, comment: string) {
    return this.http.post<ContractDetail>(`${this.api}/contracts/${id}/reject`, { comment });
  }

  signContract(id: number, comment?: string) {
    return this.http.post<ContractDetail>(`${this.api}/contracts/${id}/sign`, { comment });
  }

  archiveContract(id: number, comment?: string) {
    return this.http.post<ContractDetail>(`${this.api}/contracts/${id}/archive`, { comment });
  }

  addComment(contractId: number, comment: string) {
    return this.http.post<ContractComment>(`${this.api}/contracts/${contractId}/comments`, { comment });
  }

  addAmendment(contractId: number, payload: unknown) {
    return this.http.post<ContractAmendment>(`${this.api}/contracts/${contractId}/amendments`, payload);
  }

  // Documents
  uploadDocument(contractId: number, file: File, documentType: DocumentType) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('documentType', documentType);
    return this.http.post<ContractDocument>(`${this.api}/contracts/${contractId}/documents`, fd);
  }

  downloadDocument(contractId: number, documentId: number, inline = false) {
    const params = new HttpParams().set('inline', String(inline));
    return this.http.get(`${this.api}/contracts/${contractId}/documents/${documentId}/download`, {
      params,
      responseType: 'blob'
    });
  }

  deleteDocument(contractId: number, documentId: number) {
    return this.http.delete<void>(`${this.api}/contracts/${contractId}/documents/${documentId}`);
  }

  // Third Parties
  getThirdParties(search?: string, type?: ThirdPartyType | '') {
    let params = new HttpParams();
    if (search) params = params.set('search', search);
    if (type) params = params.set('type', type);
    return this.http.get<ThirdParty[]>(`${this.api}/third-parties`, { params });
  }

  getThirdPartyContracts(id: number) {
    return this.http.get<ContractSummary[]>(`${this.api}/third-parties/${id}/contracts`);
  }

  createThirdParty(payload: unknown) {
    return this.http.post<ThirdParty>(`${this.api}/third-parties`, payload);
  }

  updateThirdParty(id: number, payload: unknown) {
    return this.http.put<ThirdParty>(`${this.api}/third-parties/${id}`, payload);
  }

  deactivateThirdParty(id: number) {
    return this.http.delete<void>(`${this.api}/third-parties/${id}`);
  }

  // Notifications
  getNotifications(unreadOnly = false) {
    const params = new HttpParams().set('unreadOnly', String(unreadOnly));
    return this.http.get<NotificationItem[]>(`${this.api}/notifications`, { params });
  }

  markNotificationRead(id: number) {
    return this.http.put<void>(`${this.api}/notifications/${id}/read`, {});
  }

  markAllNotificationsRead() {
    return this.http.put<void>(`${this.api}/notifications/read-all`, {});
  }

  // Users & Admin
  getActiveOwners() {
    return this.http.get<User[]>(`${this.api}/users/owners`);
  }

  getUsers() {
    return this.http.get<User[]>(`${this.api}/users`);
  }

  getRoles() {
    return this.http.get<Role[]>(`${this.api}/users/roles`);
  }

  createUser(payload: unknown) {
    return this.http.post<User>(`${this.api}/users`, payload);
  }

  updateUser(id: number, payload: unknown) {
    return this.http.put<User>(`${this.api}/users/${id}`, payload);
  }

  toggleUserActive(id: number) {
    return this.http.patch<void>(`${this.api}/users/${id}/toggle-active`, {});
  }

  getContractTypes(includeInactive = true) {
    const params = new HttpParams().set('includeInactive', String(includeInactive));
    return this.http.get<ContractType[]>(`${this.api}/admin/contract-types`, { params });
  }

  createContractType(payload: unknown) {
    return this.http.post<ContractType>(`${this.api}/admin/contract-types`, payload);
  }

  updateContractType(id: number, payload: unknown) {
    return this.http.put<ContractType>(`${this.api}/admin/contract-types/${id}`, payload);
  }

  getAlertSettings() {
    return this.http.get<AlertSetting[]>(`${this.api}/admin/alert-settings`);
  }

  updateAlertSetting(id: number, payload: unknown) {
    return this.http.put<AlertSetting>(`${this.api}/admin/alert-settings/${id}`, payload);
  }

  getAuditLogs(page = 1, pageSize = 25, entityName?: string) {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (entityName) params = params.set('entityName', entityName);
    return this.http.get<PagedResult<AuditLogItem>>(`${this.api}/admin/audit-logs`, { params });
  }

  runExpirationCheck() {
    return this.http.post<{ message: string }>(`${this.api}/admin/run-expiration-check`, {});
  }
}

export function statusLabel(status: ContractStatus | string): string {
  switch (status) {
    case 'Draft': return 'Brouillon';
    case 'PendingApproval': return 'En attente';
    case 'Approved': return 'Approuvé';
    case 'Rejected': return 'Rejeté';
    case 'Signed': return 'Signé';
    case 'Archived': return 'Archivé';
    default: return status;
  }
}

export function thirdPartyTypeLabel(type: ThirdPartyType | string): string {
  switch (type) {
    case 'Client': return 'Client';
    case 'Supplier': return 'Fournisseur';
    case 'Partner': return 'Partenaire';
    default: return type;
  }
}

export function documentTypeLabel(type: DocumentType | string): string {
  switch (type) {
    case 'ContractPdf': return 'Contrat (PDF/DOC)';
    case 'SignedContract': return 'Version signée';
    case 'Annex': return 'Annexe';
    case 'Specification': return 'Cahier des charges';
    case 'Amendment': return 'Avenant';
    case 'Supporting': return 'Pièce justificative';
    default: return type;
  }
}
