"use client";
import { Button, message, Steps, Typography } from "antd";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import SelectAction from "./select-action";
import { actions, triggers } from "@constants/automation-rule/data";
import ReviewAndSave from "./review-and-save";
import RuleState from "./rule-state";
import {
  AutomationRule,
  AutomationRuleApiData,
  AutomationRuleActionApiData,
  TriggerItemSelection,
  AutomationRuleTrigger,
  AutomationRuleAction,
  SelectedCardFilterItem,
} from "@myTypes/type";
import SelectTrigger from "./select-trigger";
import { extractPlaceholders } from "@utils/general";
import { createRule } from "@api/automation_rule";
import {
  ActionType,
  EnumSelectionType,
  EnumInputType,
  TriggerType,
} from "@myTypes/automation-rule";
import { EnumActions } from "@myTypes/event";
import { useCustomFields } from "@hooks/custom_field";
import { EnumUserActionEvent } from "@myTypes/event";
import { resolveAttachmentKind } from "@utils/attachment-kind";

const StepsItem = [
  {
    title: "Select trigger",
  },
  {
    title: "Select action",
  },
  {
    title: "Review and save",
  },
];

const NewRulePage: React.FC = () => {
  const router = useRouter();
  const { workspaceId, boardId } = useParams();
  const [activeStep, setActiveStep] = useState<number>(0);
  const [selectedRule, setSelectedRule] = useState<AutomationRule>({
    triggerType: triggers[0].type,
    actions: [],
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [triggersData, setTriggersData] =
    useState<AutomationRuleTrigger[]>(triggers); // data to construct the triggers UI
  const [actionsData, setActionsData] =
    useState<AutomationRuleAction[]>(actions); //data to construct the actions UI

  const { customFields } = useCustomFields(workspaceId as string);
  const numberFields = customFields.filter((f) => f.type === "number");

  const onCancel = () => {
    router.push(`/workspace/${workspaceId}/board/${boardId}/automation/rules`);
  };

  const resetRuleState = () => {
    setSelectedRule({
      triggerType: triggers[0].type,
      actions: [],
    });
    setActiveStep(0);
    setTriggersData(triggers);
    setActionsData(actions);
  };

  const saveRule = async () => {
    // Validate necessary data is present
    if (
      !selectedRule.triggerItem ||
      !selectedRule.actions ||
      selectedRule.actions.length === 0
    ) {
      console.error("Cannot save rule: missing trigger or actions");
      return;
    }



    const { actions, triggerItem, triggerType } = selectedRule;

    // Extract placeholders from trigger type
    const triggerPlaceholders = extractPlaceholders(triggerItem.type || "");

    // Build condition object for the trigger
    const triggerCondition: Record<string, any> = {};

    // For each placeholder in the trigger, add to condition
    triggerPlaceholders.forEach((placeholder) => {
      if (placeholder === "filter") {
        // Handle filter specially since it has a specific structure
        if (triggerItem.filter) {
          triggerCondition[placeholder] = triggerItem.filter;
        }
      } else if (placeholder in triggerItem) {
        // For dynamic properties that are GeneralOptions
        const value = triggerItem[placeholder];
        if (value) {
          if (typeof value === "object" && "value" in value) {
            if ("data" in value) {
              triggerCondition[placeholder] = {
                operator: (value as any).value,
                data: (value as any).data,
              };
            } else {
              triggerCondition[placeholder] = (value as any).value;
            }
          } else {
            triggerCondition[placeholder] = value;
          }
        }
      }
    });
    if (triggerItem.type === TriggerType.WhenCardAttachmentChanges) {
      const kind = resolveAttachmentKind(triggerItem[EnumSelectionType.AttachmentKind]);
      if (kind) triggerCondition[EnumSelectionType.AttachmentKind] = kind;
    }
    triggerCondition["board"] = boardId;
    triggerCondition["filter"] = undefined;

    // ensure constant action is included even if not in placeholders
    const actVal: any = (triggerItem as any)[EnumSelectionType.Action];
    if (actVal && !triggerCondition[EnumSelectionType.Action]) {
      if (typeof actVal === "object" && "value" in actVal) {
        triggerCondition[EnumSelectionType.Action] = actVal.value;
      } else {
        triggerCondition[EnumSelectionType.Action] = actVal;
      }
    }

    if (triggerItem.type === TriggerType.WhenProductIsSet) {
      triggerCondition[EnumSelectionType.Action] =
        EnumUserActionEvent.CardProductSet;
    }

    // === NEW: include checklist_name filter when provided ===
    if ((triggerItem as any)[EnumSelectionType.ChecklistName] !== undefined) {
      triggerCondition[EnumSelectionType.ChecklistName] = (triggerItem as any)[
        EnumSelectionType.ChecklistName
      ];
    }

    // Build filter array
    const newFilters: AutomationRuleActionApiData[] = [];
    // Process each filters
    triggerItem?.filter?.forEach((filter: SelectedCardFilterItem) => {
      if (!filter.type) return;

      // Extract placeholders from action type
      const filterPlaceholders = extractPlaceholders(filter.type || "");
      if (!filterPlaceholders.includes(EnumInputType.Text))
        filterPlaceholders.push(EnumInputType.Text);
      if (!filterPlaceholders.includes(EnumSelectionType.Completion))
        filterPlaceholders.push(EnumSelectionType.Completion);

      // Build condition object for this action
      const filterCondition: Record<string, any> = {};

      // For each placeholder in the action, add to condition
      filterPlaceholders.forEach((placeholder) => {
        if (filter?.[placeholder]) {
          const value = filter?.[placeholder];
          if (value && typeof value === "object" && "value" in value) {
            filterCondition[placeholder] = value.value;
          } else {
            filterCondition[placeholder] = value;
          }
        }
      });

      // Create filter object in the expected format
      const formattedFilter: AutomationRuleActionApiData = {
        groupType: filter?.groupType || "",
        type: filter?.type,
        condition: filterCondition,
      };

      newFilters.push(formattedFilter);
    });

    // Build actions array
    const newActions: AutomationRuleActionApiData[] = [];
    // Process each action
    actions.forEach((action) => {
      if (!action.selectedActionItem) return;

      // Extract placeholders from action type
      const actionPlaceholders = extractPlaceholders(
        action.selectedActionItem.type || ""
      );

      // Build condition object for this action
      const actionCondition: Record<string, any> = {};

      // For each placeholder in the action, add to condition
      actionPlaceholders.forEach((placeholder) => {
        if (
          action.selectedActionItem &&
          action.selectedActionItem[placeholder]
        ) {
          const value = action.selectedActionItem[placeholder];
          if (
            placeholder === EnumSelectionType.Fields ||
            placeholder === EnumSelectionType.MultiFields ||
            placeholder === EnumInputType.FieldValue
          ) {
            // Keep the full option object so backend has label/type etc.
            actionCondition[placeholder] = value;
          } else if (
            placeholder === EnumInputType.DateValue &&
            (action.selectedActionItem.type ===
              "move-date-in-custom-field-<fields>-to-<date_value>" ||
              action.selectedActionItem.type ===
                "set-date-custom-field-<fields>-to-<date_value>")
          ) {
            // For MoveDateCustomField and SetDateCustomField, wrap expressions array in object
            actionCondition[placeholder] = { expressions: value };
          } else if (value && typeof value === "object" && "value" in value) {
            actionCondition[placeholder] = value.value;
          } else {
            actionCondition[placeholder] = value;
          }
        }
      });

      if (
        action.selectedActionItem?.[EnumSelectionType.IncludeProduk] !==
        undefined
      ) {
        actionCondition[EnumSelectionType.IncludeProduk] = Boolean(
          (action.selectedActionItem as any)[EnumSelectionType.IncludeProduk]
            ?.value,
        );
      }
      if (
        action.selectedActionItem?.[EnumSelectionType.IncludeBahan] !==
        undefined
      ) {
        actionCondition[EnumSelectionType.IncludeBahan] = Boolean(
          (action.selectedActionItem as any)[EnumSelectionType.IncludeBahan]
            ?.value,
        );
      }
      if (
        action.selectedActionItem?.[EnumSelectionType.IncludeWarna] !==
        undefined
      ) {
        actionCondition[EnumSelectionType.IncludeWarna] = Boolean(
          (action.selectedActionItem as any)[EnumSelectionType.IncludeWarna]
            ?.value,
        );
      }

      // Force Telegram metadata so backend routing triggers correctly
      if (
        action.selectedActionItem?.type ===
          ActionType.SendTelegramChannelNotification &&
        !actionCondition[EnumSelectionType.Action]
      ) {
        actionCondition[EnumSelectionType.Action] = EnumActions.Notify;
      }
      if (
        action.selectedActionItem?.type ===
          ActionType.SendTelegramChannelNotification &&
        !actionCondition[EnumSelectionType.Channel]
      ) {
        actionCondition[EnumSelectionType.Channel] = "telegram";
      }
      if (
        action.selectedActionItem?.type ===
          ActionType.SendTelegramForumNotification &&
        !actionCondition[EnumSelectionType.Action]
      ) {
        actionCondition[EnumSelectionType.Action] = EnumActions.Notify;
      }
      if (
        action.selectedActionItem?.type ===
          ActionType.SendTelegramForumNotification &&
        !actionCondition[EnumSelectionType.Channel]
      ) {
        actionCondition[EnumSelectionType.Channel] = "telegram_forum";
      }

      // Ensure constant action field is included even if not in placeholders
      if (
        action.selectedActionItem &&
        action.selectedActionItem[EnumSelectionType.Action] &&
        !actionCondition[EnumSelectionType.Action]
      ) {
        const actionValue = action.selectedActionItem[EnumSelectionType.Action];
        if (typeof actionValue === "object" && "value" in actionValue) {
          actionCondition[EnumSelectionType.Action] = actionValue.value;
        } else {
          actionCondition[EnumSelectionType.Action] = actionValue;
        }
      }

      // Create action object in the expected format
      const formattedAction: AutomationRuleActionApiData = {
        groupType: action?.groupType || "",
        type: action.selectedActionItem.type,
        condition: actionCondition,
      };

      newActions.push(formattedAction);
    });

    // Create final rule object
    const rule: AutomationRuleApiData = {
      workspaceId: Array.isArray(workspaceId)
        ? workspaceId[0]
        : (workspaceId as string),
      groupType: triggerType,
      type: triggerItem.type || "",
      condition: triggerCondition,
      filter: newFilters,
      action: newActions,
    };

    // post rule
    try {
      setIsLoading(true);
      const result = await createRule(rule);
      resetRuleState(); // Reset state after successful creation
      router.push(
        `/workspace/${workspaceId}/board/${boardId}/automation/rules`
      );
    } catch (e: any) {
      message.error(e?.response?.data?.message || "something went wrong");
    } finally {
      setIsLoading(false);
    }
  };

  const nextStep = () => {
    setActiveStep((prevStep) => Math.min(prevStep + 1, StepsItem.length - 1));
  };

  const prevStep = () => {
    setActiveStep((prevStep) => Math.max(prevStep - 1, 0));
  };

  const goToSpecificStep = (step: number) => {
    if (step >= 0 && step < StepsItem.length) {
      setActiveStep(step);
    }
  };

  return (
    <div className="min-h-screen">
      <div className="flex justify-between items-center pb-4 border-b border-gray-200 mb-8">
        <div className="flex items-center gap-2">
          <Typography.Title level={3} style={{ margin: 0 }}>
            Create a Rule
          </Typography.Title>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="primary"
            onClick={saveRule}
            loading={isLoading}
            disabled={
              !selectedRule.triggerItem ||
              !selectedRule.actions ||
              selectedRule.actions.length === 0 ||
              !selectedRule.actions.some((action) => action.selectedActionItem)
            }
          >
            Save
          </Button>
          <Button onClick={onCancel}>Cancel</Button>
        </div>
      </div>

      <div className="pb-4 mb-4 border-b border-gray-200 flex justify-center">
        <Steps
          style={{ maxWidth: "650px" }}
          size="small"
          current={activeStep}
          items={StepsItem}
        />
      </div>

      {activeStep !== 0 && (
        <RuleState
          selectedRule={selectedRule}
          setSelectedRule={setSelectedRule}
          goToSpecificStep={goToSpecificStep}
          activeStep={activeStep}
        />
      )}

      <div className="step-content">
        {activeStep === 0 ? (
          <SelectTrigger
            nextStep={nextStep}
            prevStep={prevStep}
            selectedRule={selectedRule}
            setSelectedRule={setSelectedRule}
            triggersData={triggersData}
            setTriggersData={setTriggersData}
          />
        ) : activeStep === 1 ? (
          <SelectAction
            nextStep={nextStep}
            prevStep={prevStep}
            selectedRule={selectedRule}
            setSelectedRule={setSelectedRule}
            actionsData={actionsData}
            setActionsData={setActionsData}
            numberFields={numberFields}
          />
        ) : activeStep === 2 ? (
          <ReviewAndSave
            nextStep={nextStep}
            prevStep={prevStep}
            selectedRule={selectedRule}
            setSelectedRule={setSelectedRule}
          />
        ) : null}
      </div>
    </div>
  );
};

export default NewRulePage;
