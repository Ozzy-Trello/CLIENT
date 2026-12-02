import { api } from "@api/index";
import { NotulensiDashboardResponse, NotulensiDashboardSettings } from "@myTypes/notulensi_dashboard";
import {
  CreateNotulensiPayload,
  CreateNotulensiLinkPayload,
  CreateNotulensiCardPayload,
  DeleteNotulensiResponse,
  NotulensiComment,
  NotulensiCommentPayload,
  NotulensiDivision,
  NotulensiDivisionPayload,
  NotulensiAttachmentResponse,
  NotulensiDetailResponse,
  NotulensiExportResponse,
  NotulensiCalendarFilters,
  NotulensiCalendarResponse,
  NotulensiListFilters,
  NotulensiListResponse,
  NotulensiPrivateNotePayload,
  NotulensiPrivateNoteResponse,
  NotulensiEligibleAssigneesResponse,
  NotulensiProgress,
  NotulensiWorkflowAction,
  RenameNotulensiAttachmentPayload,
  UpdateNotulensiPayload,
} from "@myTypes/notulensi";

const notulensiBasePath = (workspaceId: string) =>
  `/workspace/${workspaceId}/notulensi`;

export const getNotulensiDashboard = async (
  workspaceId: string,
  filters: { from: string; to: string; divisionId?: string }
): Promise<NotulensiDashboardResponse> => {
  const response = await api.get(`${notulensiBasePath(workspaceId)}/dashboard`, {
    params: { from: filters.from, to: filters.to, division_id: filters.divisionId || undefined },
  });
  return response.data;
};

export const getNotulensiDashboardSettings = async (workspaceId: string) => {
  const response = await api.get(`${notulensiBasePath(workspaceId)}/dashboard/settings`);
  return response.data as { settings: NotulensiDashboardSettings; canEdit: boolean };
};

export const updateNotulensiDashboardSettings = async (
  workspaceId: string,
  settings: Partial<NotulensiDashboardSettings>
) => {
  const response = await api.put(`${notulensiBasePath(workspaceId)}/dashboard/settings`, settings);
  return response.data as { settings: NotulensiDashboardSettings };
};

const omitEmpty = (filters: NotulensiListFilters) => {
  const params: Record<string, string | number | boolean | undefined> = {
    search: filters.search?.trim() || undefined,
    status: filters.status?.length ? filters.status.join(",") : undefined,
    priority: filters.priority?.length ? filters.priority.join(",") : undefined,
    task_origin: filters.taskOrigin?.length ? filters.taskOrigin.join(",") : undefined,
    assignee_id: filters.assigneeId || undefined,
    assignee_ids: filters.assigneeIds?.length ? filters.assigneeIds.join(",") : undefined,
    role_ids: filters.roleIds?.length ? filters.roleIds.join(",") : undefined,
    division_ids: filters.divisionIds?.length ? filters.divisionIds.join(",") : undefined,
    creator_id: filters.creatorId || undefined,
    due_from: filters.dueFrom || undefined,
    due_to: filters.dueTo || undefined,
    completed_from: filters.completedFrom || undefined,
    completed_to: filters.completedTo || undefined,
    exclude_personal_notes: filters.excludePersonalNotes || undefined,
    scope: Array.isArray(filters.scope) ? (filters.scope.length ? filters.scope.join(",") : undefined) : filters.scope || undefined,
    sort_by: filters.sortBy || undefined,
    sort_order: filters.sortOrder || undefined,
    page: filters.page,
    limit: filters.limit,
  };

  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== "")
  );
};

const exportParams = (filters: NotulensiListFilters) => {
  const { page: _page, limit: _limit, ...activeFilters } = filters;
  return omitEmpty(activeFilters);
};

export const getNotulensiList = async (
  workspaceId: string,
  filters: NotulensiListFilters = {}
): Promise<NotulensiListResponse> => {
  const response = await api.get(notulensiBasePath(workspaceId), {
    params: omitEmpty(filters),
  });
  const data = response.data;
  const counts = data.statusCounts ?? data.status_counts ?? {};
  return {
    ...data,
    statusCounts: {
      new: counts.new ?? 0,
      in_progress: counts.in_progress ?? counts.inProgress ?? 0,
      revision: counts.revision ?? 0,
      waiting_review: counts.waiting_review ?? counts.waitingReview ?? 0,
      completed: counts.completed ?? 0,
      cancelled: counts.cancelled ?? 0,
    },
  };
};

export const createNotulensi = async (
  workspaceId: string,
  payload: CreateNotulensiPayload
): Promise<NotulensiDetailResponse> => {
  const response = await api.post(notulensiBasePath(workspaceId), payload);
  return response.data;
};

export const openNotulensi = async (
  workspaceId: string,
  id: string
): Promise<NotulensiDetailResponse> => {
  const response = await api.post(`${notulensiBasePath(workspaceId)}/${id}/open`);
  return response.data;
};

export const getNotulensiDetail = async (
  workspaceId: string,
  id: string
): Promise<NotulensiDetailResponse> => {
  const response = await api.get(`${notulensiBasePath(workspaceId)}/${id}`);
  return response.data;
};

export const deleteNotulensi = async (
  workspaceId: string,
  id: string
): Promise<DeleteNotulensiResponse> => {
  const response = await api.delete(`${notulensiBasePath(workspaceId)}/${id}`);
  return response.data;
};

export const uploadNotulensiAttachment = async (
  workspaceId: string,
  id: string,
  file: File
): Promise<NotulensiAttachmentResponse> => {
  const formData = new FormData();
  formData.append("file", file);
  const response = await api.post(
    `${notulensiBasePath(workspaceId)}/${id}/attachments`,
    formData
  );
  return response.data;
};

export const createNotulensiLink = async (
  workspaceId: string,
  id: string,
  payload: CreateNotulensiLinkPayload
): Promise<NotulensiAttachmentResponse> => {
  const response = await api.post(
    `${notulensiBasePath(workspaceId)}/${id}/attachments/link`,
    payload
  );
  return response.data;
};

export const createNotulensiCardAttachment = async (
  workspaceId: string,
  id: string,
  payload: CreateNotulensiCardPayload
): Promise<NotulensiAttachmentResponse> => {
  const response = await api.post(
    `${notulensiBasePath(workspaceId)}/${id}/attachments/card`,
    payload
  );
  return response.data;
};

export const deleteNotulensiAttachment = async (
  workspaceId: string,
  id: string,
  attachmentId: string
): Promise<{ success: boolean }> => {
  const response = await api.delete(
    `${notulensiBasePath(workspaceId)}/${id}/attachments/${attachmentId}`
  );
  return response.data;
};

export const renameNotulensiAttachment = async (
  workspaceId: string,
  id: string,
  attachmentId: string,
  payload: RenameNotulensiAttachmentPayload
): Promise<NotulensiAttachmentResponse> => {
  const response = await api.patch(
    `${notulensiBasePath(workspaceId)}/${id}/attachments/${attachmentId}`,
    payload
  );
  return response.data;
};

export const exportNotulensi = async (
  workspaceId: string,
  filters: NotulensiListFilters
): Promise<NotulensiExportResponse> => {
  const response = await api.get(`${notulensiBasePath(workspaceId)}/export`, {
    params: exportParams(filters),
  });
  return response.data;
};

export const updateNotulensi = async (
  workspaceId: string,
  id: string,
  payload: UpdateNotulensiPayload
): Promise<NotulensiDetailResponse> => {
  const response = await api.patch(`${notulensiBasePath(workspaceId)}/${id}`, payload);
  return response.data;
};

export const runNotulensiAction = async (
  workspaceId: string,
  id: string,
  action: NotulensiWorkflowAction
): Promise<NotulensiDetailResponse> => {
  const response = await api.post(
    `${notulensiBasePath(workspaceId)}/${id}/actions/${action.replaceAll("_", "-")}`
  );
  return response.data;
};

export const updateNotulensiProgress = async (
  workspaceId: string,
  id: string,
  progress: NotulensiProgress
): Promise<NotulensiDetailResponse> => {
  const response = await api.patch(
    `${notulensiBasePath(workspaceId)}/${id}/progress`,
    { progress }
  );
  return response.data;
};

export const getNotulensiEligibleAssignees = async (
  workspaceId: string
): Promise<NotulensiEligibleAssigneesResponse> => {
  const response = await api.get(`${notulensiBasePath(workspaceId)}/eligible-assignees`);
  return response.data;
};

export const getNotulensiDivisions = async (
  workspaceId: string
): Promise<{ data: NotulensiDivision[] }> => {
  const response = await api.get(`${notulensiBasePath(workspaceId)}/divisions`);
  return response.data;
};

export const createNotulensiDivision = async (
  workspaceId: string,
  payload: NotulensiDivisionPayload
): Promise<{ data: NotulensiDivision }> => {
  const response = await api.post(`${notulensiBasePath(workspaceId)}/divisions`, {
    name: payload.name,
    role_ids: payload.roleIds,
  });
  return response.data;
};

export const updateNotulensiDivision = async (
  workspaceId: string,
  divisionId: string,
  payload: NotulensiDivisionPayload
): Promise<{ data: NotulensiDivision }> => {
  const response = await api.put(
    `${notulensiBasePath(workspaceId)}/divisions/${divisionId}`,
    { name: payload.name, role_ids: payload.roleIds }
  );
  return response.data;
};

export const deleteNotulensiDivision = async (
  workspaceId: string,
  divisionId: string
): Promise<{ success: boolean }> => {
  const response = await api.delete(`${notulensiBasePath(workspaceId)}/divisions/${divisionId}`);
  return response.data;
};

export const getNotulensiCalendar = async (
  workspaceId: string,
  filters: NotulensiCalendarFilters = {}
): Promise<NotulensiCalendarResponse> => {
  const response = await api.get(`${notulensiBasePath(workspaceId)}/calendar`, {
    params: {
      scope: Array.isArray(filters.scope) ? (filters.scope.length ? filters.scope.join(",") : undefined) : filters.scope || undefined,
      assignee_ids: filters.assigneeIds?.length
        ? filters.assigneeIds.join(",")
        : undefined,
      task_origin: filters.taskOrigin?.length ? filters.taskOrigin.join(",") : undefined,
      role_ids: filters.roleIds?.length ? filters.roleIds.join(",") : undefined,
      division_ids: filters.divisionIds?.length ? filters.divisionIds.join(",") : undefined,
    },
  });
  return response.data;
};

export const getNotulensiMentionUsers = async (
  workspaceId: string
): Promise<NotulensiEligibleAssigneesResponse> => {
  const response = await api.get(`${notulensiBasePath(workspaceId)}/mention-users`);
  return response.data;
};

export const createNotulensiComment = async (
  workspaceId: string,
  id: string,
  payload: NotulensiCommentPayload
): Promise<{ data: NotulensiComment }> => {
  const response = await api.post(
    `${notulensiBasePath(workspaceId)}/${id}/comments`,
    payload
  );
  return response.data;
};

export const updateNotulensiComment = async (
  workspaceId: string,
  id: string,
  commentId: string,
  payload: NotulensiCommentPayload
): Promise<{ data: NotulensiComment }> => {
  const response = await api.patch(
    `${notulensiBasePath(workspaceId)}/${id}/comments/${commentId}`,
    payload
  );
  return response.data;
};

export const deleteNotulensiComment = async (
  workspaceId: string,
  id: string,
  commentId: string
): Promise<{ success: boolean }> => {
  const response = await api.delete(
    `${notulensiBasePath(workspaceId)}/${id}/comments/${commentId}`
  );
  return response.data;
};

export const getNotulensiPrivateNote = async (
  workspaceId: string,
  id: string
): Promise<NotulensiPrivateNoteResponse> => {
  const response = await api.get(
    `${notulensiBasePath(workspaceId)}/${id}/private-note`
  );
  return response.data;
};

export const updateNotulensiPrivateNote = async (
  workspaceId: string,
  id: string,
  payload: NotulensiPrivateNotePayload
): Promise<NotulensiPrivateNoteResponse> => {
  const response = await api.put(
    `${notulensiBasePath(workspaceId)}/${id}/private-note`,
    payload
  );
  return response.data;
};

export const deleteNotulensiPrivateNote = async (
  workspaceId: string,
  id: string
): Promise<{ success: boolean }> => {
  const response = await api.delete(
    `${notulensiBasePath(workspaceId)}/${id}/private-note`
  );
  return response.data;
};
