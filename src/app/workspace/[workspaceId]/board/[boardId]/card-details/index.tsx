import MembersList from "@components/members-list";
import { useCardDetailContext } from "@providers/card-detail-context";
import {
  Button,
  Checkbox,
  CheckboxChangeEvent,
  Col,
  Flex,
  Grid,
  Modal,
  Popover,
  Row,
  Select,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  CheckSquare,
  Camera,
  Clock,
  Copy,
  X,
  Info,
  ListRestart,
  MessageSquare,
  Paperclip,
  RectangleEllipsis,
  ShirtIcon,
  TextCursorInput,
  Plus,
  Users,
  FileCheck,
  FileText,
  QrCode,
  Scissors,
  Zap,
  Puzzle,
  SwitchCamera,
  Stamp as StampIcon,
  Printer,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Activity from "./activity";
import Notes from "./notes";
import Cover from "./cover";
import Description from "./description";

const Attachments = dynamic(() => import("./attachments"), {
  ssr: false,
  loading: () => <div>Loading attachments...</div>,
});
const ModalJmlStitch = dynamic(() => import("@components/modal-jml-stitch"), {
  ssr: false,
});
const ModalJmlSablon = dynamic(() => import("@components/modal-jml-sablon"), {
  ssr: false,
});
const ModalListNama = dynamic(() => import("@components/modal-list-nama"), {
  ssr: false,
});

import { CardDateDisplay } from "@components/card-dates";
import CollapsibleSection from "@components/collapsible-section";
import ModalDashcardDetail from "@components/modal-dashcard-detail";
import PopoverDates from "@components/popover-dates.tsx";
import PopoverLabel from "@components/popover-label.tsx";
import PopoverChecklist from "@components/popover-checklist";
import PopoverUser from "@components/popover-user";
import PopoverAttach from "@components/popover-attach";
import UploadModal from "@components/modal-upload/modal-upload";
import ModalBuatSO from "@components/modal-buat-so";
import AutomateButtons from "./automate-buttons";
import { ListSelection, SelectionRef } from "@components/selection";
import { useCurrentAccount } from "@hooks/account";
import { generateQRCodesPDF } from "@api/qr";
import { cardDetails } from "@api/card";
import type { AxiosProgressEvent } from "axios";

import { useBoardDetails } from "@hooks/board";
import { useLists } from "@hooks/list";
import { useCardMutationsOnly } from "@hooks/card";
import { useCardDetails } from "@hooks/card-details";
import { useQueryClient } from "@tanstack/react-query";
import { useCardActivity } from "@hooks/card_activity";
import { useCardMembers } from "@hooks/card_member";
import { useLabels } from "@hooks/label";
import {
  Card,
  EnumAttachmentType,
  EnumCardAttachmentType,
} from "@myTypes/card";
import { CardLabel } from "@myTypes/label";
import { useBoardPermissionsContext } from "@providers/board-permissions-context";
import { selectUser } from "@store/app_slice";
import { selectCurrentBoard } from "@store/workspace_slice";
import { LookupCache } from "@utils/lookup-cache";
import { formatUploadProgress } from "@utils/upload-progress";
import { isValidUrl } from "@utils/url-parser";
import { useParams, useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import Actions from "./actions";
import BahanFields from "./bahan-fields";
import AccessoryFields from "./accessory-fields/AccessoryFields";
import ChecklistFields from "./checklist-field";
import CustomFields from "./custom-field";
import Dashcard from "./dashcard";
import LocationDisplay from "./location";
import POAmount from "./po-amount";
import POSizeAssignment from "./po-size-assignment";
import ProdukFields from "./produk-fields";
import RequestFields from "./request-field";
import SplitJobFields from "./split-job-field";
import StitchSection from "./stitch";
import SablonSection from "./sablon";
import CardTimeInList from "./time-in-lists";
import Shipment, { canInputResi } from "./shipment";
import { uploadFile } from "@api/file";
import { api } from "@api/index";
import { useCardAttachment } from "@hooks/card_attachment";
import { useCardCustomField } from "@hooks/card_custom_field";
import { useCustomFields } from "@hooks/custom_field";
import { useDevMode } from "@hooks/use-dev-mode";
import { ManualOverrideProvider } from "./manual-override-context";
import CardDetailErrorBoundary from "./error-boundary";
import { Spin } from "antd";

const CardDetails: React.FC = (props) => {
  const resolveCardName = (card: any): string => {
    const rawName =
      card?.name ??
      card?.card_name ??
      card?.cardName ??
      "";
    return String(rawName).trim();
  };
  const sanitizeQueryParamId = (value: string | null | undefined): string => {
    const trimmed = String(value ?? "").trim();
    if (!trimmed) return "";
    return trimmed.split("?")[0]?.split("&")[0]?.trim() || "";
  };

  const params = useParams();
  const searchParams = useSearchParams();
  const workspaceId = Array.isArray(params.workspaceId)
    ? params.workspaceId[0]
    : params.workspaceId;
  const boardId = Array.isArray(params.boardId)
    ? params.boardId[0]
    : params.boardId;
  // Boards where the Produk section should be visible (name-based, case-insensitive)
  const ALLOWED_BOARD_NAMES = [
    "Request Desain | Outlet",
    "List PO | Outlet",
    "TEST BOARD",
    "List Purchase | Produksi",
    "Dateline",
    "Krah Manset | Produksi",
    "Monitoring Katalog",
  ];
  const CAN_VIEW_BOARD = ["Delivery"];
  // Optional: if you know the exact board IDs, add them here for stronger matching
  const ALLOWED_BOARD_IDS = new Set<string>([
    // e.g. "uuid-1234-...",
  ]);
  // Try to resolve current board name via cache first, then fall back to API
  const cachedBoardName = LookupCache.label("board", boardId as string);
  const { board: currentBoard } = useBoardDetails(
    boardId as string,
    workspaceId as string,
    {
      enabled: !!boardId,
      refetchOnWindowFocus: false,
    },
  );
  const reduxBoard = useSelector(selectCurrentBoard);
  const effectiveBoardName = (reduxBoard?.name || "").trim();
  const viewOnlyBoardNamesSet = new Set(
    CAN_VIEW_BOARD.map((n) => n.toLowerCase().trim()),
  );
  const allowedNamesSet = new Set(
    ALLOWED_BOARD_NAMES.map((n) => n.toLowerCase().trim()),
  );
  const isViewOnlyProdukBoard =
    !!effectiveBoardName &&
    viewOnlyBoardNamesSet.has(effectiveBoardName.toLowerCase());
  const shouldShowProduk =
    isViewOnlyProdukBoard ||
    (effectiveBoardName &&
      allowedNamesSet.has(effectiveBoardName.toLowerCase())) ||
    (typeof boardId === "string" && ALLOWED_BOARD_IDS.has(boardId));
  const {
    selectedCard,
    setSelectedCard,
    isCardDetailOpen,
    openCardDetail,
    closeCardDetail,
    refetchCardDetails,
    isLoadingCardDetails,
  } = useCardDetailContext();

  // Must be declared before any useEffect that references effectiveCard.
  const {
    card: queryCard,
    completeCard,
    incompleteCard,
    updateCard: updateCardDetails,
    isLoading: isCardQueryLoading,
    isError: isCardQueryError,
    refetch: refetchCardQuery,
  } = useCardDetails(
    selectedCard?.id || "",
    selectedCard?.listId || "",
    boardId as string,
    {
      enabled: isCardDetailOpen && !!selectedCard?.id,
    },
  );

  // Merge: use React Query data as primary source, fallback to context state.
  // Fixes blank name/description when opening card via notification URL
  // (selectedCard is initially minimal { id, listId } until context syncs).
  const effectiveCard = queryCard
    ? { ...(selectedCard || {}), ...queryCard } as Card
    : selectedCard;
  const resolvedCardName =
    resolveCardName(effectiveCard) || resolveCardName(selectedCard);

  const boardName =
    currentBoard?.name ||
    reduxBoard?.name ||
    cachedBoardName ||
    process.env.NEXT_PUBLIC_APP_TITLE ||
    "Ozzy Clothing Production";
  const cardIdQuery = sanitizeQueryParamId(searchParams.get("cardId"));
  const listIdQuery = sanitizeQueryParamId(searchParams.get("listId"));
  const reviewNotificationId = sanitizeQueryParamId(searchParams.get("notificationId"));
  const reviewCommentId = sanitizeQueryParamId(searchParams.get("commentId"));

  useEffect(() => {
    if (typeof document === "undefined") return;
    const cardName = resolvedCardName;
    const desiredTitle =
      isCardDetailOpen && cardName
        ? `${cardName} | ${boardName}`
        : boardName;

    // Next.js can update <title> after navigation; re-apply on next ticks to win.
    document.title = desiredTitle;
    const t0 = window.setTimeout(() => {
      if (document.title !== desiredTitle) document.title = desiredTitle;
    }, 0);
    const t1 = window.setTimeout(() => {
      if (document.title !== desiredTitle) document.title = desiredTitle;
    }, 80);

    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
    };
  }, [
    isCardDetailOpen,
    resolvedCardName,
    boardName,
    cardIdQuery,
    listIdQuery,
  ]);

  useEffect(() => {
    if (!isCardDetailOpen || !selectedCard?.id || resolvedCardName) {
      return;
    }

    let cancelled = false;
    void cardDetails(selectedCard.id, boardId as string)
      .then((response) => {
        if (cancelled || !response?.data?.id) {
          return;
        }

        const fetchedCard = response.data;
        const fetchedName = String(fetchedCard.name || "").trim();
        if (!fetchedName) {
          return;
        }

        const fetchedListId =
          fetchedCard.listId ||
          (fetchedCard as any).list_id ||
          selectedCard.listId;

        setSelectedCard((prev) => {
          if (prev && prev.id !== selectedCard.id) {
            return prev;
          }
          return {
            ...(prev || {}),
            ...fetchedCard,
            listId: fetchedListId,
          } as Card;
        });
      })
      .catch(() => {
        // keep existing behavior if fallback fetch fails
      });

    return () => {
      cancelled = true;
    };
  }, [boardId, isCardDetailOpen, resolvedCardName, selectedCard?.id, selectedCard?.listId, setSelectedCard]);

  useEffect(() => {
    if (!isCardDetailOpen) {
      setIsEditingTitle(false);
      setNewTitle("");
      return;
    }

    // Prevent stale edit state when switching cards
    setIsEditingTitle(false);
    setNewTitle("");
  }, [isCardDetailOpen, selectedCard?.id]);
  const currentUser = useSelector(selectUser);
  const SUPER_ADMIN_ROLE_ID = "f97c942c-5d0c-49c3-b74d-5b149c08634f";
  const userRole = (currentUser?.role?.name || "").trim().toLowerCase();
  const isSuperAdmin = currentUser?.role?.id === SUPER_ADMIN_ROLE_ID;
  const normalizedBoardName = effectiveBoardName.trim().toLowerCase();
  const isDatelineBoard =
    normalizedBoardName === "dateline" || boardId === "Dateline";
  const isListPOOutletBoard = normalizedBoardName === "list po | outlet";
  const canShowListNamaBoard = isDatelineBoard || isListPOOutletBoard;
  const roleIn = (roles: string[]) =>
    roles.some((r) => r.toLowerCase() === userRole);
  const canMaterialRequirement =
    isSuperAdmin ||
    (isDatelineBoard && roleIn(["Admin Produksi", "Kepala Produksi"]));
  const canAccessorySection =
    isSuperAdmin ||
    (isDatelineBoard &&
      roleIn(["Admin Produksi", "Kepala Produksi", "Warehouse Bahan"]));
  const canPOSection =
    isSuperAdmin ||
    (isDatelineBoard && roleIn(["Admin Produksi", "Kepala Produksi"]));
  const canOpenJmlStitch =
    isSuperAdmin ||
    (isDatelineBoard && roleIn(["Kepala Produksi", "SPV Desainer Bordir"]));
  const canOpenJmlSablon =
    isSuperAdmin ||
    (isDatelineBoard && roleIn(["Kepala Produksi", "Admin Produksi"]));
  const canOpenListNama =
    isSuperAdmin ||
    (canShowListNamaBoard &&
      roleIn([
        "Desainer Outlet",
        "SPV Desainer Outlet",
        "Desainer Bordir",
        "SPV Desainer Bordir",
        "Warehouse Bahan",
        "Warehouse Produk",
        "Kepala Produksi",
        "Admin Produksi",
        "Deal Maker",
        "SPV Deal Maker",
        "SPV Outlet",
        "SPV Finishing",
      ]));
  // Resi hanya relevan setelah kartu sampai di tahap menunggu nomor resi.
  const { lists: boardLists } = useLists(boardId as string);
  const isWaitingForResiList = canInputResi(boardLists, selectedCard?.listId);
  const [isComplete, setIsComplete] = useState<boolean>(false);
  const listSelectionRef = useRef<SelectionRef>(null);
  const [isEditingTitle, setIsEditingTitle] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>("");
  const skipNextTitleBlurSaveRef = useRef(false);
  // Only need mutations; avoid fetching full list data just to update a card
  const { updateCard } = useCardMutationsOnly();
  const queryClient = useQueryClient();
  const {
    cardMembers,
    addMember,
    isAddingMember,
    refetch: refetchMember,
    removeMember,
  } = useCardMembers(selectedCard?.id || "", {
    enabled:
      isCardDetailOpen &&
      !!selectedCard?.id &&
      !(selectedCard?.members && selectedCard.members.length > 0),
  });
  const { cardLabels, allLabels } = useLabels(
    workspaceId as string,
    selectedCard?.id,
    undefined,
    {
      enabled:
        isCardDetailOpen &&
        !!selectedCard?.id &&
        !(selectedCard?.labels && selectedCard.labels.length > 0),
    },
  );
  const { cardActivities } = useCardActivity(selectedCard?.id || "", {
    enabled: isCardDetailOpen && !!selectedCard?.id,
  });
  const effectiveMembers = useMemo(
    () =>
      selectedCard?.members && selectedCard.members.length > 0
        ? selectedCard.members
        : cardMembers || [],
    [selectedCard?.members, cardMembers],
  );
  const effectiveLabels = useMemo(
    () =>
      selectedCard?.labels && selectedCard.labels.length > 0
        ? (selectedCard.labels as CardLabel[])
        : (cardLabels as CardLabel[]) || [],
    [selectedCard?.labels, cardLabels],
  );
  const [openAddMember, setOpenAddMember] = useState<boolean>(false);
  const [openLabel, setOpenLabel] = useState<boolean>(false);
  const [openDates, setOpenDates] = useState<boolean>(false);

  // Get board permissions
  const { canUpdateCard, canManageCardAttachments, canGenerateQR } =
    useBoardPermissionsContext();
  const roleLower = userRole; // Alias for consistency with toolbar logic
  const [dashcardModalCard, setDashcardModalCard] = useState<Card | null>(null);
  const [isDashcardModalOpen, setIsDashcardModalOpen] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [isUploadingDrop, setIsUploadingDrop] = useState(false);
  const [isActionsPopoverOpen, setIsActionsPopoverOpen] = useState(false);
  const isDevMode = useDevMode();
  const [quickUploadLoading, setQuickUploadLoading] = useState<"camera" | null>(
    null,
  );
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [cameraFacingMode, setCameraFacingMode] = useState<"environment" | "user">("environment");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null); // fallback for older browsers
  const screens = Grid.useBreakpoint();
  const isDesktop = !!screens.md;

  // --- Toolbar Logic Extraction ---
  // State for Toolbar Actions
  const [openAttach, setOpenAttach] = useState(false);
  const [openBuktiModal, setOpenBuktiModal] = useState(false);
  const [openStampModal, setOpenStampModal] = useState(false);
  const [openPOModal, setOpenPOModal] = useState(false);
  const [openBuatSOModal, setOpenBuatSOModal] = useState(false);
  const [openFUPelunasanModal, setOpenFUPelunasanModal] = useState(false);
  const [selectedFUPelunasan, setSelectedFUPelunasan] = useState<string>();
  const [isUploadingFUPelunasan, setIsUploadingFUPelunasan] = useState(false);
  const fuPelunasanInputRef = useRef<HTMLInputElement | null>(null);
  const [openJmlStitchModal, setOpenJmlStitchModal] = useState(false);
  const [openJmlSablonModal, setOpenJmlSablonModal] = useState(false);
  const [openListNamaModal, setOpenListNamaModal] = useState(false);
  const [openShipmentModal, setOpenShipmentModal] = useState(false);
  const [isPOPelengkap, setIsPOPelengkap] = useState(false);

  // Refs for PO logic
  const poUploadSequenceRef = useRef(0);
  const poGeneratedNamesRef = useRef<Set<string>>(new Set());

  const { cardCustomFields, isLoading: isLoadingCardCustomFields, setValueAsync } =
    useCardCustomField(selectedCard?.id || "", workspaceId as string, {
      enabled: !!selectedCard?.id && !!workspaceId,
    });
  const { customFields } = useCustomFields(workspaceId as string);

  const noFakturValue = useMemo(() => {
    const normalizeId = (field: any) =>
      String(
        field?.id ?? field?.customFieldId ?? field?.custom_field_id ?? "",
      ).trim();

    const getValue = (field: any) => {
      const raw =
        field?.valueString ??
        field?.value_string ??
        field?.valueOption ??
        field?.value_option ??
        field?.valueNumber ??
        field?.value_number ??
        "";
      return raw === null || raw === undefined ? "" : String(raw).trim();
    };

    const sources: any[][] = [
      Array.isArray(cardCustomFields) ? cardCustomFields : [],
      Array.isArray(selectedCard?.customFields)
        ? selectedCard?.customFields
        : [],
    ];

    const NO_FAKTUR_CUSTOM_FIELD_ID = "6c7f05f1-85bc-42f3-98b2-6a6509cc539c";

    for (const fields of sources) {
      const byId = fields.find(
        (f: any) => normalizeId(f) === NO_FAKTUR_CUSTOM_FIELD_ID,
      );
      const byName = fields.find(
        (f: any) =>
          String(f?.name || "")
            .trim()
            .toLowerCase() === "no faktur",
      );

      const v1 = byId ? getValue(byId) : "";
      if (v1) return v1;

      const v2 = byName ? getValue(byName) : "";
      if (v2) return v2;
    }

    return String((selectedCard as any)?.noFaktur || "").trim();
  }, [cardCustomFields, selectedCard?.customFields, selectedCard]);

  const isBuatSODisabled = isLoadingCardCustomFields || !!noFakturValue;
  const fuPelunasanField = cardCustomFields?.find(
    (field: any) => field?.name?.trim().toLowerCase() === "fu pelunasan",
  ) || customFields?.find(
    (field: any) => field?.name?.trim().toLowerCase() === "fu pelunasan",
  );
  const canFUPelunasan =
    ["deal maker", "spv deal maker", "fat", "super admin"].includes(roleLower) &&
    !!fuPelunasanField;

  // Role Checks & Permissions for Toolbar
  // const roleLower = (userRole || currentUser?.role?.name || "").trim().toLowerCase(); // Already defined above
  // const isDateline = effectiveBoardName?.toLowerCase() === "dateline"; // Already defined above or partially available
  const canPOActions =
    isSuperAdmin ||
    (isDatelineBoard && roleIn(["admin produksi", "kepala produksi"]));
  const isListPOOutlet =
    effectiveBoardName?.toLowerCase() === "list po | outlet";
  // Delivery board does not expose toolbar Generate QR (Dateline-only).
  const canBukti =
    isSuperAdmin ||
    (isListPOOutlet && roleIn(["deal maker", "spv deal maker"]));
  const canStamp = isSuperAdmin || roleIn(["spv desainer outlet", "desainer outlet"]);
  const canGenerateQRPermission =
    isDatelineBoard &&
    (isSuperAdmin ||
      (canGenerateQR && canGenerateQR()) ||
      roleLower !== "kurir");
  const canAccessDatelineCamera =
    isDatelineBoard ||
    (canManageCardAttachments && canManageCardAttachments());

  // Attachment Logic for Toolbar
  const { cardAttachments, addAttachment, addAttachmentAsync, refetch: refetchCardAttachments } = useCardAttachment(
    selectedCard?.id || "",
  );
  const uploadedFUPelunasanOptions = useMemo(
    () => new Set(
      (cardAttachments || [])
        .filter((attachment: any) => attachment.metadata?.category === "FU Pelunasan")
        .map((attachment: any) => attachment.metadata?.fuPelunasanOption)
        .filter((value): value is string => Boolean(value)),
    ),
    [cardAttachments],
  );

  const hasBuktiAttachment = () => {
    return cardAttachments?.some(
      (attachment: any) =>
        attachment.attachableType === EnumAttachmentType.File &&
        attachment.file?.name?.toLowerCase().startsWith("bukti"),
    );
  };

  const hasStampAttachment = () => {
    return cardAttachments?.some(
      (attachment: any) =>
        attachment.attachableType === EnumAttachmentType.File &&
        attachment.file?.name?.startsWith("STAMP"),
    );
  };

  // PO Logic
  useEffect(() => {
    if (openPOModal) {
      poUploadSequenceRef.current = 0;
      poGeneratedNamesRef.current = new Set();
      setIsPOPelengkap(false);
    }
  }, [openPOModal]);

  const buildPOFileName = (originalName: string) => {
    const dotIndex = originalName.lastIndexOf(".");
    const base = dotIndex >= 0 ? originalName.slice(0, dotIndex) : originalName;
    const ext = dotIndex >= 0 ? originalName.slice(dotIndex) : "";
    const prefix = isPOPelengkap ? "PO Pelengkap - " : "PO - ";

    const existingNames = (cardAttachments || [])
      .filter(
        (attachment: any) =>
          attachment.attachableType === EnumAttachmentType.File &&
          attachment.type === EnumCardAttachmentType.PO,
      )
      .map((att: any) => att.file?.name || att.name)
      .filter(Boolean) as string[];

    let index = 0;
    let candidate = `${prefix}${base}${ext}`;
    while (
      existingNames.includes(candidate) ||
      poGeneratedNamesRef.current.has(candidate)
    ) {
      index += 1;
      candidate = `${prefix}${base} (${index})${ext}`;
    }

    poGeneratedNamesRef.current.add(candidate);
    return candidate;
  };

  const handleBuktiUpload = (file: File, result: any) => {
    // Called per-file by UploadModal — don't close modal here, it closes itself after all files
    if (result && selectedCard) {
      addAttachment({
        cardId: selectedCard.id,
        attachableType: EnumAttachmentType.File,
        attachableId: result.id,
        isCover: false,
        type: EnumCardAttachmentType.Bukti,
      });
    }
  };

  const handleStampUpload = async (file: File, result: any) => {
    if (result && selectedCard) {
      await new Promise<void>((resolve, reject) => {
        addAttachment(
          {
            cardId: selectedCard.id,
            attachableType: EnumAttachmentType.File,
            attachableId: result.id,
            isCover: false,
            type: EnumCardAttachmentType.Attachment,
          },
          {
            onSuccess: () => resolve(),
            onError: (error) => reject(error),
          },
        );
      });

      await api.post("/pos/update-stamp", { cardId: selectedCard.id });
    }
  };

  const handlePOUpload = (file: File, result: any) => {
    // Called per-file by UploadModal — don't close modal here, it closes itself after all files
    if (result && selectedCard) {
      addAttachment({
        cardId: selectedCard.id,
        attachableType: EnumAttachmentType.File,
        attachableId: result.id,
        isCover: false,
        type: EnumCardAttachmentType.PO,
      });
    }
  };

  const handleFUPelunasanUpload = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    const option = selectedFUPelunasan?.trim();
    if (!file || !option || !fuPelunasanField?.id || !selectedCard) return;
    if (!file.type.startsWith("image/")) {
      message.error("FU Pelunasan harus berupa screenshot gambar");
      return;
    }

    const hasExistingOption = (cardAttachments || []).some(
      (attachment: any) =>
        attachment.metadata?.category === "FU Pelunasan" &&
        attachment.metadata?.fuPelunasanOption === option,
    );
    if (hasExistingOption) {
      message.error(`${option} sudah memiliki attachment`);
      return;
    }

    setIsUploadingFUPelunasan(true);
    try {
      const selectedOptionLabel =
        fuPelunasanField.options?.find((candidate: any) => candidate.value === option)?.label || option;
      const extension = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")) : "";
      const safeName = String(selectedOptionLabel)
        .trim()
        .replace(/[\\/:*?"<>|]+/g, "-")
        .replace(/\s+/g, " ");
      const renamedFile = new File([file], `${safeName}${extension}`, {
        type: file.type,
        lastModified: file.lastModified,
      });
      const uploadResponse = await uploadFile(renamedFile, { cardId: selectedCard.id });
      const uploaded = uploadResponse?.data;
      if (!uploaded?.id) throw new Error("Upload did not return a file");

      await addAttachmentAsync({
        cardId: selectedCard.id,
        attachableType: EnumAttachmentType.File,
        attachableId: uploaded.id,
        isCover: false,
        type: EnumCardAttachmentType.Attachment,
        metadata: { category: "FU Pelunasan", fuPelunasanOption: option },
      });

      const updatedData = fuPelunasanField.type === "dropdown"
        ? { valueOption: option }
        : { valueString: option };
      await setValueAsync({ customFieldId: fuPelunasanField.id, updatedData });
      setSelectedFUPelunasan(undefined);
      setOpenFUPelunasanModal(false);
      await refetchCardAttachments?.();
      message.success(`${option} berhasil diupload`);
    } catch (error: any) {
      message.error(error?.response?.data?.message || error?.message || "FU Pelunasan gagal diupload");
    } finally {
      setIsUploadingFUPelunasan(false);
      if (fuPelunasanInputRef.current) fuPelunasanInputRef.current.value = "";
    }
  };

  const handleGenerateQR = async () => {
    if (!selectedCard?.id) {
      message.error("No card selected for QR generation");
      return;
    }
    try {
      const blob = await generateQRCodesPDF(selectedCard.id);
      const url = URL.createObjectURL(blob);
      const newWindow = window.open(url, "_blank");
      if (newWindow) {
        setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1000);
        message.success("QR code PDF generated successfully!");
      } else {
        message.error(
          "Failed to open PDF. Please check your popup blocker settings.",
        );
      }
    } catch (error) {
      console.error("Error generating QR PDF:", error);
      message.error("Failed to generate QR code PDF. Please try again.");
    }
  };

  const handleOpenDashcardDetail = useCallback((card: Card) => {
    setDashcardModalCard(card);
    setIsDashcardModalOpen(true);
  }, []);

  useEffect(() => {
    if (!selectedCard) {
      setIsDashcardModalOpen(false);
      setDashcardModalCard(null);
      return;
    }

    if (selectedCard.type === "dashcard") {
      setDashcardModalCard(selectedCard);
      setIsDashcardModalOpen(true);
    }
  }, [selectedCard]);

  // ... (omitted code)

  // ... (omitted code)

  useEffect(() => {
    if (!selectedCard) {
      setIsDashcardModalOpen(false);
      setDashcardModalCard(null);
      return;
    }

    if (selectedCard.type === "dashcard") {
      setDashcardModalCard(selectedCard);
      setIsDashcardModalOpen(true);
    } else {
      setIsDashcardModalOpen(false);
      setDashcardModalCard(null);
    }
  }, [selectedCard]);

  useEffect(() => {
    if (isDesktop) {
      setIsActionsPopoverOpen(false);
    }
  }, [isDesktop]);

  const onCompletionChange = (e: CheckboxChangeEvent) => {
    e.stopPropagation();
    if (!canUpdateCard()) {
      return;
    }
    const isComplete = e.target.checked;
    if (isComplete) {
      completeCard({
        listId: selectedCard?.listId || "",
        cardId: selectedCard?.id || "",
      });
    } else {
      incompleteCard({
        listId: selectedCard?.listId || "",
        cardId: selectedCard?.id || "",
      });
    }
  };

  const handleFilesUpload = useCallback(
    async (files: FileList | null, toastKey?: string) => {
      if (!files || !selectedCard?.id) return;
      const filesToUpload = Array.from(files);
      const totalBytes = filesToUpload.reduce((sum, file) => sum + file.size, 0);
      let completedBytes = 0;
      setIsUploadingDrop(true);
      try {
        for (let index = 0; index < filesToUpload.length; index += 1) {
          const file = filesToUpload[index];
          const fileStartedAt = Date.now();
          const res = await uploadFile(file, {
            cardId: selectedCard.id,
            onUploadProgress: (event: AxiosProgressEvent) => {
              if (!toastKey) return;
              const loadedForFile = Math.min(event.loaded, file.size);
              const loaded = completedBytes + loadedForFile;
              const elapsedSeconds = Math.max((Date.now() - fileStartedAt) / 1000, 0.1);
              const speed = event.rate ?? event.loaded / elapsedSeconds;
              message.loading({
                key: toastKey,
                content: `Uploading ${index + 1}/${filesToUpload.length} · ${formatUploadProgress(loaded, totalBytes, speed)}`,
                duration: 0,
              });
            },
          });
          completedBytes += file.size;
          const uploaded = res?.data;
          if (uploaded?.id) {
            await new Promise<void>((resolve, reject) => {
              addAttachment(
                {
                  cardId: selectedCard.id,
                  attachableType: EnumAttachmentType.File,
                  attachableId: uploaded.id,
                  isCover: false,
                  type: EnumCardAttachmentType.Attachment,
                },
                {
                  onSuccess: () => resolve(),
                  onError: (error) => reject(error),
                },
              );
            });
          }
        }
        message.success("File(s) uploaded");
        refetchCardDetails?.();
      } catch (err: any) {
        console.error("Drag/drop upload failed", err);
        message.error(err?.message || "Upload failed");
      } finally {
        setIsUploadingDrop(false);
      }
    },
    [addAttachment, refetchCardDetails, selectedCard?.id],
  );

  const handleQuickUpload = useCallback(
    async (file: File) => {
      if (!selectedCard?.id) return;
      setQuickUploadLoading("camera");
      const toastKey = `quick-upload-camera`;
      const startedAt = Date.now();
      message.loading({
        key: toastKey,
        content: `Uploading · ${formatUploadProgress(0, file.size, 0)}`,
        duration: 0,
      });
      try {
        const res = await uploadFile(file, {
          cardId: selectedCard.id,
          onUploadProgress: (event: AxiosProgressEvent) => {
            const elapsedSeconds = Math.max((Date.now() - startedAt) / 1000, 0.1);
            message.loading({
              key: toastKey,
              content: `Uploading · ${formatUploadProgress(Math.min(event.loaded, file.size), file.size, event.rate ?? event.loaded / elapsedSeconds)}`,
              duration: 0,
            });
          },
        });
        const uploaded = res?.data;
        if (uploaded?.id) {
          await new Promise<void>((resolve, reject) => {
            addAttachment(
              {
                cardId: selectedCard.id,
                attachableType: EnumAttachmentType.File,
                attachableId: uploaded.id,
                isCover: false,
                type: EnumCardAttachmentType.Attachment,
              },
              {
                onSuccess: () => resolve(),
                onError: (error) => reject(error),
              },
            );
          });
        }
        message.success({ key: toastKey, content: "Uploaded" });
        refetchCardDetails?.();
      } catch (err: any) {
        message.error({
          key: toastKey,
          content: err?.message || "Upload failed",
        });
      } finally {
        setQuickUploadLoading(null);
      }
    },
    [addAttachment, refetchCardDetails, selectedCard?.id],
  );

  const stopCameraStream = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
    streamRef.current = null;
    if (videoRef.current) {
      (videoRef.current as any).srcObject = null;
    }
  }, []);

  const isMobileDevice = useCallback(() => {
    if (typeof navigator === "undefined") return false;
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  }, []);

  const drawWibTimestamp = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number) => {
      const now = new Date();
      const gmt7 = new Date(now.getTime() + 7 * 60 * 60 * 1000);
      const pad = (n: number) => String(n).padStart(2, "0");
      const timestamp = `${gmt7.getUTCFullYear()}-${pad(gmt7.getUTCMonth() + 1)}-${pad(gmt7.getUTCDate())} ${pad(gmt7.getUTCHours())}:${pad(gmt7.getUTCMinutes())}:${pad(gmt7.getUTCSeconds())} WIB`;
      const fontSize = Math.max(16, Math.round(height * 0.028));
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      const padding = Math.round(fontSize * 0.6);
      const textMetrics = ctx.measureText(timestamp);
      const bgX = width - padding - textMetrics.width - 8;
      const bgY = height - padding - fontSize - 4;
      const bgW = textMetrics.width + 16;
      const bgH = fontSize + 8;
      ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
      ctx.beginPath();
      ctx.roundRect(bgX, bgY, bgW, bgH, 4);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(timestamp, width - padding, height - padding);
    },
    [],
  );

  const addTimestampToImageFile = useCallback(
    async (sourceFile: File): Promise<File> => {
      const objectUrl = URL.createObjectURL(sourceFile);
      let image: HTMLImageElement | null = null;
      let canvas: HTMLCanvasElement | null = null;
      try {
        image = await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = objectUrl;
        });

        const srcWidth = image.naturalWidth || image.width;
        const srcHeight = image.naturalHeight || image.height;
        if (!srcWidth || !srcHeight) return sourceFile;

        // Cap dimensions to avoid huge canvases on high-res phone cameras
        // (full-res decode+canvas per capture causes memory pressure and heat on mobile)
        const MAX_DIMENSION = 2560;
        const scale = Math.min(1, MAX_DIMENSION / Math.max(srcWidth, srcHeight));
        const width = Math.round(srcWidth * scale);
        const height = Math.round(srcHeight * scale);

        canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return sourceFile;

        ctx.drawImage(image, 0, 0, width, height);
        drawWibTimestamp(ctx, width, height);

        const blob: Blob | null = await new Promise((resolve) =>
          canvas!.toBlob(resolve, "image/jpeg", 0.9),
        );
        if (!blob) return sourceFile;

        return new File([blob], `camera-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
      } finally {
        URL.revokeObjectURL(objectUrl);
        // Release image and canvas memory explicitly (mobile browsers are
        // slow to GC large canvas/image buffers, which causes the crash + heat).
        if (image) {
          image.onload = null;
          image.onerror = null;
          image.src = "";
        }
        if (canvas) {
          canvas.width = 0;
          canvas.height = 0;
        }
      }
    },
    [drawWibTimestamp],
  );

  const startCameraStream = useCallback(async (facingMode: "environment" | "user") => {
    const media = (navigator as any).mediaDevices;
    if (!media?.getUserMedia) return;

    // Stop existing stream before starting new one
    const existingStream = streamRef.current;
    if (existingStream) {
      existingStream.getTracks().forEach((t) => t.stop());
    }

    const stream: MediaStream = await media.getUserMedia({
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    });
    streamRef.current = stream;
    if (videoRef.current) {
      (videoRef.current as any).srcObject = stream;
      await videoRef.current.play?.();
    }
  }, []);

  const openCamera = useCallback(async () => {
    if (quickUploadLoading) return;
    if (typeof navigator === "undefined") return;

    if (isMobileDevice()) {
      cameraInputRef.current?.click();
      return;
    }

    const media = (navigator as any).mediaDevices;
    if (!media?.getUserMedia) {
      // Fallback: may show chooser (device dependent)
      cameraInputRef.current?.click();
      return;
    }

    try {
      setIsCameraModalOpen(true);
      await startCameraStream(cameraFacingMode);
    } catch (err: any) {
      setIsCameraModalOpen(false);
      message.error(err?.message || "Failed to open camera");
    }
  }, [quickUploadLoading, isMobileDevice, cameraFacingMode, startCameraStream]);

  const handleNativeCameraCapture = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;

      // Mobile native camera flow: upload original file directly.
      // Re-decoding + canvas timestamp rendering is memory-heavy on some phones/webviews
      // and is the most likely cause of the crash after returning from camera.
      void handleQuickUpload(file);
    },
    [handleQuickUpload],
  );

  const swapCamera = useCallback(async () => {
    const newMode = cameraFacingMode === "environment" ? "user" : "environment";
    setCameraFacingMode(newMode);
    try {
      await startCameraStream(newMode);
    } catch (err: any) {
      message.error("Failed to switch camera");
    }
  }, [cameraFacingMode, startCameraStream]);

  const captureAndUpload = useCallback(async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    if (!width || !height) {
      message.error("Camera not ready");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      message.error("Failed to capture image");
      return;
    }

    ctx.drawImage(video, 0, 0, width, height);

    drawWibTimestamp(ctx, width, height);

    const blob: Blob | null = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9),
    );

    // Release canvas memory explicitly before continuing
    canvas.width = 0;
    canvas.height = 0;

    if (!blob) {
      message.error("Failed to capture image");
      return;
    }

    const filename = `camera-${Date.now()}.jpg`;
    const file = new File([blob], filename, { type: "image/jpeg" });
    stopCameraStream();
    setIsCameraModalOpen(false);
    void handleQuickUpload(file);
  }, [drawWibTimestamp, handleQuickUpload, stopCameraStream]);

  useEffect(() => {
    if (!isCameraModalOpen) {
      stopCameraStream();
    }
    return () => stopCameraStream();
  }, [isCameraModalOpen, stopCameraStream]);

  useEffect(() => {
    if (!isCardDetailOpen || openJmlStitchModal) {
      setIsDraggingFiles(false);
      return;
    }
    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      // Keep the full-card drop overlay hidden while dragging over the
      // Input Resi modal's own drop zone.
      if ((e.target as HTMLElement)?.closest?.(".shipment-modal")) {
        return;
      }
      setIsDraggingFiles(true);
    };
    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault();
      setIsDraggingFiles(false);
    };
    const handleDrop = (e: DragEvent) => {
      // The Input Resi modal has its own drop zone for the receipt image;
      // let it handle the file instead of attaching it to the whole card.
      if ((e.target as HTMLElement)?.closest?.(".shipment-modal")) {
        return;
      }
      e.preventDefault();
      setIsDraggingFiles(false);
      const dt = e.dataTransfer;
      if (dt?.files?.length) {
        const fileCount = dt.files.length;
        message.loading({
          content: `Uploading ${fileCount} file${fileCount > 1 ? "s" : ""}...`,
          key: "drag-upload",
          duration: 0,
        });
        void handleFilesUpload(dt.files, "drag-upload").finally(() => {
          message.destroy("drag-upload");
        });
      }
    };

    // Handle paste for file attachments and URL links
    const handlePaste = (e: ClipboardEvent) => {
      // Ignore paste if user is typing in an input field
      const target = e.target as HTMLElement;
      const isInputElement =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      if (isInputElement) {
        return;
      }

      // The Input Resi modal handles its own paste for the receipt image.
      if (target?.closest?.(".shipment-modal")) {
        return;
      }

      const clipboardData = e.clipboardData;

      // File paste handling (existing behavior)
      if (clipboardData?.files?.length) {
        e.preventDefault();
        const fileCount = clipboardData.files.length;
        message.loading({
          content: `Uploading ${fileCount} file${fileCount > 1 ? "s" : ""}...`,
          key: "paste-upload",
          duration: 0,
        });
        void handleFilesUpload(clipboardData.files, "paste-upload").finally(() => {
          message.destroy("paste-upload");
        });
        return;
      }

      // URL paste handling – create link attachment
      const text = clipboardData?.getData("text/plain")?.trim();
      if (text && isValidUrl(text) && selectedCard?.id) {
        e.preventDefault();
        addAttachment(
          {
            cardId: selectedCard.id,
            attachableType: EnumAttachmentType.Link,
            type: EnumCardAttachmentType.Attachment,
            isCover: false,
            metadata: {
              url: text,
              displayText: text,
            },
          },
          {
            onSuccess: () => {
              message.success("Link attachment added");
              refetchCardDetails?.();
            },
            onError: (error) => {
              console.error("Failed to add link attachment:", error);
              message.error("Failed to add link attachment");
            },
          },
        );
        return;
      }
    };

    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("dragleave", handleDragLeave);
    window.addEventListener("drop", handleDrop);
    window.addEventListener("paste", handlePaste);
    return () => {
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("dragleave", handleDragLeave);
      window.removeEventListener("drop", handleDrop);
      window.removeEventListener("paste", handlePaste);
    };
  }, [
    addAttachment,
    handleFilesUpload,
    isCardDetailOpen,
    openJmlStitchModal,
    selectedCard?.id,
  ]);

  const handleSaveTitleClick = () => {
    if (!selectedCard) return;

    skipNextTitleBlurSaveRef.current = false;
    const trimmed = newTitle.trim();
    if (!trimmed) {
      setNewTitle(selectedCard.name || "");
      setIsEditingTitle(false);
      return;
    }
    if ((selectedCard.name || "").trim() === trimmed) {
      setIsEditingTitle(false);
      return;
    }
    updateCard(
      {
        cardId: selectedCard.id,
        updates: {
          name: trimmed,
        },
      },
      {
        onSuccess: (data) => {
          if (setSelectedCard) {
            setSelectedCard((prevCard) => {
              if (!prevCard) return prevCard;
              return {
                ...prevCard,
                name: trimmed,
              };
            });
          }
          setNewTitle(trimmed);
          setIsEditingTitle(false);
        },
        onError: (error) => {
          // Title update failed
        },
      },
    );
  };

  const copyCardName = async () => {
    const text = resolvedCardName;
    if (!text.trim()) return;

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else if (typeof document !== "undefined") {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      message.success("Copied");
    } catch (err) {
      message.error("Copy failed");
    }
  };

  const onListChange = (value: string, option: object) => {
    if (!canUpdateCard()) {
      return;
    }
    if (selectedCard) {
      const result = updateCard({
        cardId: selectedCard?.id,
        updates: {
          listId: value,
        },
        listId: selectedCard?.listId,
        destinationListId: value,
      });
    }
  };

  const onUserSelectionChange = (value: string, option: object) => {
    if (!canUpdateCard()) {
      return;
    }
    addMember(value);
  };

  const handleRemoveMember = (memberId: string) => {
    if (!canUpdateCard()) {
      return;
    }
    removeMember(memberId);
  };

  useEffect(() => {
    if (isAddingMember) {
      refetchMember();
    }
  }, [isAddingMember]);

  // Populate LookupCache with labels data
  useEffect(() => {
    if (allLabels && allLabels.length > 0) {
      LookupCache.rememberMany(
        "label",
        allLabels.map((label: any) => ({
          id: label.id,
          name: label.name,
        })),
      );
    }
  }, [allLabels]);

  // Keyboard shortcut: open Label popover with "L" when card detail is focused and not typing
  useEffect(() => {
    if (!isCardDetailOpen) return;

    const handler = (e: KeyboardEvent) => {
      if (
        (e.key === "l" || e.key === "L") &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        const active = document.activeElement as HTMLElement | null;
        const tag = active?.tagName?.toLowerCase();
        const isTyping =
          active &&
          (active.isContentEditable ||
            tag === "input" ||
            tag === "textarea" ||
            tag === "select" ||
            tag === "button");

        if (!isTyping) {
          e.preventDefault();
          setOpenLabel((prev) => !prev);
        }
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isCardDetailOpen]);

  const actionList = (
    <div className="max-h-[70vh] overflow-y-auto">
      <Actions
        boardName={effectiveBoardName}
        userRole={userRole}
        isSuperAdmin={isSuperAdmin}
        card={selectedCard}
        onOpenBuktiModal={() => setOpenBuktiModal(true)}
        onOpenStampModal={() => setOpenStampModal(true)}
        onOpenPOModal={() => setOpenPOModal(true)}
        onOpenBuatSOModal={() => setOpenBuatSOModal(true)}
      />
    </div>
  );

  const headerBlock = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="relative flex items-center gap-2 min-w-0">
        <Checkbox
          className={`custom-circular-checkbox absolute left-0 -ml-6 transition-all duration-300 
                    ${selectedCard?.isComplete ? "completed" : ""} ${
                      !canUpdateCard() ? "opacity-50 cursor-not-allowed" : ""
                    }`}
          checked={selectedCard?.isComplete}
          disabled={!canUpdateCard()}
          onChange={(e) => {
            onCompletionChange(e);
          }}
          onClick={(e) => e.stopPropagation()}
        />
        <div className="flex-1 min-w-0">
          {isEditingTitle ? (
            <div className="flex items-start gap-1">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                onBlur={() => {
                  if (skipNextTitleBlurSaveRef.current) {
                    skipNextTitleBlurSaveRef.current = false;
                    return;
                  }
                  handleSaveTitleClick();
                }}
                autoFocus
                className="font-bold mb-0 ml-2 px-2 py-1 w-full border border-blue-400 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    skipNextTitleBlurSaveRef.current = true;
                    handleSaveTitleClick();
                  } else if (e.key === "Escape") {
                    setNewTitle(resolvedCardName);
                    setIsEditingTitle(false);
                  }
                }}
              />
              <Tooltip title="Copy name">
                <button
                  type="button"
                  className="p-1 rounded hover:bg-gray-100 text-gray-500 hover:text-gray-800 transition-colors"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    void copyCardName();
                  }}
                  aria-label="Copy card name"
                >
                  <Copy size={16} />
                </button>
              </Tooltip>
            </div>
          ) : (
            <div className="flex items-start gap-1 min-w-0">
              <h1
                className={`text-5xl font-bold mb-0 ml-2 px-2 py-1 rounded-md break-words min-w-0 ${
                  canUpdateCard()
                    ? "cursor-pointer hover:bg-gray-50"
                    : "cursor-not-allowed opacity-60"
                }`}
                onClick={() => {
                  if (canUpdateCard()) {
                    setNewTitle(resolvedCardName);
                    setIsEditingTitle(true);
                  }
                }}
              >
                {resolvedCardName || "Untitled Card"}
              </h1>
              <Tooltip title="Copy name">
                <button
                  type="button"
                  className="p-1 rounded hover:bg-gray-100 text-gray-500 hover:text-gray-800 transition-colors flex-shrink-0 mt-1"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    void copyCardName();
                  }}
                  aria-label="Copy card name"
                >
                  <Copy size={16} />
                </button>
              </Tooltip>
            </div>
          )}
        </div>
      </div>
      {!screens.lg && (
        <div className="flex items-center gap-2">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleNativeCameraCapture}
          />

          <Tooltip
            title={canAccessDatelineCamera ? "Open camera" : "You don't have permission"}
          >
            <Button
              size="small"
              type="default"
              loading={quickUploadLoading === "camera"}
              icon={<Camera size={20} />}
              title="Camera"
              onClick={() => {
                if (!canAccessDatelineCamera) return;
                void openCamera();
              }}
            >
              Camera
            </Button>
          </Tooltip>

          <Popover
            open={isActionsPopoverOpen}
            onOpenChange={setIsActionsPopoverOpen}
            trigger="click"
            placement="bottomRight"
            overlayStyle={{ width: 360 }}
            content={
              <div className="w-[300px] h-96 overflow-y-scroll">
                <Actions
                  boardName={effectiveBoardName}
                  userRole={userRole}
                  isSuperAdmin={isSuperAdmin}
                  exclude={[]}
                  card={selectedCard}
                  onOpenBuktiModal={() => setOpenBuktiModal(true)}
                  onOpenStampModal={() => setOpenStampModal(true)}
                  onOpenPOModal={() => setOpenPOModal(true)}
                  onOpenBuatSOModal={() => setOpenBuatSOModal(true)}
                />
              </div>
            }
          >
            <Button
              size="small"
              className="flex items-center gap-2 px-3 py-1 rounded-md"
              type="default"
            >
              <RectangleEllipsis size={16} />
              <span className="text-sm font-semibold">Actions</span>
            </Button>
          </Popover>

          <Modal
            open={isCameraModalOpen}
            onCancel={() => {
              setIsCameraModalOpen(false);
              stopCameraStream();
            }}
            footer={[
              <Button
                key="cancel"
                onClick={() => {
                  setIsCameraModalOpen(false);
                  stopCameraStream();
                }}
              >
                Cancel
              </Button>,
              <Button
                key="swap"
                icon={<SwitchCamera size={16} />}
                onClick={() => void swapCamera()}
              >
                Swap
              </Button>,
              <Button
                key="capture"
                type="primary"
                onClick={() => void captureAndUpload()}
              >
                Capture
              </Button>,
            ]}
            title="Camera"
            width={420}
            centered
            styles={{ body: { padding: 0 } }}
            destroyOnClose
          >
            <div className="w-full bg-black overflow-hidden">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-auto max-h-[45vh] object-contain"
              />
            </div>
          </Modal>
        </div>
      )}
    </div>
  );

  const mainBody = (
    <div className="space-y-3 md:ml-8">
      <div className="flex items-center space-x-2">
        {/* List Section */}
        <div>
          <span className="text-gray-500 text-sm mr-2">in list</span>
          <ListSelection
            ref={listSelectionRef}
            size="small"
            width={"fit-content"}
            value={selectedCard?.listId}
            onChange={onListChange}
            disabled={!isDevMode}
          />
        </div>
      </div>

      <Flex wrap gap="middle">
        {/* Members */}
        {selectedCard &&
          selectedCard.members &&
          selectedCard.members.length > 0 && (
            <div className="space-y-2 text-xs">
              <span className="text-gray-300 font-semibold text-xs block">
                Members
              </span>
              <div>
                <MembersList
                  members={effectiveMembers}
                  membersLength={effectiveMembers?.length || 0}
                  membersLoopLimit={3}
                  openAddMember={openAddMember && canUpdateCard()}
                  setOpenAddMember={setOpenAddMember}
                  onUserSelectionChange={onUserSelectionChange}
                  onRemoveMember={handleRemoveMember}
                />
              </div>
            </div>
          )}

        {/* Labels */}
        {effectiveLabels && effectiveLabels.length > 0 && (
          <div className="space-y-2 text-xs">
            <span className="text-gray-300 font-semibold text-xs block">
              Labels
            </span>
            <div className="flex gap-1">
              {effectiveLabels?.map((label: CardLabel, index: number) => (
                <Tooltip
                  title={`color: ${label.value}, title: ${label.name}`}
                  key={index}
                >
                  <Tag color={label.value} className="rounded-md">
                    {label?.name}
                  </Tag>
                </Tooltip>
              ))}
            </div>
          </div>
        )}

        {/* Time in List */}
        <div className="space-y-2 text-xs">
          <span className="text-gray-300 font-semibold text-xs block">
            Time in List
          </span>
          <Button size="small" className="rounded-md hover:bg-gray-50">
            {selectedCard?.timeInLists?.find(
              (item) => item.listId == selectedCard.listId,
            )?.formattedTimeInList || "0m"}
          </Button>
        </div>

        {/* Time on Board */}
        <div className="space-y-2 text-xs">
          <span className="text-gray-300 font-semibold text-xs block">
            Time on Board
          </span>
          <Button size="small" className="rounded-md hover:bg-gray-50">
            {selectedCard?.formattedTimeInBoard || "0m"}
          </Button>
        </div>

        {/* Start and Due Dates Display Only - Edit via Toolbar */}
        {selectedCard && (selectedCard.dueDate || selectedCard.startDate) && (
          <div className="space-y-2 text-xs">
            <span className="text-gray-300 font-semibold text-xs block">
              Dates
            </span>
            <Button
              icon={<Clock size={12} />}
              size="small"
              className="rounded-md hover:bg-gray-50"
              onClick={() => setOpenDates(true)}
            >
              <CardDateDisplay card={selectedCard} />
            </Button>
          </div>
        )}

        {selectedCard && canMaterialRequirement && (
          <div className="space-y-2 text-xs">
            <span className="text-gray-300 font-semibold text-xs block">
              Material Requirements
            </span>
            <Checkbox
              checked={selectedCard.bahan || false}
              onChange={(e: CheckboxChangeEvent) => {
                if (!canUpdateCard()) return;

                const newBahanValue = e.target.checked;

                // Update local state immediately for better UX
                // When checking bahan and no POs exist yet, optimistically set poAmount to 1
                // (the backend will also create the PO, but this makes the UI update instantly)
                const updatedCard = {
                  ...selectedCard,
                  bahan: newBahanValue,
                  ...(newBahanValue &&
                  (!selectedCard.poAmount || selectedCard.poAmount <= 0)
                    ? { poAmount: 1 }
                    : {}),
                };
                setSelectedCard(updatedCard);
                updateCardDetails({ bahan: newBahanValue });

                // When checking bahan, invalidate PO queries after a short delay
                // to give the backend time to auto-create the PO
                if (newBahanValue) {
                  setTimeout(() => {
                    queryClient.invalidateQueries({
                      queryKey: ["pos", selectedCard.id],
                    });
                    queryClient.invalidateQueries({
                      queryKey: ["pos-size-assignment", selectedCard.id],
                    });
                  }, 1500);
                }
              }}
              className="text-sm"
            >
              Butuh Bahan
            </Checkbox>
          </div>
        )}

        {selectedCard && canMaterialRequirement && (
          <div className="space-y-2 text-xs">
            <span className="text-gray-300 font-semibold text-xs block">
              Aksesoris
            </span>
            <Checkbox
              checked={selectedCard.accessories || false}
              onChange={(e: CheckboxChangeEvent) => {
                if (!canUpdateCard()) return;
                const newValue = e.target.checked;
                const updatedCard = {
                  ...selectedCard,
                  accessories: newValue,
                };
                setSelectedCard(updatedCard);
                updateCardDetails({ accessories: newValue });
              }}
              className="text-sm"
            >
              Butuh Aksesoris
            </Checkbox>
          </div>
        )}

        {selectedCard && canPOSection && (
          <POAmount card={selectedCard} setSelectedCard={setSelectedCard} />
        )}

        {selectedCard && (canPOSection || canOpenJmlStitch || canOpenListNama) && (
          <POSizeAssignment
            card={selectedCard}
            setSelectedCard={setSelectedCard}
            showManagePOButton={canPOSection}
            canOpenJmlStitch={canOpenJmlStitch}
            onOpenJmlStitchModal={() => setOpenJmlStitchModal(true)}
            canOpenJmlSablon={canOpenJmlSablon}
            onOpenJmlSablonModal={() => setOpenJmlSablonModal(true)}
            onOpenListNamaModal={() => setOpenListNamaModal(true)}
            onOpenShipmentModal={() => setOpenShipmentModal(true)}
            canInputResi={isWaitingForResiList}
          />
        )}
      </Flex>

      {selectedCard && (
        <Description
          card={effectiveCard || selectedCard}
          setSelectedCard={setSelectedCard}
          isReviewTarget={Boolean(reviewNotificationId && !reviewCommentId)}
        />
      )}

      {selectedCard &&
        shouldShowProduk &&
        selectedCard?.type !== "dashcard" && (
          <CollapsibleSection
            title="Produk"
            defaultExpanded={true}
            icon={
              <svg
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M9 1v6m6-6v6" />
              </svg>
            }
          >
            <ProdukFields
              card={selectedCard}
              setCard={setSelectedCard}
              viewOnly={isViewOnlyProdukBoard}
            />
          </CollapsibleSection>
        )}

      {selectedCard &&
        selectedCard?.location &&
        selectedCard?.location != "" &&
        selectedCard?.type !== "dashcard" && (
          <LocationDisplay coordinate={selectedCard?.location} />
        )}

      {selectedCard && selectedCard?.type !== "dashcard" && (
        <CollapsibleSection
          title="Custom Fields"
          defaultExpanded={true}
          icon={<TextCursorInput size={18} />}
        >
          <CustomFields
            card={selectedCard}
            setCard={setSelectedCard}
            isSuperAdmin={isSuperAdmin}
          />
        </CollapsibleSection>
      )}

      {selectedCard?.type == "dashcard" && (
        <Dashcard card={selectedCard} onOpenDetail={handleOpenDashcardDetail} />
      )}
      {/* 
      {selectedCard?.id && (
        <AdditionalFields cardId={selectedCard.id} />
      )} */}

      {selectedCard?.bahan && (
        <CollapsibleSection
          title="Bahan Fields"
          defaultExpanded={false}
          icon={<ShirtIcon size={18} />}
        >
          <BahanFields
            cardId={selectedCard?.id || ""}
            workspaceId={workspaceId}
          />
        </CollapsibleSection>
      )}

      {selectedCard?.accessories && canAccessorySection && (
        <CollapsibleSection
          title="Aksesoris"
          defaultExpanded={false}
          icon={<Puzzle size={18} />}
        >
          <AccessoryFields
            cardId={selectedCard?.id || ""}
            workspaceId={workspaceId}
            productId={selectedCard?.productId}
          />
        </CollapsibleSection>
      )}

      {selectedCard && selectedCard?.type !== "dashcard" && (
        <CollapsibleSection
          title="Request Fields"
          defaultExpanded={false}
          icon={
            <svg
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M12 4L4 20h16L12 4z" />
            </svg>
          }
        >
          <RequestFields />
        </CollapsibleSection>
      )}

      {selectedCard && (
        <CollapsibleSection
          title="Bordir"
          defaultExpanded={false}
          icon={<Scissors size={18} />}
        >
          <StitchSection
            card={selectedCard}
            workspaceId={workspaceId as string}
            boardId={boardId as string}
          />
        </CollapsibleSection>
      )}

      {selectedCard && (
        <CollapsibleSection
          title="Sablon"
          defaultExpanded={false}
          icon={<Printer size={18} />}
        >
          <SablonSection
            card={selectedCard}
            workspaceId={workspaceId as string}
            boardId={boardId as string}
          />
        </CollapsibleSection>
      )}

      {selectedCard && (
        <CollapsibleSection
          title="Time in Lists"
          defaultExpanded={false}
          icon={<ListRestart size={18} />}
        >
          <CardTimeInList card={selectedCard} setCard={setSelectedCard} />
        </CollapsibleSection>
      )}

      {selectedCard && selectedCard?.type !== "dashcard" && (
        <CollapsibleSection
          title="Split Job Fields"
          defaultExpanded={false}
          icon={<CheckSquare size={18} />}
        >
          <SplitJobFields card={selectedCard} setCard={setSelectedCard} />
        </CollapsibleSection>
      )}

      {selectedCard && selectedCard?.type !== "dashcard" && (
        <CollapsibleSection
          title="Checklist"
          defaultExpanded={true}
          icon={<CheckSquare size={18} />}
        >
          <ChecklistFields />
        </CollapsibleSection>
      )}

      {selectedCard && (
        <CollapsibleSection
          title="Attachments"
          defaultExpanded={true}
          icon={<Paperclip size={18} />}
        >
          <Attachments
            card={selectedCard}
            setCard={setSelectedCard}
            currentUser={currentUser}
          />
        </CollapsibleSection>
      )}
    </div>
  );

  // Define Toolbar components
  // Define Toolbar components (consolidated)

  // 1. Labels
  const toolbarLabelsButton = (
    <PopoverLabel
      open={openLabel}
      setOpen={setOpenLabel}
      triggerEl={
        <Button
          size="small"
          type="default"
          className="bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200"
        >
          <Tag className="mr-1" /> Labels
        </Button>
      }
    />
  );

  // 2. Attachments
  const toolbarAttachButton =
    canManageCardAttachments && canManageCardAttachments() ? (
      <PopoverAttach
        open={openAttach}
        setOpen={setOpenAttach}
        triggerEl={
          <Button
            size="small"
            type="default"
            className="bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200"
          >
            <Paperclip className="mr-1" size={14} /> Attachment
          </Button>
        }
      />
    ) : null;

  // 3. Upload Bukti
  const toolbarBuktiButton =
    canBukti && canManageCardAttachments && canManageCardAttachments() ? (
      <Tooltip
        title={
          hasBuktiAttachment() ? "Bukti already exists" : "Upload bukti file"
        }
      >
        <Button
          size="small"
          type="default"
          className="bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200"
          onClick={() => setOpenBuktiModal(true)}
          disabled={hasBuktiAttachment()}
        >
          <FileCheck className="mr-1" size={14} /> Upload Bukti
        </Button>
      </Tooltip>
    ) : null;

  // 3b. Upload Stamp
  const toolbarStampButton =
    canStamp && canManageCardAttachments && canManageCardAttachments() ? (
      <Tooltip
        title={
          hasStampAttachment() ? "Stamp already exists" : "Upload stamp file"
        }
      >
        <Button
          size="small"
          type="default"
          className="bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200"
          onClick={() => setOpenStampModal(true)}
          disabled={hasStampAttachment()}
        >
          <StampIcon className="mr-1" size={14} /> Upload Stamp
        </Button>
      </Tooltip>
    ) : null;

  // 4. Upload File PO
  const toolbarPOButton =
    canPOActions && canManageCardAttachments && canManageCardAttachments() ? (
      <Button
        size="small"
        type="default"
        className="bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200"
        onClick={() => setOpenPOModal(true)}
      >
        <FileText className="mr-1" size={14} /> Upload File PO
      </Button>
    ) : null;

  // 5. Dates
  const toolbarDatesButton = (
    <PopoverDates
      open={openDates}
      setOpen={setOpenDates}
      triggerEl={
        <Button
          size="small"
          type="default"
          className="bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200"
        >
          <Clock size={14} className="mr-1" /> Dates
        </Button>
      }
    />
  );

  // 6. Generate QR
  const toolbarQRButton = canGenerateQRPermission ? (
    <Button
      size="small"
      type="default"
      className="bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200"
      onClick={handleGenerateQR}
    >
      <QrCode className="mr-1" size={14} /> Generate QR
    </Button>
  ) : null;

  // 7. Automation
  const toolbarAutomationButton = (
    <AutomateButtons
      boardName={effectiveBoardName}
      exclude={[]}
      isToolbar={true}
    />
  );

  // 8. Checklist
  const [openChecklist, setOpenChecklist] = useState(false);
  const toolbarChecklistButton = (
    <PopoverChecklist
      open={openChecklist}
      setOpen={setOpenChecklist}
      triggerEl={
        <Button
          size="small"
          type="default"
          className="bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200"
        >
          <CheckSquare size={14} className="mr-1" /> Checklist
        </Button>
      }
    />
  );

  // 9. Members
  const [openMembersToolbar, setOpenMembersToolbar] = useState(false);
  const toolbarMembersButton = (
    <PopoverUser
      open={openMembersToolbar}
      setOpen={setOpenMembersToolbar}
      triggerEl={
        <Button
          size="small"
          type="default"
          className="bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200"
        >
          <Users size={14} className="mr-1" /> Members
        </Button>
      }
    />
  );

  // 10. Buat SO
  const toolbarBuatSOButton =
    canPOActions && canManageCardAttachments && canManageCardAttachments() ? (
      <Tooltip title={isBuatSODisabled ? "SO Sudah ada" : "Create Sales Order"}>
        <Button
          size="small"
          type="default"
          className="bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200"
          onClick={() => {
            if (isBuatSODisabled) {
              message.error("SO Sudah ada");
              return;
            }
            setOpenBuatSOModal(true);
          }}
          disabled={isBuatSODisabled}
        >
          <FileText className="mr-1" size={14} /> Buat SO
        </Button>
      </Tooltip>
    ) : null;

  const toolbarFUPelunasanButton = canFUPelunasan ? (
    <Button
      size="small"
      type="default"
      className="bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200"
      onClick={() => setOpenFUPelunasanModal(true)}
    >
      FU Pelunasan
    </Button>
  ) : null;

  // 11. + Actions (Dropdown)
  const toolbarAddButton = (
    <Popover
      trigger="click"
      placement="bottomLeft"
      content={
        <div className="w-[300px] h-96 overflow-y-scroll">
          <Actions
            boardName={effectiveBoardName}
            userRole={userRole}
            isSuperAdmin={isSuperAdmin}
            exclude={[
              "Labels",
              "Dates",
              "Checklist",
              "Members",
              "Attachment",
              "Upload Bukti",
              "Upload File PO",
              "Generate QR",
              "Automation",
              "Buat SO",
            ]}
            card={selectedCard}
            onOpenBuktiModal={() => setOpenBuktiModal(true)}
            onOpenStampModal={() => setOpenStampModal(true)}
            onOpenPOModal={() => setOpenPOModal(true)}
            onOpenBuatSOModal={() => setOpenBuatSOModal(true)}
          />
        </div>
      }
    >
      <Button
        size="small"
        type="default"
        className="bg-gray-200 hover:bg-gray-300 border-none font-medium"
      >
        <Plus size={14} className="mr-1" /> Actions
      </Button>
    </Popover>
  );

  const actionsToolbar = isDesktop ? (
    <div className="flex flex-wrap items-center gap-2 mb-4 md:ml-8">
      {toolbarLabelsButton}
      {toolbarAttachButton}
      {toolbarBuktiButton}
      {toolbarStampButton}
      {toolbarPOButton}
      {toolbarDatesButton}
      {toolbarQRButton}
      {toolbarChecklistButton}
      {toolbarMembersButton}
      {toolbarBuatSOButton}
      {toolbarFUPelunasanButton}
      {toolbarAutomationButton}
      {toolbarAddButton}
    </div>
  ) : null;

  return (
    <ManualOverrideProvider>
      <Modal
        title={null}
        open={isCardDetailOpen}
        onCancel={closeCardDetail}
        footer={null}
        className="modal-card-form full-height-modal"
        width="min(1280px, 95vw)"
        destroyOnClose
        closeIcon={
          <span className="inline-flex items-center justify-center rounded-md bg-red-50 hover:bg-red-100 text-red-600 p-1 transition-colors">
            <X size={16} />
          </span>
        }
      >
        <CardDetailErrorBoundary
          key={selectedCard?.id || "no-card"}
          onReset={() => refetchCardQuery?.()}
        >
        {isCardDetailOpen && !selectedCard?.id && (
          <div className="flex flex-col items-center justify-center gap-3 py-20">
            <Spin size="large" />
            <span className="text-sm text-gray-500">Loading card...</span>
          </div>
        )}
        {isCardDetailOpen &&
          selectedCard?.id &&
          !resolvedCardName &&
          isCardQueryLoading &&
          !isCardQueryError && (
            <div className="flex flex-col items-center justify-center gap-3 py-20">
              <Spin size="large" />
              <span className="text-sm text-gray-500">Loading card...</span>
            </div>
          )}
        {isCardDetailOpen &&
          selectedCard?.id &&
          isCardQueryError &&
          !resolvedCardName && (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="text-base font-semibold text-gray-800">
                Can&apos;t load this card
              </div>
              <div className="text-sm text-gray-500">
                The request failed. Check your connection and try again.
              </div>
              <Button type="primary" onClick={() => refetchCardQuery?.()}>
                Retry
              </Button>
            </div>
          )}
        <div className="overflow-x-hidden max-w-full relative">
          {isDraggingFiles && (
            <div className="absolute inset-0 z-50 bg-blue-500/10 border-2 border-dashed border-blue-500 flex items-center justify-center pointer-events-none">
              <div className="bg-white px-4 py-2 rounded shadow text-blue-700 font-semibold">
                {isUploadingDrop ? "Uploading..." : "Drop files to attach"}
              </div>
            </div>
          )}

          {/* Modals for Toolbar Actions */}
          <Modal
            title="FU Pelunasan"
            open={openFUPelunasanModal}
            onCancel={() => {
              setOpenFUPelunasanModal(false);
              setSelectedFUPelunasan(undefined);
            }}
            footer={null}
            destroyOnClose
          >
            <div className="space-y-4">
              <div>
                <Typography.Text strong>Pilih FU</Typography.Text>
                <Select
                  className="mt-2 w-full"
                  placeholder="Pilih FU Pelunasan"
                  value={selectedFUPelunasan}
                  options={(fuPelunasanField?.options || []).map((option: any) => ({
                    value: option.value,
                    label: option.label,
                    disabled: uploadedFUPelunasanOptions.has(option.value),
                  }))}
                  onChange={setSelectedFUPelunasan}
                />
              </div>
              <Button
                type="primary"
                block
                loading={isUploadingFUPelunasan}
                disabled={!selectedFUPelunasan || uploadedFUPelunasanOptions.has(selectedFUPelunasan)}
                onClick={() => fuPelunasanInputRef.current?.click()}
              >
                Pilih Screenshot Chat
              </Button>
              <input
                ref={fuPelunasanInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => handleFUPelunasanUpload(event.target.files)}
              />
            </div>
          </Modal>
          <UploadModal
            isVisible={openBuktiModal}
            onClose={() => setOpenBuktiModal(false)}
            onUploadComplete={handleBuktiUpload}
            title="Upload Bukti"
            acceptableExtensions=".pdf,.jpg,.jpeg,.png"
            maxSize={10 * 1024 * 1024}
            multiple
            cardId={selectedCard?.id}
            onBeforeUpload={(file) => {
              const parts = file.name.split(".");
              const ext = parts.length > 1 ? parts.pop() : "";
              const safeCardName = (selectedCard?.name || "card").replace(
                /[^a-z0-9\- ]/gi,
                "_",
              );
              const newName = `Bukti - ${safeCardName}${ext ? "." + ext : ""}`;
              return new File([file], newName, { type: file.type });
            }}
          />

          <UploadModal
            isVisible={openStampModal}
            onClose={() => setOpenStampModal(false)}
            onUploadComplete={handleStampUpload}
            title="Upload Stamp"
            acceptableExtensions=".pdf,.jpg,.jpeg,.png"
            maxSize={10 * 1024 * 1024}
            multiple
            cardId={selectedCard?.id}
            onBeforeUpload={(file) => {
              const originalName = file.name.replace(/^STAMP_/i, "");
              const newName = `STAMP_${originalName}`;
              return new File([file], newName, { type: file.type });
            }}
          />

          <UploadModal
            isVisible={openPOModal}
            onClose={() => setOpenPOModal(false)}
            onUploadComplete={handlePOUpload}
            title="Upload File PO"
            acceptableExtensions=".pdf,.jpg,.jpeg,.png"
            maxSize={50 * 1024 * 1024}
            multiple
            cardId={selectedCard?.id}
            attachmentType={EnumCardAttachmentType.PO}
            onBeforeUpload={(file: File) => {
              const poFileName = buildPOFileName(file.name);
              return new File([file], poFileName, { type: file.type });
            }}
            extraContent={
              <div className="mb-4">
                <Checkbox
                  checked={isPOPelengkap}
                  onChange={(e) => setIsPOPelengkap(e.target.checked)}
                >
                  Mark as PO Pelengkap
                </Checkbox>
              </div>
            }
          />

          {/* Buat SO Modal */}
          <ModalBuatSO
            open={openBuatSOModal}
            onClose={() => setOpenBuatSOModal(false)}
            cardId={selectedCard?.id}
            noFaktur={noFakturValue || null}
          />

          {selectedCard && (
            <ModalJmlStitch
              open={openJmlStitchModal}
              onClose={() => setOpenJmlStitchModal(false)}
              card={selectedCard}
              workspaceId={workspaceId as string}
              boardId={boardId as string}
            />
          )}

          {selectedCard && (
            <ModalJmlSablon
              open={openJmlSablonModal}
              onClose={() => setOpenJmlSablonModal(false)}
              card={selectedCard}
              workspaceId={workspaceId as string}
              boardId={boardId as string}
            />
          )}

          {selectedCard && (
            <ModalListNama
              open={openListNamaModal}
              onClose={() => setOpenListNamaModal(false)}
              card={selectedCard}
            />
          )}

          {selectedCard && (
            <Shipment
              open={openShipmentModal}
              onClose={() => setOpenShipmentModal(false)}
              cardId={selectedCard.id}
              workspaceId={workspaceId as string}
              cardCustomFields={cardCustomFields}
              customFields={customFields}
            />
          )}

          {/* Cover Image Section */}
          {selectedCard && <Cover card={selectedCard} />}

          {selectedCard && selectedCard?.mirrorId && (
            <div className="flex items-center justify-between bg-gray-100 px-4 py-2 rounded-md border border-gray-200 mb-4">
              <div className="flex items-center gap-2 text-sm text-gray-700">
                <Info size={20} className="text-yellow-600" />
                <span>
                  You are viewing this card outside of its original location
                </span>
              </div>
              <Button
                size="small"
                className="bg-gray-200 text-blue-800 font-medium hover:bg-gray-300 border-none rounded-sm px-3 py-1"
              >
                Remove from this board
              </Button>
            </div>
          )}

          {/* Archived badge */}
          {selectedCard?.archive && (
            <div className="w-full bg-red-100 text-red-800 px-4 py-3 rounded-md text-center font-bold text-base mb-4 border border-red-200 shadow">
              This card is archived
            </div>
          )}

          <div className="p-5 h-full">
            {isDesktop ? (
              <Row gutter={[32, 32]} className="h-full">
                <Col xs={24} lg={14} className="h-full">
                  <div className="space-y-4 h-[calc(85vh-100px)] overflow-y-auto pr-2 custom-scrollbar">
                    {headerBlock}
                    {actionsToolbar}
                    {mainBody}
                  </div>
                </Col>
                <Col xs={24} lg={10} className="h-full">
                  <div className="pl-4 lg:pl-0 h-[calc(85vh-100px)] overflow-y-auto pr-2 custom-scrollbar">
                    <div className="bg-gray-50/50 rounded-lg p-2 min-h-[400px]">
                      {selectedCard && (
                        <>
                          <Notes
                            currentUser={currentUser}
                            card={selectedCard}
                            isSuperAdmin={isSuperAdmin}
                          />
                          <Activity
                            currentUser={currentUser}
                            card={selectedCard}
                            setCard={setSelectedCard}
                          />
                        </>
                      )}
                    </div>
                  </div>
                </Col>
              </Row>
            ) : (
              <div className="space-y-4">
                {headerBlock}
                {actionsToolbar}
                {mainBody}
                <div className="mt-8 pt-8 border-t border-gray-100">
                  {selectedCard && (
                    <Notes
                      currentUser={currentUser}
                      card={selectedCard}
                      isSuperAdmin={isSuperAdmin}
                    />
                  )}
                  <div className="mb-4 flex items-center gap-2 font-semibold">
                    <MessageSquare size={18} />
                    <span>Activity</span>
                  </div>
                  {selectedCard && (
                    <Activity
                      currentUser={currentUser}
                      card={selectedCard}
                      setCard={setSelectedCard}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
          <ModalDashcardDetail
            open={isDashcardModalOpen}
            setOpen={setIsDashcardModalOpen}
            card={dashcardModalCard}
          />
        </div>
        </CardDetailErrorBoundary>
      </Modal>
    </ManualOverrideProvider>
  );
};

export default CardDetails;
