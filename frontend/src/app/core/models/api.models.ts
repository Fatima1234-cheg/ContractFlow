export type RoleName = 'Admin' | 'Manager' | 'Gestionnaire' | 'Lecteur';

export type ContractStatus =
  | 'Draft'
  | 'PendingApproval'
  | 'Approved'
  | 'Rejected'
  | 'Signed'
  | 'Archived';

export type ThirdPartyType = 'Client' | 'Supplier' | 'Partner';

export type DocumentType =
  | 'ContractPdf'
  | 'SignedContract'
  | 'Annex'
  | 'Specification'
  | 'Amendment'
  | 'Supporting';

export interface User {
  id: number;
  fullName: string;
  email: string;
  role: RoleName;
  roleId: number;
  department?: string;
  isActive: boolean;
  createdAt: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface Role {
  id: number;
  name: string;
  description?: string;
}

export interface ContractType {
  id: number;
  name: string;
  description?: string;
  isActive: boolean;
}

export interface AlertSetting {
  id: number;
  daysBeforeExpiration: number;
  label: string;
  isEnabled: boolean;
  notifyOwner: boolean;
  notifyManagers: boolean;
}

export interface ThirdParty {
  id: number;
  name: string;
  type: ThirdPartyType;
  ice: string;
  address?: string;
  email: string;
  phone?: string;
  primaryContact?: string;
  isActive: boolean;
  createdAt: string;
  contractCount: number;
}

export interface ContractSummary {
  id: number;
  reference: string;
  title: string;
  contractTypeId: number;
  contractTypeName: string;
  thirdPartyId: number;
  thirdPartyName: string;
  ownerId: number;
  ownerName: string;
  startDate: string;
  endDate: string;
  amount: number;
  currency: string;
  status: ContractStatus;
  currentVersion: number;
  isExpired: boolean;
  isExpiringSoon: boolean;
  daysRemaining: number;
  updatedAt: string;
}

export interface ContractVersion {
  id: number;
  versionNumber: number;
  title: string;
  amount: number;
  startDate: string;
  endDate: string;
  description?: string;
  changeSummary?: string;
  createdByName: string;
  createdAt: string;
}

export interface ContractDocument {
  id: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  documentType: DocumentType;
  versionNumber: number;
  uploadedByName: string;
  uploadedAt: string;
}

export interface ApprovalHistory {
  id: number;
  userName: string;
  userRole: string;
  decision: string;
  comment?: string;
  createdAt: string;
}

export interface ContractComment {
  id: number;
  userId: number;
  userName: string;
  userRole: string;
  content: string;
  createdAt: string;
}

export interface ContractAmendment {
  id: number;
  reference: string;
  title: string;
  description: string;
  newAmount?: number;
  newEndDate?: string;
  createdByName: string;
  createdAt: string;
}

export interface ContractDetail extends ContractSummary {
  thirdPartyICE: string;
  thirdPartyEmail: string;
  parentContractId?: number;
  parentContractReference?: string;
  description?: string;
  createdAt: string;
  versions: ContractVersion[];
  documents: ContractDocument[];
  approvalHistories: ApprovalHistory[];
  comments: ContractComment[];
  amendments: ContractAmendment[];
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface NotificationItem {
  id: number;
  contractId?: number;
  contractReference?: string;
  title: string;
  message: string;
  alertType: string;
  thresholdDays?: number;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogItem {
  id: number;
  userId?: number;
  userName: string;
  action: string;
  entityName: string;
  entityId: number;
  oldValue?: string;
  newValue?: string;
  comment?: string;
  createdAt: string;
}

export interface DashboardStatistics {
  totalContracts: number;
  activeContracts: number;
  pendingApprovalContracts: number;
  expiringSoonContracts: number;
  expiredContracts: number;
  totalPortfolioAmount: number;
  byStatus: { status: string; count: number; totalAmount: number }[];
  byType: { typeName: string; count: number; totalAmount: number }[];
  monthlyEvolution: { month: string; count: number; totalAmount: number }[];
  upcomingDeadlinesByMonth: { month: string; count: number; totalAmount: number }[];
  urgentContracts: {
    id: number;
    reference: string;
    title: string;
    thirdPartyName: string;
    endDate: string;
    daysRemaining: number;
    amount: number;
    currency: string;
    status: string;
  }[];
}
