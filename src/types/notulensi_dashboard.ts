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
  notulensiId: string;
  actorId: string;
  actorName: string | null;
  createdAt: string;
  event: string;
  fromStatus: string | null;
  toStatus: string | null;
  taskCode: string;
  taskTitle: string;
}

export interface NotulensiDashboardTask {
  id: string;
  code: string;
  title: string;
  status: string;
  priority: string;
  dueDate: string | null;
  progress: number;
  picName: string | null;
  creatorName: string | null;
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
