export interface NotulensiDashboardSettings {
  timezone: string;
  workdayStart: string;
  workdayEnd: string;
  saturdayIsWorking: boolean;
  idleDays: number;
  stuckDays: number;
  slowResponseDays: number;
}

export interface NotulensiDashboardEvent {
  notulensi_id: string;
  actor_id: string;
  actor_name: string | null;
  created_at: string;
  event: string;
  from_status: string | null;
  to_status: string | null;
  task_code: string;
  task_title: string;
}

export interface NotulensiDashboardTask {
  id: string;
  code: string;
  title: string;
  status: string;
  priority: string;
  due_date: string | null;
  progress: number;
  pic_name: string | null;
  creator_name: string | null;
  idleWorkingDays?: number;
}

export interface NotulensiDashboardData {
  filters: { from: string; to: string; divisionId?: string };
  isAdmin: boolean;
  divisions: { id: string; name: string }[];
  settings: NotulensiDashboardSettings;
  kpis: { activeTasks: number; completedInRange: number; overdueTasks: number; overdueUrgent: number; usersWithoutActivity?: number };
  funnel: { status: string; label: string; count: number; avgDwellDays: number }[];
  bottleneck: { status: string; label: string; avgDwellDays: number; responsibleSide: string } | null;
  activity14Days: { date: string; count: number; workingDay: boolean }[];
  users: { userId: string; username: string; activeTasks: number; updates: number; completedTasks: number; avgResponseHours: number | null; status: string }[];
  stuckTasks: NotulensiDashboardTask[];
  recentActivity: NotulensiDashboardEvent[];
  activityExportRows: NotulensiDashboardEvent[];
  personal: { activeTasks: number; completedInRange: number; completedThisMonth: number; waitingForMe: number; averageResponseHours: number | null; tasks: NotulensiDashboardTask[]; updates: number; recentActivity: NotulensiDashboardEvent[] };
}

export interface NotulensiDashboardResponse {
  data: NotulensiDashboardData;
}
