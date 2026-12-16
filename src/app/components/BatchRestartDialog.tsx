import { useState } from "react";
import { Button, Dialog } from "tdesign-react";
import type { UpgradeDetail } from "../data/approvalWorkflow";
import ExecutionModeField, { IMMEDIATE_EXECUTION, type ExecutionMode } from "./ExecutionModeField";
import { isValidExecutionTime } from "./ExecutionTimePicker";

type Language = "en" | "cn";

export type BatchRestartSubmission = {
  scheduledAt: string;
  restartDetails: UpgradeDetail[];
};

const copy = {
  cn: {
    title: "批量重启模块",
    deviceUnit: "台设备",
    cancel: "取消",
    confirm: "提交",
  },
  en: {
    title: "Batch Restart Module",
    deviceUnit: "devices",
    cancel: "Cancel",
    confirm: "Submit",
  },
};

/**
 * 批量重启模块：选择设备 → 本弹窗选择即时执行 / 计划执行 → 提交进入审批中心。
 * 外观沿用批量系统升级 / 配置更新的分割线弹窗（km-dialog--divider）；内容区固定高度，切换执行方式时弹窗大小不变。
 */
export default function BatchRestartDialog({
  language,
  deviceCount,
  restartDetails,
  onClose,
  onComplete,
}: {
  language: Language;
  deviceCount: number;
  restartDetails: UpgradeDetail[];
  onClose: () => void;
  onComplete: (submission: BatchRestartSubmission) => void;
}) {
  const t = copy[language];
  const [executionMode, setExecutionMode] = useState<ExecutionMode>("immediate");
  const [scheduledAt, setScheduledAt] = useState("");
  const canSubmit = executionMode === "immediate" || isValidExecutionTime(scheduledAt);

  const submit = () => {
    if (!canSubmit) return;
    onComplete({
      scheduledAt: executionMode === "immediate" ? IMMEDIATE_EXECUTION : `${scheduledAt}:00`,
      restartDetails,
    });
  };

  return (
    <Dialog
      visible
      width={768}
      placement="center"
      dialogClassName="km-dialog--divider"
      closeOnOverlayClick={false}
      closeOnEscKeydown={false}
      header={
        <span className="flex items-center gap-2">
          <span className="text-h7 font-semibold text-primary-text">{t.title}</span>
          <span className="text-body font-normal text-secondary-text">{deviceCount} {t.deviceUnit}</span>
        </span>
      }
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button size="medium" theme="default" variant="base" onClick={onClose}>{t.cancel}</Button>
          <Button size="medium" theme="primary" variant="base" disabled={!canSubmit} onClick={submit}>{t.confirm}</Button>
        </div>
      }
      onClose={() => onClose()}
    >
      {/*
        内容区固定高度，两种执行方式下弹窗大小不变（整个弹窗约 768 × 506）。
        计划执行时「单选 + 提示 + 时间输入框」约 154 高，下方留出空白；时间面板挂在 body 上，可越出弹窗底部。
      */}
      <div className="h-[304px]">
        <ExecutionModeField idPrefix="restart" language={language} mode={executionMode} onModeChange={setExecutionMode} scheduledAt={scheduledAt} onScheduledAtChange={setScheduledAt} />
      </div>
    </Dialog>
  );
}
