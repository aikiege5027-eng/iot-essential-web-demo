import { useState, type ReactNode } from "react";
import { Button, Dropdown, Link, MessagePlugin, Radio } from "tdesign-react";
import { CheckRectangleIcon, UserMaintenanceIcon } from "./icons/device-detail-icons";
import { NodeIcon } from "./icons/device-icons";
import {
  ArrowUpIcon,
  Chart1Icon,
  CloudUploadIcon,
  LinkUnlinkIcon,
  NewReleaseIcon,
  ClockIcon,
  CurrentIcon,
  CallIcon,
  DashboardIcon,
  ElevatorPassengerIcon,
  ElevatorDoorClosedIcon,
  ElevatorDoorIcon,
  ElevatorDoorOpenIcon,
  LayersIcon,
  LevelingIcon,
  MeasureIcon,
  More1Icon,
  Refresh1Icon,
  ThermometerIcon,
  VibrationLateralIcon,
  VibrationLongitudinalIcon,
  VibrationVerticalIcon,
  UserTalkIcon,
  WarningTriangleIcon,
  WaterDropletsIcon,
} from "./icons/live-data-icons";
import { DetailSection } from "./device-detail/DetailSection";
import { MetricCard, type MetricCardMetric, type MetricCardTone } from "./device-detail/MetricCard";
import { StatusLabel } from "./StatusLabel";
import { getNkeSensorLayout, getRegistrationDeviceData, hasLaserLeveling, isNkeDevice, type NkeSensorLayout, type QueryDevice } from "../data/deviceQuery";
import { CONNECTION_310_REGISTRATION_DATA, type CloudModule } from "../data/deviceRegistration";
import type { SmlRegistration } from "./mobile/Mobile310RegistrationFlow";

/**
 * 设备详情 · 实时数据页签（Figma IOT Delivery 8460:8453「轿门传感器数据字段增加」）。
 *
 * 四个分区自上而下：
 * 按控制器类型（设备筛选的「控制器类型」）区分：
 *   · NKE 设备：下面四个分区；传感器按设备分到四种组合（轿门 A+B+机房 / 单轿门+机房 / 单轿门 / 轿门 A+B），
 *     单轿门时实时数据的门状态、机房的厅门回路都只有一项（不带 A/B）。
 *   · 非 NKE 设备（Figma 5532:19284）：实时数据固定 8 项、4 格一行，没有传感器数据，其余分区相同。
 *
 *   · 实时数据   6 格一行，图标底 color/blue/70 + 品牌色图标
 *   · 传感器数据 轿门A / 轿门B（各 8 项，4 格一行）与机房（5 项一行）三组平铺，组间以虚线 + 组名分隔；
 *                图标底 color/purple/50 + 紫色图标；厅门回路异常值用错误色
 *   · 运行数据   4 格一行，图标底 color/grey/250 + 次要文字色图标
 *   · 模块信息   主模块行（灰底）+ 子模块行（浅灰底，左缩进 30px，虚线树形连接线），行尾「重启模块 / 系统升级 / 更多」
 */

type Language = "en" | "cn";

const T = {
  en: {
    realtimeData: "Real-time Data",
    sensorData: "Sensor Data",
    operationData: "Operation Data",
    moduleInfo: "Module Info",
    currentFloor: "Current Floor",
    runSpeed: "Speed",
    serviceMode: "Service Mode",
    doorAStat: "Car Door A",
    doorBStat: "Car Door B",
    doorZoneStat: "Door Zone",
    doorStat: "Car Door",
    liveLoad: "Live Load",
    lastCarCall: "Last Car Call",
    lastHallCall: "Last Hall Call",
    secondsAgo: "0 sec ago",
    carDoorSensor: "Car Door Sensor",
    landingDoorCircuit: "Landing Door Circuit",
    doorASensor: "Car Door A Sensor",
    doorBSensor: "Car Door B Sensor",
    machineRoomSensor: "Machine Room Sensor",
    temperature: "Temperature",
    humidity: "Humidity",
    velocity: "Speed",
    leveling: "Leveling",
    lateralVibration: "Lateral Vibration",
    longitudinalVibration: "Longitudinal Vibration",
    verticalVibration: "Vertical Vibration",
    noise: "Noise",
    inspectionCircuit: "Inspection Circuit",
    landingDoorACircuit: "Landing Door A Circuit",
    landingDoorBCircuit: "Landing Door B Circuit",
    runDuration: "Run Duration",
    startFloor: "Start Floor",
    stopFloor: "Stop Floor",
    levelingAccuracy: "Leveling Accuracy",
    rawDeviation: "Raw Deviation",
    runMeasurement: "Run Measurement",
    actualAccuracy: "Actual Accuracy",
    upward: "Moving up",
    downward: "Moving down",
    secondsAgoN: (n: number) => `${n} sec ago`,
    values: { normal: "Normal", closed: "Closed", opened: "Open", inZone: "In Zone", outZone: "Out of Zone", level: "Level" },
    columns: {
      name: "Module Name",
      status: "Connection",
      serial: "Serial No.",
      type: "Type",
      registration: "Reg. Status",
      version: "SW Version",
      actions: "Actions",
    },
    online: "Online",
    dataSource: "Data source",
    cloudSource: "Cloud Butler",
    smlSource: "SML",
    registered: "Registered",
    restart: "Restart Module",
    configUpdate: "Configuration Update",
    logsToCloud: "Logs to Cloud",
    deprovision: "De-provision",
    upgrade: "System Upgrade",
    more: (name: string) => `More actions for ${name}`,
    demoOnly: "Demo only. No command was sent to the device.",
  },
  cn: {
    realtimeData: "实时数据",
    sensorData: "传感器数据",
    operationData: "运行数据",
    moduleInfo: "模块信息",
    currentFloor: "当前楼层",
    runSpeed: "运行速度",
    serviceMode: "服务模式",
    doorAStat: "轿门A状态",
    doorBStat: "轿门B状态",
    doorZoneStat: "门区状态",
    doorStat: "轿门状态",
    liveLoad: "实时载重",
    lastCarCall: "上次内呼时间",
    lastHallCall: "上次外呼时间",
    secondsAgo: "00秒前",
    carDoorSensor: "轿门传感器",
    landingDoorCircuit: "厅门回路",
    doorASensor: "轿门A传感器",
    doorBSensor: "轿门B传感器",
    machineRoomSensor: "机房传感器",
    temperature: "温度",
    humidity: "湿度",
    velocity: "速度",
    leveling: "平层感应",
    lateralVibration: "横向振动",
    longitudinalVibration: "纵向振动",
    verticalVibration: "垂直振动",
    noise: "噪音",
    inspectionCircuit: "检修回路",
    landingDoorACircuit: "厅门A回路",
    landingDoorBCircuit: "厅门B回路",
    runDuration: "运行持续时间",
    startFloor: "启动楼层",
    stopFloor: "停止楼层",
    levelingAccuracy: "平层精度",
    rawDeviation: "原始偏差",
    runMeasurement: "运行测量",
    actualAccuracy: "实际精度",
    upward: "上行",
    downward: "下行",
    secondsAgoN: (n: number) => `${String(n).padStart(2, "0")}秒前`,
    values: { normal: "正常", closed: "已关门", opened: "已开门", inZone: "在门区", outZone: "不在门区", level: "水平" },
    columns: {
      name: "模块名称",
      status: "连接状态",
      serial: "序列号",
      type: "类型",
      registration: "注册状态",
      version: "软件版本",
      actions: "操作",
    },
    online: "在线",
    dataSource: "数据来源",
    cloudSource: "云管家",
    smlSource: "SML",
    registered: "已注册",
    restart: "重启模块",
    configUpdate: "配置更新",
    logsToCloud: "日志上传云端",
    deprovision: "解绑",
    upgrade: "系统升级",
    more: (name: string) => `${name} 更多操作`,
    demoOnly: "演示环境，未向设备下发指令",
  },
};

type Copy = (typeof T)["en"];

const TIMESTAMP = "2026-04-04 16:49:39";

/**
 * 组梯演示设备（模拟数据）的实时 / 运行数据按设备编号派生，同组各台数值不同，
 * 在详情页点同组胶囊原地切换时能看出换了一台。其他设备保持原来的固定演示值。
 */
type LiveValues = {
  floor: number;
  up: boolean;
  speed: string;
  load: number;
  carCall: number;
  hallCall: number;
  doorOpen: boolean;
  inZone: boolean;
  duration: number;
  startFloor: number;
  stopFloor: number;
};
function seeded(id: string, salt: number, modulo: number) {
  let value = 2166136261 ^ salt;
  for (const char of id) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  value ^= value >>> 13;
  return (value >>> 0) % modulo;
}
function deriveLiveValues(id: string): LiveValues {
  const floor = 1 + seeded(id, 1, 18);
  const startFloor = 1 + seeded(id, 2, 18);
  const stopFloor = 1 + ((startFloor + 2 + seeded(id, 3, 14)) % 18);
  return {
    floor,
    up: seeded(id, 4, 2) === 0,
    speed: ["1m/s", "1.6m/s", "1.75m/s", "2m/s", "2.5m/s"][seeded(id, 5, 5)],
    load: seeded(id, 6, 9) * 10,
    carCall: 3 + seeded(id, 7, 55),
    hallCall: 3 + seeded(id, 8, 55),
    doorOpen: seeded(id, 9, 3) === 0,
    inZone: seeded(id, 10, 4) !== 0,
    duration: 12 + seeded(id, 11, 48),
    startFloor,
    stopFloor,
  };
}
const floorLabel = (floor: number) => `${floor}F [${floor + 1}]`;

// ─── 分区与数据格 ──────────────────────────────────────────────────────────────

/** 分区卡片：通用卡片标题（DetailSection，Figma 7363:30962）+ 12px 内边距的内容区。 */
function LiveSection({ id, title, timestamp, extra, children }: { id: string; title: string; timestamp?: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <DetailSection title={title} titleId={id} timestamp={timestamp} extra={extra}>
      <div className="p-3">{children}</div>
    </DetailSection>
  );
}

function MetricGrid({ metrics, tone, columns }: { metrics: MetricCardMetric[]; tone: MetricCardTone; columns: string }) {
  return (
    <dl className={`m-0 grid gap-3 ${columns}`}>
      {metrics.map((metric) => (
        <MetricCard key={metric.id} metric={metric} tone={tone} layout="web" />
      ))}
    </dl>
  );
}

/** 传感器分组标题：40px 虚线 + 组名 + 撑满的虚线。 */
function GroupDivider({ id, label }: { id: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden="true" className="w-10 shrink-0 border-t border-dashed border-stroke" />
      <h3 id={id} className="m-0 shrink-0 text-foot12 font-normal text-primary-text">
        {label}
      </h3>
      <span aria-hidden="true" className="flex-1 border-t border-dashed border-stroke" />
    </div>
  );
}

// ─── 各分区 ────────────────────────────────────────────────────────────────────

function RealtimeDataSection({ t, nke, layout, sourceSwitch, values }: { t: Copy; nke: boolean; layout: NkeSensorLayout; /** 同时有云管家与 SML 数据时，卡片右上角的「云管家 / SML」切换 */ sourceSwitch?: ReactNode; /** 组梯演示设备的派生数值；不传为固定演示值 */ values?: LiveValues }) {
  const up = values ? values.up : true;
  const currentFloor: MetricCardMetric = {
    id: "current-floor",
    label: t.currentFloor,
    value: values ? floorLabel(values.floor) : "1F [5]",
    icon: LayersIcon,
    trailing: (
      <span role="img" aria-label={up ? t.upward : t.downward} className="inline-flex">
        <ArrowUpIcon className={`size-[22px]${up ? "" : " rotate-180"}`} />
      </span>
    ),
  };
  const runSpeed: MetricCardMetric = { id: "run-speed", label: t.runSpeed, value: values?.speed ?? "2m/s", icon: DashboardIcon };
  const serviceMode: MetricCardMetric = { id: "service-mode", label: t.serviceMode, value: t.values.normal, icon: CheckRectangleIcon };
  const doorZone: MetricCardMetric = { id: "door-zone", label: t.doorZoneStat, value: values && !values.inZone ? t.values.outZone : t.values.inZone, icon: WarningTriangleIcon };
  // 非 NKE 设备：Figma 5532:19503 固定 8 项、4 格一行
  if (!nke) {
    const metrics: MetricCardMetric[] = [
      currentFloor,
      serviceMode,
      values?.doorOpen
        ? { id: "car-door", label: t.doorStat, value: t.values.opened, icon: ElevatorDoorOpenIcon }
        : { id: "car-door", label: t.doorStat, value: t.values.closed, icon: ElevatorDoorClosedIcon },
      doorZone,
      runSpeed,
      { id: "live-load", label: t.liveLoad, value: values ? `${String(values.load).padStart(2, "0")}%` : "00%", icon: ElevatorPassengerIcon },
      { id: "last-car-call", label: t.lastCarCall, value: values ? t.secondsAgoN(values.carCall) : t.secondsAgo, icon: UserTalkIcon },
      { id: "last-hall-call", label: t.lastHallCall, value: values ? t.secondsAgoN(values.hallCall) : t.secondsAgo, icon: CallIcon },
    ];
    return (
      <LiveSection id="live-realtime-title" title={t.realtimeData} timestamp={TIMESTAMP} extra={sourceSwitch}>
        <MetricGrid metrics={metrics} tone="brand" columns="grid-cols-2 xl:grid-cols-4" />
      </LiveSection>
    );
  }
  // NKE：两个轿门时分 A / B 状态，单轿门只有一项「轿门状态」
  const doors: MetricCardMetric[] = layout.doors === 2
    ? [
        { id: "car-door-a", label: t.doorAStat, value: t.values.closed, icon: ElevatorDoorClosedIcon },
        { id: "car-door-b", label: t.doorBStat, value: t.values.opened, icon: ElevatorDoorOpenIcon },
      ]
    : [{ id: "car-door", label: t.doorStat, value: t.values.closed, icon: ElevatorDoorClosedIcon }];
  const metrics = [currentFloor, runSpeed, serviceMode, ...doors, doorZone];
  return (
    <LiveSection id="live-realtime-title" title={t.realtimeData} timestamp={TIMESTAMP}>
      <MetricGrid metrics={metrics} tone="brand" columns={metrics.length === 6 ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-6" : "grid-cols-2 md:grid-cols-3 xl:grid-cols-5"} />
    </LiveSection>
  );
}

/** 激光平层传感器（仅加装的 NKE 设备）：模拟一次 11F 停靠的数据，单位 mm。 */
function laserLevelingMetrics(t: Copy): MetricCardMetric[] {
  return [
    { id: "leveling-raw-deviation", label: t.rawDeviation, value: "+3.2mm", icon: MeasureIcon },
    { id: "leveling-run-measurement", label: t.runMeasurement, value: "+2.6mm", icon: MeasureIcon },
    { id: "leveling-actual-accuracy", label: t.actualAccuracy, value: "0.6mm", icon: MeasureIcon },
  ];
}
function SensorDataSection({ t, layout }: { t: Copy; layout: NkeSensorLayout }) {
  const doorSensor: MetricCardMetric[] = [
    { id: "temperature", label: t.temperature, value: "23.5℃", icon: ThermometerIcon },
    { id: "humidity", label: t.humidity, value: "58.1%", icon: WaterDropletsIcon },
    { id: "velocity", label: t.velocity, value: "2m/s", icon: DashboardIcon },
    { id: "leveling", label: t.leveling, value: t.values.level, icon: LevelingIcon },
    { id: "lateral-vibration", label: t.lateralVibration, value: "12mg", icon: VibrationLateralIcon },
    { id: "longitudinal-vibration", label: t.longitudinalVibration, value: "8mg", icon: VibrationLongitudinalIcon },
    { id: "vertical-vibration", label: t.verticalVibration, value: "4mg", icon: VibrationVerticalIcon },
    { id: "noise", label: t.noise, value: "50dB", icon: CurrentIcon },
  ];
  const machineRoom: MetricCardMetric[] = [
    { id: "temperature", label: t.temperature, value: "23.5℃", icon: ThermometerIcon },
    { id: "humidity", label: t.humidity, value: "58.1%", icon: WaterDropletsIcon },
    { id: "inspection-circuit", label: t.inspectionCircuit, value: "402", icon: UserMaintenanceIcon },
    // 两个轿门时机房分别监测厅门 A / B 回路；单轿门只有一路厅门回路
    ...(layout.doors === 2
      ? [
          { id: "landing-door-a-circuit", label: t.landingDoorACircuit, value: "302", icon: ElevatorDoorIcon, valueTone: "error" as const },
          { id: "landing-door-b-circuit", label: t.landingDoorBCircuit, value: "302", icon: ElevatorDoorIcon, valueTone: "error" as const },
        ]
      : [{ id: "landing-door-circuit", label: t.landingDoorCircuit, value: "302", icon: ElevatorDoorIcon, valueTone: "error" as const }]),
  ];
  const doorColumns = "grid-cols-2 xl:grid-cols-4";
  const groups = [
    ...(layout.doors === 2
      ? [
          { id: "live-sensor-door-a", label: t.doorASensor, metrics: doorSensor, columns: doorColumns },
          { id: "live-sensor-door-b", label: t.doorBSensor, metrics: doorSensor, columns: doorColumns },
        ]
      : [{ id: "live-sensor-door", label: t.carDoorSensor, metrics: doorSensor, columns: doorColumns }]),
    ...(layout.machine
      ? [{ id: "live-sensor-machine-room", label: t.machineRoomSensor, metrics: machineRoom, columns: machineRoom.length === 5 ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-5" : "grid-cols-2 xl:grid-cols-4" }]
      : []),
  ];
  return (
    <LiveSection id="live-sensor-title" title={t.sensorData} timestamp={TIMESTAMP}>
      <div className="flex flex-col gap-3">
        {groups.map((group) => (
          <section key={group.id} aria-labelledby={group.id} className="flex flex-col gap-1">
            <GroupDivider id={group.id} label={group.label} />
            <MetricGrid metrics={group.metrics} tone="sensor" columns={group.columns} />
          </section>
        ))}
      </div>
    </LiveSection>
  );
}

/** `laser`：加装激光平层传感器的 NKE 设备，运行数据里用分割线另起一组「平层精度」。 */
function OperationDataSection({ t, laser, values }: { t: Copy; laser: boolean; values?: LiveValues }) {
  const metrics: MetricCardMetric[] = [
    { id: "run-duration", label: t.runDuration, value: values ? `${values.duration}s` : "30s", icon: ClockIcon },
    { id: "start-floor", label: t.startFloor, value: values ? floorLabel(values.startFloor) : "1F [2]", icon: LayersIcon },
    { id: "stop-floor", label: t.stopFloor, value: values ? floorLabel(values.stopFloor) : "11F [12]", icon: LayersIcon },
    { id: "service-mode", label: t.serviceMode, value: t.values.normal, icon: CheckRectangleIcon },
  ];
  return (
    <LiveSection id="live-operation-title" title={t.operationData} timestamp={TIMESTAMP}>
      {laser ? (
        <div className="flex flex-col gap-3">
          <MetricGrid metrics={metrics} tone="neutral" columns="grid-cols-2 xl:grid-cols-4" />
          <section aria-labelledby="live-operation-laser-leveling" className="flex flex-col gap-1">
            <GroupDivider id="live-operation-laser-leveling" label={t.levelingAccuracy} />
            <MetricGrid metrics={laserLevelingMetrics(t)} tone="neutral" columns="grid-cols-2 xl:grid-cols-4" />
          </section>
        </div>
      ) : (
        <MetricGrid metrics={metrics} tone="neutral" columns="grid-cols-2 xl:grid-cols-4" />
      )}
    </LiveSection>
  );
}

// ─── 模块信息 ──────────────────────────────────────────────────────────────────

type ModuleRow = { id: string; name: string; serial: string; type: string; version: string };

const MAIN_MODULE: ModuleRow = {
  id: "main",
  name: "310",
  serial: "KM52152006G02.100ALZ244700005",
  type: "KONE Connection 310",
  version: "2.0.1d",
};

const SUB_MODULES: ModuleRow[] = [
  { id: "nexus-1", name: "Nexus-D", serial: "KM52152006G02.100ALZ244700005", type: "KONE Connection 310", version: "SN1.00.07" },
  { id: "nexus-2", name: "Nexus-D", serial: "KM52152006G02.100ALZ244700005", type: "KONE Connection 310", version: "SN1.00.07" },
];

/**
 * 列宽按设计稿表头（146 / 86 / 287 / 194 / 110 / 108）的比例分配剩余宽度（fr），操作列按内容收紧，
 * 宽屏时前六列均匀拉开；行首、行尾内边距 = 表格首尾边距（--iot-table-edge-start / -end）（与其他表格首尾列边距一致）；每列设下限，窄屏时横向滚动。所有行共用同一套列模板，子模块行的缩进只体现在
 * 背景与首列内边距上，因此各列与表头始终对齐。
 */
const COLUMNS = [
  // 子模块名称缩进约 80px，最小宽度要放得下 LCECPU561 这类较长的名称
  "minmax(200px,146fr)",
  "minmax(86px,86fr)",
  "minmax(270px,287fr)",
  "minmax(170px,194fr)",
  "minmax(90px,110fr)",
  "minmax(90px,108fr)",
  // 操作列按内容收紧，多余宽度分给前面各列；行尾保留统一边距
  "max-content",
].join(" ");
/** 子模块行相对主模块行的缩进（设计稿 30px），树形连接线落在缩进区内 */
const SUB_INDENT = 30;
/** 设计稿 6178:20163：主模块行文字距行左 16（pl 8 + 8），表头同此对齐；子模块行图标距子行背景左缘 8；行尾内边距 12（pr-3，设计稿 pr 12）。 */
const MODULE_ROW_START = 16;
const SUB_ICON_OFFSET = SUB_INDENT + 8 - MODULE_ROW_START;

function ModuleActions({ t, row }: { t: Copy; row: ModuleRow }) {
  const notify = (event: React.MouseEvent) => {
    event.preventDefault();
    MessagePlugin.info(t.demoOnly, 3000);
  };
  return (
    <div className="flex items-center gap-1">
      <div className="flex items-center gap-3">
        <Link theme="primary" hover="color" href="#" prefixIcon={<Refresh1Icon className="size-4" />} onClick={notify}>
          {t.restart}
        </Link>
        <Link theme="primary" hover="color" href="#" prefixIcon={<Chart1Icon className="size-4" />} onClick={notify}>
          {t.upgrade}
        </Link>
      </div>
      {/* 更多菜单（Figma IOT Delivery 6197:54720）：配置更新 / 日志上传云端 / 解绑，图标 + 文字；面板宽 200 */}
      {/* 悬停即展开，菜单在按钮上方（避免遮住下面的行） */}
      <Dropdown
        trigger="hover"
        placement="top-right"
        popupProps={{ overlayInnerClassName: "km-module-more-menu" }}
        options={[
          { value: "config", content: t.configUpdate, prefixIcon: <NewReleaseIcon className="size-4" /> },
          { value: "logs", content: t.logsToCloud, prefixIcon: <CloudUploadIcon className="size-4" /> },
          { value: "deprovision", content: t.deprovision, prefixIcon: <LinkUnlinkIcon className="size-4" /> },
        ]}
        onClick={() => MessagePlugin.info(t.demoOnly, 3000)}
      >
        <Button
          variant="text"
          shape="square"
          size="small"
          aria-label={t.more(row.name)}
          aria-haspopup="menu"
          icon={<More1Icon className="size-4 text-icon-primary" />}
        />
      </Dropdown>
    </div>
  );
}

function ModuleCells({ t, row, isMain }: { t: Copy; row: ModuleRow; isMain: boolean }) {
  const valueClass = `truncate pr-3 ${isMain ? "font-medium" : ""}`;
  return (
    <>
      <div role="cell" className="flex min-w-0 items-center gap-[18px] pr-3" style={isMain ? undefined : { paddingLeft: SUB_ICON_OFFSET }}>
        {!isMain && (
          <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-md bg-metric-tile-neutral text-secondary-text">
            <NodeIcon className="size-3.5" />
          </span>
        )}
        <span className={valueClass}>{row.name}</span>
      </div>
      <div role="cell" className="flex items-center">
        <StatusLabel tone="success">{t.online}</StatusLabel>
      </div>
      <div role="cell" className={valueClass}>{row.serial}</div>
      <div role="cell" className={valueClass}>{row.type}</div>
      <div role="cell" className={valueClass}>{t.registered}</div>
      <div role="cell" className={valueClass}>{row.version}</div>
      <div role="cell" className="flex items-center">
        <ModuleActions t={t} row={row} />
      </div>
    </>
  );
}

type ModuleGroup = { id: string; main: ModuleRow; subs: ModuleRow[] };
const DEFAULT_MODULE_GROUPS: ModuleGroup[] = [{ id: "main", main: MAIN_MODULE, subs: SUB_MODULES }];

/** 设备注册里的模块卡片（CloudModule：主模块后跟各自的子模块）转成表格的模块组。 */
function toModuleGroups(modules: CloudModule[], prefix: string): ModuleGroup[] {
  const value = (module: CloudModule, ...labels: string[]) => module.rows.find((row) => labels.includes(row.label.cn))?.value ?? "-";
  const toRow = (module: CloudModule, index: number): ModuleRow => ({
    id: `${prefix}-${index}`,
    name: module.title,
    serial: value(module, "序列号"),
    type: value(module, "类型ID"),
    version: value(module, "FW_VERSION", "软件版本"),
  });
  const groups: ModuleGroup[] = [];
  modules.forEach((module, index) => {
    if (module.kind === "main" || groups.length === 0) groups.push({ id: `${prefix}-group-${index}`, main: toRow(module, index), subs: [] });
    else groups[groups.length - 1].subs.push(toRow(module, index));
  });
  return groups;
}
/** 与注册页 SML 数据一致：SML 主模块（序列号 / 软件版本取自注册）+ LCECPU561 子模块。 */
function smlModuleGroup(sml: SmlRegistration): ModuleGroup {
  return {
    id: "sml",
    main: { id: "sml-main", name: "SML", serial: sml.serial, type: "SML", version: sml.software },
    subs: [{ id: "sml-sub", name: CONNECTION_310_REGISTRATION_DATA.submodule, serial: CONNECTION_310_REGISTRATION_DATA.submoduleSerial, type: "-", version: CONNECTION_310_REGISTRATION_DATA.submoduleSoftware }],
  };
}

function ModuleInfoSection({ t, groups = DEFAULT_MODULE_GROUPS }: { t: Copy; groups?: ModuleGroup[] }) {
  const headers = [t.columns.name, t.columns.status, t.columns.serial, t.columns.type, t.columns.registration, t.columns.version, t.columns.actions];
  return (
    <LiveSection id="live-module-title" title={t.moduleInfo}>
      <div className="overflow-x-auto">
        {/* 列模板定义在表格上，各行用 subgrid 继承：操作列按所有行里最宽的内容收紧，表头与各行始终同宽对齐 */}
        <div role="table" aria-labelledby="live-module-title" className="grid min-w-[1100px] gap-y-2 text-body text-primary-text" style={{ gridTemplateColumns: COLUMNS, ["--module-row-start" as string]: `${MODULE_ROW_START}px` }}>
          <div role="row" className="col-span-full grid grid-cols-subgrid pl-[var(--module-row-start)] pr-3">
            {headers.map((header) => (
              <div key={header} role="columnheader" className="font-medium text-placeholder">
                {header}
              </div>
            ))}
          </div>
          {/* 多个主模块（如云管家的 CPUc / KCESC 与 SML）平铺；主模块之间与主 / 子模块之间同为 8px */}
          {groups.map((group) => (
            <div key={group.id} role="rowgroup" className="col-span-full grid grid-cols-subgrid gap-y-2">
              <div role="row" className="col-span-full grid grid-cols-subgrid items-center rounded-md bg-secondarycontainer py-2 pl-[var(--module-row-start)] pr-3">
                <ModuleCells t={t} row={group.main} isMain />
              </div>
              {group.subs.map((row, index) => {
                const isLast = index === group.subs.length - 1;
                return (
                  <div key={row.id} className="relative col-span-full grid grid-cols-subgrid">
                    {/* 子模块行背景（color/grey/50）从缩进处开始 */}
                    <span aria-hidden="true" className="absolute inset-y-0 right-0 rounded-md bg-section-header" style={{ left: SUB_INDENT }} />
                    {/* 树形连接线（设计稿 Vector 13，#c8cad0 虚线）：从上一行底部竖下，在本行中线处横向接入；末行转角带圆角 */}
                    <span
                      aria-hidden="true"
                      className={`absolute -top-2 h-[calc(50%+8px)] w-4 border-b border-l border-dashed border-component-border ${isLast ? "rounded-bl-md" : ""}`}
                      style={{ left: SUB_INDENT - 16 }}
                    />
                    {!isLast && (
                      <span aria-hidden="true" className="absolute bottom-0 top-1/2 border-l border-dashed border-component-border" style={{ left: SUB_INDENT - 16 }} />
                    )}
                    <div role="row" className="relative col-span-full grid grid-cols-subgrid items-center py-1 pl-[var(--module-row-start)] pr-3">
                      <ModuleCells t={t} row={row} isMain={false} />
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </LiveSection>
  );
}
// ─── 导出 ──────────────────────────────────────────────────────────────────────

/** `device` 不传时按 NKE、传感器全装展示（与改造前一致）。 */
export function LiveDataContent({ language, device }: { language: Language; device?: Pick<QueryDevice, "id" | "controller" | "group"> }) {
  const t = T[language];
  const values = device?.group ? deriveLiveValues(device.id) : undefined;
  const nke = device ? isNkeDevice(device) : true;
  const layout: NkeSensorLayout = device ? getNkeSensorLayout(device) : { doors: 2, machine: true };
  // 设备注册里的设备（31031001 / 00000001 / 00000000）：模块信息与注册页一致（云管家模块 + SML 模块平铺）；
  // 两套数据都有时，实时数据可切换云管家 / SML（默认云管家）
  const registration = device ? getRegistrationDeviceData(device.id) : null;
  const [source, setSource] = useState<"cloud" | "sml">("cloud");
  // 激光平层传感器只在少数加装的 NKE 设备上有
  const laser = !!device && hasLaserLeveling(device);
  const groups = registration
    ? [...(registration.cloud ? toModuleGroups(registration.cloud, "cloud") : []), ...(registration.sml ? [smlModuleGroup(registration.sml)] : [])]
    : undefined;
  const sourceSwitch = registration?.cloud && registration.sml ? (
    <Radio.Group variant="default-filled" size="small" value={source} onChange={(value) => setSource(value as "cloud" | "sml")} aria-label={t.dataSource}>
      <Radio.Button value="cloud">{t.cloudSource}</Radio.Button>
      <Radio.Button value="sml">{t.smlSource}</Radio.Button>
    </Radio.Group>
  ) : undefined;
  return (
    <div className="flex w-full flex-col gap-4">
      {/* 云管家与 SML 的实时数据字段相同（与注册页一致）；切换时按来源重新渲染 */}
      <RealtimeDataSection key={source} t={t} nke={nke} layout={layout} sourceSwitch={sourceSwitch} values={values} />
      {nke && <SensorDataSection t={t} layout={layout} />}
      <OperationDataSection t={t} laser={laser} values={values} />
      <ModuleInfoSection t={t} groups={groups} />
    </div>
  );
}
