export type NotulensiStatus =
  | "new"
  | "in_progress"
  | "waiting_review"
  | "revision"
  | "completed"
  | "cancelled";

export type NotulensiPriority = "urgent" | "reg" | "minor";
export type NotulensiTaskOrigin = "General" | "Weekly Meeting" | "Monthly Eval" | "Annual Meeting";

export type NotulensiProgress = 0 | 25 | 50 | 75 | 100;

export type NotulensiAction =
  | "start"
  | "submit_review"
  | "request_revision"
  | "complete"
  | "undo_complete"
  | "cancel"
  | "update_progress";

export type NotulensiScope = "related" | "created" | "assigned" | "all";

export type NotulensiSortBy =
  | "title"
  | "status"
  | "progress"
  | "priority"
  | "due_date"
  | "creator"
  | "created_at"
  | "updated_at";

export type NotulensiSortOrder = "asc" | "desc";

export interface NotulensiUser {
  id: string;
  username: string;
  email: string;
  role?: { id: string; name: string } | null;
}

export interface NotulensiAssignee {
  id: string;
  userId: string;
  user: NotulensiUser | null;
}

export interface NotulensiCommentPermissions {
  canEdit: boolean;
  canDelete: boolean;
}

export interface NotulensiCommentReply {
  id: string;
  content: string;
  createdBy: string;
  creator: NotulensiUser | null;
  createdAt: string;
}

export interface NotulensiComment {
  id: string;
  notulensiId: string;
  content: string;
  createdBy: string;
  creator: NotulensiUser | null;
  createdAt: string;
  updatedAt: string;
  replyToCommentId: string | null;
  replyTo: NotulensiCommentReply | null;
  permissions?: NotulensiCommentPermissions | null;
}

export interface NotulensiStatusHistory {
  id: string;
  notulensiId: string;
  fromStatus: NotulensiStatus | null;
  toStatus: NotulensiStatus;
  changedBy: string;
  sequence: number;
  actor: NotulensiUser | null;
  createdAt: string;
}

export type NotulensiActivityAction =
  | "comment_added"
  | "comment_edited"
  | "comment_deleted"
  | "attachment_added"
  | "attachment_removed"
  | "attachment_renamed"
  | "assignee_added"
  | "assignee_removed"
  | "title_changed"
  | "content_changed"
  | "priority_changed"
  | "due_date_changed"
  | "progress_changed";

export interface NotulensiActivity {
  id: string;
  notulensiId: string;
  action: NotulensiActivityAction;
  entityType: "comment" | "attachment" | "assignee" | "field" | null;
  entityId: string | null;
  oldValue: unknown;
  newValue: unknown;
  sequence: number;
  actor: NotulensiUser | null;
  createdAt: string;
}

export interface NotulensiPrivateNote {
  id: string;
  notulensiId: string;
  userId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotulensiPermissions {
  canEdit: boolean;
  canAssign: boolean;
  canDelete: boolean;
  canUploadAttachment: boolean;
  canDeleteAttachment: boolean;
}

export interface NotulensiSummaryPermissions {
  canDelete: boolean;
}

export interface NotulensiReadReceipt {
  userId: string;
  openedAt: string;
  user: NotulensiUser | null;
}

export interface NotulensiSummary {
  id: string;
  workspaceId: string;
  code: string;
  cardId: string | null;
  title: string;
  content: string;
  status: NotulensiStatus;
  priority: NotulensiPriority;
  taskOrigin: NotulensiTaskOrigin;
  picProjectId: string | null;
  picProject: NotulensiUser | null;
  jabatan: string | null;
  progress: NotulensiProgress;
  dueDate: string | null;
  createdBy: string;
  creator: NotulensiUser | null;
  assignees: NotulensiAssignee[];
  allowedActions: NotulensiAction[];
  permissions?: NotulensiSummaryPermissions | null;
  currentUserOpenedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotulensiDetail extends NotulensiSummary {
  comments: NotulensiComment[];
  statusHistory: NotulensiStatusHistory[];
  activities: NotulensiActivity[];
  privateNote: NotulensiPrivateNote | null;
  permissions?: NotulensiPermissions | null;
  readReceipts: NotulensiReadReceipt[];
  attachments: NotulensiAttachment[];
}

export interface NotulensiAttachmentCard {
  id: string;
  name: string | null;
  boardId: string | null;
  boardName: string | null;
  listId: string | null;
  listName: string | null;
  workspaceId: string | null;
}

export interface NotulensiAttachment {
  id: string;
  attachmentType: "file" | "link" | "card";
  fileId: string | null;
  name: string | null;
  url: string | null;
  displayText: string | null;
  size: number | null;
  sizeUnit: string | null;
  mimeType: string | null;
  cardId: string | null;
  card: NotulensiAttachmentCard | null;
  uploadedBy: string;
  uploader: NotulensiUser | null;
  createdAt: string;
}

export interface NotulensiPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface NotulensiListFilters {
  search?: string;
  status?: NotulensiStatus[];
  priority?: NotulensiPriority[];
  assigneeId?: string;
  assigneeIds?: string[];
  roleIds?: string[];
  divisionIds?: string[];
  taskOrigin?: NotulensiTaskOrigin[];
  creatorId?: string;
  dueFrom?: string;
  dueTo?: string;
  completedFrom?: string;
  completedTo?: string;
  excludePersonalNotes?: boolean;
  scope?: NotulensiScope | NotulensiScope[];
  sortBy?: NotulensiSortBy;
  sortOrder?: NotulensiSortOrder;
  page?: number;
  limit?: number;
}

export interface NotulensiDivision {
  id: string;
  name: string;
  roles: Array<{ id: string; name: string }>;
}

export interface NotulensiDivisionPayload {
  name: string;
  roleIds: string[];
}

export interface NotulensiListResponse {
  data: NotulensiSummary[];
  pagination: NotulensiPagination;
  statusCounts: Record<NotulensiStatus, number>;
}

export interface NotulensiCalendarAssignee {
  userId: string;
  username: string | null;
}

export interface NotulensiCalendarTask {
  id: string;
  code: string;
  title: string;
  status: NotulensiStatus;
  priority: NotulensiPriority;
  taskOrigin: NotulensiTaskOrigin;
  picProject: string | null;
  jabatan: string | null;
  dueDate: string;
  createdBy?: string;
  creatorUsername?: string | null;
  assignees: NotulensiCalendarAssignee[];
}

export interface NotulensiCalendarFilters {
  scope?: NotulensiScope;
  assigneeIds?: string[];
  taskOrigin?: NotulensiTaskOrigin[];
  roleIds?: string[];
  divisionIds?: string[];
}

export interface NotulensiCalendarResponse {
  data: NotulensiCalendarTask[];
}

export interface NotulensiDetailResponse {
  data: NotulensiDetail;
}

export interface NotulensiAttachmentResponse {
  data: NotulensiAttachment;
}

export interface NotulensiExportTask {
  id: string;
  code: string;
  title: string;
  content: string;
  status: NotulensiStatus;
  progress: NotulensiProgress;
  priority: NotulensiPriority;
  taskOrigin: NotulensiTaskOrigin;
  picProject: string | null;
  jabatan: string | null;
  dueDate: string | null;
  creatorName: string | null;
  creatorEmail: string | null;
  creatorRole: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
}

export interface NotulensiExportReadReceipt {
  taskCode: string;
  userName: string | null;
  userRole: string | null;
  openedAt: string;
}

export interface NotulensiExportStatusHistory {
  taskCode: string;
  fromStatus: NotulensiStatus | null;
  toStatus: NotulensiStatus;
  actorName: string | null;
  actorRole: string | null;
  createdAt: string;
}

export interface NotulensiExportComment {
  taskCode: string;
  content: string;
  authorName: string | null;
  authorRole: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotulensiExportAttachment {
  taskCode: string;
  name: string | null;
  url: string | null;
  size: number | null;
  sizeUnit: string | null;
  mimeType: string | null;
  uploadedBy: string | null;
  uploaderRole: string | null;
  createdAt: string;
}

export interface NotulensiExportResponse {
  data: {
    tasks: NotulensiExportTask[];
    readReceipts: NotulensiExportReadReceipt[];
    statusHistory: NotulensiExportStatusHistory[];
    comments: NotulensiExportComment[];
    attachments: NotulensiExportAttachment[];
  };
}

export interface NotulensiPrivateNoteResponse {
  data: NotulensiPrivateNote | null;
}

export interface CreateNotulensiPayload {
  title: string;
  content?: string | null;
  priority?: NotulensiPriority;
  dueDate?: string | null;
  assigneeIds: string[];
  taskOrigin: NotulensiTaskOrigin;
  picProjectId: string;
  checklist?: {
    title: string;
    items: Array<{
      label: string;
      checked: boolean;
    }>;
  };
}

export interface UpdateNotulensiPayload {
  title?: string;
  content?: string | null;
  priority?: NotulensiPriority;
  dueDate?: string | null;
  assigneeIds?: string[];
  taskOrigin?: NotulensiTaskOrigin;
  picProjectId?: string;
}

export type NotulensiWorkflowAction = Exclude<NotulensiAction, "update_progress">;

export interface NotulensiProgressPayload {
  progress: NotulensiProgress;
}

export interface NotulensiEligibleAssigneesResponse {
  data: NotulensiUser[];
}

export interface NotulensiCommentPayload {
  content: string;
  replyToCommentId?: string;
}

export interface NotulensiPrivateNotePayload {
  content: string;
}

export interface RenameNotulensiAttachmentPayload {
  name: string;
}

export interface CreateNotulensiLinkPayload {
  url: string;
  displayText?: string;
}

export interface CreateNotulensiCardPayload {
  cardId: string;
}

export interface DeleteNotulensiResponse {
  success: boolean;
}
