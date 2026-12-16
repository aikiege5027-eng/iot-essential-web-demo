import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Checkbox, Dialog, Dropdown, Input, Select } from "tdesign-react";
import type { UpgradeDetail } from "../data/approvalWorkflow";
import {
  IoTListPageTemplate,
  NO_SCALE_CLASS,
  type IoTFilterField,
  type IoTTableColumn,
} from "./templates/iot-list-page";
import { EmbeddedSearchIcon } from "./icons/iot-list-page-icons";
import BatchConfigUpdateDialog from "./BatchConfigUpdateDialog";
import BatchRestartDialog from "./BatchRestartDialog";
import ExecutionModeField, { IMMEDIATE_EXECUTION, type ExecutionMode } from "./ExecutionModeField";
import { isValidExecutionTime } from "./ExecutionTimePicker";
import batchSvgPaths from "../../imports/IotWebTemplateUntitledEmbedFilterButton3StateCollapsed-1/svg-k7keowhjm7";
import upgradeSvgPaths from "../../imports/IotWebTemplate批量升级OverlayContentDialogContent/svg-uj64kmlbtu";
import upgradeSelectedSvgPaths from "../../imports/IotWebTemplate批量升级OverlayContentDialogContent-2/svg-p0m9k99e2p";
import toastSvgPaths from "../../imports/ToastMessage/svg-5yubahwo3j";

type Language = "en" | "cn";
type Operation = "restart" | "upgrade" | "config";
type BatchModule = "iess" | "aws";
/** 提交审批的批量操作；kind 缺省为系统升级。 */
export type BatchApprovalSubmission = { kind?: "upgrade" | "restart"; scheduledAt: string; packages: Record<string, string>; upgradeDetails: UpgradeDetail[]; submissionRemark?: string };

type Device = {
  id: string;
  module: BatchModule;
  type: string;
  typeCode: "connection-310" | "connection-320" | "connection-330";
  company: "kone" | "giant-kone" | "kone-hk";
  status: "online" | "offline" | "disconnected";
  serial: string;
  version: string;
  km: string;
  project: string;
};

/** 演示用项目名称；相邻设备归属同一项目，更接近真实数据。 */
const projectNames = [
  "上海中心大厦",
  "北京国贸三期",
  "广州塔",
  "深圳平安金融中心",
  "成都环球中心",
  "杭州来福士广场",
  "南京德基广场",
  "武汉绿地中心",
  "西安迈科中心",
  "重庆来福士",
  "苏州国金中心",
  "天津环球金融中心",
];

const devices: Device[] = Array.from({ length: 20000 }, (_, index) => {
  const deviceNumber = 30358715 + index;
  const suffix = String(index + 51).padStart(6, "0");
  const statuses: Device["status"][] = ["online", "disconnected", "disconnected", "offline", "online", "online"];
  const isKoneConnection320 = index < 10000;
  const isKoneConnection310 = index >= 10000 && index < 12000;
  const typeCode: Device["typeCode"] = isKoneConnection320 ? "connection-320" : isKoneConnection310 ? "connection-310" : (["connection-310", "connection-330", "connection-320"] as const)[index % 3];
  const company: Device["company"] = isKoneConnection320 || isKoneConnection310 ? "kone" : (["giant-kone", "kone-hk", "giant-kone"] as const)[index % 3];
  const typeName = typeCode === "connection-310" ? "KONE Connection 310" : typeCode === "connection-330" ? "KONE Connection 330" : "KONE Connection 320";
  return {
    id: String(deviceNumber),
    module: index % 2 === 0 ? "iess" : "aws",
    type: typeName,
    typeCode,
    company,
    status: statuses[index % statuses.length],
    serial: `KM52152006G02.100ALZ2447${suffix}`,
    version: "15.0d",
    km: `KM52152006G${String((index % 6) + 2).padStart(2, "0")}`,
    project: projectNames[Math.floor(index / 2) % projectNames.length],
  };
});

/**
 * 「多设备查询」勾选时把搜索框内容拆成多个关键词：用中英文逗号或空格（数量不限，含全角空格）分隔，
 * 例如「30358715, 30358717，30358719  30358721」。空片段会被丢弃，统一转小写。
 */
function parseSearchKeywords(query: string, multi: boolean) {
  // 未勾选「多设备查询」时整串作为一个关键词（与设备查询页一致）
  if (!multi) return query.trim() ? [query.trim().toLowerCase()] : [];
  return query
    .split(/[,，\s]+/)
    .map((keyword) => keyword.trim().toLowerCase())
    .filter(Boolean);
}

/** 数据范围默认选中「通力」，页面首次进入和点击「重置」后都按它过滤。 */
const DEFAULT_COMPANY = "kone";

const copy = {
  cn: {
    title: "设备批量操作",
    placeholder: "设备编号/项目名称",
    multiDevice: "多设备查询",
    multiPlaceholder: "输入多个设备编号，用逗号或空格分隔",
    filter: "筛选状态",
    batch: "批量操作",
    reset: "重置",
    query: "查询",
    deviceType: "设备类型",
    connection: "连接状态",
    serial: "序列号",
    version: "软件版本",
    deviceNo: "设备编号",
    projectName: "项目名称",
    restart: "重启模块",
    upgrade: "系统升级",
    batchUpgradeTitle: "批量系统升级",
    hardwareTypes: "个硬件类型",
    stepPackage: "选择安装包",
    stepSchedule: "设置执行时间",
    stepConfirm: "升级内容确认",
    packageList: "安装包列表",
    fileName: "文件名称",
    fileSize: "文件大小",
    hardwareType: "硬件类型",
    fileDate: "文件日期",
    cancel: "取消",
    previous: "上一步",
    next: "下一步",
    confirm: "提交",
    remark: "备注",
    remarkOptional: "备注（选填）",
    remarkPlaceholder: "请输入备注信息",
    upgradePackage: "升级安装包",
    upgradeQuantity: "升级数量",
    executeNow: "即时执行",
    scheduleExecution: "计划执行",
    executionTime: "执行时间",
    selectedDevices: "已选择设备",
    selectedPackages: "安装包",
    upgradeReady: "批量升级任务已创建",
    upgradeSubmitted: "批量升级任务已进入审批，您可以在审批中心查看进度。",
    removeUpgrade: "移除升级",
    selectDeviceFirst: "请先勾选至少一台设备后再执行批量系统升级。",
    selectDeviceFirstConfig: "请先勾选至少一台设备后再执行批量配置更新。",
    selectDeviceFirstRestart: "请先勾选至少一台设备后再执行批量重启模块。",
    restartReady: "批量重启任务已创建",
    restartSubmitted: "批量重启任务已进入审批，您可以在审批中心查看进度。",
    config: "配置更新",
    online: "在线",
    offline: "离线",
    disconnected: "断连",
    selected: "已选择",
    deviceUnit: "台设备",
    allStatuses: "全部状态",
    dataScope: "数据范围",
    chooseCompany: "选择公司",
    chooseRegion: "选择区域",
    chooseBranch: "选择分公司",
    chooseOffice: "选择办事处",
    choosePg: "选择PG",
    chooseWorkgroup: "选择工作组",
    deviceFilter: "设备筛选",
    chooseDeviceType: "选择设备类型",
    chooseHardwareType: "选择硬件类型",
    chooseSoftwareVersion: "选择软件版本",
    onlineStatus: "在线状态",
    chooseContent: "请选择内容",
    registrationPlatform: "注册平台",
    platformIess: "IESS注册",
    platformAws: "AWS注册",
    keywordSearch: "关键词搜索",
    expandFilter: "展开筛选",
    collapseFilter: "收起筛选",
  },
  en: {
    title: "Device Batch Operations",
    placeholder: "Device No. / project name",
    multiDevice: "Multi-device search",
    multiPlaceholder: "Enter several device numbers, separated by commas or spaces",
    filter: "Filter status",
    batch: "Batch operations",
    reset: "Reset",
    query: "Query",
    deviceType: "Device Type",
    connection: "Connection Status",
    serial: "Serial No.",
    version: "Software Version",
    deviceNo: "Device No.",
    projectName: "Project Name",
    restart: "Restart Module",
    upgrade: "System Upgrade",
    batchUpgradeTitle: "Batch System Upgrade",
    hardwareTypes: "hardware types",
    stepPackage: "Select package",
    stepSchedule: "Set execution time",
    stepConfirm: "Confirm upgrade",
    packageList: "Package list",
    fileName: "File name",
    fileSize: "File size",
    hardwareType: "Hardware type",
    fileDate: "File date",
    cancel: "Cancel",
    previous: "Previous",
    next: "Next",
    confirm: "Submit",
    remark: "Remark",
    remarkOptional: "Remark (optional)",
    remarkPlaceholder: "Enter a remark",
    upgradePackage: "Upgrade package",
    upgradeQuantity: "Upgrade quantity",
    executeNow: "Run immediately",
    scheduleExecution: "Schedule execution",
    executionTime: "Execution time",
    selectedDevices: "Selected devices",
    selectedPackages: "Packages",
    upgradeReady: "Batch upgrade task created",
    upgradeSubmitted: "The batch upgrade request was submitted for approval. Track progress in the Approval Center.",
    removeUpgrade: "Remove upgrade",
    selectDeviceFirst: "Select at least one device before starting a batch system upgrade.",
    selectDeviceFirstConfig: "Select at least one device before starting a batch configuration update.",
    selectDeviceFirstRestart: "Select at least one device before restarting modules in batch.",
    restartReady: "Batch restart task created",
    restartSubmitted: "The batch restart request was submitted for approval. Track progress in the Approval Center.",
    config: "Configuration Update",
    online: "Online",
    offline: "Offline",
    disconnected: "Disconnected",
    selected: "Selected",
    deviceUnit: "devices",
    allStatuses: "All statuses",
    dataScope: "Data scope",
    chooseCompany: "Select company",
    chooseRegion: "Select region",
    chooseBranch: "Select branch",
    chooseOffice: "Select office",
    choosePg: "Select PG",
    chooseWorkgroup: "Select workgroup",
    deviceFilter: "Device filter",
    chooseDeviceType: "Select device type",
    chooseHardwareType: "Select hardware type",
    chooseSoftwareVersion: "Select software version",
    onlineStatus: "Online status",
    chooseContent: "Please select",
    registrationPlatform: "Registration platform",
    platformIess: "Registered in IESS",
    platformAws: "Registered in AWS",
    keywordSearch: "Keyword search",
    expandFilter: "Expand filters",
    collapseFilter: "Collapse filters",
  },
};

function BatchOperationIcon({ operation }: { operation: Operation }) {
  if (operation === "restart") {
    return <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 16 16"><g fill="currentColor" transform="translate(1 1)"><path d={batchSvgPaths.p118f3a80} /><path d={batchSvgPaths.pfc65c00} /></g></svg>;
  }
  if (operation === "upgrade") {
    return <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 16 16"><path d={batchSvgPaths.p2538db80} fill="currentColor" transform="translate(2 2)" /></svg>;
  }
  return <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 16 16"><g fill="currentColor" transform="translate(1.46 .46)"><path d={batchSvgPaths.p249a2fb0} /><path d={batchSvgPaths.p32af2800} /><path d={batchSvgPaths.p20b73a80} /><path d={batchSvgPaths.p15c9d200} /><path d={batchSvgPaths.p2e4b7980} /><path d={batchSvgPaths.p3988e800} /><path d={batchSvgPaths.p5a3c800} /></g></svg>;
}

function TableCheckbox({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      aria-disabled={disabled}
      disabled={disabled}
      onClick={onChange}
      className={`flex size-4 items-center justify-center rounded-sm border transition-colors ${checked ? "border-brand-base bg-brand-base text-white-text" : "border-component-border bg-container hover:border-brand-base"} ${disabled ? "cursor-not-allowed opacity-55" : ""}`}
    >
      {checked && <svg aria-hidden="true" className="size-3" fill="none" viewBox="0 0 12 12"><path d="M2.4 6.1 4.75 8.3 9.65 3.55" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" /></svg>}
    </button>
  );
}

function BulkSystemUpgradeDialog({ language, selectedDevices, onClose, onComplete }: { language: Language; selectedDevices: Device[]; onClose: () => void; onComplete: (submission: { scheduledAt: string; packages: Record<string, string>; upgradeDetails: UpgradeDetail[]; submissionRemark?: string }) => void }) {
  const t = copy[language];
  const kmNumbers = Array.from(new Set(selectedDevices.map((device) => device.km)));
  const [step, setStep] = useState(1);
  const [activeKm, setActiveKm] = useState(kmNumbers[0]);
  const [selectedPackages, setSelectedPackages] = useState<Record<string, string>>({});
  const [previewedPackage, setPreviewedPackage] = useState("");
  const [executionMode, setExecutionMode] = useState<ExecutionMode>("immediate");
  const [scheduledAt, setScheduledAt] = useState("");
  const [submissionRemark, setSubmissionRemark] = useState("");
  const tabsRef = useRef<HTMLDivElement>(null);

  const scrollTabs = (direction: "left" | "right") => {
    tabsRef.current?.scrollBy({ left: direction === "left" ? -260 : 260, behavior: "smooth" });
  };

  const packagesForKm = (km: string) => [
    `ES-NKE-ALL-99.0.2.2-250617 T08:24:04UTC`,
    `ES-NKE-ALL-99.0.2.1-250512 T12:18:43UTC`,
    `ES-NKE-ALL-98.9.8.6-250406 T03:45:19UTC`,
    `ES-NKE-ALL-98.9.7.4-250318 T16:07:55UTC`,
    `ES-NKE-ALL-98.8.4.9-250122 T09:12:30UTC`,
  ].map((name) => `${km} · ${name}`);

  const activePackages = packagesForKm(activeKm);
  const visiblePreview = activePackages.includes(previewedPackage) ? previewedPackage : "";
  const previewName = visiblePreview.replace(`${activeKm} · `, "").replace(/ T.*$/, "");
  const hasSelectedPackage = Object.keys(selectedPackages).length > 0;
  // 步骤顺序：选择安装包 → 升级内容确认 → 设置执行时间（最后一步提交）
  const canAdvance = step === 3 ? hasSelectedPackage && (executionMode === "immediate" || isValidExecutionTime(scheduledAt)) : hasSelectedPackage;
  const removeSelectedPackage = (km: string) => setSelectedPackages((current) => { const { [km]: _removedPackage, ...remainingPackages } = current; return remainingPackages; });
  const upgradeRows: UpgradeDetail[] = Object.entries(selectedPackages).map(([hardwareType, packageName]) => ({
    deviceType: "LCE",
    hardwareType,
    packageName: packageName.replace(`${hardwareType} · `, ""),
    quantity: String(selectedDevices.filter((device) => device.km === hardwareType).length).padStart(3, "0"),
  }));
  const next = () => {
    if (step < 3) setStep((current) => current + 1);
    else onComplete({ scheduledAt: executionMode === "immediate" ? IMMEDIATE_EXECUTION : `${scheduledAt}:00`, packages: selectedPackages, upgradeDetails: upgradeRows, submissionRemark: submissionRemark.trim() || undefined });
  };

  const steps = [t.stepPackage, t.stepConfirm, t.stepSchedule];
  return (
    // 迁移自手写的 fixed 遮罩层：宽 900、固定高 634（km-dialog--batch）。
    // 与原来一致：点击遮罩、按 Esc 不会关闭，只有右上角关闭按钮和第一步的「取消」会关闭。
    <Dialog
      visible
      width={900}
      placement="center"
      dialogClassName="km-dialog--divider km-dialog--batch"
      closeOnOverlayClick={false}
      closeOnEscKeydown={false}
      header={
        <span className="flex items-center gap-2">
          <span className="text-h7 font-semibold text-primary-text">{t.batchUpgradeTitle}</span>
          <span className="text-body font-normal text-secondary-text">{kmNumbers.length} {t.hardwareTypes}</span>
        </span>
      }
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button size="medium" theme="default" variant="base" onClick={step === 1 ? onClose : () => setStep((current) => current - 1)}>
            {step === 1 ? t.cancel : t.previous}
          </Button>
          <Button size="medium" theme="primary" variant="base" disabled={!canAdvance} onClick={next}>
            {step === 3 ? t.confirm : t.next}
          </Button>
        </div>
      }
      onClose={() => onClose()}
    >
        <div className="min-h-0 flex-1 overflow-y-auto px-8 py-3">
          <ol className="flex w-full items-start">{steps.map((label, index) => { const number = index + 1; const active = step === number; const complete = step > number; return <li key={label} className="flex min-w-0 flex-1 items-center last:flex-none"><div className="flex items-center gap-3"><span className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-[14px] font-semibold ${active ? "border-[#1450f5] bg-[#1450f5] text-white" : complete ? "border-[#1450f5] bg-white text-[#1450f5]" : "border-[#8f9195] text-[#8f9195]"}`}>{complete ? "✓" : number}</span><span className={`whitespace-nowrap text-[16px] leading-6 ${active ? "font-semibold text-[#1450f5]" : complete ? "text-[#141414]" : "text-[#8f9195]"}`}>{label}</span></div>{index < 2 && <span className={`mx-4 h-[2px] min-w-4 flex-1 ${step > number ? "bg-[#1450f5]" : "bg-[#c8cad0]"}`} />}</li>; })}</ol>
          {step === 1 && <div className="mt-4">
            <div className="relative border-b border-[#dfe1e8]">
              <div ref={tabsRef} className="flex h-12 items-center overflow-x-auto pl-10 pr-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {kmNumbers.map((km) => { const hasSelectedPackage = Boolean(selectedPackages[km]); return <button type="button" key={km} onClick={() => { setActiveKm(km); setPreviewedPackage(""); }} className={`relative inline-flex h-full min-w-[152px] shrink-0 items-center justify-center gap-1 px-3 text-[14px] leading-[22px] ${activeKm === km ? "font-medium text-[#1450f5] after:absolute after:inset-x-0 after:bottom-[-1px] after:z-10 after:h-[3px] after:bg-[#1450f5]" : "text-[#676a72] hover:bg-[#fafbfc] hover:text-[#141414]"}`}>{hasSelectedPackage && <svg aria-hidden="true" className={`size-3 shrink-0 ${activeKm === km ? "text-[#1450f5]" : "text-[#8f9195]"}`} fill="none" viewBox="0 0 14 14"><path d={upgradeSelectedSvgPaths.p72a000} fill="currentColor" /></svg>}{km}</button>; })}
              </div>
              <button type="button" aria-label="Previous KM" onClick={() => scrollTabs("left")} className="absolute left-0 top-0 z-20 flex h-12 w-10 items-center justify-center border-r border-[#dfe1e8] bg-white text-[#676a72] shadow-[10px_0_10px_rgba(0,0,0,0.05)] hover:bg-[#f5f7fa]"><svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 16 16"><path d={upgradeSvgPaths.p2e389000} fill="currentColor" transform="translate(5.31 3.54)" /></svg></button>
              <button type="button" aria-label="Next KM" onClick={() => scrollTabs("right")} className="absolute right-0 top-0 z-20 flex h-12 w-10 items-center justify-center border-l border-[#dfe1e8] bg-white text-[#676a72] shadow-[-10px_0_10px_rgba(0,0,0,0.05)] hover:bg-[#f5f7fa]"><svg aria-hidden="true" className="size-4 rotate-180" fill="none" viewBox="0 0 16 16"><path d={upgradeSvgPaths.p2e389000} fill="currentColor" transform="translate(5.31 3.54)" /></svg></button>
            </div>
            <div className={`mt-3 h-[300px] overflow-hidden rounded-[8px] border border-[#c8cad0] bg-white p-2 ${visiblePreview ? "grid grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] gap-4" : "block"}`}>
              <div className="min-w-0 overflow-y-auto rounded-[6px] bg-white px-2 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <p className="mb-2 px-1 text-[14px] font-medium leading-[22px] text-[#141414]">{t.packageList}</p>
                <div className="space-y-0.5" role="listbox" aria-label={t.packageList}>
                  {activePackages.map((pkg) => {
                    const selectedPackage = selectedPackages[activeKm] === pkg;
                    const previewed = visiblePreview === pkg;
                    const emphasized = previewed || selectedPackage;
                    const choosePackage = () => setSelectedPackages((current) => {
                      if (current[activeKm] === pkg) {
                        const { [activeKm]: _removedPackage, ...remainingPackages } = current;
                        return remainingPackages;
                      }
                      return { ...current, [activeKm]: pkg };
                    });
                    return <div key={pkg} role="option" aria-selected={previewed} tabIndex={0} onClick={() => setPreviewedPackage(pkg)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setPreviewedPackage(pkg); } }} className={`flex w-full cursor-pointer items-center gap-2 rounded-[4px] px-3 py-3 text-left text-[14px] leading-[22px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#1450f5] ${previewed ? "bg-[#f3f6fe]" : "hover:bg-[#f5f7fa]"}`}>
                      <button type="button" role="radio" aria-checked={selectedPackage} aria-label={`${pkg.replace(`${activeKm} · `, "")} ${language === "cn" ? "选择安装包" : "Select package"}`} onClick={(event) => { event.stopPropagation(); choosePackage(); }} className={`flex size-4 shrink-0 items-center justify-center rounded-full border bg-white outline-none focus-visible:ring-2 focus-visible:ring-[#1450f5] ${emphasized ? "border-[#1450f5]" : "border-[#c8cad0]"}`}>{selectedPackage && <span className="size-2 rounded-full bg-[#1450f5]" />}</button>
                      <svg aria-hidden="true" className={`size-4 shrink-0 ${emphasized ? "text-[#1450f5]" : "text-[#141414]"}`} fill="none" viewBox="0 0 16 16"><path d={upgradeSvgPaths.p3a3c6d00} fill="currentColor" transform="translate(1.5 2)" /></svg>
                      <span className={`truncate ${emphasized ? "text-[#1450f5]" : "text-[#141414]"}`}>{pkg.replace(`${activeKm} · `, "")}</span>
                    </div>;
                  })}
                </div>
              </div>
              {visiblePreview && <>
                <div aria-hidden="true" className="border-l border-dashed border-[#dfe1e8]" />
                <aside className="rounded-[6px] bg-[#f5f7fa] px-5 py-3" aria-live="polite">
                  <dl className="space-y-3 text-[14px] leading-[22px]">
                    <div><dt className="text-[#676a72]">{t.fileName}</dt><dd className="truncate font-medium text-[#141414]" title={previewName}>{previewName}</dd></div>
                    <div><dt className="text-[#676a72]">{t.fileSize}</dt><dd className="font-medium text-[#141414]">17.30MB</dd></div>
                    <div><dt className="text-[#676a72]">{t.hardwareType}</dt><dd className="font-medium text-[#141414]">{activeKm}</dd></div>
                    <div><dt className="text-[#676a72]">{t.fileDate}</dt><dd className="font-medium text-[#141414]">2025-06-24 17:14:21</dd></div>
                  </dl>
                </aside>
              </>}
            </div>
          </div>}
          {step === 2 && <div className="mt-5 w-full">
            <p className="text-[14px] leading-[22px] text-[#676a72]">{language === "cn" ? "请核对升级内容，确认无误后设置执行时间。" : "Review the upgrade content, then set the execution time."}</p>
            <div className="mt-4 overflow-hidden rounded-[6px] border border-[#dfe1e8]">
              {/* 首列左 / 末列右边距 = 表格统一边距；末列 w-px + nowrap 收到内容宽度 */}
              <table className="w-full border-collapse text-left text-[12px] leading-5">
                <thead className="bg-[#f5f7fa] text-[#8f9195]"><tr><th className="w-[calc(116px+var(--iot-table-edge-start))] border-b border-stroke py-2 pl-[var(--iot-table-edge-start)] pr-2 font-normal">{t.deviceType}</th><th className="w-[132px] border-b border-[#dfe1e8] px-2 py-2 font-normal">{t.hardwareType}</th><th className="border-b border-[#dfe1e8] px-2 py-2 font-normal">{t.upgradePackage}</th><th className="w-[100px] border-b border-[#dfe1e8] px-2 py-2 font-normal">{t.upgradeQuantity}</th><th className="w-px whitespace-nowrap border-b border-stroke py-2 pl-2 pr-[var(--iot-table-edge-end)] font-normal">{language === "cn" ? "操作" : "Action"}</th></tr></thead>
                <tbody>{upgradeRows.map((row) => <tr key={row.hardwareType} className="bg-white last:[&>td]:border-b-0"><td className="border-b border-[#e7e7e7] py-2 pl-[var(--iot-table-edge-start)] pr-2 text-[#141414]">{row.deviceType}</td><td className="border-b border-[#e7e7e7] px-2 py-2 text-[#141414]">{row.hardwareType}</td><td className="border-b border-[#e7e7e7] px-2 py-2 text-[#141414]">{row.packageName}</td><td className="border-b border-[#e7e7e7] px-2 py-2 text-[#141414]">{row.quantity}</td><td className="whitespace-nowrap border-b border-[#e7e7e7] py-2 pl-2 pr-[var(--iot-table-edge-end)]"><button type="button" onClick={() => removeSelectedPackage(row.hardwareType)} className="text-[12px] leading-5 text-[#1450f5] hover:underline">{t.removeUpgrade}</button></td></tr>)}</tbody>
              </table>
            </div>
            <label className="mt-4 block text-[14px] font-medium leading-[22px] text-[#141414]">{t.remarkOptional}<textarea value={submissionRemark} onChange={(event) => setSubmissionRemark(event.target.value)} placeholder={t.remarkPlaceholder} className="mt-2 block h-[72px] w-full resize-none rounded-[4px] border border-[#c8cad0] px-3 py-2 text-[14px] font-normal leading-[22px] text-[#141414] outline-none placeholder:text-[#8f9195] focus:border-[#1450f5]" /></label>
          </div>}
          {step === 3 && <div className="mt-5 w-full">
            <ExecutionModeField idPrefix="upgrade" language={language} mode={executionMode} onModeChange={setExecutionMode} scheduledAt={scheduledAt} onScheduledAtChange={setScheduledAt} />
          </div>}
        </div>
    </Dialog>
  );
}

export default function BatchOperationsContent({ language, onSubmitForApproval }: { language: Language; onSubmitForApproval?: (submission: BatchApprovalSubmission) => void }) {
  const t = copy[language];
  const [platformFilter, setPlatformFilter] = useState<BatchModule>("iess");
  const [query, setQuery] = useState("");
  const [multi, setMulti] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [isRestartOpen, setIsRestartOpen] = useState(false);
  const [upgradeError, setUpgradeError] = useState("");
  const [statusFilter, setStatusFilter] = useState<Device["status"] | "all">("all");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [company, setCompany] = useState<string>(DEFAULT_COMPANY);
  const [deviceTypeFilters, setDeviceTypeFilters] = useState<Device["typeCode"][]>([]);
  const [hardwareTypeFilters, setHardwareTypeFilters] = useState<string[]>([]);
  const [softwareVersionFilters, setSoftwareVersionFilters] = useState<string[]>([]);
  const [hasQueried, setHasQueried] = useState(true);
  const [appliedCompany, setAppliedCompany] = useState<string>(DEFAULT_COMPANY);
  const [appliedDeviceTypes, setAppliedDeviceTypes] = useState<Device["typeCode"][]>([]);
  const [appliedHardwareTypes, setAppliedHardwareTypes] = useState<string[]>([]);
  const [appliedSoftwareVersions, setAppliedSoftwareVersions] = useState<string[]>([]);
  // 搜索、在线状态、注册平台与其他筛选项一样：只有点击「查询」后才生效，上面的 state 是草稿。
  const [appliedPlatform, setAppliedPlatform] = useState<BatchModule>("iess");
  const [appliedStatus, setAppliedStatus] = useState<Device["status"] | "all">("all");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [appliedMulti, setAppliedMulti] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectAllResults, setSelectAllResults] = useState(false);
  const [isQueryLoading, setIsQueryLoading] = useState(false);
  const queryTimerRef = useRef<number | null>(null);
  const [lastOperation, setLastOperation] = useState<Operation | null>(null);
  const [isSuccessToastVisible, setIsSuccessToastVisible] = useState(false);

  useEffect(() => {
    if (!isSuccessToastVisible) return;
    const timeoutId = window.setTimeout(() => setIsSuccessToastVisible(false), 5000);
    return () => window.clearTimeout(timeoutId);
  }, [isSuccessToastVisible]);

  useEffect(() => () => {
    if (queryTimerRef.current !== null) window.clearTimeout(queryTimerRef.current);
  }, []);

  const hardwareTypeOptions = useMemo(() => {
    const availableHardwareTypes = devices
      .filter((device) => device.module === platformFilter)
      .filter((device) => !company || device.company === company)
      .filter((device) => deviceTypeFilters.length === 0 || deviceTypeFilters.includes(device.typeCode))
      .map((device) => device.km);

    return Array.from(new Set(availableHardwareTypes))
      .sort()
      .map((value) => ({ value, label: value }));
  }, [platformFilter, company, deviceTypeFilters]);

  const softwareVersionOptions = useMemo(() => {
    const availableVersions = devices
      .filter((device) => device.module === platformFilter)
      .filter((device) => !company || device.company === company)
      .filter((device) => deviceTypeFilters.length === 0 || deviceTypeFilters.includes(device.typeCode))
      .filter((device) => hardwareTypeFilters.length === 0 || hardwareTypeFilters.includes(device.km))
      .map((device) => ({
        value: `${device.km}::${device.version}`,
        label: `${device.km}-${device.version}`,
      }));

    return Array.from(
      new Map(availableVersions.map((option) => [option.value, option])).values(),
    ).sort((left, right) => left.label.localeCompare(right.label));
  }, [platformFilter, company, deviceTypeFilters, hardwareTypeFilters]);

  const handleDeviceTypeChange = (value: unknown) => {
    const nextDeviceTypes = (Array.isArray(value) ? value : []).map(String) as Device["typeCode"][];
    setDeviceTypeFilters(nextDeviceTypes);
    setHardwareTypeFilters([]);
    setSoftwareVersionFilters([]);
  };

  const handleHardwareTypeChange = (value: unknown) => {
    const nextHardwareTypes = (Array.isArray(value) ? value : []).map(String);
    setHardwareTypeFilters(nextHardwareTypes);
    setSoftwareVersionFilters([]);
  };

  const visibleDevices = useMemo(() => {
    const keywords = parseSearchKeywords(appliedQuery, appliedMulti);
    return devices.filter((device) => {
      // 多个关键词之间是“或”：命中任意一个关键词即保留。
      const matchesQuery = keywords.length === 0 || keywords.some((keyword) => [device.id, device.type, device.serial, device.project].some((value) => value.toLowerCase().includes(keyword)));
      const softwareVersionKey = `${device.km}::${device.version}`;
      const matchesAppliedFilters = !hasQueried || (
        (!appliedCompany || device.company === appliedCompany)
        && (appliedDeviceTypes.length === 0 || appliedDeviceTypes.includes(device.typeCode))
        && (appliedHardwareTypes.length === 0 || appliedHardwareTypes.includes(device.km))
        && (appliedSoftwareVersions.length === 0 || appliedSoftwareVersions.includes(softwareVersionKey))
      );
      return device.module === appliedPlatform && matchesQuery && matchesAppliedFilters && (appliedStatus === "all" || device.status === appliedStatus);
    });
  }, [appliedPlatform, appliedCompany, appliedDeviceTypes, appliedHardwareTypes, appliedSoftwareVersions, hasQueried, appliedQuery, appliedMulti, appliedStatus]);

  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(visibleDevices.length / pageSize));
  const pagedDevices = visibleDevices.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const manualSelectionLimit = 500;
  const manualSelectionAtLimit = !selectAllResults && selected.length >= manualSelectionLimit;
  const selectedAll = pagedDevices.length > 0 && pagedDevices.every((device) => selected.includes(device.id));
  const toggleAll = () => {
    if (selectAllResults) return;
    setSelected((current) => {
      const selectedOnPage = pagedDevices.filter((device) => current.includes(device.id));
      if (selectedOnPage.length === pagedDevices.length) return current.filter((id) => !pagedDevices.some((device) => device.id === id));
      const remainingSlots = Math.max(0, manualSelectionLimit - current.length);
      const additions = pagedDevices.filter((device) => !current.includes(device.id)).slice(0, remainingSlots).map((device) => device.id);
      return Array.from(new Set([...current, ...additions]));
    });
  };
  const toggleAllResults = () => {
    if (selectAllResults) { setSelectAllResults(false); setSelected([]); }
    else { setSelectAllResults(true); setSelected(visibleDevices.map((device) => device.id)); }
  };
  const toggleDevice = (id: string) => setSelected((current) => current.includes(id) ? current.filter((selectedId) => selectedId !== id) : current.length >= manualSelectionLimit ? current : [...current, id]);
  const runOperation = (operation: Operation) => {
    if (operation === "upgrade") {
      if (selected.length === 0) { setUpgradeError(t.selectDeviceFirst); return; }
      setUpgradeError("");
      setIsUpgradeOpen(true);
      return;
    }
    if (operation === "config") {
      if (selected.length === 0) { setUpgradeError(t.selectDeviceFirstConfig); return; }
      setUpgradeError("");
      setIsConfigOpen(true);
      return;
    }
    if (selected.length === 0) { setUpgradeError(t.selectDeviceFirstRestart); return; }
    setUpgradeError("");
    setIsRestartOpen(true);
  };
  const reset = () => {
    if (queryTimerRef.current !== null) window.clearTimeout(queryTimerRef.current);
    setIsQueryLoading(false);
    setQuery("");
    setMulti(false);
    setSelected([]);
    setSelectAllResults(false);
    setStatusFilter("all");
    setPlatformFilter("iess");
    setCompany(DEFAULT_COMPANY);
    setDeviceTypeFilters([]);
    setHardwareTypeFilters([]);
    setSoftwareVersionFilters([]);
    setAppliedCompany(DEFAULT_COMPANY);
    setAppliedPlatform("iess");
    setAppliedStatus("all");
    setAppliedQuery("");
    setAppliedMulti(false);
    setAppliedDeviceTypes([]);
    setAppliedHardwareTypes([]);
    setAppliedSoftwareVersions([]);
    setHasQueried(true);
    setCurrentPage(1);
    setLastOperation(null);
    setUpgradeError("");
  };
  const handlePlatformChange = (value: unknown) => {
    const nextPlatform = (String(value ?? "") || platformFilter) as BatchModule;
    if (nextPlatform === platformFilter) return;
    // 平台只改变硬件类型/软件版本的可选项，列表要点「查询」后才变化，所以这里只清掉依赖它的草稿选项。
    setPlatformFilter(nextPlatform);
    setHardwareTypeFilters([]);
    setSoftwareVersionFilters([]);
  };
  const submitQuery = () => {
    if (isQueryLoading) return;
    setSelected([]); setSelectAllResults(false); setCurrentPage(1); setUpgradeError(""); setIsQueryLoading(true);
    if (queryTimerRef.current !== null) window.clearTimeout(queryTimerRef.current);
    queryTimerRef.current = window.setTimeout(() => {
      setAppliedPlatform(platformFilter);
      setAppliedStatus(statusFilter);
      setAppliedQuery(query);
      setAppliedMulti(multi);
      setAppliedCompany(company);
      setAppliedDeviceTypes([...deviceTypeFilters]);
      setAppliedHardwareTypes([...hardwareTypeFilters]);
      setAppliedSoftwareVersions([...softwareVersionFilters]);
      setHasQueried(Boolean(company || deviceTypeFilters.length || hardwareTypeFilters.length || softwareVersionFilters.length));
      setIsQueryLoading(false);
      queryTimerRef.current = null;
    }, 700);
  };
  const hasExceededResultLimit = visibleDevices.length > 5000;
  // 仅在弹窗打开时计算所选设备；用 Set 避免对 2 万台设备做 includes 的 O(n²) 查找。
  const selectedDevices = useMemo(() => {
    if (!isUpgradeOpen && !isConfigOpen && !isRestartOpen) return [];
    const selectedIds = new Set(selected);
    return devices.filter((device) => selectedIds.has(device.id));
  }, [isUpgradeOpen, isConfigOpen, isRestartOpen, selected]);
  // 审批详情「重启数量」表：按设备类型 + 硬件类型汇总所选设备
  const restartDetails = useMemo<UpgradeDetail[]>(() => {
    const groups = new Map<string, UpgradeDetail & { count: number }>();
    for (const device of selectedDevices) {
      const key = `${device.type}::${device.km}`;
      const group = groups.get(key) ?? { deviceType: device.type, hardwareType: device.km, packageName: "设备重启", quantity: "", count: 0 };
      group.count += 1;
      groups.set(key, group);
    }
    return Array.from(groups.values())
      .sort((left, right) => left.deviceType.localeCompare(right.deviceType) || left.hardwareType.localeCompare(right.hardwareType))
      .map(({ count, ...detail }) => ({ ...detail, quantity: String(count).padStart(3, "0") }));
  }, [selectedDevices]);
  const configKmNumbers = useMemo(() => Array.from(new Set(selectedDevices.map((device) => device.km))).sort(), [selectedDevices]);
  const configDeviceCountByKm = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const device of selectedDevices) counts[device.km] = (counts[device.km] ?? 0) + 1;
    return counts;
  }, [selectedDevices]);

  const operationLabel: Record<Operation, string> = { restart: t.restart, upgrade: t.upgrade, config: t.config };
  const statusLabel: Record<Device["status"], string> = { online: t.online, offline: t.offline, disconnected: t.disconnected };
  const statusClass: Record<Device["status"], string> = { online: "text-success", offline: "text-placeholder", disconnected: "text-warning" };
  // 数据列用像素宽度表达“比例”：表格是 table-layout: fixed，容器比列宽之和更宽时，
  // 多出的空间按各列宽度比例分摊（calc(%) 在 <col> 上不生效，会退化成等分）。
  // 序列号最长，设备类型和项目名称次之，连接状态/软件版本最短。
  const columnWidths = { type: 185, connection: 100, serial: 300, version: 100, deviceNo: 130, project: 160 };

  const companyOptions = [
    { value: "kone", label: language === "cn" ? "通力" : "KONE" },
    { value: "giant-kone", label: language === "cn" ? "巨人通力" : "Giant KONE" },
    { value: "kone-hk", label: language === "cn" ? "通力香港" : "KONE Hong Kong" },
  ];

  // 首排（默认可见）：设备筛选组 + 在线状态 + 注册平台；展开后追加：数据范围、搜索框。
  // 字段按 4 列栅格排布：设备筛选组占 2 列，其余各占 1 列，首排恰好满 4 列。
  const filterFields: IoTFilterField[] = [
    {
      id: "device-filter",
      label: t.deviceFilter,
      span: 2,
      value: [...deviceTypeFilters, ...hardwareTypeFilters, ...softwareVersionFilters].join(","),
      onChange: () => undefined,
      render: ({ id }) => (
        <div id={id} role="group" aria-label={t.deviceFilter} className="batch-operations-filter-chain">
          <Select
            value={deviceTypeFilters}
            onChange={handleDeviceTypeChange}
            placeholder={t.chooseDeviceType}
            clearable
            multiple
            minCollapsedNum={1}
            options={[
              { value: "connection-310", label: "KONE Connection 310" },
              { value: "connection-320", label: "KONE Connection 320" },
              { value: "connection-330", label: "KONE Connection 330" },
            ]}
            size="medium"
          />
          <Select
            value={hardwareTypeFilters}
            onChange={handleHardwareTypeChange}
            placeholder={t.chooseHardwareType}
            clearable
            disabled={deviceTypeFilters.length === 0}
            multiple
            minCollapsedNum={1}
            options={hardwareTypeOptions}
            size="medium"
          />
          <Select
            value={softwareVersionFilters}
            onChange={(value) => setSoftwareVersionFilters((Array.isArray(value) ? value : []).map(String))}
            placeholder={t.chooseSoftwareVersion}
            clearable
            disabled={hardwareTypeFilters.length === 0}
            multiple
            minCollapsedNum={1}
            options={softwareVersionOptions}
            size="medium"
          />
        </div>
      ),
    },
    {
      id: "status",
      label: t.onlineStatus,
      value: statusFilter === "all" ? "" : statusFilter,
      onChange: (value) => setStatusFilter((value || "all") as Device["status"] | "all"),
      render: ({ id, value, onChange }) => (
        <Select
          id={id}
          value={value || undefined}
          onChange={(next) => onChange(String(next ?? ""))}
          placeholder={t.chooseContent}
          clearable
          options={[
            { value: "online", label: t.online },
            { value: "disconnected", label: t.disconnected },
            { value: "offline", label: t.offline },
          ]}
          size="medium"
        />
      ),
    },
    {
      id: "platform",
      label: t.registrationPlatform,
      value: platformFilter,
      onChange: (value) => handlePlatformChange(value),
      render: ({ id, value, onChange }) => (
        <Select
          id={id}
          value={value}
          onChange={(next) => onChange(String(next ?? ""))}
          options={[
            { value: "iess", label: t.platformIess },
            { value: "aws", label: t.platformAws },
          ]}
          size="medium"
        />
      ),
    },
    {
      id: "data-scope",
      label: t.dataScope,
      span: 4,
      value: company,
      onChange: setCompany,
      render: ({ id }) => (
        <div id={id} role="group" aria-label={t.dataScope} className="batch-operations-filter-chain">
          <Select
            value={company || undefined}
            onChange={(value) => {
              setCompany(String(value ?? ""));
              setHardwareTypeFilters([]);
              setSoftwareVersionFilters([]);
            }}
            placeholder={t.chooseCompany}
            // 公司是必选的数据范围，默认通力且不可清除
            options={companyOptions}
            size="medium"
          />
          <Select placeholder={t.chooseRegion} disabled size="medium" />
          <Select placeholder={t.chooseBranch} disabled size="medium" />
          <Select placeholder={t.chooseOffice} disabled size="medium" />
          <Select placeholder={t.choosePg} disabled size="medium" />
          <Select placeholder={t.chooseWorkgroup} disabled size="medium" />
        </div>
      ),
    },
    {
      id: "keyword",
      label: t.keywordSearch,
      // 占 3 列：搜索框仍与「设备筛选」同宽（2 列，右缘对齐），第 3 列放「多设备查询」复选框
      span: 3,
      value: query,
      onChange: setQuery,
      // 搜索框右侧是「多设备查询」复选框（与设备查询页一致）
      render: ({ id, value, onChange }) => (
        <div className="flex items-center gap-4">
          {/* 4 列网格、列间距 20px：3 列宽内取 2 列 + 1 个间距 = (100% + 20px) × 2/3 − 20px */}
          <div className="min-w-0 flex-1 min-[1180px]:w-[calc((100%+20px)*2/3-20px)] min-[1180px]:flex-none">
            <Input
              id={id}
              value={value}
              onChange={onChange}
              onEnter={() => submitQuery()}
              placeholder={multi ? t.multiPlaceholder : t.placeholder}
              prefixIcon={<EmbeddedSearchIcon className="t-icon size-4" />}
              size="medium"
              clearable
            />
          </div>
          <Checkbox className="shrink-0" checked={multi} onChange={(checked) => setMulti(Boolean(checked))}>
            {t.multiDevice}
          </Checkbox>
        </div>
      ),
    },
  ];

  const columns: IoTTableColumn<Device>[] = [
    {
      id: "selection",
      title: <TableCheckbox checked={selectAllResults || selectedAll} onChange={toggleAll} disabled={selectAllResults || (manualSelectionAtLimit && !selectedAll)} label={language === "cn" ? "选择当前页设备" : "Select current page devices"} />,
      // 48 = 16px 复选框 + 两侧各 16px，复选框距表格左边缘与其他表格首列边距一致
      width: 48,
      align: "center",
      ellipsis: false,
      // 不参与宽屏按比例拉伸，复选框始终距左边缘 16px
      className: `batch-operations-selection-column ${NO_SCALE_CLASS}`,
      render: (device) => <TableCheckbox checked={selectAllResults || selected.includes(device.id)} onChange={() => toggleDevice(device.id)} disabled={selectAllResults || (manualSelectionAtLimit && !selected.includes(device.id))} label={`${language === "cn" ? "选择设备" : "Select device"} ${device.id}`} />,
    },
    {
      id: "device-type",
      title: t.deviceType,
      width: columnWidths.type,
      render: (device) => <span className="block truncate text-primary-text" title={device.type}>{device.type}</span>,
    },
    {
      id: "connection",
      title: t.connection,
      width: columnWidths.connection,
      render: (device) => <span className={`inline-flex items-center gap-1 ${statusClass[device.status]}`}><span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{statusLabel[device.status]}</span>,
    },
    {
      id: "serial",
      title: t.serial,
      width: columnWidths.serial,
      render: (device) => <span className="block truncate text-primary-text" title={device.serial}>{device.serial}</span>,
    },
    {
      id: "version",
      title: t.version,
      width: columnWidths.version,
      render: (device) => <span className="text-primary-text">{device.version}</span>,
    },
    {
      id: "device-number",
      title: t.deviceNo,
      width: columnWidths.deviceNo,
      render: (device) => <span className="text-primary-text">{device.id}</span>,
    },
    {
      id: "project-name",
      title: t.projectName,
      width: columnWidths.project,
      render: (device) => <span className="block truncate text-primary-text" title={device.project}>{device.project}</span>,
    },
  ];

  return (
    <>
      <IoTListPageTemplate<Device>
        title={t.title}
        filterMode="normal"
        filters={filterFields}
        normalCollapsedCount={3}
        filterExpanded={isFilterOpen}
        onFilterExpandedChange={setIsFilterOpen}
        embeddedFilterLabels={{ expand: t.expandFilter, collapse: t.collapseFilter }}
        headerTrailing={
          <div className="flex items-center gap-2">
            <Dropdown
              trigger="click"
              placement="bottom-right"
              minColumnWidth={160}
              options={(Object.keys(operationLabel) as Operation[]).map((operation) => ({
                content: operationLabel[operation],
                value: operation,
                prefixIcon: <BatchOperationIcon operation={operation} />,
              }))}
              onClick={(option) => runOperation(option.value as Operation)}
            >
              <Button
                size="medium"
                theme="default"
                variant="base"
                suffix={<svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 16 16"><path d={batchSvgPaths.p1df28700} fill="currentColor" transform="translate(3.54 5.31)" /></svg>}
              >
                {t.batch}
              </Button>
            </Dropdown>
            <Button size="medium" theme="default" variant="base" onClick={reset}>
              {t.reset}
            </Button>
            <Button size="medium" theme="primary" variant="base" loading={isQueryLoading} disabled={isQueryLoading} onClick={submitQuery}>
              {isQueryLoading ? (language === "cn" ? "查询中" : "Searching") : t.query}
            </Button>
          </div>
        }
        beforeTable={(hasQueried || upgradeError || lastOperation) ? (
          <div className="space-y-4 px-5 pb-4">
            {hasQueried && <div className={`flex flex-wrap items-center justify-between gap-3 rounded-md px-4 py-[10px] text-body text-primary-text ${hasExceededResultLimit ? "bg-warning-light" : "bg-brand-light"}`}>
              <div className="flex min-w-0 items-center gap-2"><svg aria-hidden="true" className={`size-5 shrink-0 ${hasExceededResultLimit ? "text-warning" : "text-brand"}`} fill="none" viewBox="0 0 16 16"><path d={batchSvgPaths.p1d949680} fill="currentColor" transform="translate(2 2)" /></svg><span>{language === "cn" ? (hasExceededResultLimit ? `共有${visibleDevices.length}台设备符合筛选结果，已超出5000上限，若全选，则自动拆分为多任务执行，提交后请留意任务列表中拆分任务的处理状态。` : `共有${visibleDevices.length}台设备符合筛选结果。`) : (hasExceededResultLimit ? `${visibleDevices.length} devices match the filters and exceed the 5,000-device limit. Selecting all will split execution into multiple tasks; check the task list after submission.` : `${visibleDevices.length} devices match the filters.`)}</span></div>
              <div className="flex shrink-0 items-center gap-2"><TableCheckbox checked={selectAllResults} onChange={toggleAllResults} label={language === "cn" ? "全部选择筛选结果" : "Select all filtered results"} /><span>{language === "cn" ? "全部选择" : "Select all"}</span></div>
            </div>}
            {hasQueried && manualSelectionAtLimit && <p className="px-1 text-foot12 text-secondary-text">{language === "cn" ? "当前手动勾选最多支持500台" : "Manual selection supports up to 500 devices."}</p>}
            {upgradeError && <div role="alert" className="rounded-sm bg-error-light px-3 py-2 text-body text-error">{upgradeError}</div>}
            {lastOperation && <div className="rounded-sm bg-brand-light px-3 py-2 text-body text-brand">{lastOperation === "upgrade" ? t.upgradeReady : lastOperation === "restart" ? t.restartReady : operationLabel[lastOperation]} · {t.selected} {selected.length} {t.deviceUnit}</div>}
          </div>
        ) : undefined}
        columns={columns}
        rows={pagedDevices}
        getRowKey={(device) => device.id}
        loading={isQueryLoading}
        loadingMode="overlay"
        loadingContent={
          <div className="flex items-center gap-2 rounded-md bg-container px-4 py-3 text-body text-brand shadow-popover">
            <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-stroke border-t-brand-base" />
            {language === "cn" ? "正在查询设备数据…" : "Searching device data…"}
          </div>
        }
        emptyText={language === "cn" ? "暂无符合条件的设备" : "No matching devices"}
        tableCaption={language === "cn" ? "设备批量操作列表" : "Device batch operations list"}
        minTableWidth={1050}
        pagination={visibleDevices.length > 0 ? {
          current: currentPage,
          pageSize,
          total: visibleDevices.length,
          totalContent: language === "cn" ? `共 ${visibleDevices.length} 台设备` : `${visibleDevices.length} devices`,
          pageSummary: language === "cn" ? `第 ${currentPage} / ${totalPages} 页` : `${currentPage} / ${totalPages}`,
          onChange: (current) => setCurrentPage(current),
        } : undefined}
      />

      {isUpgradeOpen && <BulkSystemUpgradeDialog language={language} selectedDevices={selectedDevices} onClose={() => setIsUpgradeOpen(false)} onComplete={(submission) => { setIsUpgradeOpen(false); setLastOperation("upgrade"); setIsSuccessToastVisible(true); onSubmitForApproval?.(submission); }} />}
      {isRestartOpen && <BatchRestartDialog language={language} deviceCount={selectedDevices.length} restartDetails={restartDetails} onClose={() => setIsRestartOpen(false)} onComplete={({ scheduledAt, restartDetails: details }) => { setIsRestartOpen(false); setLastOperation("restart"); setIsSuccessToastVisible(true); onSubmitForApproval?.({ kind: "restart", scheduledAt, packages: { reboot: "设备重启" }, upgradeDetails: details }); }} />}
      {isConfigOpen && <BatchConfigUpdateDialog language={language} open kmNumbers={configKmNumbers} deviceCountByKm={configDeviceCountByKm} onClose={() => setIsConfigOpen(false)} onComplete={() => { setIsConfigOpen(false); setLastOperation("config"); }} />}
      {isSuccessToastVisible && <div role="status" className="fixed left-1/2 top-[68px] z-[120] flex -translate-x-1/2 items-center gap-6 rounded-md border border-stroke bg-container px-4 py-[13px] text-body text-primary-text shadow-modal"><div className="flex items-center gap-2"><span className="relative size-5 shrink-0 text-success" aria-hidden="true"><svg className="absolute inset-[6.25%] size-[87.5%]" fill="none" preserveAspectRatio="none" viewBox="0 0 17.5 17.5"><path d={toastSvgPaths.p2cd67100} fill="currentColor" /></svg></span><span className="whitespace-nowrap">{lastOperation === "restart" ? t.restartSubmitted : t.upgradeSubmitted}</span></div><button type="button" onClick={() => setIsSuccessToastVisible(false)} aria-label={t.cancel} className="relative flex size-4 shrink-0 items-center justify-center rounded-xs text-secondary-text hover:bg-container-hover"><span className="absolute inset-[25.03%]"><svg className="size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 7.99031 7.99033"><path d={toastSvgPaths.p1e5ad00} fill="currentColor" /></svg></span></button></div>}
    </>
  );
}
