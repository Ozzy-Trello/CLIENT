import { api } from "./index";
import { ApiResponse } from "../types/type";
import { FileUpload } from "@myTypes/file-upload";
import type { AxiosProgressEvent } from "axios";

export const MAX_FILE_UPLOAD_SIZE_BYTES = 150 * 1024 * 1024;

export const uploadFile = async (
  fileOrFormData: File | FormData,
  options?: {
    cardId?: string;
    name?: string;
    prefix?: string;
    type?: string;
    onUploadProgress?: (event: AxiosProgressEvent) => void;
  },
): Promise<ApiResponse<FileUpload>> => {
  if (
    !(fileOrFormData instanceof FormData) &&
    fileOrFormData.size > MAX_FILE_UPLOAD_SIZE_BYTES
  ) {
    throw new Error("Ukuran file melebihi batas 150 MB.");
  }

  const formData =
    fileOrFormData instanceof FormData ? fileOrFormData : new FormData();

  if (!(fileOrFormData instanceof FormData)) {
    formData.append("file", fileOrFormData);
    formData.append("name", options?.name || fileOrFormData.name);
    if (options?.cardId) formData.append("card_id", options.cardId);
    if (options?.prefix) formData.append("prefix", options.prefix);
    if (options?.type) formData.append("type", options.type);
  }

  const { data } = await api.post("/file", formData, {
    onUploadProgress: options?.onUploadProgress,
  });
  return data;
};

export const renameFile = async (
  fileId: string,
  name: string,
): Promise<ApiResponse<FileUpload>> => {
  const { data } = await api.patch(`/file/${fileId}/rename`, { name });
  return data;
};
