import { message } from "antd";

export interface AutomationToastConfig {
  cardId?: string;
  cardName?: string;
  actionType?: string;
  ruleId?: string;
  eventKey?: string;
}

const recentToasts = new Map<string, number>();
const DUPLICATE_WINDOW_MS = 2000;

/**
 * Show a toast notification when automation triggers.
 */
export function showAutomationToast(config: AutomationToastConfig) {
  const { cardId, cardName } = config;
  const key = config.eventKey || JSON.stringify([cardId, config.ruleId, config.actionType]);
  const now = Date.now();
  // Disalin dulu: target TypeScript repo ini tidak mengizinkan iterasi Map langsung.
  for (const [entry, time] of Array.from(recentToasts)) {
    if (now - time >= DUPLICATE_WINDOW_MS) recentToasts.delete(entry);
  }
  if (recentToasts.has(key)) return;
  recentToasts.set(key, now);

  message.info({
    content: `Card "${cardName || "Untitled"}" updated by automation`,
    duration: 2,
    key: `automation-${key}`,
  });
}

/**
 * Show a toast for batch automation updates.
 */
export function showBatchAutomationToast(count: number) {
  message.info({
    content: `${count} cards updated by automation`,
    duration: 3,
    key: `batch-automation-${Date.now()}`,
  });
}
