import { PaperClipOutlined, DownloadOutlined, UploadOutlined, EditOutlined, LinkOutlined } from "@ant-design/icons";
import { QrCode, Pencil } from "lucide-react";
import {
  Card,
  CardAttachment,
  EnumAttachmentType,
  EnumCardAttachmentType,
  EnumCardType,
} from "@myTypes/card";
import { Button, List, Tag, Typography, Image, Modal } from "antd";
import React, { useMemo, useRef, useState } from "react";
import { formatFileSizeInMB, getFileIcon, isImageFile, isPDFFile, isVideoFile } from "./attachment-helpers";
import { useCardAttachment } from "@hooks/card_attachment";
import { useAttachmentPrinting } from "./hooks/useAttachmentPrinting";
import { useParams } from "next/navigation";
import { uploadFile, renameFile } from "@api/file";
import { message, Input } from "antd";
import AttachedCard from "./attached-card";
import AttachmentPreviewModal from "@components/attachment-preview-modal";
import { buildFileProxyUrl, toDirectFileUrl } from "@utils/file-url";
import { formatUploadProgress } from "@utils/upload-progress";
import type { AxiosProgressEvent } from "axios";

interface AttachmentsProps {
  card: Card;
  setCard: React.Dispatch<React.SetStateAction<Card | null>>;
  currentUser: any;
}

const Attachments: React.FC<AttachmentsProps> = ({ card, setCard, currentUser }) => {
  void setCard;

  const params = useParams();
  const workspaceId = Array.isArray(params.workspaceId)
    ? params.workspaceId[0]
    : params.workspaceId;
  const boardId = Array.isArray(params.boardId) ? params.boardId[0] : params.boardId;

  const {
    cardAttachments,
    markCover,
    markPrinted,
    deleteAttachment,
    addAttachment,
    refetch,
    updateLinkDisplayText,
    isUpdatingLinkDisplayText,
  } = useCardAttachment(card.id, {
    initialData: card.attachments,
    fetch: true,
  });

  const { handlePrintWithQR, handlePrintPDFWithQR } = useAttachmentPrinting({
    card,
    workspaceId,
    boardId,
    markPrinted,
  });

  const attachments = useMemo<CardAttachment[]>(() => {
    if (cardAttachments && cardAttachments.length > 0) {
      return cardAttachments;
    }
    return card.attachments || [];
  }, [cardAttachments, card.attachments]);

  const cardLinkAttachments = useMemo(
    () =>
      attachments.filter(
        (att) => att.attachableType === EnumAttachmentType.Card
      ),
    [attachments]
  );

  const linkAttachments = useMemo(
    () =>
      attachments.filter(
        (att) => att.attachableType === EnumAttachmentType.Link
      ),
    [attachments]
  );

  // Default everything that is not an explicit card link or URL link to file attachments.
  const fileAttachments = useMemo(
    () =>
      attachments.filter(
        (att) =>
          att.attachableType !== EnumAttachmentType.Card &&
          att.attachableType !== EnumAttachmentType.Link
      ),
    [attachments]
  );

  React.useEffect(() => {
    // Debug helper to verify data flow
    if (process.env.NODE_ENV !== "production") {
      console.log("[ATTACHMENT DEBUG]", {
        cardId: card.id,
        fromHook: cardAttachments?.length,
        fromCard: card.attachments?.length,
        allAttachments: attachments,
        linkAttachments: linkAttachments,
        attachableTypes: attachments.map(a => a.attachableType),
      });
    }
  }, [card.id, cardAttachments, card.attachments, attachments, linkAttachments]);

  const hasRefetched = React.useRef(false);
  React.useEffect(() => {
    if (card.id && !hasRefetched.current) {
      hasRefetched.current = true;
      refetch?.();
    }
  }, [card.id, refetch]);

  const buktiAttachments = useMemo(
    () =>
      fileAttachments.filter(
        (att) =>
          att.type === EnumCardAttachmentType.Bukti
      ),
    [fileAttachments]
  );

  const poAttachments = useMemo(
    () =>
      fileAttachments.filter(
        (att) =>
          att.type === EnumCardAttachmentType.PO
      ),
    [fileAttachments]
  );

  const poRepeatAttachments = useMemo(
    () =>
      fileAttachments.filter(
        (att) => att.type === EnumCardAttachmentType.PORepeat,
      ),
    [fileAttachments]
  );

  const stitchAttachments = useMemo(
    () =>
      fileAttachments.filter(
        (att) =>
          att.type === EnumCardAttachmentType.Stitch
      ),
    [fileAttachments]
  );

  const otherAttachments = useMemo(
    () =>
      fileAttachments.filter(
        (att) =>
          att.metadata?.category !== "FU Pelunasan" &&
          (!att.type || att.type === EnumCardAttachmentType.Attachment)
      ),
    [fileAttachments]
  );

  const previewableAttachments = useMemo<CardAttachment[]>(() => {
    return fileAttachments.filter(
      (att) =>
        att.file?.url &&
        (isImageFile(att.file.name || "", att.file.mimeType) ||
          isPDFFile(att.file.name || "", att.file.mimeType) ||
          isVideoFile(att.file.name || "", att.file.mimeType))
    );
  }, [fileAttachments]);

  const handleDownload = (url?: string, name?: string) => {
    if (!url) return;
    const link = document.createElement("a");
    // Keep downloads same-origin to force browser download behavior.
    link.href = buildFileProxyUrl(url);
    link.download = name || "download";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDeleteWithConfirm = (
    attachmentId: string,
    attachableType?: CardAttachment["attachableType"],
    attachableId?: string
  ) => {
    Modal.confirm({
      title: "Delete Attachment",
      content: "Are you sure you want to delete this attachment?",
      okText: "Yes",
      okType: "danger",
      cancelText: "No",
      onOk() {
        deleteAttachment({ attachmentId, cardId: card.id, attachableType, attachableId });
      },
    });
  };

  const handleOpenPreview = (attachment: CardAttachment) => {
    const index = previewableAttachments.findIndex((a) => a.id === attachment.id);
    if (index >= 0) {
      setPreviewInitialIndex(index);
      setPreviewModalOpen(true);
    }
  };

  const handleMakeCover = (attachmentId: string) => {
    if (!card.id) return;
    markCover({ attachmentId, cardId: card.id });
  };

  const [isUploading, setIsUploading] = useState(false);
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewInitialIndex, setPreviewInitialIndex] = useState(0);

  // Link rename state
  const [renamingLinkId, setRenamingLinkId] = useState<string | null>(null);
  const [linkRenameValue, setLinkRenameValue] = useState("");

  const uploadFiles = async (
    fileList: FileList | null,
    attachmentType: EnumCardAttachmentType = EnumCardAttachmentType.Attachment,
  ) => {
    if (!fileList || isUploading || !card.id) return;
    const filesToUpload = Array.from(fileList);
    const totalBytes = filesToUpload.reduce((sum, file) => sum + file.size, 0);
    let completedBytes = 0;
    const toastKey = "card-attachments-upload";
    setIsUploading(true);
    message.loading({
      key: toastKey,
      content: `Uploading 0/${filesToUpload.length} · ${formatUploadProgress(0, totalBytes, 0)}`,
      duration: 0,
    });
    try {
      for (let index = 0; index < filesToUpload.length; index += 1) {
        const file = filesToUpload[index];
        const fileStartedAt = Date.now();
        const res = await uploadFile(file, {
          cardId: card.id,
          onUploadProgress: (event: AxiosProgressEvent) => {
            const loaded = completedBytes + Math.min(event.loaded, file.size);
            const elapsedSeconds = Math.max((Date.now() - fileStartedAt) / 1000, 0.1);
            message.loading({
              key: toastKey,
              content: `Uploading ${index + 1}/${filesToUpload.length} · ${formatUploadProgress(loaded, totalBytes, event.rate ?? event.loaded / elapsedSeconds)}`,
              duration: 0,
            });
          },
        });
        completedBytes += file.size;
        const uploaded = res?.data;
        if (uploaded?.id) {
          // Awaited: an unawaited mutate raced the refetch below and could
          // fire twice for the same file.
          await new Promise<void>((resolve, reject) => {
            addAttachment(
              {
                cardId: card.id,
                attachableType: EnumAttachmentType.File,
                attachableId: uploaded.id,
                isCover: false,
                 type: attachmentType,
              },
              {
                onSuccess: () => resolve(),
                onError: (error) => reject(error),
              }
            );
          });
        }
      }
      message.success({ key: toastKey, content: "File(s) uploaded" });
      refetch?.();
    } catch (err: any) {
      console.error("Upload failed", err);
      message.error({ key: toastKey, content: err?.message || "Upload failed" });
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    uploadFiles(e.dataTransfer.files);
  };

  const handleSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    uploadFiles(e.target.files);
  };

  const handlePORepeatSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    uploadFiles(e.target.files, EnumCardAttachmentType.PORepeat);
  };

  const handleStartRename = (fileId: string, currentName: string) => {
    setRenamingFileId(fileId);
    setRenameValue(currentName);
  };

  const handleCancelRename = () => {
    setRenamingFileId(null);
    setRenameValue("");
  };

  const handleSaveRename = async (fileId: string) => {
    if (!renameValue.trim()) {
      message.error("File name cannot be empty");
      return;
    }
    setIsRenaming(true);
    try {
      await renameFile(fileId, renameValue.trim());
      message.success("File renamed successfully");
      setRenamingFileId(null);
      setRenameValue("");
      refetch?.();
    } catch (err: any) {
      console.error("Rename failed", err);
      message.error(err?.response?.data?.message || "Failed to rename file");
    } finally {
      setIsRenaming(false);
    }
  };

  const renderSection = (
    title: string,
    data: CardAttachment[],
    uploadType?: EnumCardAttachmentType,
  ) => (
    <div className="mb-6">
      <div className="flex items-center justify-between">
        <Typography.Text className="text-xs text-gray-500 uppercase font-semibold">
          {title}
        </Typography.Text>
        {uploadType && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={handlePORepeatSelect}
            />
            <Button
              type="link"
              size="small"
              icon={<UploadOutlined />}
              loading={isUploading}
              onClick={() => inputRef.current?.click()}
            >
              Upload
            </Button>
          </>
        )}
      </div>
      <List
        className="mt-2"
        dataSource={data}
        locale={{ emptyText: "No attachments yet" }}
        renderItem={(attachment) => {
          const directFileUrl = toDirectFileUrl(attachment.file?.url || "");
          return (
            <List.Item className="flex items-center p-2 hover:bg-gray-50 rounded">
            <div className="flex-shrink-0 mr-3 w-14 h-14 flex items-center justify-center bg-gray-100 rounded overflow-hidden">
              {attachment.file?.url &&
                isImageFile(attachment.file.name || "", attachment.file.mimeType) ? (
                <div className="cursor-pointer" onClick={() => handleOpenPreview(attachment)}>
                  <Image
                    src={directFileUrl}
                    alt={attachment.file.name || "attachment"}
                    width={56}
                    height={56}
                    style={{ objectFit: "cover" }}
                    preview={false}
                    fallback={directFileUrl}
                  />
                </div>
              ) : attachment.file?.url &&
                isPDFFile(attachment.file.name || "", attachment.file.mimeType) ? (
                <div
                  className="flex items-center justify-center w-full h-full text-red-500 font-semibold text-xs cursor-pointer"
                  onClick={() => handleOpenPreview(attachment)}
                >
                  PDF
                </div>
              ) : attachment.file?.url &&
                isVideoFile(attachment.file.name || "", attachment.file.mimeType) ? (
                <div
                  className="flex items-center justify-center w-full h-full text-indigo-500 font-semibold text-xs cursor-pointer"
                  onClick={() => handleOpenPreview(attachment)}
                >
                  VIDEO
                </div>
              ) : (
                getFileIcon(attachment.file?.name || "", attachment.file?.mimeType)
              )}
            </div>

            <div className="flex-grow min-w-0">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-900 flex items-center gap-1 min-w-0">
                    {renamingFileId === attachment.file?.id ? (
                      <div className="flex items-center gap-1">
                        <Input
                          size="small"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onPressEnter={() => handleSaveRename(attachment.file!.id)}
                          autoFocus
                          style={{ width: 180 }}
                        />
                        <Button
                          size="small"
                          type="primary"
                          loading={isRenaming}
                          onClick={() => handleSaveRename(attachment.file!.id)}
                        >
                          Save
                        </Button>
                        <Button
                          size="small"
                          onClick={handleCancelRename}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <>
                        <span className="truncate min-w-0 flex-1">
                          {attachment.file?.url ? (
                            isImageFile(attachment.file.name || "", attachment.file.mimeType) ? (
                              <span
                                className="hover:underline cursor-pointer text-blue-600"
                                onClick={() => handleOpenPreview(attachment)}
                              >
                                {attachment.file?.name || "Unnamed file"}
                              </span>
                            ) : isPDFFile(attachment.file.name || "", attachment.file.mimeType) ? (
                              <span
                                className="hover:underline cursor-pointer text-blue-600"
                                onClick={() => handleOpenPreview(attachment)}
                              >
                                {attachment.file?.name || "Unnamed file"}
                              </span>
                            ) : isVideoFile(attachment.file.name || "", attachment.file.mimeType) ? (
                              <span
                                className="hover:underline cursor-pointer text-blue-600"
                                onClick={() => handleOpenPreview(attachment)}
                              >
                                {attachment.file?.name || "Unnamed file"}
                              </span>
                            ) : (
                              <a
                                href={directFileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:underline"
                              >
                                {attachment.file?.name || "Unnamed file"}
                              </a>
                            )
                          ) : (
                            attachment.file?.name || "Unnamed file"
                          )}
                        </span>
                        {attachment.file?.id && (
                          <button
                            type="button"
                            className="text-gray-400 hover:text-blue-600 cursor-pointer ml-1 flex-shrink-0 p-1 -m-1"
                            aria-label="Rename attachment"
                            onClick={() =>
                              handleStartRename(
                                attachment.file!.id,
                                attachment.file?.name || ""
                              )
                            }
                          >
                            <Pencil size={14} />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                  <div className="text-xs text-gray-500 space-x-2">
                    {attachment.file?.size !== undefined && (
                      <span>
                        {formatFileSizeInMB(
                          attachment.file?.size,
                          (attachment.file as any)?.size_unit ||
                          (attachment.file as any)?.sizeUnit
                        )}
                      </span>
                    )}
                    {attachment.file?.mimeType && (
                      <>
                        <span>•</span>
                        <span>{attachment.file.mimeType}</span>
                      </>
                    )}
                    {attachment.createdAt && (
                      <>
                        <span>•</span>
                        <span>
                          {new Date(attachment.createdAt).toLocaleString("id-ID", {
                            year: "numeric",
                            month: "numeric",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: false,
                            timeZone: "UTC",
                          })}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center space-x-2 ml-3">
                  {attachment.isCover && (
                    <Tag color="success" className="text-[10px] uppercase">
                      Cover
                    </Tag>
                  )}
                  {/* {attachment.file?.url &&
                    attachment.type &&
                    (attachment.type === EnumCardAttachmentType.PO &&
                      !isPDFFile(
                        attachment.file.name
                      )) && (
                      <Button
                        size="small"
                        type="link"
                        className="p-0 text-xs"
                        icon={<QrCode size={14} />}
                        onClick={() => {
                          if (isPDFFile(attachment.file?.name || "", attachment.file?.mimeType)) {
                            handlePrintPDFWithQR(
                              attachment.file?.url,
                              attachment.file?.name || "PDF",
                              attachment.id
                            );
                          } else {
                            handlePrintWithQR(
                              attachment.file?.url,
                              attachment.file?.name || "image",
                              attachment.id
                            );
                          }
                        }}
                      >
                        QR
                      </Button>
                    )} */}
                  {attachment.file?.url && (
                    <DownloadOutlined
                      className="text-gray-500 hover:text-blue-600 cursor-pointer"
                      onClick={() =>
                        handleDownload(directFileUrl, attachment.file?.name)
                      }
                    />
                  )}
                  {!attachment.isCover && (
                    <Button
                      size="small"
                      type="link"
                      className="p-0 text-xs"
                      onClick={() => handleMakeCover(attachment.id)}
                    >
                      Make Cover
                    </Button>
                  )}
                  <Button
                    size="small"
                    type="link"
                    danger
                    className="p-0 text-xs"
                    onClick={() =>
                      handleDeleteWithConfirm(
                        attachment.id,
                        attachment.attachableType,
                        attachment.attachableId
                      )
                    }
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </div>
          </List.Item>
          );
        }}
      />
    </div>
  );

  const handleStartLinkRename = (attachmentId: string, currentDisplayText: string) => {
    setRenamingLinkId(attachmentId);
    setLinkRenameValue(currentDisplayText);
  };

  const handleCancelLinkRename = () => {
    setRenamingLinkId(null);
    setLinkRenameValue("");
  };

  const handleSaveLinkRename = (attachmentId: string, url: string) => {
    if (!linkRenameValue.trim()) {
      message.error("Display text cannot be empty");
      return;
    }
    updateLinkDisplayText({
      attachmentId,
      cardId: card.id,
      displayText: linkRenameValue.trim(),
      url,
    });
    setRenamingLinkId(null);
    setLinkRenameValue("");
    message.success("Link renamed successfully");
  };

  const renderLinkSection = () => {
    if (linkAttachments.length === 0) return null;

    return (
      <div className="mb-6">
        <Typography.Text className="text-xs text-gray-500 uppercase font-semibold">
          Links
        </Typography.Text>
        <div className="mt-2 space-y-2">
          {linkAttachments.map((attachment) => {
            const url = attachment.metadata?.url || "";
            const displayText = attachment.metadata?.displayText || attachment.name || url || "Link";
            const isRenaming = renamingLinkId === attachment.id;

            return (
              <div
                key={attachment.id}
                className="flex items-center p-3 hover:bg-blue-50 rounded-lg border border-gray-200 transition-colors"
              >
                <div className="flex-shrink-0 mr-3 w-10 h-10 flex items-center justify-center bg-blue-100 rounded-lg">
                  <LinkOutlined className="text-blue-600 text-lg" />
                </div>
                <div className="flex-grow min-w-0">
                  {isRenaming ? (
                    <div className="flex items-center gap-2">
                      <Input
                        size="small"
                        value={linkRenameValue}
                        onChange={(e) => setLinkRenameValue(e.target.value)}
                        onPressEnter={() => handleSaveLinkRename(attachment.id, url)}
                        autoFocus
                        className="flex-grow"
                        placeholder="Display text"
                        onClick={(e) => e.stopPropagation()}
                      />
                      <Button
                        size="small"
                        type="primary"
                        loading={isUpdatingLinkDisplayText}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSaveLinkRename(attachment.id, url);
                        }}
                      >
                        Save
                      </Button>
                      <Button
                        size="small"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCancelLinkRename();
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-1">
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline truncate"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {displayText}
                        </a>
                        <Pencil
                          size={12}
                          className="text-gray-400 hover:text-blue-600 cursor-pointer flex-shrink-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartLinkRename(attachment.id, displayText);
                          }}
                        />
                      </div>
                      <div className="text-xs text-blue-400 truncate">
                        {url}
                      </div>
                    </>
                  )}
                </div>
                <div className="flex items-center ml-3">
                  <Button
                    size="small"
                    type="link"
                    danger
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteWithConfirm(
                        attachment.id,
                        attachment.attachableType,
                        attachment.attachableId
                      );
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderCardLinks = () => (
    <div className="mb-6">
      <Typography.Text className="text-xs text-gray-500 uppercase font-semibold">
        Linked Cards
      </Typography.Text>
      <List
        className="mt-2"
        grid={{ gutter: 12, column: 3 }}
        dataSource={cardLinkAttachments}
        locale={{ emptyText: "No card attachments yet" }}
        renderItem={(attachment) => {
          const linkedCard: Card =
            attachment.targetCard ||
            ({
              id: attachment.attachableId,
              name: attachment.name || "Linked card",
              type: EnumCardType.Regular,
            } as Card);

          return (
            <List.Item key={attachment.id} className="p-0 border-none">
              <AttachedCard
                card={linkedCard}
                onDelete={() =>
                  deleteAttachment({
                    attachmentId: attachment.id,
                    cardId: card.id,
                    attachableType: attachment.attachableType,
                    attachableId: attachment.attachableId,
                  })
                }
              />
            </List.Item>
          );
        }}
      />
    </div>
  );

  return (
    <div className="bg-white p-4 rounded-lg mt-2">
      <div className="flex items-center mb-4">
        <PaperClipOutlined className="text-gray-500 mr-2" />
        <Typography.Title level={5} className="m-0">
          Attachments
        </Typography.Title>
      </div>

      {/* <div
        className="border border-dashed border-gray-300 rounded-md p-3 mb-4 bg-gray-50 hover:border-blue-400 transition-colors"
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-medium text-gray-700">
              Drag & drop files here to upload
            </div>
            <div className="text-xs text-gray-500">
              or click to select files
            </div>
          </div>
          <Button
            icon={<UploadOutlined />}
            loading={isUploading}
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
          >
            Select Files
          </Button>
        </div>
        <input
          type="file"
          multiple
          ref={inputRef}
        onChange={handleSelect}
        className="hidden"
      />
      </div> */}

      {renderCardLinks()}
      {renderLinkSection()}
      {renderSection("PO", poAttachments)}
      {renderSection("PO Repeat", poRepeatAttachments, EnumCardAttachmentType.PORepeat)}
      {renderSection("Bukti", buktiAttachments)}
      {renderSection("BORDIR", stitchAttachments)}
      {renderSection("Other", otherAttachments)}
      {renderSection(
        "FU Pelunasan",
        fileAttachments.filter((attachment) => attachment.metadata?.category === "FU Pelunasan"),
      )}

      <AttachmentPreviewModal
        open={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        attachments={previewableAttachments}
        initialIndex={previewInitialIndex}
        isImageFile={isImageFile}
        isPDFFile={isPDFFile}
        onDownload={handleDownload}
      />
    </div>
  );
};

export default Attachments;
