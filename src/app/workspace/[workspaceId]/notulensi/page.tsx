"use client";

import NotulensiCalendar from "@components/notulensi/notulensi-calendar";
import NotulensiFilters from "@components/notulensi/notulensi-filters";
import NotulensiList from "@components/notulensi/notulensi-list";
import NotulensiDashboardContent from "./dashboard/dashboard-content";
import { parseNotulensiFilters, persistedNotulensiFilters } from "@components/notulensi/notulensi-filter-storage";
import { exportNotulensi } from "@api/notulensi";
import { useNotulensiList } from "@hooks/notulensi";
import { useCurrentAccount } from "@hooks/account";
import { NotulensiListFilters } from "@myTypes/notulensi";
import { Alert, Button, Segmented, Typography, message } from "antd";
import { createNotulensiWorkbook } from "@utils/notulensi-workbook";
import { CalendarDays, Download, LayoutDashboard, List as ListIcon, RefreshCcw } from "lucide-react";
import * as XLSX from "xlsx";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import dayjs from "dayjs";

export default function NotulensiPage() {
  const params = useParams();
  const workspaceId = Array.isArray(params.workspaceId)
    ? params.workspaceId[0]
    : params.workspaceId || "";
  const [filters, setFilters] = useState<NotulensiListFilters>({
    scope: ["related"],
    page: 1,
    limit: 20,
  });
  const [exporting, setExporting] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "calendar" | "dashboard">("list");
  const [hydratedStorageKey, setHydratedStorageKey] = useState<string | null>(null);

  const { data: currentAccountData } = useCurrentAccount();
  const allowAll = currentAccountData?.data?.role?.name === "Super Admin";
  const userId = currentAccountData?.data?.id;
  const storageKey = userId && workspaceId ? `ozzy_notulensi_filters_${userId}_${workspaceId}` : null;
  const filtersReady = Boolean(storageKey) && hydratedStorageKey === storageKey;
  const listQuery = useNotulensiList(workspaceId, filters, filtersReady);

  useEffect(() => {
    if (!storageKey) return;
    setFilters(parseNotulensiFilters(localStorage.getItem(storageKey), allowAll));
    setHydratedStorageKey(storageKey);
  }, [allowAll, storageKey]);

  useEffect(() => {
    if (!storageKey || hydratedStorageKey !== storageKey) return;
    localStorage.setItem(storageKey, JSON.stringify(persistedNotulensiFilters(filters)));
  }, [filters, hydratedStorageKey, storageKey]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("view") === "dashboard") {
      setViewMode("dashboard");
    }
  }, []);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const statusParam = searchParams.get("dashboard_status");
    const overdue = searchParams.get("dashboard_overdue") === "1";
    const completedFrom = searchParams.get("dashboard_completed_from");
    const completedTo = searchParams.get("dashboard_completed_to");
    if (!statusParam && !overdue) return;
    const allowedStatuses = ["new", "in_progress", "revision", "waiting_review", "completed", "cancelled"];
    const statuses = (statusParam ?? "new,in_progress,revision,waiting_review")
      .split(",")
      .filter((status) => allowedStatuses.includes(status));
    setFilters((current) => ({
      ...current,
      status: statuses.length ? statuses as NotulensiListFilters["status"] : current.status,
      dueTo: overdue ? dayjs().format("YYYY-MM-DD") : undefined,
      dueFrom: overdue ? undefined : current.dueFrom,
      completedFrom: completedFrom ? dayjs(completedFrom).startOf("day").toISOString() : undefined,
      completedTo: completedTo ? dayjs(completedTo).add(1, "day").startOf("day").toISOString() : undefined,
      page: 1,
    }));
  }, []);

  return (
    <div className="flex min-w-0 flex-col gap-4 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Typography.Text type="secondary" className="block uppercase tracking-wide">
            Workspace tasks and projects
          </Typography.Text>
          <Typography.Title level={2} className="!mb-1 !mt-0">
            Tasks and Projects
          </Typography.Title>
        </div>
        <div className={`grid w-full min-w-0 ${viewMode === "dashboard" ? "grid-cols-1" : allowAll ? "grid-cols-2" : "grid-cols-3"} gap-1.5 sm:flex sm:w-auto sm:gap-2`}>
          {viewMode !== "dashboard" && <Button
            icon={<RefreshCcw size={16} />}
            onClick={() => listQuery.refetch()}
            loading={listQuery.isFetching}
            className="min-w-0 !px-2 sm:!px-4"
          >
            Refresh
          </Button>}
          {viewMode !== "dashboard" && <Button
            icon={<Download size={16} />}
            loading={exporting}
            className="min-w-0 !px-2 sm:!px-4"
            onClick={async () => {
              setExporting(true);
              try {
                const response = await exportNotulensi(workspaceId, filters);
                XLSX.writeFile(
                  createNotulensiWorkbook(response.data),
                  `tasks-projects-${new Date().toISOString().slice(0, 10)}.xlsx`
                );
              } catch {
                message.error("Failed to export instructions");
              } finally {
                setExporting(false);
              }
            }}
          >
            Export<span className="hidden md:inline"> XLSX</span>
          </Button>}
          <Link href={`/workspace/${workspaceId}/notulensi/new`} className="min-w-0">
            <Button type="primary" block className="min-w-0 !px-2 sm:!px-4">New Task</Button>
          </Link>
        </div>
      </div>

      <Segmented
        value={viewMode}
        onChange={(value) => setViewMode(value as "list" | "calendar" | "dashboard")}
        options={[
          { value: "list", label: "List", icon: <ListIcon size={14} className="inline" /> },
          { value: "calendar", label: "Kalender", icon: <CalendarDays size={14} className="inline" /> },
          { value: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={14} className="inline" /> },
        ]}
        className="self-start"
      />

      {viewMode === "dashboard" ? (
        <NotulensiDashboardContent workspaceId={String(workspaceId)} />
      ) : viewMode === "calendar" ? (
        <NotulensiCalendar workspaceId={workspaceId} />
      ) : (
        <>
          <NotulensiFilters
            value={filters}
            onChange={setFilters}
            allowAll={allowAll}
            statusCounts={listQuery.data?.statusCounts}
            workspaceId={workspaceId}
          />

          {listQuery.isError ? (
            <Alert
              type="error"
              showIcon
              message="Failed to load instructions"
              action={<Button onClick={() => listQuery.refetch()}>Retry</Button>}
            />
          ) : null}

          <NotulensiList
            workspaceId={workspaceId}
            data={listQuery.data}
            // Only blank the list when there is genuinely nothing to show yet:
            // while filters are still hydrating from storage, and on the first
            // load. Later searches keep the previous rows via placeholderData.
            loading={!listQuery.data && !listQuery.isError && (!filtersReady || listQuery.isFetching)}
            sortBy={filters.sortBy}
            sortOrder={filters.sortOrder}
            onPageChange={(page, pageSize) => setFilters((prev) => ({ ...prev, page, limit: pageSize }))}
            onSortChange={(sortBy, sortOrder) =>
              setFilters((prev) => ({ ...prev, sortBy, sortOrder, page: 1 }))
            }
          />
        </>
      )}
    </div>
  );
}
