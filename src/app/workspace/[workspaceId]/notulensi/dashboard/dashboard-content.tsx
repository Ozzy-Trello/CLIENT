"use client";

import { exportNotulensi, getNotulensiDashboard, getNotulensiDashboardSettings, updateNotulensiDashboardSettings } from "@api/notulensi";
import { usePermissions } from "@hooks/account";
import { useNotulensiList } from "@hooks/notulensi";
import NotulensiFilters from "@components/notulensi/notulensi-filters";
import NotulensiList from "@components/notulensi/notulensi-list";
import { NotulensiDashboardData, NotulensiDashboardSettings, NotulensiDashboardTask } from "@myTypes/notulensi_dashboard";
import type { NotulensiListFilters } from "@myTypes/notulensi";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Card, DatePicker, Empty, Input, InputNumber, Modal, Pagination, Select, Spin, Switch, message } from "antd";
import dayjs, { Dayjs } from "dayjs";
import { Download, RefreshCw, Settings2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import * as XLSX from "xlsx";
import { createNotulensiWorkbook } from "@utils/notulensi-workbook";
import styles from "./dashboard.module.css";

const { RangePicker } = DatePicker;

const TaskTable = ({ tasks, workspaceId }: { tasks: NotulensiDashboardTask[]; workspaceId: string }) => {
  const router = useRouter();
  if (!tasks.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada task pada periode ini" />;
  return <div className={styles.tableScroll}><table className={styles.table}><thead><tr><th>Task</th><th>Status</th><th>PIC</th>{tasks.some((task) => task.idleWorkingDays != null) && <th>Diam selama</th>}<th>Deadline</th></tr></thead><tbody>
    {tasks.map((task) => <tr key={task.id}><td><button type="button" className={styles.taskLink} onClick={() => router.push(`/workspace/${workspaceId}/notulensi/${task.id}`)}>{task.code} · {task.title}</button></td><td><span className={`${styles.pill} ${task.status === "completed" ? styles.pillGood : task.status === "revision" ? styles.pillWarn : styles.pillIdle}`}>{taskStatusLabel(task.status)}</span></td><td>{task.picName || "—"}</td>{tasks.some((item) => item.idleWorkingDays != null) && <td>{task.idleWorkingDays == null ? "—" : `${task.idleWorkingDays} hari kerja`}</td>}<td>{task.dueDate ? <span className={dayjs(task.dueDate).isBefore(dayjs(), "day") && task.status !== "completed" ? styles.negative : ""}>{dayjs(task.dueDate).isBefore(dayjs(), "day") && task.status !== "completed" ? `Lewat ${dayjs().startOf("day").diff(dayjs(task.dueDate).startOf("day"), "day")} hari` : dayjs(task.dueDate).format("DD MMM YYYY")}</span> : "—"}</td></tr>)}
  </tbody></table></div>;
};

export default function NotulensiDashboardContent({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isSuperAdmin } = usePermissions();
  const [period, setPeriod] = useState<[Dayjs, Dayjs]>([dayjs(), dayjs()]);
  const [preset, setPreset] = useState("today");
  const [divisionId, setDivisionId] = useState<string>();
  const [showSettings, setShowSettings] = useState(false);
  const [taskModal, setTaskModal] = useState<{ title: string; filters: NotulensiListFilters } | null>(null);
  const [inactiveUsersModal, setInactiveUsersModal] = useState(false);
  const [inactiveSearch, setInactiveSearch] = useState("");
  const [inactivePage, setInactivePage] = useState(1);
  const [inactiveLimit, setInactiveLimit] = useState(10);
  const [modalExporting, setModalExporting] = useState(false);
  const filters = { from: period[0].format("YYYY-MM-DD"), to: period[1].format("YYYY-MM-DD"), divisionId };
  const dashboardQuery = useQuery({
    queryKey: ["notulensi-dashboard", workspaceId, filters],
    queryFn: async () => (await getNotulensiDashboard(workspaceId, filters)).data,
    enabled: Boolean(workspaceId),
  });
  const taskListQuery = useNotulensiList(workspaceId, taskModal?.filters ?? { scope: "related", page: 1, limit: 20 }, Boolean(taskModal));
  const settingsQuery = useQuery({
    queryKey: ["notulensi-dashboard-settings", workspaceId],
    queryFn: () => getNotulensiDashboardSettings(workspaceId),
    enabled: Boolean(workspaceId && showSettings && isSuperAdmin()),
  });
  const updateSettings = useMutation({
    mutationFn: (settings: Partial<NotulensiDashboardSettings>) => updateNotulensiDashboardSettings(workspaceId, settings),
    onSuccess: async () => {
      message.success("Pengaturan dashboard tersimpan");
      await queryClient.invalidateQueries({ queryKey: ["notulensi-dashboard", workspaceId] });
      await queryClient.invalidateQueries({ queryKey: ["notulensi-dashboard-settings", workspaceId] });
    },
    onError: () => message.error("Gagal menyimpan pengaturan dashboard"),
  });
  const data = dashboardQuery.data;
  const inactiveUsers = (data?.users ?? []).filter((user) => user.activeTasks > 0 && user.updates === 0 && user.username.toLowerCase().includes(inactiveSearch.toLowerCase()));
  const visibleInactiveUsers = inactiveUsers.slice((inactivePage - 1) * inactiveLimit, inactivePage * inactiveLimit);
  const exportXlsx = () => {
    if (!data) return;
    const summaryRows = [
      ["Metrik", "Nilai"],
      ["Task aktif", data.kpis.activeTasks],
      ["Selesai dalam periode", data.kpis.completedInRange],
      ["Lewat deadline", data.kpis.overdueTasks],
      ["Lewat deadline urgent", data.kpis.overdueUrgent],
      ...data.funnel.map((item) => [`${item.label} · ${item.avgDwellDays} hari`, item.count]),
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(summaryRows), "Ringkasan");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(data.users), "Per User");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(data.stuckTasks), "Task Macet");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(data.activityExportRows), "Log Aktivitas");
    XLSX.writeFile(workbook, `dashboard-tasks_${filters.from.replaceAll("-", "")}-${filters.to.replaceAll("-", "")}.xlsx`);
  };

  const openTaskModal = (title: string, filters: NotulensiListFilters) => {
    setInactiveUsersModal(false);
    setTaskModal({ title, filters: { scope: data?.isAdmin ? "all" : "related", excludePersonalNotes: Boolean(data?.isAdmin), divisionIds: divisionId ? [divisionId] : undefined, sortBy: "due_date", sortOrder: "asc", page: 1, limit: 20, ...filters } });
  };
  const openStatus = (statuses: string, title: string) => {
    const status = statuses.split(",") as NonNullable<NotulensiListFilters["status"]>;
    const completed = status.length === 1 && status[0] === "completed";
    openTaskModal(title, {
      status,
      ...(completed ? { completedFrom: new Date(`${filters.from}T00:00:00+07:00`).toISOString(), completedTo: new Date(new Date(`${filters.to}T00:00:00+07:00`).getTime() + 86_400_000).toISOString() } : {}),
    });
  };
  const openCompletedTasks = () => openStatus("completed", "Task selesai dalam periode");
  const settings = settingsQuery.data?.settings;
  const exportModalTasks = async () => {
    if (!taskModal) return;
    setModalExporting(true);
    try {
      const response = await exportNotulensi(workspaceId, taskModal.filters);
      XLSX.writeFile(createNotulensiWorkbook(response.data), `tasks-projects-popup-${dayjs().format("YYYYMMDD-HHmm")}.xlsx`);
    } catch {
      message.error("Gagal mengekspor task");
    } finally {
      setModalExporting(false);
    }
  };

  const choosePreset = (value: string) => {
    setPreset(value);
    const today = dayjs().startOf("day");
    if (value === "custom") return;
    if (value === "thisWeek") setPeriod([today.subtract((today.day() + 6) % 7, "day"), today]);
    else if (value === "7days") setPeriod([today.subtract(6, "day"), today]);
    else if (value === "lastMonth") {
      const lastMonth = today.subtract(1, "month");
      setPeriod([lastMonth.startOf("month"), lastMonth.endOf("month")]);
    } else if (value === "month") setPeriod([today.startOf("month"), today]);
    else setPeriod([today, today]);
  };
  const periodChoices = [{ value: "today", label: "Hari ini" }, { value: "7days", label: "7 hari" }, { value: "month", label: "Bulan ini" }, { value: "custom", label: "Custom" }, { value: "thisWeek", label: "Minggu ini" }, { value: "lastMonth", label: "Bulan lalu" }];

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <div role="banner" className={styles.top}>
          <div><h1 className={styles.title}>Dashboard Tasks and Projects</h1><p className={styles.subtitle}>Pemantauan aktivitas &amp; kinerja tim</p></div>
          <div className={styles.controls}>
            <div className={styles.segment} role="group" aria-label="Periode laporan">
              {periodChoices.map((choice) => <button type="button" key={choice.value} aria-pressed={preset === choice.value} onClick={() => choosePreset(choice.value)} className={`${styles.segmentButton} ${preset === choice.value ? styles.segmentButtonActive : ""}`}>{choice.label}</button>)}
            </div>
            {preset === "custom" && <RangePicker aria-label="Rentang tanggal" value={period} allowClear={false} maxDate={dayjs()} onChange={(value) => value?.[0] && value?.[1] && setPeriod([value[0], value[1]])} />}
            {data?.isAdmin && <div><Select aria-label="Filter divisi" allowClear disabled={!data.divisions.length} placeholder="Semua divisi" value={divisionId} onChange={setDivisionId} className={styles.divisionSelect} options={data.divisions.map((item) => ({ value: item.id, label: item.name }))} />{!data.divisions.length && <div className={styles.emptyDivision}>Belum ada divisi. <Link href={`/workspace/${workspaceId}/notulensi/settings/divisions`}>Atur divisi</Link></div>}</div>}
            <Button icon={<Download size={15} />} onClick={exportXlsx} disabled={!data}>Export XLSX</Button>
            {isSuperAdmin() && <Button aria-label="Pengaturan dashboard" icon={<Settings2 size={15} />} onClick={() => setShowSettings((value) => !value)} />}
            <Button aria-label="Muat ulang" icon={<RefreshCw size={15} />} onClick={() => dashboardQuery.refetch()} loading={dashboardQuery.isFetching} />
          </div>
        </div>

        {showSettings && isSuperAdmin() && <div className={styles.card}><DashboardSettings settings={settings} loading={settingsQuery.isLoading} saving={updateSettings.isPending} onSave={(value) => updateSettings.mutate(value)} /></div>}
        {dashboardQuery.isError && <div className={styles.card}><Alert type="error" showIcon message="Dashboard gagal dimuat" description="Periksa koneksi lalu coba muat ulang." action={<Button onClick={() => dashboardQuery.refetch()}>Coba lagi</Button>} /></div>}
        {dashboardQuery.isLoading && <div className={styles.card}><div className={styles.loading}><Spin size="large" /></div></div>}
        {data && <>
          <section aria-label="Metrik utama" className={styles.kpis}>
            <Kpi title={data.isAdmin ? "Task aktif" : "Task aktif saya"} value={data.isAdmin ? data.kpis.activeTasks : data.personal.activeTasks} note="Klik untuk melihat task" onClick={() => openStatus("new,in_progress,revision,waiting_review", "Task aktif")} />
            <Kpi title={data.isAdmin && preset === "today" ? "Selesai hari ini" : data.isAdmin ? "Selesai dalam periode" : "Selesai bulan ini"} value={data.isAdmin ? data.kpis.completedInRange : data.personal.completedThisMonth} note="Klik untuk melihat task" onClick={openCompletedTasks} />
            {data.isAdmin ? <Kpi title="Lewat deadline" value={data.kpis.overdueTasks} note={`${data.kpis.overdueUrgent} di antaranya URGENT`} negative onClick={() => openTaskModal("Task lewat deadline", { status: ["new", "in_progress", "revision", "waiting_review"], dueTo: new Date().toISOString() })} /> : <Kpi title="Menunggu saya" value={data.personal.waitingForMe} note="Task menunggu tindakan Anda" />}
            <Kpi title={data.isAdmin ? "User tanpa aktivitas" : "Rata-rata respon"} value={data.isAdmin ? data.kpis.usersWithoutActivity ?? 0 : data.personal.averageResponseHours ?? 0} note={data.isAdmin ? "Punya task aktif, tanpa update di periode ini" : "Dalam jam kerja"} suffix={!data.isAdmin ? "jam" : undefined} onClick={data.isAdmin ? () => { setTaskModal(null); setInactiveSearch(""); setInactivePage(1); setInactiveUsersModal(true); } : undefined} />
          </section>

          {data.isAdmin ? <>
            <section className={styles.card} aria-labelledby="funnel-title">
              <h2 id="funnel-title" className={styles.sectionTitle}>Posisi task saat ini</h2><p className={styles.sectionSubtitle}>Berapa banyak task di tiap tahap, dan berapa lama rata-rata tertahan di sana.</p>
              {data.funnel.length ? <div className={styles.funnel}>{data.funnel.map((item) => {
                const tone = ({ new: "new", in_progress: "progress", waiting_review: "review", revision: "revision", completed: "completed" } as Record<string, string>)[item.status] ?? "new";
                return <button type="button" key={item.status} onClick={() => openStatus(item.status, item.label)} className={`${styles.funnelCell} ${styles[tone]}`}><div className={styles.funnelCount}>{item.count}</div><div className={styles.funnelLabel}>{item.label}</div><div className={styles.funnelAge}>{item.status === "completed" ? "siklus" : "rata-rata"} {item.avgDwellDays} hari kerja</div></button>;
              })}</div> : <p className={styles.sectionSubtitle}>Belum ada task pada periode ini.</p>}
              {data.bottleneck && <div className={styles.warning}><b>{data.bottleneck.label} tertahan {data.bottleneck.avgDwellDays} hari kerja</b> — paling lama di antara semua tahap. Hambatan ada di sisi {data.bottleneck.responsibleSide === "reviewer" ? "pemberi tugas yang perlu memeriksa" : "PIC yang mengerjakan"}.</div>}
              {data.funnel.length > 0 && <div className={styles.note}>Waktu proses dihitung pada jam kerja ({data.settings.workdayStart}–{data.settings.workdayEnd} WIB); Minggu dan hari libur dikecualikan.</div>}
            </section>

            <section className={styles.card} aria-labelledby="activity-chart-title">
              <h2 id="activity-chart-title" className={styles.sectionTitle}>Aktivitas 14 hari terakhir</h2><p className={styles.sectionSubtitle}>Jumlah pembaruan per hari untuk melihat ritme kerja tim.</p>
              {data.activity14Days.every((item) => item.count === 0) ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada aktivitas pada periode ini" /> : <div className={styles.chart}>{data.activity14Days.map((item) => {
                const maxCount = Math.max(1, ...data.activity14Days.map((day) => day.count));
                const height = item.count ? Math.max(3, item.count / maxCount * 100) : 3;
                return <div key={item.date} className={styles.bar} title={`${dayjs(item.date).format("D MMM")}: ${item.count} pembaruan`}><span className={styles.barValue}>{item.count || ""}</span><div className={`${styles.barColumn} ${!item.workingDay ? styles.barColumnMuted : ""}`} style={{ height: `${height}%` }} /><span className={styles.barLabel}>{dayjs(item.date).format("DD")}</span></div>;
              })}</div>}
              <div className={styles.note}>Batang abu-abu = akhir pekan atau hari libur. Bandingkan hari kerja dengan hari kerja.</div>
            </section>

            <section className={styles.card}><h2 className={styles.sectionTitle}>Aktivitas per user</h2><p className={styles.sectionSubtitle}>Siapa bergerak, siapa diam. Ringkasan task dan waktu respons.</p>
              <div className={styles.tableScroll}><table className={styles.table}><thead><tr><th>User</th><th className={styles.right}>Update</th><th className={styles.right}>Task aktif</th><th className={styles.right}>Selesai</th><th className={styles.right}>Rata-rata respon</th><th>Status</th></tr></thead><tbody>
                {data.users.map((user) => <tr key={user.userId} className={user.status.startsWith("Tidak ada aktivitas") ? styles.rowAlert : undefined}><td><div className={styles.person}><span className={styles.avatar}>{user.username.slice(0, 2).toUpperCase()}</span><span><span className={styles.personName}>{user.username}</span><br /><span className={styles.personSub}>Pengguna</span></span></div></td><td className={styles.right}>{user.updates}</td><td className={styles.right}>{user.activeTasks}</td><td className={styles.right}>{user.completedTasks}</td><td className={styles.right}>{user.avgResponseHours == null ? "—" : `${user.avgResponseHours} jam`}</td><td><span className={`${styles.pill} ${user.status.startsWith("Tidak ada aktivitas") ? styles.pillBad : user.status === "Lambat" ? styles.pillWarn : user.status === "Aktif" ? styles.pillGood : styles.pillIdle}`}>{user.status}</span></td></tr>)}
                {!data.users.length && <tr><td colSpan={6}>Belum ada aktivitas per user pada periode ini.</td></tr>}
              </tbody></table></div>
            </section>
            <section className={styles.card}><h2 className={styles.sectionTitle}>Task yang macet</h2><p className={styles.sectionSubtitle}>Task aktif yang melewati ambang waktu.</p><TaskTable tasks={data.stuckTasks} workspaceId={workspaceId} /></section>
            <section className={styles.card}><h2 className={styles.sectionTitle}>Log aktivitas terbaru</h2><p className={styles.sectionSubtitle}>Perubahan dan pembaruan dalam rentang terpilih.</p><ActivityList events={data.recentActivity} workspaceId={workspaceId} /></section>
          </> : <>
            <section className={styles.card}><h2 className={styles.sectionTitle}>Task saya</h2><p className={styles.sectionSubtitle}>Daftar task pribadi Anda.</p><TaskTable tasks={data.personal.tasks} workspaceId={workspaceId} /></section>
            <section className={styles.card}><h2 className={styles.sectionTitle}>Aktivitas saya</h2><p className={styles.sectionSubtitle}>Timeline aktivitas pribadi.</p><ActivityList events={data.personal.recentActivity ?? []} workspaceId={workspaceId} /></section>
          </>}
        </>}
        <Modal title={taskModal?.title ?? "User tanpa aktivitas"} open={Boolean(taskModal) || inactiveUsersModal} onCancel={() => { setTaskModal(null); setInactiveUsersModal(false); }} footer={null} width="calc(100vw - 48px)" style={{ top: 16 }} destroyOnClose className={styles.taskModal}>
          {taskModal && <>
            <div className="mb-3 flex flex-wrap justify-end gap-2">
              <Button icon={<RefreshCw size={15} />} onClick={() => taskListQuery.refetch()} loading={taskListQuery.isFetching}>Refresh</Button>
              <Button icon={<Download size={15} />} loading={modalExporting} onClick={exportModalTasks}>Export XLSX</Button>
              <Link href={`/workspace/${workspaceId}/notulensi/new`} onClick={() => setTaskModal(null)}><Button type="primary">New Task</Button></Link>
            </div>
            <NotulensiFilters
              value={taskModal.filters}
              onChange={(next) => setTaskModal((current) => current ? { ...current, filters: { ...next, excludePersonalNotes: Boolean(data?.isAdmin) } } : current)}
              allowAll={Boolean(data?.isAdmin)}
              statusCounts={taskListQuery.data?.statusCounts}
              workspaceId={workspaceId}
            />
            {taskListQuery.isError && <Alert className="my-3" type="error" showIcon message="Daftar task gagal dimuat" />}
            <div className="mt-4">
              <NotulensiList
                workspaceId={workspaceId}
                data={taskListQuery.data}
                loading={taskListQuery.isLoading}
                sortBy={taskModal.filters.sortBy}
                sortOrder={taskModal.filters.sortOrder}
                onPageChange={(page, limit) => setTaskModal((current) => current ? { ...current, filters: { ...current.filters, page, limit } } : current)}
                onSortChange={(sortBy, sortOrder) => setTaskModal((current) => current ? { ...current, filters: { ...current.filters, sortBy, sortOrder, page: 1 } } : current)}
              />
            </div>
          </>}
          {inactiveUsersModal && data && <>
            <Input.Search value={inactiveSearch} onChange={(event) => { setInactiveSearch(event.target.value); setInactivePage(1); }} allowClear placeholder="Cari user" className="mb-4" />
            <div className={styles.tableScroll}><table className={styles.table}><thead><tr><th>User</th><th>Task aktif</th><th>Update periode ini</th><th>Status</th></tr></thead><tbody>
              {visibleInactiveUsers.map((user) => <tr key={user.userId}><td><div className={styles.person}><span className={styles.avatar}>{user.username.slice(0, 2).toUpperCase()}</span><span className={styles.personName}>{user.username}</span></div></td><td>{user.activeTasks}</td><td>{user.updates}</td><td><span className={`${styles.pill} ${styles.pillBad}`}>{user.status}</span></td></tr>)}
              {!visibleInactiveUsers.length && <tr><td colSpan={4}>{inactiveSearch ? "Tidak ada user yang cocok dengan pencarian." : "Tidak ada user tanpa aktivitas pada periode ini."}</td></tr>}
            </tbody></table></div>
            <Pagination className="mt-4 flex justify-end" current={inactivePage} pageSize={inactiveLimit} total={inactiveUsers.length} showSizeChanger pageSizeOptions={[10, 20, 50]} onChange={(page, pageSize) => { setInactivePage(page); setInactiveLimit(pageSize); }} />
          </>}
        </Modal>
      </div>
    </main>
  );
}

function Kpi({ title, value, note, suffix, negative, onClick }: { title: string; value: number; note?: string; suffix?: string; negative?: boolean; onClick?: () => void }) {
  const className = `${styles.kpi} ${onClick ? styles.kpiClickable : ""}`;
  const content = <><div className={styles.kpiLabel}>{title}</div><div className={`${styles.kpiValue} ${negative ? styles.negative : ""}`}>{Number.isInteger(value) ? value : value.toFixed(1)}{suffix ? ` ${suffix}` : ""}</div><div className={`${styles.kpiNote} ${negative ? styles.negative : ""}`}>{note ?? "Ringkasan periode terpilih"}</div></>;
  return onClick ? <button type="button" onClick={onClick} className={className}>{content}</button> : <div className={className}>{content}</div>;
}

function taskStatusLabel(status: string) {
  return ({ new: "Baru", in_progress: "Proses", revision: "Revisi", waiting_review: "Menunggu review", completed: "Selesai", cancelled: "Dibatalkan" } as Record<string, string>)[status] ?? status;
}

function ActivityList({ events, workspaceId }: { events: NotulensiDashboardData["recentActivity"]; workspaceId: string }) {
  const router = useRouter();
  if (!events.length) return <Empty description="Belum ada aktivitas pada periode ini" />;
  return <div>{events.slice(0, 50).map((event, index) => <button key={`${event.notulensiId}-${event.createdAt}-${index}`} onClick={() => router.push(`/workspace/${workspaceId}/notulensi/${event.notulensiId}`)} className={styles.timelineItem}>
    <span className={styles.timelineTime}>{dayjs(event.createdAt).format("HH:mm")}</span>
    <span className={styles.timelineBody}><b>{event.actorName ?? "Pengguna"}</b> · {event.event.replaceAll("_", " ")} · <b>{event.taskCode}</b> {event.taskTitle}<span className={styles.personSub}> · {dayjs(event.createdAt).format("DD MMM YYYY")}</span></span>
  </button>)}</div>;
}

function DashboardSettings({ settings, loading, saving, onSave }: { settings?: NotulensiDashboardSettings; loading: boolean; saving: boolean; onSave: (settings: Partial<NotulensiDashboardSettings>) => void }) {
  const [draft, setDraft] = useState<NotulensiDashboardSettings>();
  const value = draft ?? settings;
  if (loading || !value) return <Card><Spin /></Card>;
  return <Card title="Pengaturan jam kerja dan ambang">
    <div className="grid gap-3 md:grid-cols-3">
      <label className="flex flex-col gap-1">Mulai kerja<Input type="time" value={value.workdayStart} onChange={(event) => setDraft({ ...value, workdayStart: event.target.value })} /></label>
      <label className="flex flex-col gap-1">Selesai kerja<Input type="time" value={value.workdayEnd} onChange={(event) => setDraft({ ...value, workdayEnd: event.target.value })} /></label>
      <label className="flex items-center gap-2">Sabtu hari kerja<Switch checked={value.saturdayIsWorking} onChange={(checked) => setDraft({ ...value, saturdayIsWorking: checked })} /></label>
      <Threshold label="Ambang tanpa aktivitas (hari kerja)" value={value.idleDays} onChange={(idleDays) => setDraft({ ...value, idleDays })} />
      <Threshold label="Ambang task macet (hari kerja)" value={value.stuckDays} onChange={(stuckDays) => setDraft({ ...value, stuckDays })} />
      <Threshold label="Ambang respon lambat (hari kerja)" value={value.slowResponseDays} onChange={(slowResponseDays) => setDraft({ ...value, slowResponseDays })} />
    </div>
    <Button type="primary" className="mt-3" loading={saving} onClick={() => onSave({ workdayStart: value.workdayStart, workdayEnd: value.workdayEnd, saturdayIsWorking: value.saturdayIsWorking, idleDays: value.idleDays, stuckDays: value.stuckDays, slowResponseDays: value.slowResponseDays })}>Simpan pengaturan</Button>
  </Card>;
}

function Threshold({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <label className="flex flex-col gap-1">{label}<InputNumber min={1} max={30} value={value} onChange={(next) => next != null && onChange(next)} /></label>;
}
